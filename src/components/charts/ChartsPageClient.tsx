"use client";

import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Medal,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import type {
  AnimeChartSort,
  ChartCategory,
  ChartsResponse,
} from "@/types/charts";

interface InitialFilters {
  category: ChartCategory;
  sort: AnimeChartSort;
  year: string;
  season: string;
  format: string;
  genre: string;
  page: number;
}

const categories: { id: ChartCategory; label: string }[] = [
  { id: "anime", label: "Anime" },
  { id: "characters", label: "Nhân vật" },
  { id: "staff", label: "Seiyuu" },
  { id: "studios", label: "Studio" },
];
const sortOptions: { id: AnimeChartSort; label: string }[] = [
  { id: "SCORE_DESC", label: "Điểm cao nhất" },
  { id: "POPULARITY_DESC", label: "Phổ biến nhất" },
  { id: "TRENDING_DESC", label: "Đang thịnh hành" },
  { id: "FAVOURITES_DESC", label: "Được yêu thích" },
];
const genres = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
];
const seasons = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
const formats = ["TV", "MOVIE", "OVA", "ONA", "SPECIAL"] as const;
const selectClass =
  "min-h-10 rounded-lg border border-white/10 bg-[#13151e] px-3 text-xs text-zinc-200 outline-none transition-colors hover:border-white/20 focus:border-violet-400/50";

function formatCount(value: number | null | undefined, locale: "vi" | "en") {
  if (!value) return "—";
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    notation: value > 9999 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function Rank({ rank }: { rank: number }) {
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${rank === 1 ? "bg-amber-300/15 text-amber-200" : rank === 2 ? "bg-zinc-300/10 text-zinc-200" : rank === 3 ? "bg-orange-400/10 text-orange-200" : "text-zinc-500"}`}
    >
      {rank <= 3 ? (
        <Medal aria-hidden="true" className="size-4" />
      ) : (
        String(rank).padStart(2, "0")
      )}
    </span>
  );
}

export function ChartsPageClient({
  initialData,
  initialFilters,
}: {
  initialData: ChartsResponse;
  initialFilters: InitialFilters;
}) {
  const { t, locale } = useI18n();
  const [data, setData] = useState(initialData);
  const [category, setCategory] = useState(initialFilters.category);
  const [sort, setSort] = useState(initialFilters.sort);
  const [page, setPage] = useState(initialFilters.page);
  const [year, setYear] = useState(initialFilters.year);
  const [season, setSeason] = useState(initialFilters.season);
  const [format, setFormat] = useState(initialFilters.format);
  const [genre, setGenre] = useState(initialFilters.genre);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(Boolean(initialData.error));
  const highlightedRow = useRef<HTMLAnchorElement | null>(null);
  const highlightId = initialData.highlight?.id;
  const highlightStudioId = initialData.highlightStudio?.id;
  const requestKey = useMemo(
    () =>
      new URLSearchParams({
        category,
        sort,
        page: String(page),
        ...(year ? { year } : {}),
        ...(season ? { season } : {}),
        ...(format ? { format } : {}),
        ...(genre ? { genre } : {}),
        ...(highlightId ? { highlight: String(highlightId) } : {}),
        ...(highlightStudioId
          ? { highlightStudio: String(highlightStudioId) }
          : {}),
      }).toString(),
    [
      category,
      sort,
      page,
      year,
      season,
      format,
      genre,
      highlightId,
      highlightStudioId,
    ],
  );
  const initialRequestKey = useMemo(
    () =>
      new URLSearchParams({
        category: initialFilters.category,
        sort: initialFilters.sort,
        page: String(initialFilters.page),
        ...(initialFilters.year ? { year: initialFilters.year } : {}),
        ...(initialFilters.season ? { season: initialFilters.season } : {}),
        ...(initialFilters.format ? { format: initialFilters.format } : {}),
        ...(initialFilters.genre ? { genre: initialFilters.genre } : {}),
        ...(initialData.highlight?.id
          ? { highlight: String(initialData.highlight.id) }
          : {}),
        ...(initialData.highlightStudio?.id
          ? { highlightStudio: String(initialData.highlightStudio.id) }
          : {}),
      }).toString(),
    [
      initialFilters,
      initialData.highlight?.id,
      initialData.highlightStudio?.id,
    ],
  );

  const fetchPage = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(false);
      try {
        const response = await fetch(`/api/charts?${requestKey}`, { signal });
        if (!response.ok) throw new Error("Chart request failed");
        const result = ((await response.json()) as { data: ChartsResponse })
          .data;
        setData(result);
        const url = new URL(window.location.href);
        for (const key of [
          "category",
          "sort",
          "year",
          "season",
          "format",
          "genre",
          "page",
        ])
          url.searchParams.delete(key);
        for (const [key, value] of Object.entries({
          category,
          sort,
          year,
          season,
          format,
          genre,
        }))
          if (value) url.searchParams.set(key, value);
        if (page > 1) url.searchParams.set("page", String(page));
        window.history.replaceState(
          null,
          "",
          `${url.pathname}${url.search ? `?${url.searchParams.toString()}` : ""}`,
        );
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [requestKey, category, sort, year, season, format, genre, page],
  );

  useEffect(() => {
    if (requestKey === initialRequestKey) return;
    const controller = new AbortController();
    void fetchPage(controller.signal);
    return () => controller.abort();
  }, [requestKey, initialRequestKey, fetchPage]);

  useEffect(() => {
    if (data.highlight || data.highlightStudio)
      highlightedRow.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }, [data]);

  const selectedSortLabel =
    category === "anime"
      ? (sortOptions.find((option) => option.id === sort)?.label ??
        sortOptions[0].label)
      : "Được yêu thích";
  const rows =
    data.anime ?? data.characters ?? data.staff ?? data.studios ?? [];
  const pageSize = category === "staff" ? 50 : 30;

  return (
    <>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <header className="mb-8 border-b border-white/10 pb-6 sm:mb-10">
          <div className="flex items-center gap-3 text-violet-300">
            <BarChart3 aria-hidden="true" className="size-6" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              AniList
            </span>
          </div>
          <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {t("Bảng xếp hạng")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            {t(
              "Khám phá những anime, nhân vật, Seiyuu và studio được cộng đồng yêu thích.",
            )}
          </p>
        </header>

        <nav
          aria-label={t("Nhóm tiêu chí chính")}
          className="mb-5 flex gap-2 overflow-x-auto border-b border-white/10 pb-2"
        >
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => {
                setCategory(item.id);
                setPage(1);
                if (item.id !== "anime") setSort("FAVOURITES_DESC");
              }}
              className="shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors aria-pressed:border-violet-400 aria-pressed:text-violet-200 border-transparent text-zinc-400 hover:text-white"
            >
              {t(item.label)}
            </button>
          ))}
        </nav>

        <div className="mb-6 flex flex-wrap items-center gap-2.5">
          {category === "anime" ? (
            <>
              <label className="sr-only" htmlFor="chart-sort">
                {t("Sắp xếp")}
              </label>
              <select
                id="chart-sort"
                className={selectClass}
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as AnimeChartSort);
                  setPage(1);
                }}
              >
                {sortOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {t(option.label)}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="chart-year">
                {t("Năm")}
              </label>
              <select
                id="chart-year"
                className={selectClass}
                value={year}
                onChange={(event) => {
                  setYear(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Mọi thời đại")}</option>
                {Array.from(
                  { length: new Date().getFullYear() - 1979 },
                  (_, index) => new Date().getFullYear() - index,
                ).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <label className="sr-only" htmlFor="chart-season">
                {t("Mùa")}
              </label>
              <select
                id="chart-season"
                className={selectClass}
                value={season}
                onChange={(event) => {
                  setSeason(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Mọi mùa")}</option>
                {seasons.map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="chart-format">
                {t("Định dạng")}
              </label>
              <select
                id="chart-format"
                className={selectClass}
                value={format}
                onChange={(event) => {
                  setFormat(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Mọi định dạng")}</option>
                {formats.map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="chart-genre">
                {t("Thể loại")}
              </label>
              <select
                id="chart-genre"
                className={selectClass}
                value={genre}
                onChange={(event) => {
                  setGenre(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Mọi thể loại")}</option>
                {genres.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </>
          ) : (
            <span className="rounded-full bg-white/[0.04] px-3 py-2 text-xs text-zinc-400">
              {t(selectedSortLabel)}
            </span>
          )}
        </div>

        {data.highlight && category === "anime" && (
          <div className="mb-5 flex items-center gap-3 border-l-2 border-amber-300/60 bg-amber-200/[0.04] px-4 py-3">
            {data.highlight.coverImage?.large && (
              <img
                src={data.highlight.coverImage.large}
                alt=""
                className="size-12 object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                {t("Anime được chọn")}
              </p>
              <p className="truncate text-sm font-semibold text-white">
                {data.highlight.title?.english || data.highlight.title?.romaji}
              </p>
            </div>
            <Link
              href={`/anime/${data.highlight.id}`}
              className="shrink-0 text-xs font-semibold text-amber-100 hover:text-white"
            >
              {t("Chi tiết")} <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
        {data.highlightStudio && category === "studios" && (
          <div className="mb-5 flex items-center gap-3 border-l-2 border-violet-300/60 bg-violet-200/[0.04] px-4 py-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-violet-300/10 text-sm font-bold text-violet-200">
              {data.highlightStudio.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
                {t("Studio được chọn")}
              </p>
              <p className="truncate text-sm font-semibold text-white">
                {data.highlightStudio.name}
              </p>
            </div>
            <a
              href={
                data.highlightStudio.siteUrl ||
                `https://anilist.co/studio/${data.highlightStudio.id}`
              }
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-xs font-semibold text-violet-100 hover:text-white"
            >
              {t("Hồ sơ AniList")} <span aria-hidden="true">↗</span>
            </a>
          </div>
        )}

        <section
          aria-label={`${t("Bảng xếp hạng")} ${t(category === "staff" ? "Seiyuu" : (categories.find((item) => item.id === category)?.label ?? "Anime"))}`}
          aria-busy={loading}
          className={`overflow-hidden border-y border-white/10 transition-opacity ${loading ? "opacity-55" : "opacity-100"}`}
        >
          {category === "anime"
            ? (data.anime ?? []).map((item, index) => (
                <Link
                  ref={
                    data.highlight?.id === item.id ? highlightedRow : undefined
                  }
                  key={item.id}
                  href={`/anime/${item.id}`}
                  className={`group grid min-h-[82px] grid-cols-[36px_52px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.07] px-1 py-3 transition-colors hover:bg-white/[0.035] sm:grid-cols-[44px_60px_minmax(0,1fr)_120px_110px] sm:gap-4 sm:px-3 ${data.highlight?.id === item.id ? "bg-amber-200/[0.06]" : ""}`}
                >
                  <Rank rank={(page - 1) * pageSize + index + 1} />
                  {item.coverImage?.large ? (
                    <img
                      src={item.coverImage.large}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-[68px] w-[48px] object-cover sm:h-[76px] sm:w-[54px]"
                    />
                  ) : (
                    <div className="h-[68px] w-[48px] bg-white/5 sm:h-[76px] sm:w-[54px]" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-zinc-100 transition-colors duration-150 group-hover:text-violet-200 sm:text-base">
                      {item.title?.english || item.title?.romaji}
                    </span>
                    <span className="mt-1 block truncate text-xs text-zinc-500">
                      {item.studios?.nodes
                        ?.map((studio) => studio.name)
                        .join(", ") ||
                        item.format ||
                        "Anime"}
                      {item.seasonYear ? ` · ${item.seasonYear}` : ""}
                      {item.episodes ? ` · ${item.episodes} ${t("tập")}` : ""}
                    </span>
                  </span>
                  <span className="hidden text-right sm:block">
                    <span className="block text-sm font-semibold text-amber-200">
                      <Star
                        aria-hidden="true"
                        className="mr-1 inline size-3.5 fill-current"
                      />
                      {item.averageScore
                        ? (item.averageScore / 10).toFixed(1)
                        : "—"}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {t("Điểm")}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold text-zinc-200">
                      {sort === "SCORE_DESC"
                        ? item.averageScore
                          ? (item.averageScore / 10).toFixed(1)
                          : "—"
                        : formatCount(
                            sort === "FAVOURITES_DESC"
                              ? item.favourites
                              : item.popularity,
                            locale,
                          )}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {sort === "SCORE_DESC"
                        ? t("Điểm")
                        : sort === "FAVOURITES_DESC"
                          ? t("Yêu thích")
                          : t("Lượt theo dõi")}
                    </span>
                  </span>
                </Link>
              ))
            : category === "characters" || category === "staff"
              ? (category === "characters"
                  ? (data.characters ?? [])
                  : (data.staff ?? [])
                ).map((person, index) => (
                  <a
                    key={person.id}
                    href={`https://anilist.co/${category === "characters" ? "character" : "staff"}/${person.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="group grid min-h-[76px] grid-cols-[36px_52px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.07] px-1 py-3 transition-colors duration-200 hover:bg-white/[0.035] sm:grid-cols-[44px_60px_minmax(0,1fr)_140px] sm:gap-4 sm:px-3"
                  >
                    <Rank rank={(page - 1) * pageSize + index + 1} />
                    {person.image?.large ? (
                      <img
                        src={person.image.large}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-12 rounded-full object-cover sm:size-14"
                      />
                    ) : (
                      <div className="size-12 rounded-full bg-white/5 sm:size-14" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-zinc-100 transition-colors duration-150 group-hover:text-violet-200 sm:text-base">
                        {person.name?.full}
                      </span>
                      <span className="mt-1 block truncate text-xs text-zinc-500">
                        {person.name?.native ||
                          (category === "staff"
                            ? person.languageV2
                            : t("Nhân vật"))}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold text-zinc-200">
                        {formatCount(person.favourites, locale)}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {t("Lượt yêu thích")}
                      </span>
                    </span>
                  </a>
                ))
              : (data.studios ?? []).map((studio, index) => (
                  <a
                    ref={
                      data.highlightStudio?.id === studio.id
                        ? highlightedRow
                        : undefined
                    }
                    key={studio.id}
                    href={
                      studio.siteUrl || `https://anilist.co/studio/${studio.id}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className={`group grid min-h-[82px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.07] px-1 py-3 transition-colors duration-200 hover:bg-white/[0.035] sm:grid-cols-[44px_minmax(0,1fr)_140px] sm:gap-4 sm:px-3 ${data.highlightStudio?.id === studio.id ? "bg-violet-200/[0.06]" : ""}`}
                  >
                    <Rank rank={(page - 1) * pageSize + index + 1} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-zinc-100 transition-colors duration-150 group-hover:text-violet-200 sm:text-base">
                        {studio.name}
                      </span>
                      <span className="mt-1 block truncate text-xs text-zinc-500">
                        {studio.media?.nodes?.[0]?.title?.english ||
                          studio.media?.nodes?.[0]?.title?.romaji ||
                          t("Chưa có anime nổi bật")}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold text-zinc-200">
                        {formatCount(studio.favourites, locale)}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {t("Lượt yêu thích")}
                      </span>
                    </span>
                  </a>
                ))}
          {rows.length === 0 && !loading && (
            <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
              <p className="text-sm text-zinc-400">
                {error
                  ? t("Không thể tải dữ liệu. Thử lại sau.")
                  : t("Chưa có dữ liệu xếp hạng.")}
              </p>
              {error && (
                <button
                  type="button"
                  onClick={() => void fetchPage(new AbortController().signal)}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.06]"
                >
                  {t("Thử lại")}
                </button>
              )}
            </div>
          )}
          {error && rows.length > 0 && (
            <output className="block px-4 py-3 text-center text-xs text-rose-300">
              {t("Không thể tải dữ liệu. Thử lại sau.")}
            </output>
          )}
        </section>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs text-zinc-500">
            {t("Trang {page}", { page })}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex size-10 items-center justify-center rounded-lg border border-white/10 text-zinc-300 hover:bg-white/5 disabled:opacity-35"
              aria-label={t("Trang trước")}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              disabled={!data.hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex size-10 items-center justify-center rounded-lg border border-white/10 text-zinc-300 hover:bg-white/5 disabled:opacity-35"
              aria-label={t("Trang tiếp")}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
        <p className="mt-5 flex items-center gap-1 text-[11px] text-zinc-600">
          {t("Dữ liệu và thứ hạng được cung cấp bởi AniList.")}{" "}
          <a
            href="https://anilist.co/search/anime"
            target="_blank"
            rel="noreferrer"
            aria-label="AniList"
            className="text-zinc-500 hover:text-zinc-300"
          >
            <ExternalLink className="size-3" />
          </a>
        </p>
      </main>
    </>
  );
}
