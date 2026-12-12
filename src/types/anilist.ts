/**
 * AniList GraphQL Types - Media, Relations & Seasons
 * Single Responsibility: Toàn bộ type liên quan đến media info và franchise navigation
 */

// ─── Enums / Union Types ────────────────────────────────────────────────
export type AniListRelationType =
  | "ADAPTATION"
  | "PREQUEL"
  | "SEQUEL"
  | "PARENT"
  | "SIDE_STORY"
  | "CHARACTER"
  | "SUMMARY"
  | "ALTERNATIVE"
  | "SPIN_OFF"
  | "OTHER"
  | "SOURCE"
  | "COMPILATION"
  | "CONTAINS";

export type AniListMediaType =
  | "TV"
  | "TV_SHORT"
  | "MOVIE"
  | "SPECIAL"
  | "OVA"
  | "ONA"
  | "MUSIC";

export type AniListMediaStatus =
  | "FINISHED"
  | "RELEASING"
  | "NOT_YET_RELEASED"
  | "CANCELLED"
  | "HIATUS";

// ─── Core Nodes ─────────────────────────────────────────────────────────
export interface AniListMediaTitle {
  romaji?: string | null;
  english?: string | null;
  native?: string | null;
}

export interface AniListMedia {
  id: number;
  idMal?: number | null;
  title?: AniListMediaTitle | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
    medium?: string | null;
    color?: string | null;
  } | null;
  bannerImage?: string | null;
  trailer?: {
    id?: string | null;
    site?: string | null;
    thumbnail?: string | null;
  } | null;
  format?: AniListMediaType | null;
  source?: string | null;
  episodes?: number | null;
  duration?: number | null;
  status?: AniListMediaStatus | null;
  averageScore?: number | null;
  meanScore?: number | null;
  popularity?: number | null;
  favourites?: number | null;
  description?: string | null;
  seasonYear?: number | null;
  season?: "WINTER" | "SPRING" | "SUMMER" | "FALL" | null;
  isAdult?: boolean;
  nextAiringEpisode?: { episode: number; airingAt?: number | null } | null;
  startDate?: AniListFuzzyDate | null;
  endDate?: AniListFuzzyDate | null;
  genres?: string[] | null;
  tags?: Array<{
    name: string;
    category?: string | null;
    rank?: number | null;
    isAdult?: boolean;
  }> | null;
  staff?: AniListProductionStaffCollection | null;
  studios?: { nodes?: Array<{ id: number; name: string }> | null } | null;
  rankings?: Array<{
    rank: number;
    type: "RATED" | "POPULAR" | string;
    allTime: boolean;
    context?: string | null;
  }> | null;
  externalLinks?: Array<{
    site?: string | null;
    url: string;
    type?: string | null;
  }> | null;
  streamingEpisodes?: Array<{ title?: string | null } | null> | null;
  characters?: AniListCharacterCollection | null;
  recommendations?: AniListRecommendationCollection | null;
  relations?: AniListMediaRelations | null;
}

export interface AniListProductionStaffCollection {
  edges?: Array<{
    role: string;
    node: {
      id: number;
      name?: { full?: string | null; native?: string | null } | null;
      image?: { large?: string | null } | null;
      siteUrl?: string | null;
    };
  }> | null;
}

export interface AniListAnimeThemes {
  openings: string[];
  endings: string[];
}

export interface AniListCharacterCollection {
  edges?: Array<{
    role: string;
    node: {
      id: number;
      name?: { full?: string | null } | null;
      image?: { large?: string | null } | null;
    };
    voiceActors?: Array<{
      id: number;
      name?: { full?: string | null; native?: string | null } | null;
      languageV2?: string | null;
      image?: { large?: string | null } | null;
    }> | null;
  }> | null;
}

export interface AniListStaffProfile {
  id: number;
  name?: { full?: string | null; native?: string | null } | null;
  image?: { large?: string | null } | null;
  description?: string | null;
  languageV2?: string | null;
  primaryOccupations?: string[] | null;
  yearsActive?: number[] | null;
  siteUrl?: string | null;
  staffMedia?: {
    edges?: Array<{
      staffRole?: string | null;
      node: Pick<AniListMedia, "id" | "title" | "format" | "seasonYear"> & {
        coverImage?: { large?: string | null } | null;
      };
    }> | null;
  } | null;
}

export interface AniListRecommendationCollection {
  nodes?: AniListRecommendation[] | null;
}

export interface AniListRecommendation {
  rating?: number | null;
  mediaRecommendation?: AniListMedia | null;
}

export interface AniListFuzzyDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
}

export interface AniListRelationNode {
  id: number;
  title: AniListMediaTitle;
  type?: "ANIME" | "MANGA" | null;
  format?: AniListMediaType | null;
  status?: AniListMediaStatus | null;
  seasonYear?: number | null;
  startDate?: AniListFuzzyDate | null;
  episodes?: number | null;
  coverImage?: { medium?: string | null; large?: string | null } | null;
}

export interface AniListMediaRelations {
  edges?: Array<{
    relationType?: AniListRelationType | null;
    node: AniListRelationNode;
  }> | null;
}

// ─── Season Navigation Output ───────────────────────────────────────────
/**
 * Cấu trúc chuẩn cho thanh chuyển đổi mùa phim.
 * Dùng bởi buildAnimeSeasons() và tất cả Client components.
 * KHÔNG phụ thuộc vào bất kỳ API nào ngoài AniList.
 */
export interface AnimeSeasonItem {
  id: number;
  title: string;
  relationType: AniListRelationType;
  mediaFormat?: AniListMediaType | null;
  isCurrent?: boolean;
  unreleased?: boolean;
  year?: number | null;
  episodes?: number | null;
  coverImage?: string | null;
}

// ─── Query Input Shape ──────────────────────────────────────────────────
/** Shape tối thiểu của Media query phục vụ buildAnimeSeasons */
export interface AniListMediaForSeasons extends AniListRelationNode {
  relations: AniListMediaRelations;
  watchOrder?: number[];
}
