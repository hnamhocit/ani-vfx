export type ChartCategory = "anime" | "characters" | "staff" | "studios";
export type AnimeChartSort =
  | "SCORE_DESC"
  | "POPULARITY_DESC"
  | "TRENDING_DESC"
  | "FAVOURITES_DESC";

export interface ChartAnime {
  id: number;
  title?: { english?: string | null; romaji?: string | null } | null;
  coverImage?: { large?: string | null } | null;
  format?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  favourites?: number | null;
  studios?: { nodes?: Array<{ id: number; name: string }> | null } | null;
}

export interface ChartPerson {
  id: number;
  name?: { full?: string | null; native?: string | null } | null;
  image?: { large?: string | null } | null;
  favourites?: number | null;
  languageV2?: string | null;
  siteUrl?: string | null;
}

export interface ChartStudio {
  id: number;
  name: string;
  favourites?: number | null;
  siteUrl?: string | null;
  media?: { nodes?: ChartAnime[] | null } | null;
}

export interface ChartsResponse {
  category: ChartCategory;
  sort: AnimeChartSort;
  page: number;
  hasNextPage: boolean;
  error?: boolean;
  anime?: ChartAnime[];
  characters?: ChartPerson[];
  staff?: ChartPerson[];
  studios?: ChartStudio[];
  highlight?: ChartAnime | null;
  highlightStudio?: ChartStudio | null;
}
