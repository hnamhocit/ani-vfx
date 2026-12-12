import type { AniListMedia } from "@/types/anilist";
import { queryAniList } from "./anilist-graphql";

export interface InitialAnimeList {
  data: AniListMedia[];
  error: string | null;
}

export interface HomeAnimeLists {
  season: InitialAnimeList;
  featured: InitialAnimeList;
  popular: InitialAnimeList;
  upcoming: InitialAnimeList;
}

const HOME_CARD_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge large }
  format
  episodes
  status
  averageScore
  seasonYear
`;

const HOME_FEATURE_FIELDS = `
  ${HOME_CARD_FIELDS}
  bannerImage
  trailer { id site }
  description(asHtml: false)
  genres
`;

function homeListQuery(fields: string) {
  return `
  query ($page: Int, $perPage: Int, $status: MediaStatus, $sort: [MediaSort]) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, status: $status, sort: $sort) {
        ${fields}
      }
    }
  }
`;
}

async function getHomeList(
  status: string | undefined,
  sort: string[],
  perPage: number,
  errorMessage: string,
  fields = HOME_CARD_FIELDS,
): Promise<InitialAnimeList> {
  try {
    const result = await queryAniList<{
      Page?: { media?: AniListMedia[] };
    }>(homeListQuery(fields), { page: 1, perPage, status, sort });
    if (result?.Page?.media) return { data: result.Page.media, error: null };
  } catch {
    // Keep each section available so a single provider error does not fail the page.
  }
  return { data: [], error: errorMessage };
}

export async function getHomeAnimeLists(): Promise<HomeAnimeLists> {
  const [season, featured, popular, upcoming] = await Promise.all([
    getHomeList(
      "RELEASING",
      ["TRENDING_DESC", "POPULARITY_DESC"],
      24,
      "Không thể tải danh sách phim mùa này.",
    ),
    getHomeList(
      "RELEASING",
      ["TRENDING_DESC", "POPULARITY_DESC"],
      5,
      "Không thể tải anime nổi bật.",
      HOME_FEATURE_FIELDS,
    ),
    getHomeList(
      undefined,
      ["POPULARITY_DESC"],
      20,
      "Không thể tải danh sách phim thịnh hành.",
    ),
    getHomeList(
      "NOT_YET_RELEASED",
      ["POPULARITY_DESC"],
      20,
      "Không thể tải danh sách phim sắp ra mắt.",
    ),
  ]);
  return { season, featured, popular, upcoming };
}
