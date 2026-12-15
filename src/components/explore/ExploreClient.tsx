"use client";

import { Filter, RefreshCw, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimeCard, AnimeCardSkeleton } from "@/components/AnimeCard";
import { CustomSelect } from "@/components/CustomSelect";
import { useI18n } from "@/i18n/LocaleProvider";
import { anilistApi } from "@/services/anilist";
import type { AniListMedia } from "@/types/anilist";
import { startNavigationProgress } from "@/utils/navigation-progress";

interface ExploreFilters {
  q: string;
  genres: string[];
  tags: string[];
  year: string;
  season: string;
  format: string;
  status: string;
  sort: string;
}

interface ExploreTag {
  name: string;
  category?: string | null;
}

const FEATURED_TAGS = [
  "Psychological",
  "Time Travel",
  "Revenge",
  "Cyberpunk",
  "Anti-Hero",
  "School Club",
  "Survival",
  "Iyashikei",
];

function makeInitialFilters(params: URLSearchParams): ExploreFilters {
  return {
    q: params.get("q") ?? "",
    genres: params.getAll("genre"),
    tags: params.getAll("tag"),
    year: params.get("year") ?? "",
    season: params.get("season") ?? "",
    format: params.get("format") ?? "",
    status: params.get("status") ?? "",
    sort: params.get("sort") ?? "POPULARITY_DESC",
  };
}

export function ExploreClient() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() =>
    makeInitialFilters(new URLSearchParams(searchParams.toString())),
  );
  const [genres, setGenres] = useState<string[]>([]);
  const [tags, setTags] = useState<ExploreTag[]>([]);
  const [tagSearch, setTagSearch] = useState("");
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [activeTagIndex, setActiveTagIndex] = useState(0);
  const tagPickerRef = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<AniListMedia[]>([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    const incoming = makeInitialFilters(new URLSearchParams(searchParamsKey));
    setFilters((current) =>
      JSON.stringify(current) === JSON.stringify(incoming) ? current : incoming,
    );
  }, [searchParamsKey]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      anilistApi.getAnimeGenres(),
      anilistApi.getAnimeTags(),
    ]).then(([genreResult, tagResult]) => {
      if (!active) return;
      if (genreResult.status === "fulfilled") setGenres(genreResult.value.data);
      if (tagResult.status === "fulfilled") setTags(tagResult.value.data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const closeTagMenu = (event: PointerEvent) => {
      if (!tagPickerRef.current?.contains(event.target as Node)) {
        setTagMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeTagMenu);
    return () => document.removeEventListener("pointerdown", closeTagMenu);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick is a manual retry trigger.
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setError(false);
      anilistApi
        .exploreAnime(
          {
            q: filters.q.trim() || undefined,
            genre: filters.genres,
            tag: filters.tags,
            year: filters.year || undefined,
            season: filters.season || undefined,
            format: filters.format || undefined,
            status: filters.status || undefined,
            sort: filters.sort,
            page,
          },
          controller.signal,
        )
        .then((response) => {
          if (controller.signal.aborted) return;
          setResults((current) => {
            if (page === 1) return response.data;
            const seen = new Set(current.map((item) => item.id));
            return [
              ...current,
              ...response.data.filter((item) => !seen.has(item.id)),
            ];
          });
          setHasNextPage(response.pagination.hasNextPage);
        })
        .catch(() => {
          if (!controller.signal.aborted) setError(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsLoading(false);
        });
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [filters, page, retryTick]);

  const tagNames = useMemo(() => new Set(tags.map((tag) => tag.name)), [tags]);
  const featuredTags = FEATURED_TAGS.filter((tag) => tagNames.has(tag));
  const tagSuggestions = useMemo(() => {
    const query = tagSearch.trim().toLowerCase();
    return tags
      .filter(
        (tag) =>
          !filters.tags.includes(tag.name) &&
          (!query || tag.name.toLowerCase().includes(query)),
      )
      .slice(0, 8);
  }, [filters.tags, tagSearch, tags]);

  function updateFilters(patch: Partial<ExploreFilters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);
    setResults([]);
    setIsLoading(true);

    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    next.genres.forEach((genre) => {
      params.append("genre", genre);
    });
    next.tags.forEach((tag) => {
      params.append("tag", tag);
    });
    if (next.year) params.set("year", next.year);
    if (next.season) params.set("season", next.season);
    if (next.format) params.set("format", next.format);
    if (next.status) params.set("status", next.status);
    if (next.sort !== "POPULARITY_DESC") params.set("sort", next.sort);
    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      startNavigationProgress();
    }
    router.replace(nextUrl, {
      scroll: false,
    });
  }

  function toggleGenre(genre: string) {
    updateFilters({
      genres: filters.genres.includes(genre)
        ? filters.genres.filter((item) => item !== genre)
        : [...filters.genres, genre],
    });
  }

  function toggleTag(tag: string) {
    updateFilters({
      tags: filters.tags.includes(tag)
        ? filters.tags.filter((item) => item !== tag)
        : [...filters.tags, tag],
    });
  }

  function addTagSearch() {
    const query = tagSearch.trim().toLowerCase();
    if (!query) return;
    const match =
      tags.find((tag) => tag.name.toLowerCase() === query) ??
      (tagSuggestions.length === 1 ? tagSuggestions[0] : undefined);
    if (!match) return;
    if (!filters.tags.includes(match.name)) toggleTag(match.name);
    setTagSearch("");
    setTagMenuOpen(false);
  }

  function selectTag(tag: string) {
    toggleTag(tag);
    setTagSearch("");
    setTagMenuOpen(false);
    setActiveTagIndex(0);
  }

  const years = useMemo(
    () =>
      Array.from({ length: new Date().getFullYear() - 1979 }, (_, index) =>
        String(new Date().getFullYear() - index),
      ),
    [],
  );
  const yearOptions = useMemo(
    () => [
      { value: "", label: t("Mọi năm") },
      ...years.map((year) => ({ value: year, label: year })),
    ],
    [t, years],
  );
  const seasonOptions = useMemo(
    () => [
      { value: "", label: t("Mọi mùa") },
      { value: "WINTER", label: t("Mùa Đông") },
      { value: "SPRING", label: t("Mùa Xuân") },
      { value: "SUMMER", label: t("Mùa Hạ") },
      { value: "FALL", label: t("Mùa Thu") },
    ],
    [t],
  );
  const formatOptions = useMemo(
    () => [
      { value: "", label: t("Mọi định dạng") },
      { value: "TV", label: "TV" },
      { value: "MOVIE", label: t("Phim lẻ") },
      { value: "OVA", label: "OVA" },
      { value: "ONA", label: "ONA" },
      { value: "SPECIAL", label: t("Đặc biệt") },
    ],
    [t],
  );
  const statusOptions = useMemo(
    () => [
      { value: "", label: t("Mọi trạng thái") },
      { value: "RELEASING", label: t("Đang phát sóng") },
      { value: "FINISHED", label: t("Đã hoàn thành") },
      { value: "NOT_YET_RELEASED", label: t("Sắp ra mắt") },
    ],
    [t],
  );
  const sortOptions = useMemo(
    () => [
      { value: "POPULARITY_DESC", label: t("Phổ biến nhất") },
      { value: "SCORE_DESC", label: t("Điểm cao nhất") },
      { value: "TRENDING_DESC", label: t("Đang thịnh hành") },
      { value: "FAVOURITES_DESC", label: t("Được yêu thích") },
      { value: "START_DATE_DESC", label: t("Mới phát hành") },
    ],
    [t],
  );
  const genreOptions = useMemo(
    () => [
      { value: "", label: t("Thêm thể loại") },
      ...genres
        .filter((genre) => !filters.genres.includes(genre))
        .map((genre) => ({ value: genre, label: genre })),
    ],
    [filters.genres, genres, t],
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-violet-300">
            <Search aria-hidden="true" className="size-4" />
            {t("Anime")}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            {t("Khám phá anime")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            {t("Tìm anime theo thể loại, mùa phát sóng và chủ đề")}
          </p>
        </div>
        <p className="text-xs text-zinc-500">
          {t("Dữ liệu và thứ hạng được cung cấp bởi AniList.")}
        </p>
      </header>

      <section
        aria-label={t("Bộ lọc anime")}
        className="space-y-5 border-b border-white/[0.08] pb-6"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-200">
          <Filter aria-hidden="true" className="size-4 text-violet-300" />
          {t("Bộ lọc")}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs text-zinc-500">
              {t("Năm phát hành")}
            </span>
            <CustomSelect
              value={filters.year}
              options={yearOptions}
              onChange={(year) => updateFilters({ year })}
              ariaLabel={t("Năm phát hành")}
            />
          </div>
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs text-zinc-500">
              {t("Mùa phát sóng")}
            </span>
            <CustomSelect
              value={filters.season}
              options={seasonOptions}
              onChange={(season) => updateFilters({ season })}
              ariaLabel={t("Mùa phát sóng")}
            />
          </div>
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs text-zinc-500">
              {t("Định dạng")}
            </span>
            <CustomSelect
              value={filters.format}
              options={formatOptions}
              onChange={(format) => updateFilters({ format })}
              ariaLabel={t("Định dạng")}
            />
          </div>
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs text-zinc-500">
              {t("Trạng thái")}
            </span>
            <CustomSelect
              value={filters.status}
              options={statusOptions}
              onChange={(status) => updateFilters({ status })}
              ariaLabel={t("Trạng thái")}
            />
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-2">
            <span className="mb-1.5 block text-xs text-zinc-500">
              {t("Sắp xếp")}
            </span>
            <CustomSelect
              value={filters.sort}
              options={sortOptions}
              onChange={(sort) => updateFilters({ sort })}
              ariaLabel={t("Sắp xếp")}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="block text-xs font-semibold text-zinc-500">
              {t("Thể loại")}
            </p>
            <CustomSelect
              value=""
              options={genreOptions}
              onChange={(genre) => {
                if (genre) toggleGenre(genre);
              }}
              ariaLabel={t("Thêm thể loại")}
            />
            {filters.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filters.genres.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className="inline-flex items-center gap-1.5 bg-violet-400/10 px-2.5 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-400/20"
                  >
                    {genre}
                    <X aria-hidden="true" className="size-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <p className="block text-xs font-semibold text-zinc-500">
              {t("Chủ đề")}
            </p>
            <div className="flex gap-2">
              <div ref={tagPickerRef} className="relative min-w-0 flex-1">
                <input
                  value={tagSearch}
                  onFocus={() => {
                    setTagMenuOpen(true);
                    setActiveTagIndex(0);
                  }}
                  onChange={(event) => {
                    setTagSearch(event.target.value);
                    setTagMenuOpen(true);
                    setActiveTagIndex(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const exactMatch = tags.find(
                        (tag) =>
                          tag.name.toLowerCase() ===
                          tagSearch.trim().toLowerCase(),
                      );
                      const match =
                        exactMatch ?? tagSuggestions[activeTagIndex];
                      if (match) selectTag(match.name);
                      else addTagSearch();
                    } else if (
                      event.key === "ArrowDown" &&
                      tagMenuOpen &&
                      tagSuggestions.length > 0
                    ) {
                      event.preventDefault();
                      setActiveTagIndex((index) =>
                        Math.min(index + 1, tagSuggestions.length - 1),
                      );
                    } else if (
                      event.key === "ArrowUp" &&
                      tagMenuOpen &&
                      tagSuggestions.length > 0
                    ) {
                      event.preventDefault();
                      setActiveTagIndex((index) => Math.max(index - 1, 0));
                    } else if (event.key === "Escape") {
                      setTagMenuOpen(false);
                    }
                  }}
                  placeholder={t("Tìm hoặc thêm chủ đề")}
                  aria-label={t("Thêm chủ đề")}
                  aria-autocomplete="list"
                  aria-expanded={tagMenuOpen && tagSuggestions.length > 0}
                  aria-controls={
                    tagMenuOpen && tagSuggestions.length > 0
                      ? "explore-tag-options"
                      : undefined
                  }
                  aria-activedescendant={
                    tagMenuOpen && tagSuggestions[activeTagIndex]
                      ? `explore-tag-option-${activeTagIndex}`
                      : undefined
                  }
                  role="combobox"
                  autoComplete="off"
                  className="w-full min-w-0 border border-white/10 bg-[#141620] px-3 py-2.5 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-violet-400/70"
                />
                {tagMenuOpen && tagSuggestions.length > 0 && (
                  <div
                    id="explore-tag-options"
                    role="listbox"
                    className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-white/10 bg-[#141620] p-1 shadow-xl shadow-black/50"
                  >
                    {tagSuggestions.map((tag, index) => (
                      <div
                        key={tag.name}
                        id={`explore-tag-option-${index}`}
                        role="option"
                        tabIndex={-1}
                        aria-selected={index === activeTagIndex}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectTag(tag.name)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${index === activeTagIndex ? "bg-white/[0.07] text-white" : "text-zinc-200 hover:bg-white/[0.07] hover:text-white"}`}
                      >
                        <span className="truncate">{tag.name}</span>
                        {tag.category && (
                          <span className="shrink-0 text-[10px] text-zinc-500">
                            {tag.category}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={addTagSearch}
                className="border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.06] hover:text-white"
              >
                {t("Thêm")}
              </button>
            </div>
            {featuredTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {featuredTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={filters.tags.includes(tag)}
                    className={
                      "px-2.5 py-1.5 text-xs font-medium transition-colors " +
                      (filters.tags.includes(tag)
                        ? "bg-violet-400/20 text-violet-100"
                        : "bg-white/[0.035] text-zinc-400 hover:bg-white/[0.08] hover:text-white")
                    }
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
            {filters.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filters.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="inline-flex items-center gap-1.5 bg-sky-400/10 px-2.5 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-400/20"
                  >
                    {tag}
                    <X aria-hidden="true" className="size-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-live="polite" className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {t("Kết quả khám phá")}
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              {results.length
                ? t("Đang hiển thị {count} anime", { count: results.length })
                : t("Danh sách anime từ AniList")}
            </p>
          </div>
          {(filters.q ||
            filters.genres.length > 0 ||
            filters.tags.length > 0 ||
            filters.year ||
            filters.season ||
            filters.format ||
            filters.status) && (
            <button
              type="button"
              onClick={() =>
                updateFilters({
                  q: "",
                  genres: [],
                  tags: [],
                  year: "",
                  season: "",
                  format: "",
                  status: "",
                })
              }
              className="shrink-0 cursor-pointer text-xs font-semibold text-zinc-400 hover:text-white"
            >
              {t("Xóa bộ lọc")}
            </button>
          )}
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-400" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => updateFilters({ q: e.target.value })}
            placeholder={t("Lọc theo tên anime...")}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-9 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
          />
          {filters.q && (
            <button
              type="button"
              onClick={() => updateFilters({ q: "" })}
              aria-label={t("Xoá")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {error ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-sm text-zinc-400">
              {t("Không thể tải dữ liệu. Thử lại sau.")}
            </p>
            <button
              type="button"
              onClick={() => setRetryTick((tick) => tick + 1)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
            >
              <RefreshCw className="size-3.5" />
              {t("Thử lại")}
            </button>
          </div>
        ) : results.length === 0 && isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 12 }, (_, index) => (
              <AnimeCardSkeleton key={index} />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            {t("Không tìm thấy anime phù hợp")}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
              {results.map((anime) => (
                <AnimeCard key={anime.id} anime={anime} />
              ))}
            </div>
            {hasNextPage && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setPage((current) => current + 1)}
                  className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
                >
                  {isLoading ? t("Đang tải dữ liệu...") : t("Xem thêm anime")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
