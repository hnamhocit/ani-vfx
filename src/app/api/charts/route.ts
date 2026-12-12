import { type NextRequest, NextResponse } from "next/server";
import { getAniListCharts } from "@/services/anilist-charts";
import type { AnimeChartSort, ChartCategory } from "@/types/charts";

const sorts: AnimeChartSort[] = [
  "SCORE_DESC",
  "POPULARITY_DESC",
  "TRENDING_DESC",
  "FAVOURITES_DESC",
];
const seasons = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
const formats = ["TV", "MOVIE", "OVA", "ONA", "SPECIAL"] as const;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const requestedCategory = params.get("category");
  const category: ChartCategory = [
    "anime",
    "characters",
    "staff",
    "studios",
  ].includes(requestedCategory ?? "")
    ? (requestedCategory as ChartCategory)
    : "anime";
  const requestedSort = params.get("sort") as AnimeChartSort | null;
  const sort =
    requestedSort && sorts.includes(requestedSort)
      ? requestedSort
      : "SCORE_DESC";
  const requestedSeason = params.get("season");
  const requestedFormat = params.get("format");
  const rawYear = Number(params.get("year"));
  const rawPage = Number(params.get("page"));
  const rawHighlight = Number(params.get("highlight"));
  const rawHighlightStudio = Number(params.get("highlightStudio"));

  try {
    const result = await getAniListCharts({
      category,
      sort,
      page:
        Number.isInteger(rawPage) && rawPage > 0
          ? Math.min(rawPage, category === "staff" ? 100 : 166)
          : 1,
      year:
        Number.isInteger(rawYear) && rawYear >= 1940 && rawYear <= 2100
          ? rawYear
          : undefined,
      season: seasons.includes(requestedSeason as (typeof seasons)[number])
        ? (requestedSeason as (typeof seasons)[number])
        : undefined,
      format: formats.includes(requestedFormat as (typeof formats)[number])
        ? (requestedFormat as (typeof formats)[number])
        : undefined,
      genre: params.get("genre")?.slice(0, 40) || undefined,
      highlight:
        Number.isInteger(rawHighlight) && rawHighlight > 0
          ? rawHighlight
          : undefined,
      highlightStudio:
        Number.isInteger(rawHighlightStudio) && rawHighlightStudio > 0
          ? rawHighlightStudio
          : undefined,
    });
    return NextResponse.json(
      { data: result },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load AniList charts" },
      { status: 502 },
    );
  }
}
