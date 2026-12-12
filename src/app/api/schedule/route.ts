import { NextResponse } from "next/server";
import { queryAniList } from "@/services/anilist-graphql";

interface ScheduleEntry {
  id: number;
  airingAt: number;
  episode: number;
  media: {
    id: number;
    title: { english?: string | null; romaji?: string | null };
    coverImage?: { medium?: string | null } | null;
    format?: string | null;
    seasonYear?: number | null;
  };
}

interface ScheduleResponse {
  Page?: { airingSchedules?: ScheduleEntry[] | null };
}

export async function GET() {
  const now = Math.floor(Date.now() / 1000);
  const query = `
    query ($page: Int, $from: Int, $to: Int) {
      Page(page: $page, perPage: 50) {
        airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, notYetAired: true, sort: TIME) {
          id airingAt episode
          media {
            id title { english romaji }
            coverImage { medium }
            format seasonYear
          }
        }
      }
    }
  `;

  try {
    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        queryAniList<ScheduleResponse>(query, {
          page,
          from: now - 60,
          to: now + 7 * 24 * 60 * 60,
        }),
      ),
    );
    const entries = pages.flatMap((page) => page?.Page?.airingSchedules ?? []);
    const unique = [
      ...new Map(entries.map((entry) => [entry.id, entry])).values(),
    ];
    return NextResponse.json({ data: unique, fetchedAt: now });
  } catch {
    return NextResponse.json(
      { error: "Airing schedule is unavailable" },
      { status: 502 },
    );
  }
}
