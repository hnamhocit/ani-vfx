import "server-only";
import { queryAniList } from "@/services/anilist-graphql";
import type {
  AnimeChartSort,
  ChartCategory,
  ChartsResponse,
} from "@/types/charts";

const ANIME_FIELDS = `
  id title { english romaji } coverImage { large } format seasonYear episodes
  averageScore popularity favourites studios(isMain: true) { nodes { id name } }
`;

export interface ChartFilters {
  category: ChartCategory;
  sort: AnimeChartSort;
  page: number;
  year?: number;
  season?: "WINTER" | "SPRING" | "SUMMER" | "FALL";
  format?: "TV" | "MOVIE" | "OVA" | "ONA" | "SPECIAL";
  genre?: string;
  highlight?: number;
  highlightStudio?: number;
}

export async function getAniListCharts(
  filters: ChartFilters,
): Promise<ChartsResponse> {
  const {
    category,
    sort,
    page,
    year,
    season,
    format,
    genre,
    highlight,
    highlightStudio,
  } = filters;
  let query: string;
  let responseKey: "anime" | "characters" | "staff" | "studios";
  let queryField: string;
  let variables: Record<string, unknown> = { page };

  if (category === "anime") {
    responseKey = "anime";
    queryField = "media";
    const definitions = ["$page: Int"];
    const filters: string[] = [];
    variables = { page };
    if (season) {
      definitions.push("$season: MediaSeason");
      filters.push("season: $season");
      variables.season = season;
    }
    if (season && year) {
      definitions.push("$year: Int");
      filters.push("seasonYear: $year");
      variables.year = year;
    }
    if (year && !season) {
      definitions.push("$dateLike: String");
      filters.push("startDate_like: $dateLike");
      variables.dateLike = `${year}%`;
    }
    if (format) {
      definitions.push("$format: MediaFormat");
      filters.push("format: $format");
      variables.format = format;
    }
    if (genre) {
      definitions.push("$genres: [String]");
      filters.push("genre_in: $genres");
      variables.genres = [genre];
    }
    query = `query (${definitions.join(", ")}) {
      Page(page: $page, perPage: 30) {
        pageInfo { hasNextPage }
        media(type: ANIME, isAdult: false, sort: [${sort}]${filters.length ? `, ${filters.join(", ")}` : ""}) { ${ANIME_FIELDS} }
      }
    }`;
  } else if (category === "characters") {
    responseKey = "characters";
    queryField = "characters";
    query = `query ($page: Int) { Page(page: $page, perPage: 30) {
      pageInfo { hasNextPage }
      characters(sort: FAVOURITES_DESC) { id name { full native } image { large } favourites }
    } }`;
  } else if (category === "staff") {
    responseKey = "staff";
    queryField = "staff";
    query = `query ($page: Int) { Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
      staff(sort: FAVOURITES_DESC) { id name { full native } image { large } languageV2 favourites siteUrl }
    } }`;
  } else {
    responseKey = "studios";
    queryField = "studios";
    query = `query ($page: Int) { Page(page: $page, perPage: 30) {
      pageInfo { hasNextPage }
      studios(sort: FAVOURITES_DESC) { id name favourites siteUrl media(sort: POPULARITY_DESC, perPage: 1) { nodes { id title { english romaji } } } }
    } }`;
  }

  const chartRequest = queryAniList<{
    Page?: {
      pageInfo?: { hasNextPage?: boolean };
      media?: unknown[];
      characters?: unknown[];
      staff?: unknown[];
      studios?: unknown[];
    };
  }>(query, variables);
  const highlightRequest =
    highlight && category === "anime"
      ? queryAniList<{ Media: ChartsResponse["highlight"] }>(
          `query ($id: Int) { Media(id: $id, type: ANIME) { id title { english romaji } coverImage { large } } }`,
          { id: highlight },
        )
      : Promise.resolve(null);
  const highlightStudioRequest =
    highlightStudio && category === "studios"
      ? queryAniList<{ Studio: ChartsResponse["highlightStudio"] }>(
          `query ($id: Int) { Studio(id: $id) { id name siteUrl favourites media(sort: POPULARITY_DESC, perPage: 1) { nodes { id title { english romaji } } } } }`,
          { id: highlightStudio },
        )
      : Promise.resolve(null);
  const [data, highlightData, highlightStudioData] = await Promise.all([
    chartRequest,
    highlightRequest,
    highlightStudioRequest,
  ]);
  if (!data?.Page) {
    throw new Error("AniList charts query failed");
  }
  const pageData = data?.Page;
  const entries =
    (pageData?.[queryField as "media" | "characters" | "staff" | "studios"] as
      | unknown[]
      | undefined) ?? [];
  const highlightMedia = highlightData?.Media ?? null;
  const highlightStudioNode = highlightStudioData?.Studio ?? null;

  return {
    category,
    sort,
    page,
    hasNextPage: Boolean(pageData?.pageInfo?.hasNextPage),
    [responseKey]:
      category === "staff"
        ? entries.filter(
            (entry) =>
              (entry as { languageV2?: string }).languageV2 === "Japanese",
          )
        : entries,
    ...(highlight ? { highlight: highlightMedia } : {}),
    ...(highlightStudio ? { highlightStudio: highlightStudioNode } : {}),
  } as ChartsResponse;
}
