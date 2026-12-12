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
  timeout: 10000,
});

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MIN_REQUEST_SPACING_MS = 60;
let lastRequestTime = 0;

interface QueueItem<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

const queue: QueueItem<unknown>[] = [];
let isQueueRunning = false;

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

async function processQueue() {
  if (isQueueRunning) return;
  isQueueRunning = true;
  while (queue.length > 0) {
    const item = queue.shift();
    if (!item) break;
    const now = Date.now();
    const elapsed = now - lastRequestTime;
    if (elapsed < MIN_REQUEST_SPACING_MS) {
      await new Promise((r) => setTimeout(r, MIN_REQUEST_SPACING_MS - elapsed));
    }
    lastRequestTime = Date.now();
    try {
      item.resolve(await item.execute());
    } catch (err) {
      item.reject(err);
    }
  }
  isQueueRunning = false;
}

function enqueueRequest<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push({
      execute: task as () => Promise<unknown>,
      resolve: (value) => resolve(value as T),
      reject,
    });
    processQueue();
  });
}

function getCacheKey(url: string, params?: Record<string, unknown>): string {
  if (!params) return url;
  const q = Object.keys(params)
    .sort()
    .map((k) => `${k}=${encodeURIComponent(String(params[k]))}`)
    .join("&");
  return `${url}?${q}`;
}

async function requestWithRateLimit<T>(
  url: string,
  params?: Record<string, unknown>,
  retries = 1,
): Promise<T> {
  const mergedParams = { sfw: true, ...params };
  const cacheKey = getCacheKey(url, mergedParams);

  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    cache.delete(cacheKey);
    cache.set(cacheKey, cached);
    return cached.data as T;
  }
  if (cached) cache.delete(cacheKey);

  const existing = inFlightRequests.get(cacheKey);
  if (existing) return existing as Promise<T>;

  const promise = enqueueRequest(async () => {
    let attempt = 0;
    while (attempt <= retries) {
      try {
        const res = await anilistClient.get<T>(url, { params: mergedParams });
        cache.set(cacheKey, {
          data: res.data,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        pruneCache(Date.now());
        return res.data;
      } catch (error) {
        const axErr = error as AxiosError;
        if (axErr.response?.status === 429 && attempt < retries) {
          attempt++;
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        throw error;
      }
    }
    throw new Error(`Failed: ${url}`);
  }).finally(() => inFlightRequests.delete(cacheKey));

  inFlightRequests.set(cacheKey, promise);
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

export const anilistApi = {
  getTopAnime(params?: {
    filter?: string;
    type?: string;
    page?: number;
    limit?: number;
  }) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>(
      "/top/anime",
      params,
    );
  },

  getSeasonNow(page?: number) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>("/seasons/now", {
      page,
    });
  },

  searchAnime(params: {
    q?: string;
    genres?: string;
    type?: string;
    order_by?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    return requestWithRateLimit<ApiResponse<AniListMedia[]>>("/anime", params);
  },

  getAnimeFull(id: number) {
    return requestWithRateLimit<ApiResponse<AniListMedia>>(`/anime/${id}/full`);
  },

  getAnimeEpisodes(id: number) {
    return requestWithRateLimit<ApiResponse<AnimeEpisodeItem[]>>(
      `/anime/${id}/episodes`,
    );
  },

  getAnimeCharacters(id: number) {
    return requestWithRateLimit<ApiResponse<AniListCharacterCollection>>(
      `/anime/${id}/characters`,
    );
  },

  getAnimeRecommendations(id: number) {
    return requestWithRateLimit<ApiResponse<AniListRecommendationCollection>>(
      `/anime/${id}/recommendations`,
    );
  },

  getAnimeRelations(id: number) {
    return requestWithRateLimit<ApiResponse<AniListMediaForSeasons>>(
      `/anime/${id}/relations`,
    );
  },

  getAnimeProductionStaff(id: number) {
    return requestWithRateLimit<ApiResponse<AniListProductionStaffCollection>>(
      `/anime/${id}/staff-credits`,
    );
  },

  getAnimeThemes(id: number) {
    return requestWithRateLimit<ApiResponse<AniListAnimeThemes>>(
      `/anime/${id}/themes`,
    );
  },

  getAnimeTags() {
    return requestWithRateLimit<
      ApiResponse<Array<{ name: string; category?: string | null }>>
    >("/tags/anime");
  },

  getAnimeGenres() {
    return requestWithRateLimit<ApiResponse<string[]>>("/genres/anime");
  },

  exploreAnime(params: Record<string, string | number | string[] | undefined>) {
    return requestWithRateLimit<
      ApiResponse<AniListMedia[]> & {
        pagination: {
          currentPage: number;
          hasNextPage: boolean;
          lastPage: number;
          total: number;
        };
      }
    >("/explore", params);
  },
};
