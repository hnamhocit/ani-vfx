import type { StreamProvider, StreamServer } from "@/types/stream";
import type { AnimeMeta } from "./anime-metadata";
import {
  completeRangeStart,
  localEpisode,
  numberedEpisodes,
} from "./provider-episodes";
import {
  matchesTitle,
  providerAliases,
  releaseTitles,
} from "./release-identity";
import type { SplitRelease } from "./split-release";

const IS_TEST = process.env.NODE_ENV === "test";

interface PhimEpisodeData {
  name: string;
  slug: string;
  link_embed: string;
  link_m3u8: string;
}

interface PhimServer {
  server_name: string;
  server_data: PhimEpisodeData[];
}

interface PhimDetail {
  slug: string;
  movieName: string;
  originName: string;
  year: number;
  type: string;
  episodeTotal: number;
  episodes: PhimServer[];
}

interface VnProviderConfig {
  id: Extract<StreamProvider, "phimapi" | "ophim">;
  baseUrl: string;
  labelPrefix?: string;
}

const PHIMAPI_CONFIG: VnProviderConfig = {
  id: "phimapi",
  baseUrl: "https://phimapi.com",
};

const OPHIM_CONFIG: VnProviderConfig = {
  id: "ophim",
  baseUrl: "https://ophim1.com",
  labelPrefix: "OPhim",
};

// Short in-memory slug cache so switching episodes on the same anime skips searching
const matchedSlugCache = new Map<
  string,
  { slugs: string[]; expiresAt: number }
>();
const SLUG_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_SLUG_CACHE = 300;

function parseEpisodeTotal(raw: unknown): number {
  const str = String(raw ?? "").trim();
  if (!str) return 0;
  // Matches "12/12", "Hoàn tất (12/12)", "Tập 12", "12 Tập", "12"
  const fractionMatch = str.match(/\d+\s*\/\s*(\d+)/);
  if (fractionMatch) return Number(fractionMatch[1]) || 0;
  const numMatch = str.match(/(\d+)/);
  return numMatch ? Number(numMatch[1]) || 0 : 0;
}

function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function isPureCjk(value: string): boolean {
  return !/[a-zA-Z0-9]/.test(value);
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

async function fetchCatalogDetail(
  config: VnProviderConfig,
  slug: string,
  revalidateSeconds: number,
  signal: AbortSignal,
): Promise<PhimDetail | null> {
  try {
    const res = await fetch(`${config.baseUrl}/phim/${slug}`, {
      next: { revalidate: revalidateSeconds },
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data.episodes)) return null;

    return {
      slug,
      movieName: data.movie?.name || slug,
      originName: data.movie?.origin_name || "",
      year: Number(data.movie?.year) || 0,
      type: data.movie?.type || "",
      episodeTotal: parseEpisodeTotal(data.movie?.episode_total),
      episodes: data.episodes,
    };
  } catch {
    return null;
  }
}

function resolveProviderEpisode(
  server: PhimServer,
  detail: PhimDetail,
  meta: AnimeMeta,
  split: SplitRelease | null,
  episode: number,
) {
  const titles = [detail.originName, detail.movieName];
  const index = numberedEpisodes(server.server_data, (entry) => entry.name);
  if (
    split?.year &&
    detail.year === split.year &&
    split.totals.includes(detail.episodeTotal) &&
    matchesTitle(titles, split.titles)
  ) {
    const first = completeRangeStart(index, detail.episodeTotal);
    if (first !== null && (!meta.episodes || episode <= meta.episodes)) {
      const entry = index.get(first + split.offset + episode - 1);
      if (entry) return { entry, priority: 1 };
    }
    return null;
  }

  const exactTitle = matchesTitle(titles, releaseTitles(meta));
  const verifiedAlias =
    meta.seasonYear === detail.year &&
    Boolean(meta.episodes) &&
    detail.episodeTotal === meta.episodes &&
    completeRangeStart(index, detail.episodeTotal) !== null &&
    matchesTitle(titles, providerAliases(meta));
  if (!exactTitle && !verifiedAlias) return null;
  if (
    meta.seasonYear &&
    detail.year &&
    Math.abs(meta.seasonYear - detail.year) > 1
  )
    return null;
  const count = meta.episodes;
  if (count && (detail.episodeTotal > count || index.size > count)) return null;
  const entry =
    localEpisode(index, episode, count) ??
    (episode === 1 &&
    index.size === 0 &&
    (count === 1 || meta.format === "MOVIE")
      ? server.server_data.find((item) =>
          /^(?:full(?:\s+(?:hd|vietsub|thuyết minh|lồng tiếng))?|hoàn tất|hd|1080p|720p)$/i.test(
            item.name.trim(),
          ),
        )
      : undefined);
  return entry ? { entry, priority: 2 } : null;
}

function collectServersFromDetails(
  config: VnProviderConfig,
  details: Array<PhimDetail | null>,
  meta: AnimeMeta,
  split: SplitRelease | null,
  targetEp: number,
) {
  const matchedCandidates: Array<{
    score: number;
    slug: string;
    animeName: string;
    servers: StreamServer[];
  }> = [];

  for (const detail of details) {
    if (!detail) continue;

    const servers: StreamServer[] = [];
    let score = 0;

    for (let serverIdx = 0; serverIdx < detail.episodes.length; serverIdx++) {
      const server = detail.episodes[serverIdx];
      const resolved = resolveProviderEpisode(
        server,
        detail,
        meta,
        split,
        targetEp,
      );
      if (!resolved) continue;
      const matched = resolved.entry;
      const m3u8Url = isSafeHttpUrl(matched.link_m3u8)
        ? matched.link_m3u8.trim()
        : undefined;
      const embedUrl = isSafeHttpUrl(matched.link_embed)
        ? matched.link_embed.trim()
        : "";
      if (!m3u8Url && !embedUrl) continue;

      score = Math.max(score, resolved.priority);

      const rawName = server.server_name?.trim() || "Vietsub";
      const displayName = config.labelPrefix
        ? `${config.labelPrefix} · ${rawName}`
        : rawName;

      servers.push({
        id: `${config.id}-${detail.slug}-${serverIdx}-${matched.slug}`,
        serverName: displayName,
        type: m3u8Url ? "m3u8" : "iframe",
        embedUrl,
        m3u8Url,
        quality: "Full HD",
        provider: config.id,
      });
    }

    if (servers.length > 0) {
      matchedCandidates.push({
        score,
        slug: detail.slug,
        animeName: detail.movieName,
        servers,
      });
    }
  }

  return matchedCandidates;
}

async function queryVnProvider(
  config: VnProviderConfig,
  candidates: string[],
  targetEp: number,
  meta: AnimeMeta,
  split: SplitRelease | null,
  requestSignal?: AbortSignal,
): Promise<{ animeName: string; servers: StreamServer[] } | null> {
  const deadline = AbortSignal.timeout(14_000);
  const signal = requestSignal
    ? AbortSignal.any([requestSignal, deadline])
    : deadline;

  const revalidateSeconds = meta.status === "FINISHED" ? 1800 : 180;
  const cacheKey = meta.id ? `${config.id}:${meta.id}` : null;

  // Fast path: reuse verified slugs for this anime when switching episodes
  if (!IS_TEST && cacheKey) {
    const cached = matchedSlugCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt && cached.slugs.length > 0) {
      const details = await mapWithConcurrency(cached.slugs, 3, (slug) =>
        fetchCatalogDetail(config, slug, revalidateSeconds, signal),
      );
      const fastMatches = collectServersFromDetails(
        config,
        details,
        meta,
        split,
        targetEp,
      );
      if (fastMatches.length > 0) {
        return finalizeMatches(fastMatches);
      }
    }
  }

  const searchedSlugs = new Set<string>();
  const matchedCandidates: ReturnType<typeof collectServersFromDetails> = [];

  // Skip pure Japanese/CJK queries on Vietnamese catalogs
  const searchableCandidates = candidates.filter((c) => !isPureCjk(c));
  const queryList =
    searchableCandidates.length > 0 ? searchableCandidates : candidates;

  for (const title of queryList) {
    if (signal.aborted) break;
    try {
      const searchUrl = `${config.baseUrl}/v1/api/tim-kiem?keyword=${encodeURIComponent(title)}&limit=10`;
      const res = await fetch(searchUrl, {
        next: { revalidate: 600 },
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (!res.ok) continue;

      const data: { data?: { items?: Array<{ name: string; slug: string }> } } =
        await res.json();
      const items = (data.data?.items ?? []).filter((item) => {
        if (!item.slug || searchedSlugs.has(item.slug)) return false;
        searchedSlugs.add(item.slug);
        return true;
      });
      const details = await mapWithConcurrency(items, 4, (item) =>
        fetchCatalogDetail(config, item.slug, revalidateSeconds, signal),
      );

      matchedCandidates.push(
        ...collectServersFromDetails(config, details, meta, split, targetEp),
      );

      if (matchedCandidates.some((c) => c.score >= 2)) {
        break;
      }
      if (split && matchedCandidates.some((c) => c.score >= 1)) {
        break;
      }
    } catch (error) {
      console.warn(`[stream.${config.id}] Search failed`, {
        id: meta.id,
        error: error instanceof Error ? error.name : "Unknown error",
      });
    }
  }

  if (matchedCandidates.length === 0) {
    console.warn(`[stream.${config.id}] No verified source`, {
      id: meta.id,
      episode: targetEp,
      candidates: searchedSlugs.size,
    });
    return null;
  }

  const finalized = finalizeMatches(matchedCandidates);

  if (!IS_TEST && cacheKey) {
    const topScore = Math.max(...matchedCandidates.map((c) => c.score));
    const slugs = [
      ...new Set(
        matchedCandidates
          .filter((c) => c.score === topScore)
          .map((c) => c.slug),
      ),
    ];
    matchedSlugCache.set(cacheKey, {
      slugs,
      expiresAt: Date.now() + SLUG_CACHE_TTL_MS,
    });
    if (matchedSlugCache.size > MAX_SLUG_CACHE) {
      const oldest = matchedSlugCache.keys().next().value;
      if (oldest) matchedSlugCache.delete(oldest);
    }
  }

  return finalized;
}

function finalizeMatches(
  matchedCandidates: Array<{
    score: number;
    slug: string;
    animeName: string;
    servers: StreamServer[];
  }>,
): { animeName: string; servers: StreamServer[] } {
  matchedCandidates.sort((a, b) => b.score - a.score);
  const topScore = matchedCandidates[0].score;
  const seenUrls = new Set<string>();
  const servers: StreamServer[] = [];

  // Merge all top-scoring matched slugs (e.g., separate Vietsub & Dub entries on PhimAPI)
  for (const candidate of matchedCandidates) {
    if (candidate.score !== topScore) break;
    for (const server of candidate.servers) {
      const urlKey = server.m3u8Url || server.embedUrl;
      if (seenUrls.has(urlKey)) continue;
      seenUrls.add(urlKey);
      servers.push(server);
    }
  }

  return {
    animeName: matchedCandidates[0].animeName,
    servers,
  };
}

export function getPhimApiStreams(
  candidates: string[],
  targetEp: number,
  meta: AnimeMeta,
  split: SplitRelease | null,
  requestSignal?: AbortSignal,
) {
  return queryVnProvider(
    PHIMAPI_CONFIG,
    candidates,
    targetEp,
    meta,
    split,
    requestSignal,
  );
}

export function getOPhimStreams(
  candidates: string[],
  targetEp: number,
  meta: AnimeMeta,
  split: SplitRelease | null,
  requestSignal?: AbortSignal,
) {
  return queryVnProvider(
    OPHIM_CONFIG,
    candidates,
    targetEp,
    meta,
    split,
    requestSignal,
  );
}
