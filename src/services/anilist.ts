import axios, { type AxiosError, type AxiosInstance } from "axios";
import type {
  AniListAnimeThemes,
  AniListCharacterCollection,
  AniListMedia,
  AniListMediaForSeasons,
  AniListProductionStaffCollection,
  AniListRecommendationCollection,
} from "@/types/anilist";
import type { AnimeEpisodeItem } from "@/utils/episodes";

const anilistClient: AxiosInstance = axios.create({
  baseURL:
    typeof window === "undefined"
      ? `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/anilist`
      : "/api/anilist",
  timeout: 12_000,
});

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const MAX_CONCURRENT = 4;

let activeCount = 0;
const pendingQueue: Array<() => void> = [];

function pruneCache(now: number) {
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) return;
    cache.delete(oldestKey);
  }
}

async function runWithConcurrency<T>(
  task: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("Aborted", "AbortError");
  }
  if (activeCount >= MAX_CONCURRENT) {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        const idx = pendingQueue.indexOf(next);
        if (idx >= 0) pendingQueue.splice(idx, 1);
        reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
      };
      const next = () => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      pendingQueue.push(next);
    });
  }
  activeCount++;
  try {
    return await task();
  } finally {
    activeCount = Math.max(0, activeCount - 1);
    const next = pendingQueue.shift();
    if (next) next();
  }
}

function getCacheKey(url: string, params?: Record<string, unknown>): string {
  if (!params) return url;
  const entries = Object.entries(params)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, value]) => {
      if (Array.isArray(value)) {
        const normalized = [...value].map(String).sort().join("|");
        return `${k}=[${encodeURIComponent(normalized)}]`;
      }
      return `${k}=${encodeURIComponent(String(value))}`;
    });
  return entries.length ? `${url}?${entries.join("&")}` : url;
}

function parseRetryAfterMs(header: unknown): number {
  const value = Array.isArray(header) ? header[0] : header;
  const sec = Number(value);
  if (Number.isFinite(sec) && sec > 0) {
    return Math.min(sec * 1000, 4000);
  }
  return 1500;
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function requestWithRateLimit<T>(
  url: string,
  params?: Record<string, unknown>,
  options?: { retries?: number; signal?: AbortSignal },
): Promise<T> {
  const retries = options?.retries ?? 2;
  const signal = options?.signal;
  const cacheKey = getCacheKey(url, params);

  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    cache.delete(cacheKey);
    cache.set(cacheKey, cached);
    return cached.data as T;
  }
  if (cached) cache.delete(cacheKey);

  // Only share in-flight requests when no caller-specific abort signal is attached
  if (!signal) {
    const existing = inFlightRequests.get(cacheKey);
    if (existing) return existing as Promise<T>;
  }

  const promise = runWithConcurrency(async () => {
    let attempt = 0;
    while (attempt <= retries) {
      try {
        const res = await anilistClient.get<T>(url, { params, signal });
        cache.set(cacheKey, {
          data: res.data,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        pruneCache(Date.now());
        return res.data;
      } catch (error) {
        if (signal?.aborted || axios.isCancel(error)) throw error;
        const axErr = error as AxiosError;
        const status = axErr.response?.status;
        if (
          (status === 429 || status === 502 || status === 503) &&
          attempt < retries
        ) {
          attempt++;
          const delay =
            status === 429
              ? parseRetryAfterMs(axErr.response?.headers?.["retry-after"])
              : 400 * attempt;
          await sleep(delay, signal);
          continue;
        }
        throw error;
      }
    }
    throw new Error(`Failed: ${url}`);
  }, signal).finally(() => {
    if (!signal) inFlightRequests.delete(cacheKey);
  });

  if (!signal) inFlightRequests.set(cacheKey, promise);
  return promise;
}

interface ApiResponse<T> {
  data: T;
  pagination?: {
    last_visible_page: number;
    has_next_page: boolean;
    current_page: number;
    items: { count: number; total: number; per_page: number };
  };
}

export interface AnimeBundleData {
  anime: AniListMedia;
  episodes: AnimeEpisodeItem[];
  recommendations: AniListRecommendationCollection;
  relations: AniListMediaForSeasons | null;
  characters?: AniListCharacterCollection;
  productionStaff?: AniListProductionStaffCollection;
}

export const anilistApi = {
  getTopAnime(
    params?: {
      filter?: string;
      type?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>(
      "/top/anime",
      params,
      { signal },
    );
  },

  getSeasonNow(page?: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>(
      "/seasons/now",
      page ? { page } : undefined,
      { signal },
    );
  },

  searchAnime(
    params: {
      q?: string;
      genres?: string;
      type?: string;
      order_by?: string;
      sort?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>("/anime", params, {
      signal,
    });
  },

  getAnimeBundle(
    id: number,
    view: "detail" | "watch" = "detail",
    signal?: AbortSignal,
  ) {
    return requestWithRateLimit<ApiResponse<AnimeBundleData>>(
      `/anime/${id}/bundle`,
      { view },
      { signal },
    );
  },

  getAnimeFull(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListMedia>>(
      `/anime/${id}/full`,
      undefined,
      { signal },
    );
  },

  getAnimeEpisodes(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AnimeEpisodeItem[]>>(
      `/anime/${id}/episodes`,
      undefined,
      { signal },
    );
  },

  getAnimeCharacters(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListCharacterCollection>>(
      `/anime/${id}/characters`,
      undefined,
      { signal },
    );
  },

  getAnimeRecommendations(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListRecommendationCollection>>(
      `/anime/${id}/recommendations`,
      undefined,
      { signal },
    );
  },

  getAnimeRelations(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListMediaForSeasons>>(
      `/anime/${id}/relations`,
      undefined,
      { signal },
    );
  },

  getAnimeProductionStaff(id: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListProductionStaffCollection>>(
      `/anime/${id}/staff-credits`,
      undefined,
      { signal },
    );
  },

  getAnimeThemes(malId: number, signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<AniListAnimeThemes>>(
      `/anime/${malId}/themes`,
      undefined,
      { signal },
    );
  },

  getAnimeTags(signal?: AbortSignal) {
    return requestWithRateLimit<
      ApiResponse<Array<{ name: string; category?: string | null }>>
    >("/tags/anime", undefined, { signal });
  },

  getAnimeGenres(signal?: AbortSignal) {
    return requestWithRateLimit<ApiResponse<string[]>>(
      "/genres/anime",
      undefined,
      { signal },
    );
  },

  exploreAnime(
    params: Record<string, string | number | string[] | undefined>,
    signal?: AbortSignal,
  ) {
    return requestWithRateLimit<
      ApiResponse<AniListMedia[]> & {
        pagination: {
          currentPage: number;
          hasNextPage: boolean;
          lastPage: number;
          total: number;
        };
      }
    >("/explore", params, { signal });
  },
};
