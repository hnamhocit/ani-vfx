import { NextResponse } from "next/server";
import type { AniListMedia } from "@/types/anilist";
import { MEDIA_CARD_FIELDS, queryAniList } from "./graphql";

const VALID_FORMATS = new Set([
  "TV",
  "TV_SHORT",
  "MOVIE",
  "SPECIAL",
  "OVA",
  "ONA",
  "MUSIC",
]);

function safePositiveInt(raw: string | null, fallback: number, max: number) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(max, Math.floor(num));
}

export async function handleMediaList(
  targetPath: string,
  searchParams: URLSearchParams,
) {
  const q = searchParams.get("q")?.trim() || undefined;
  const filter = searchParams.get("filter");
  const typeParam = searchParams.get("type")?.toUpperCase();
  const genreParam = searchParams.get("genres")?.trim() || undefined;
  const orderBy = searchParams.get("order_by");
  const sortOrder = searchParams.get("sort");
  const page = safePositiveInt(searchParams.get("page"), 1, 200);
  const perPage = safePositiveInt(searchParams.get("limit"), 24, 50);

  let sort: string[] = ["POPULARITY_DESC"];
  let status: string | undefined;
  let formatIn: string[] | undefined;
  let genreIn: string[] | undefined;

  if (targetPath === "seasons/now" || filter === "airing") {
    status = "RELEASING";
    sort = ["TRENDING_DESC", "POPULARITY_DESC"];
  } else if (filter === "upcoming") {
    status = "NOT_YET_RELEASED";
    sort = ["POPULARITY_DESC"];
  } else if (filter === "favorite") {
    sort = ["FAVOURITES_DESC"];
  } else if (filter === "bypopularity") {
    sort = ["POPULARITY_DESC"];
  } else if (targetPath === "top/anime") {
    sort = ["SCORE_DESC"];
  } else if (orderBy === "score") {
    sort = [sortOrder === "asc" ? "SCORE" : "SCORE_DESC"];
  } else if (orderBy === "members" || orderBy === "popularity") {
    sort = ["POPULARITY_DESC"];
  } else if (q) {
    sort = ["SEARCH_MATCH"];
  }

  if (typeParam === "TV") {
    formatIn = ["TV", "TV_SHORT"];
  } else if (typeParam && VALID_FORMATS.has(typeParam)) {
    formatIn = [typeParam];
  }

  if (genreParam) {
    genreIn = [genreParam];
  }

  const query = `
    query (
      $page: Int,
      $perPage: Int,
      $search: String,
      $status: MediaStatus,
      $formatIn: [MediaFormat],
      $genreIn: [String],
      $sort: [MediaSort]
    ) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { lastPage hasNextPage currentPage total }
        media(
          type: ANIME,
          isAdult: false,
          search: $search,
          status: $status,
          format_in: $formatIn,
          genre_in: $genreIn,
          sort: $sort
        ) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page: {
      pageInfo: {
        lastPage: number;
        hasNextPage: boolean;
        currentPage: number;
        total: number;
      };
      media: AniListMedia[];
    };
  }>(query, { page, perPage, search: q, status, formatIn, genreIn, sort });

  if (!data?.Page) {
    return NextResponse.json(
      { error: "AniList query failed" },
      { status: 502 },
    );
  }

  return NextResponse.json(
    {
      data: data.Page.media,
      pagination: {
        last_visible_page: data.Page.pageInfo.lastPage || 1,
        has_next_page: Boolean(data.Page.pageInfo.hasNextPage),
        current_page: data.Page.pageInfo.currentPage || page,
        items: {
          count: data.Page.media.length,
          total: data.Page.pageInfo.total || data.Page.media.length,
          per_page: perPage,
        },
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
