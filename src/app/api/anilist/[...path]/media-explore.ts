import { NextResponse } from "next/server";
import type { AniListMedia } from "@/types/anilist";
import { MEDIA_CARD_FIELDS, queryAniList } from "./graphql";

const FORMATS = new Set(["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA"]);
const STATUSES = new Set([
  "RELEASING",
  "FINISHED",
  "NOT_YET_RELEASED",
  "CANCELLED",
  "HIATUS",
]);
const SEASONS = new Set(["WINTER", "SPRING", "SUMMER", "FALL"]);
const SORTS = new Set([
  "POPULARITY_DESC",
  "SCORE_DESC",
  "TRENDING_DESC",
  "FAVOURITES_DESC",
  "START_DATE_DESC",
]);

function getNames(params: URLSearchParams, key: string, limit: number) {
  return [
    ...new Set(
      [...params.getAll(key), ...params.getAll(`${key}[]`)]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ].slice(0, limit);
}

export async function getExploreAnime(params: URLSearchParams) {
  const rawPage = Number(params.get("page") || 1);
  const page = Number.isFinite(rawPage)
    ? Math.min(100, Math.max(1, Math.floor(rawPage)))
    : 1;
  const search = params.get("q")?.trim() || undefined;
  const yearValue = Number(params.get("year"));
  const season = params.get("season")?.toUpperCase();
  const format = params.get("format")?.toUpperCase();
  const status = params.get("status")?.toUpperCase();
  const sortParam = params.get("sort")?.toUpperCase();
  const genres = getNames(params, "genre", 5);
  const tags = getNames(params, "tag", 8);
  const year =
    Number.isInteger(yearValue) && yearValue >= 1940 && yearValue <= 2100
      ? yearValue
      : undefined;
  const validSeason = season && SEASONS.has(season) ? season : undefined;
  const formats = format && FORMATS.has(format) ? [format] : undefined;
  const validStatus = status && STATUSES.has(status) ? status : undefined;
  const sort =
    sortParam && SORTS.has(sortParam)
      ? [sortParam]
      : search
        ? ["SEARCH_MATCH"]
        : ["POPULARITY_DESC"];

  const query = `
    query (
      $page: Int, $perPage: Int, $search: String, $genres: [String], $tags: [String],
      $year: Int, $season: MediaSeason, $formats: [MediaFormat],
      $status: MediaStatus, $sort: [MediaSort]
    ) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { currentPage hasNextPage lastPage total }
        media(
          type: ANIME, isAdult: false, search: $search,
          genre_in: $genres, tag_in: $tags, seasonYear: $year,
          season: $season, format_in: $formats, status: $status, sort: $sort
        ) { ${MEDIA_CARD_FIELDS} }
      }
    }
  `;
  const result = await queryAniList<{
    Page?: {
      pageInfo?: {
        currentPage: number;
        hasNextPage: boolean;
        lastPage: number;
        total: number;
      };
      media?: AniListMedia[];
    };
  }>(query, {
    page,
    perPage: 24,
    search,
    genres: genres.length ? genres : undefined,
    tags: tags.length ? tags : undefined,
    year,
    season: validSeason,
    formats,
    status: validStatus,
    sort,
  });

  if (!result?.Page) {
    return NextResponse.json(
      { error: "AniList explore query failed" },
      { status: 502 },
    );
  }
  return NextResponse.json(
    {
      data: result.Page.media ?? [],
      pagination: result.Page.pageInfo ?? {
        currentPage: page,
        hasNextPage: false,
        lastPage: 1,
        total: 0,
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}

export async function getAnimeTags() {
  const result = await queryAniList<{
    MediaTagCollection?: Array<{
      name: string;
      category?: string | null;
      isAdult?: boolean;
    }>;
  }>(`query { MediaTagCollection { name category isAdult } }`);
  if (!result?.MediaTagCollection) {
    return NextResponse.json(
      { error: "AniList tags are unavailable" },
      { status: 502 },
    );
  }
  return NextResponse.json(
    {
      data: result.MediaTagCollection.filter((tag) => !tag.isAdult).map(
        ({ name, category }) => ({ name, category }),
      ),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400",
      },
    },
  );
}
