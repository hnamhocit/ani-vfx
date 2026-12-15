import type { AniListMedia } from "@/types/anilist";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const IS_TEST = process.env.NODE_ENV === "test";

const FRESH_TTL_MS = 5 * 60 * 1000;
const STALE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 400;
const MAX_CONCURRENT = 6;
const MAX_RETRIES = 2;

export class AniListApiError extends Error {
  status: number;
  retryAfter?: number;

  constructor(status: number, message?: string, retryAfter?: number) {
    super(message ?? `AniList request failed (${status})`);
    this.name = "AniListApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export const MEDIA_CARD_FIELDS = `
  id
  idMal
  title { romaji english native }
  coverImage { extraLarge large color }
  bannerImage
  trailer { id site thumbnail }
  format
  source
  episodes
  duration
  status
  averageScore
  meanScore
  popularity
  favourites
  description(asHtml: false)
  seasonYear
  season
  isAdult
  nextAiringEpisode { episode airingAt }
  startDate { year month day }
  endDate { year month day }
  genres
  studios(isMain: true) { nodes { id name } }
  rankings { rank type allTime context }
`;

export const RELATION_NODE_FIELDS = `
  id
  title { romaji english native }
  type
  coverImage { medium large }
  format
  episodes
  status
  seasonYear
  startDate { year month day }
`;

interface CacheEntry<T> {
  data: T | null;
  freshUntil: number;
  staleUntil: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let activeRequests = 0;
const waiters: Array<() => void> = [];
let rateLimitedUntil = 0;
let lastRemaining: number | null = null;

export function clearAniListCache() {
  responseCache.clear();
  inFlightRequests.clear();
  rateLimitedUntil = 0;
  lastRemaining = null;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
    .join(",")}}`;
}

function pruneCache(now: number) {
  for (const [key, entry] of responseCache) {
    if (entry.staleUntil <= now) responseCache.delete(key);
  }
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest === undefined) break;
    responseCache.delete(oldest);
  }
}

async function acquireSlot(signal?: AbortSignal) {
  if (activeRequests < MAX_CONCURRENT) {
    activeRequests++;
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      const idx = waiters.indexOf(wake);
      if (idx >= 0) waiters.splice(idx, 1);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    const wake = () => {
      signal?.removeEventListener("abort", onAbort);
      activeRequests++;
      resolve();
    };
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
    waiters.push(wake);
  });
}

function releaseSlot() {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waiters.shift();
  if (next) next();
}

function sleep(ms: number, signal?: AbortSignal) {
  if (ms <= 0) return Promise.resolve();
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

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  const dateMs = Date.parse(header);
  if (Number.isFinite(dateMs)) {
    const diffSec = Math.ceil((dateMs - Date.now()) / 1000);
    return diffSec > 0 ? diffSec : undefined;
  }
  return undefined;
}

function isGraphQLNotFound(errors: unknown): boolean {
  if (!Array.isArray(errors) || errors.length === 0) return false;
  return errors.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const err = entry as { status?: unknown; message?: unknown };
    return (
      err.status === 404 ||
      (typeof err.message === "string" && /not found/i.test(err.message))
    );
  });
}

async function executeAniListFetch<T>(
  query: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
  staleFallback?: CacheEntry<unknown>,
): Promise<T | null> {
  const now = performance.now();
  if (!IS_TEST && rateLimitedUntil > now) {
    const waitMs = rateLimitedUntil - now;
    if (staleFallback) return staleFallback.data as T | null;
    if (waitMs > 3000) {
      throw new AniListApiError(
        429,
        "AniList rate limit reached",
        Math.ceil(waitMs / 1000),
      );
    }
    await sleep(waitMs, signal);
  }

  let lastError: AniListApiError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    await acquireSlot(signal);
    try {
      if (!IS_TEST && lastRemaining !== null && lastRemaining < 10) {
        await sleep(180, signal);
      }

      const fetchSignal = signal
        ? AbortSignal.any([signal, AbortSignal.timeout(7000)])
        : AbortSignal.timeout(7000);

      const res = await fetch(ANILIST_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ query, variables }),
        cache: "force-cache",
        next: { revalidate: 300 },
        signal: fetchSignal,
      });

      const remainingHeader = res.headers?.get?.("x-ratelimit-remaining");
      if (remainingHeader != null) {
        const parsed = Number(remainingHeader);
        if (Number.isFinite(parsed)) lastRemaining = parsed;
      }

      if (res.status === 404) {
        return null;
      }

      if (res.status === 429) {
        const retryAfter = parseRetryAfter(res.headers?.get?.("retry-after"));
        const retryMs = (retryAfter ?? 2) * 1000;
        if (!IS_TEST) {
          rateLimitedUntil = Math.max(
            rateLimitedUntil,
            performance.now() + retryMs,
          );
        }
        lastError = new AniListApiError(
          429,
          "AniList rate limit reached",
          retryAfter ?? 15,
        );
        if (staleFallback) return staleFallback.data as T | null;
        if (attempt < MAX_RETRIES && retryMs <= 2500) {
          await sleep(retryMs, signal);
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        lastError = new AniListApiError(
          res.status >= 500 ? 502 : res.status,
          `AniList upstream error (${res.status})`,
        );
        if (staleFallback) return staleFallback.data as T | null;
        if (attempt < MAX_RETRIES && res.status >= 500) {
          await sleep(350 * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      }

      const json: { data?: T | null; errors?: unknown } = await res.json();
      if (json.errors && !json.data) {
        if (isGraphQLNotFound(json.errors)) return null;
        throw new AniListApiError(502, "AniList GraphQL returned errors");
      }
      return json.data ?? null;
    } catch (err) {
      if (err instanceof AniListApiError) {
        if (staleFallback && err.status !== 400) {
          return staleFallback.data as T | null;
        }
        throw err;
      }
      if (signal?.aborted) throw err;
      lastError = new AniListApiError(
        502,
        err instanceof Error ? err.message : "AniList network error",
      );
      if (staleFallback) return staleFallback.data as T | null;
      if (attempt < MAX_RETRIES) {
        await sleep(300 * (attempt + 1), signal);
        continue;
      }
      throw lastError;
    } finally {
      releaseSlot();
    }
  }

  if (staleFallback) return staleFallback.data as T | null;
  throw lastError ?? new AniListApiError(502, "AniList request failed");
}

export async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T | null> {
  if (typeof window !== "undefined") {
    throw new Error("queryAniList must only be called on the server");
  }

  if (IS_TEST) {
    return executeAniListFetch<T>(query, variables, signal);
  }

  const cacheKey = `${query.replace(/\s+/g, " ").trim()}|${stableStringify(variables)}`;
  const now = performance.now();
  const cached = responseCache.get(cacheKey);

  if (cached && now < cached.freshUntil) {
    responseCache.delete(cacheKey);
    responseCache.set(cacheKey, cached);
    return cached.data as T | null;
  }

  const staleFallback = cached && now < cached.staleUntil ? cached : undefined;

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing as Promise<T | null>;
  }

  const promise = executeAniListFetch<T>(
    query,
    variables,
    signal,
    staleFallback,
  )
    .then((result) => {
      const savedAt = performance.now();
      responseCache.set(cacheKey, {
        data: result,
        freshUntil: savedAt + FRESH_TTL_MS,
        staleUntil: savedAt + STALE_TTL_MS,
      });
      pruneCache(savedAt);
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

export async function fetchMediaById(
  id: number,
  extraFields = "",
): Promise<AniListMedia | null> {
  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${MEDIA_CARD_FIELDS}
        ${extraFields}
      }
    }
  `;
  const data = await queryAniList<{ Media: AniListMedia | null }>(query, {
    id,
  });
  return data?.Media ?? null;
}
