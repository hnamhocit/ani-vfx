import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartsPageClient } from "@/components/charts/ChartsPageClient";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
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

export default function ChartsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <Navbar />
      <Suspense fallback={<ChartsPageFallback />}>
        <ChartsPageContent searchParams={searchParams} />
      </Suspense>
      <Footer />
    </>
  );
}

async function ChartsPageContent({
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
  const requestedYear = Number(get("year"));
  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 1940 &&
    requestedYear <= 2100
      ? requestedYear
      : undefined;
  let initialData: ChartsResponse;
  try {
    initialData = await getAniListCharts({
      category,
      sort,
      page,
      year,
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

function ChartsPageFallback() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading charts"
      className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 pt-8 sm:px-6 lg:px-8"
    >
      <div className="mb-8 border-b border-white/10 pb-6 sm:mb-10">
        <div className="h-4 w-24 animate-pulse rounded bg-white/[0.06]" />
        <div className="mt-4 h-10 w-64 max-w-full animate-pulse rounded bg-white/[0.06]" />
        <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-white/[0.06]" />
      </div>
      <div className="mb-6 flex flex-wrap gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-10 w-32 animate-pulse rounded-lg bg-white/[0.05]"
          />
        ))}
      </div>
      <div className="space-y-2 border-y border-white/10 py-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-[76px] animate-pulse rounded-lg bg-white/[0.035]"
          />
        ))}
      </div>
    </main>
  );
}
