import { type NextRequest, NextResponse } from "next/server";
import { AniListApiError, queryAniList } from "./graphql";
import {
  getAnimeBundle,
  getAnimeThemes,
  getCharacters,
  getFull,
  getProductionStaff,
  getRecommendations,
  getVideos,
} from "./media-details";
import { getEpisodes } from "./media-episodes";
import { getAnimeTags, getExploreAnime } from "./media-explore";
import { handleMediaList } from "./media-list";
import { getRelations } from "./media-relations";
import { getStaff } from "./media-staff";

const MAX_INT32 = 2_147_483_647;

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0 || num > MAX_INT32) return null;
  return num;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  const searchParams = req.nextUrl.searchParams;

  try {
    if (targetPath === "genres/anime") {
      const data = await queryAniList<{ GenreCollection: string[] }>(
        `query { GenreCollection }`,
      );
      if (!data?.GenreCollection) {
        return NextResponse.json(
          { error: "AniList genres unavailable" },
          { status: 502 },
        );
      }
      const genres = data.GenreCollection.filter((g) => g !== "Hentai");
      return NextResponse.json(
        { data: genres },
        {
          headers: {
            "Cache-Control":
              "public, s-maxage=86400, stale-while-revalidate=86400",
          },
        },
      );
    }

    if (targetPath === "tags/anime") return await getAnimeTags();
    if (targetPath === "explore") return await getExploreAnime(searchParams);

    if (["anime", "top/anime", "seasons/now"].includes(targetPath)) {
      return await handleMediaList(targetPath, searchParams);
    }

    const bundleMatch = targetPath.match(/^anime\/(\d+)\/bundle$/);
    if (bundleMatch) {
      const id = parseId(bundleMatch[1]);
      if (!id) {
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      }
      const view = searchParams.get("view") === "watch" ? "watch" : "detail";
      return await getAnimeBundle(id, view);
    }

    const fullMatch = targetPath.match(/^anime\/(\d+)\/full$/);
    if (fullMatch) {
      const id = parseId(fullMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getFull(id);
    }

    const videosMatch = targetPath.match(/^anime\/(\d+)\/videos$/);
    if (videosMatch) {
      const id = parseId(videosMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getVideos(id);
    }

    const epMatch = targetPath.match(/^anime\/(\d+)\/episodes$/);
    if (epMatch) {
      const id = parseId(epMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getEpisodes(id);
    }

    const charMatch = targetPath.match(/^anime\/(\d+)\/characters$/);
    if (charMatch) {
      const id = parseId(charMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getCharacters(id);
    }

    const recMatch = targetPath.match(/^anime\/(\d+)\/recommendations$/);
    if (recMatch) {
      const id = parseId(recMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getRecommendations(id);
    }

    const staffCreditsMatch = targetPath.match(/^anime\/(\d+)\/staff-credits$/);
    if (staffCreditsMatch) {
      const id = parseId(staffCreditsMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getProductionStaff(id);
    }

    const themesMatch = targetPath.match(/^anime\/(\d+)\/themes$/);
    if (themesMatch) {
      const id = parseId(themesMatch[1]);
      if (!id)
        return NextResponse.json({ error: "Invalid MAL id" }, { status: 400 });
      return await getAnimeThemes(id);
    }

    const relMatch = targetPath.match(/^anime\/(\d+)\/relations$/);
    if (relMatch) {
      const id = parseId(relMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid anime id" },
          { status: 400 },
        );
      return await getRelations(id);
    }

    const staffMatch = targetPath.match(/^staff\/(\d+)$/);
    if (staffMatch) {
      const id = parseId(staffMatch[1]);
      if (!id)
        return NextResponse.json(
          { error: "Invalid staff id" },
          { status: 400 },
        );
      return await getStaff(id);
    }

    return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (err) {
    if (err instanceof AniListApiError) {
      const headers: Record<string, string> = {};
      if (err.status === 429 && err.retryAfter) {
        headers["Retry-After"] = String(err.retryAfter);
      }
      return NextResponse.json(
        { error: err.message },
        { status: err.status === 429 ? 429 : 502, headers },
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "AniList upstream error",
      },
      { status: 502 },
    );
  }
}
