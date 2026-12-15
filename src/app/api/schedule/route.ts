import { NextResponse } from "next/server";
import { AniListApiError, queryAniList } from "@/services/anilist-graphql";

interface ScheduleEntry {
  id: number;
  airingAt: number;
  episode: number;
  media: {
    id: number;
    isAdult?: boolean | null;
    title: { english?: string | null; romaji?: string | null };
    coverImage?: { medium?: string | null } | null;
    format?: string | null;
    seasonYear?: number | null;
  };
}

interface ScheduleResponse {
  Page?: {
    pageInfo?: { hasNextPage?: boolean | null } | null;
    airingSchedules?: ScheduleEntry[] | null;
  };
}

const BUCKET_SECONDS = 900; // 15-minute buckets so AniList & CDN caching actually hits
const MAX_PAGES = 6;

const SCHEDULE_QUERY = `
  query ($page: Int, $from: Int, $to: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
      airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
        id airingAt episode
        media {
          id isAdult title { english romaji }
          coverImage { medium }
          format seasonYear
        }
      }
    }
  }
`;

export async function GET() {
  const now = Math.floor(Date.now() / 1000);
  const bucketStart = Math.floor(now / BUCKET_SECONDS) * BUCKET_SECONDS;
  // Include episodes aired in the last 3 hours so users can click "Watch now" for just-aired episodes
  const from = bucketStart - 3 * 3600;
  const to = bucketStart + 7 * 24 * 60 * 60;

  try {
    const entries: ScheduleEntry[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await queryAniList<ScheduleResponse>(SCHEDULE_QUERY, {
        page,
        from,
        to,
      });
      const batch = result?.Page?.airingSchedules ?? [];
      entries.push(...batch);
      if (!result?.Page?.pageInfo?.hasNextPage) break;
    }

    const filtered = entries.filter(
      (entry) => entry.media && !entry.media.isAdult,
    );
    const unique = [
      ...new Map(filtered.map((entry) => [entry.id, entry])).values(),
    ];

    return NextResponse.json(
      { data: unique, fetchedAt: now },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (err) {
    if (err instanceof AniListApiError && err.status === 429) {
      return NextResponse.json(
        { error: "Airing schedule is temporarily rate limited" },
        {
          status: 429,
          headers: err.retryAfter
            ? { "Retry-After": String(err.retryAfter) }
            : undefined,
        },
      );
    }
    return NextResponse.json(
      { error: "Airing schedule is unavailable" },
      { status: 502 },
    );
  }
}
