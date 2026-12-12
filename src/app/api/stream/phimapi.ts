import type { StreamServer } from "@/types/stream";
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
  movieName: string;
  originName: string;
  year: number;
  type: string;
  episodeTotal: number;
  episodes: PhimServer[];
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

async function fetchPhimDetail(
  slug: string,
  signal: AbortSignal,
): Promise<PhimDetail | null> {
  try {
    const res = await fetch(`https://phimapi.com/phim/${slug}`, {
      next: { revalidate: 1800 },
      signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.episodes) return null;

    const totalStr = String(data.movie?.episode_total || "");
    const parsedTotal =
      Number(totalStr.match(/^\s*(?:\d+\s*\/\s*)?(\d+)/)?.[1]) || 0;

    return {
      movieName: data.movie?.name || slug,
      originName: data.movie?.origin_name || "",
      year: Number(data.movie?.year) || 0,
      type: data.movie?.type || "",
      episodeTotal: parsedTotal,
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
          /^(full|hoàn tất)$/i.test(item.name.trim()),
        )
      : undefined);
  return entry ? { entry, priority: 2 } : null;
}

export async function getPhimApiStreams(
  candidates: string[],
  targetEp: number,
  meta: AnimeMeta,
  split: SplitRelease | null,
  requestSignal?: AbortSignal,
): Promise<{ animeName: string; servers: StreamServer[] } | null> {
  const deadline = AbortSignal.timeout(15_000);
  const signal = requestSignal
    ? AbortSignal.any([requestSignal, deadline])
    : deadline;
  const searchedSlugs = new Set<string>();
  const matchedCandidates: Array<{
    score: number;
    animeName: string;
    servers: StreamServer[];
  }> = [];

  for (const title of candidates) {
    if (signal.aborted) break;
    try {
      const searchUrl = `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(title)}&limit=10`;
      const res = await fetch(searchUrl, {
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
        fetchPhimDetail(item.slug, signal),
      );

      for (const detail of details) {
        if (!detail) continue;

        const servers: StreamServer[] = [];
        let score = 0;

        for (const server of detail.episodes) {
          const resolved = resolveProviderEpisode(
            server,
            detail,
            meta,
            split,
            targetEp,
          );
          if (
            !resolved ||
            (!resolved.entry.link_embed && !resolved.entry.link_m3u8)
          )
            continue;
          const matched = resolved.entry;
          score = Math.max(score, resolved.priority);

          const isVietsub =
            server.server_name.toLowerCase().includes("vietsub") ||
            !server.server_name.toLowerCase().includes("lồng tiếng");

          servers.push({
            id: `phimapi-${server.server_name}-${matched.slug}`,
            serverName:
              server.server_name || (isVietsub ? "Vietsub" : "Lồng Tiếng"),
            type: "iframe",
            embedUrl: matched.link_embed,
            m3u8Url: matched.link_m3u8,
            quality: "Full HD",
            provider: "phimapi",
          });
        }

        if (servers.length > 0) {
          matchedCandidates.push({
            score,
            animeName: detail.movieName,
            servers,
          });
        }
      }

      if (matchedCandidates.some((c) => c.score === 2)) {
        break;
      }
    } catch (error) {
      console.warn("[stream.phimapi] Search failed", {
        id: meta.id,
        error: error instanceof Error ? error.name : "Unknown error",
      });
    }
  }

  if (matchedCandidates.length === 0) {
    console.warn("[stream.phimapi] No verified source", {
      id: meta.id,
      episode: targetEp,
      candidates: searchedSlugs.size,
    });
    return null;
  }

  matchedCandidates.sort((a, b) => b.score - a.score);
  return {
    animeName: matchedCandidates[0].animeName,
    servers: matchedCandidates[0].servers,
  };
}
