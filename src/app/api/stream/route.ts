// Stream Source Resolver with AniList metadata scoring to avoid wrong specials/parodies
import { type NextRequest, NextResponse } from "next/server";
import type { StreamResponse, StreamServer } from "@/types/stream";
import { getReleasedEpisodeCount } from "@/utils/anime";
import { type AnimeMeta, fetchAnimeMeta } from "./anime-metadata";
import { getConsumetStreams } from "./consumet";
import { getOPhimStreams, getPhimApiStreams } from "./phimapi";
import { buildSearchCandidates } from "./search-candidates";
import { resolveSplitRelease } from "./split-release";

export async function GET(request: NextRequest) {
  const requestSignal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(25_000),
  ]);
  const { searchParams } = new URL(request.url);

  const anilistIdStr = searchParams.get("anilistId");
  const titleParam = searchParams.get("title") || "";
  const englishTitleParam = searchParams.get("englishTitle") || "";
  const episode = Math.max(
    1,
    parseInt(searchParams.get("episode") || "1", 10) || 1,
  );

  let candidates: string[] = [];
  let meta: AnimeMeta | null = null;

  if (anilistIdStr) {
    const anilistId = parseInt(anilistIdStr, 10);
    if (!Number.isNaN(anilistId)) {
      meta = await fetchAnimeMeta(anilistId, requestSignal).catch(() => null);
      if (meta) {
        candidates = buildSearchCandidates(meta);
      } else if (!titleParam && !englishTitleParam) {
        return NextResponse.json<StreamResponse>({
          success: false,
          episode,
          servers: [],
          message: "Chưa xác minh được thông tin phần phim. Vui lòng thử lại.",
        });
      }
    }
  }

  if (candidates.length === 0) {
    if (!titleParam && !englishTitleParam) {
      return NextResponse.json<StreamResponse>(
        {
          success: false,
          episode,
          servers: [],
          message:
            "Thiếu anilistId hoặc tiêu đề phim để tìm kiếm nguồn stream.",
        },
        { status: 400 },
      );
    }

    meta = {
      romaji: titleParam || null,
      english: englishTitleParam || null,
      native: null,
      episodes: null,
      format: null,
      seasonYear: null,
    };
    candidates = buildSearchCandidates(meta);
  }

  if (!meta) return NextResponse.json({ success: false, episode, servers: [] });

  const episodeLimit = getReleasedEpisodeCount(meta) ?? meta.episodes;
  if (episodeLimit != null && episode > episodeLimit) {
    console.warn("[stream] Episode is outside the selected release", {
      id: meta.id,
      episode,
      episodeLimit,
    });
    return NextResponse.json<StreamResponse>({
      success: false,
      episode,
      servers: [],
      message: `Tập ${episode} không thuộc phần phim này hoặc chưa phát hành.`,
    });
  }

  const split = await resolveSplitRelease(meta, (id) =>
    fetchAnimeMeta(id, requestSignal).catch(() => null),
  );
  const aliases =
    split?.titles
      .filter((title) => /\bseason\s*\d+\s*$/i.test(title))
      .slice(0, 3) ?? [];
  const providerQueries = [...new Set([...candidates, ...aliases])];

  const [phimResult, consumetServers] = await Promise.all([
    getPhimApiStreams(providerQueries, episode, meta, split, requestSignal),
    getConsumetStreams(
      candidates[0] || titleParam || englishTitleParam,
      episode,
      meta,
      requestSignal,
    ),
  ]);

  let ophimResult: { animeName: string; servers: StreamServer[] } | null = null;
  if (!phimResult?.servers.length && !requestSignal.aborted) {
    ophimResult = await getOPhimStreams(
      providerQueries,
      episode,
      meta,
      split,
      requestSignal,
    );
  }

  const allServers: StreamServer[] = [];
  if (phimResult?.servers) allServers.push(...phimResult.servers);
  if (ophimResult?.servers) allServers.push(...ophimResult.servers);
  if (consumetServers.length > 0) allServers.push(...consumetServers);

  const animeName =
    phimResult?.animeName ||
    ophimResult?.animeName ||
    candidates[0] ||
    titleParam;

  if (allServers.length === 0) {
    return NextResponse.json<StreamResponse>({
      success: false,
      animeName,
      episode,
      servers: [],
      message: `Chưa tìm thấy nguồn stream trực tiếp cho Tập ${episode}.`,
    });
  }

  return NextResponse.json<StreamResponse>(
    {
      success: true,
      animeName,
      episode,
      servers: allServers,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=60",
      },
    },
  );
}
