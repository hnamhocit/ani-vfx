import type { Metadata } from "next";
import { ChartsPageClient } from "@/components/charts/ChartsPageClient";
import { getAniListCharts } from "@/services/anilist-charts";
import type {
  AnimeChartSort,
  ChartCategory,
  ChartsResponse,
} from "@/types/charts";

export const metadata: Metadata = {
  title: "Bảng xếp hạng anime, nhân vật & Seiyuu",
  description:
    "Khám phá bảng xếp hạng anime, nhân vật, diễn viên lồng tiếng và studio từ AniList.",
};

export default async function ChartsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const get = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : undefined;
  const categories: ChartCategory[] = [
    "anime",
    "characters",
    "staff",
    "studios",
  ];
  const sorts: AnimeChartSort[] = [
    "SCORE_DESC",
    "POPULARITY_DESC",
    "TRENDING_DESC",
    "FAVOURITES_DESC",
  ];
  const category = categories.includes(get("category") as ChartCategory)
    ? (get("category") as ChartCategory)
    : "anime";
  const sort = sorts.includes(get("sort") as AnimeChartSort)
    ? (get("sort") as AnimeChartSort)
    : "SCORE_DESC";
  const highlight = Number(get("highlight"));
  const highlightStudio = Number(get("highlightStudio"));
  const requestedPage = Number(get("page"));
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, category === "staff" ? 100 : 166)
      : 1;
  let initialData: ChartsResponse;
  try {
    initialData = await getAniListCharts({
      category,
      sort,
      page,
      year: Number(get("year")) || undefined,
      season: ["WINTER", "SPRING", "SUMMER", "FALL"].includes(
        get("season") ?? "",
      )
        ? (get("season") as "WINTER" | "SPRING" | "SUMMER" | "FALL")
        : undefined,
      format: ["TV", "MOVIE", "OVA", "ONA", "SPECIAL"].includes(
        get("format") ?? "",
      )
        ? (get("format") as "TV" | "MOVIE" | "OVA" | "ONA" | "SPECIAL")
        : undefined,
      genre: get("genre"),
      highlight:
        Number.isInteger(highlight) && highlight > 0 ? highlight : undefined,
      highlightStudio:
        Number.isInteger(highlightStudio) && highlightStudio > 0
          ? highlightStudio
          : undefined,
    });
  } catch {
    initialData = {
      category,
      sort,
      page,
      hasNextPage: false,
      error: true,
      anime: [],
      characters: [],
      staff: [],
      studios: [],
    };
  }

  return (
    <ChartsPageClient
      initialData={initialData}
      initialFilters={{
        category,
        sort,
        year: get("year") ?? "",
        season: get("season") ?? "",
        format: get("format") ?? "",
        genre: get("genre") ?? "",
        page,
      }}
    />
  );
}
