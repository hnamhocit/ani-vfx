import { cacheLife } from "next/cache";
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

const HOME_BUNDLE_QUERY = `
  query {
    season: Page(page: 1, perPage: 24) {
      media(type: ANIME, isAdult: false, status: RELEASING, sort: [TRENDING_DESC, POPULARITY_DESC]) {
        ${HOME_FEATURE_FIELDS}
      }
    }
    popular: Page(page: 1, perPage: 20) {
      media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) {
        ${HOME_CARD_FIELDS}
      }
    }
    upcoming: Page(page: 1, perPage: 20) {
      media(type: ANIME, isAdult: false, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC]) {
        ${HOME_CARD_FIELDS}
      }
    }
  }
`;

interface HomeBundleResponse {
  season?: { media?: AniListMedia[] };
  popular?: { media?: AniListMedia[] };
  upcoming?: { media?: AniListMedia[] };
  Page?: { media?: AniListMedia[] };
}

export async function getHomeAnimeLists(): Promise<HomeAnimeLists> {
  "use cache";
  cacheLife("minutes");

  try {
    const result = await queryAniList<HomeBundleResponse>(HOME_BUNDLE_QUERY);
    const seasonList = result?.season?.media ?? result?.Page?.media;
    const popularList = result?.popular?.media ?? result?.Page?.media;
    const upcomingList = result?.upcoming?.media ?? result?.Page?.media;

    return {
      season: seasonList
        ? { data: seasonList, error: null }
        : { data: [], error: "Không thể tải danh sách phim mùa này." },
      featured: seasonList
        ? { data: seasonList.slice(0, 5), error: null }
        : { data: [], error: "Không thể tải anime nổi bật." },
      popular: popularList
        ? { data: popularList, error: null }
        : { data: [], error: "Không thể tải danh sách phim thịnh hành." },
      upcoming: upcomingList
        ? { data: upcomingList, error: null }
        : { data: [], error: "Không thể tải danh sách phim sắp ra mắt." },
    };
  } catch {
    return {
      season: { data: [], error: "Không thể tải danh sách phim mùa này." },
      featured: { data: [], error: "Không thể tải anime nổi bật." },
      popular: { data: [], error: "Không thể tải danh sách phim thịnh hành." },
      upcoming: { data: [], error: "Không thể tải danh sách phim sắp ra mắt." },
    };
  }
}
