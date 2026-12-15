import { type NextRequest, NextResponse } from "next/server";
import { AniListApiError, queryAniList } from "@/services/anilist-graphql";

interface InsightMedia {
  id: number;
  genres?: string[] | null;
  studios?: { nodes?: Array<{ name: string }> | null } | null;
  characters?: {
    edges?: Array<{
      voiceActors?: Array<{ name?: { full?: string | null } | null }> | null;
    }> | null;
  } | null;
}

const INSIGHTS_QUERY = `
  query ($ids: [Int]) {
    Page(page: 1, perPage: 50) {
      media(id_in: $ids, type: ANIME) {
        id genres studios(isMain: true) { nodes { name } }
        characters(sort: [ROLE, RELEVANCE], perPage: 10) {
          edges { voiceActors(language: JAPANESE) { name { full } } }
        }
      }
    }
  }
`;

export async function GET(request: NextRequest) {
  const ids = [
    ...new Set(
      (request.nextUrl.searchParams.get("ids") ?? "")
        .split(",")
        .map(Number)
        .filter((id) => Number.isSafeInteger(id) && id > 0),
    ),
  ]
    .sort((a, b) => a - b)
    .slice(0, 200);
  if (!ids.length) return NextResponse.json({ data: [] });

  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += 50) {
    chunks.push(ids.slice(i, i + 50));
  }

  try {
    const results = await Promise.all(
      chunks.map((chunk) =>
        queryAniList<{ Page?: { media?: InsightMedia[] | null } }>(
          INSIGHTS_QUERY,
          { ids: chunk },
        ),
      ),
    );
    const media = results.flatMap((res) => res?.Page?.media ?? []);
    return NextResponse.json(
      { data: media },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (err) {
    if (err instanceof AniListApiError && err.status === 429) {
      return NextResponse.json(
        { error: "Library insights are temporarily rate limited" },
        {
          status: 429,
          headers: err.retryAfter
            ? { "Retry-After": String(err.retryAfter) }
            : undefined,
        },
      );
    }
    return NextResponse.json(
      { error: "Library insights are unavailable" },
      { status: 502 },
    );
  }
}
