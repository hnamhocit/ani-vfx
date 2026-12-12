import { type NextRequest, NextResponse } from "next/server";
import { queryAniList } from "@/services/anilist-graphql";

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

export async function GET(request: NextRequest) {
  const ids = [
    ...new Set(
      (request.nextUrl.searchParams.get("ids") ?? "")
        .split(",")
        .map(Number)
        .filter((id) => Number.isSafeInteger(id) && id > 0),
    ),
  ].slice(0, 50);
  if (!ids.length) return NextResponse.json({ data: [] });

  const query = `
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
  try {
    const result = await queryAniList<{
      Page?: { media?: InsightMedia[] | null };
    }>(query, { ids });
    return NextResponse.json({ data: result?.Page?.media ?? [] });
  } catch {
    return NextResponse.json(
      { error: "Library insights are unavailable" },
      { status: 502 },
    );
  }
}
