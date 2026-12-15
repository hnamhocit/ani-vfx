"use client";

import {
  ArrowRight,
  Clock,
  Film,
  Flame,
  RefreshCw,
  Search,
  Star,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { anilistApi } from "@/services/anilist";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import type { AniListMedia } from "@/types/anilist";
import { startNavigationProgress } from "@/utils/navigation-progress";

const POPULAR_GENRES = [
  { name: "Tất cả", value: null },
  { name: "Action", value: "Action" },
  { name: "Adventure", value: "Adventure" },
  { name: "Comedy", value: "Comedy" },
  { name: "Drama", value: "Drama" },
  { name: "Fantasy", value: "Fantasy" },
  { name: "Romance", value: "Romance" },
  { name: "Sci-Fi", value: "Sci-Fi" },
  { name: "Supernatural", value: "Supernatural" },
];

const TYPE_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "TV", label: "TV Series" },
  { value: "MOVIE", label: "Movie" },
];

export function SearchModal() {
  const router = useRouter();
  const { t } = useI18n();
  const isSearchModalOpen = useAnimeAppStore((s) => s.isSearchModalOpen);
  const closeSearchModal = useAnimeAppStore((s) => s.closeSearchModal);
  const recentSearches = useAnimeAppStore((s) => s.recentSearches);
  const addRecentSearch = useAnimeAppStore((s) => s.addRecentSearch);
  const removeRecentSearch = useAnimeAppStore((s) => s.removeRecentSearch);
  const clearRecentSearches = useAnimeAppStore((s) => s.clearRecentSearches);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState("");
  const [results, setResults] = useState<AniListMedia[]>([]);
  const [trending, setTrending] = useState<AniListMedia[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveFilter = Boolean(
    debouncedQuery.trim() || selectedGenre || selectedType,
  );
  const displayedItems = hasActiveFilter ? results : trending;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 260);
    return () => clearTimeout(timer);
  }, [query]);

  // Reset all state cleanly on close
  useEffect(() => {
    if (!isSearchModalOpen) {
      setQuery("");
      setDebouncedQuery("");
      setSelectedGenre(null);
      setSelectedType("");
      setActiveIndex(-1);
      setSearchError(null);
      return;
    }
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(focusTimer);
  }, [isSearchModalOpen]);

  // Load trending suggestions once when opening empty search modal
  useEffect(() => {
    if (!isSearchModalOpen || trending.length > 0) return;
    const controller = new AbortController();
    anilistApi
      .getSeasonNow(1, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setTrending((res.data || []).slice(0, 6));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isSearchModalOpen, trending.length]);

  const navigateToAnime = useCallback(
    (animeId: number) => {
      if (query.trim().length >= 2) addRecentSearch(query);
      closeSearchModal();
      if (window.location.pathname !== `/anime/${animeId}`) {
        startNavigationProgress();
      }
      router.push(`/anime/${animeId}`);
    },
    [addRecentSearch, closeSearchModal, query, router],
  );

  // Keyboard navigation (Escape, ArrowUp, ArrowDown, Enter)
  useEffect(() => {
    if (!isSearchModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSearchModal();
      } else if (e.key === "ArrowDown" && displayedItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % displayedItems.length);
      } else if (e.key === "ArrowUp" && displayedItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? displayedItems.length - 1 : prev - 1,
        );
      } else if (e.key === "Enter" && activeIndex >= 0) {
        const chosen = displayedItems[activeIndex];
        if (chosen) {
          e.preventDefault();
          navigateToAnime(chosen.id);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSearchModalOpen,
    closeSearchModal,
    displayedItems,
    activeIndex,
    navigateToAnime,
  ]);

  // retryTick deliberately restarts this effect when the user retries a failed search.
  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick is a manual retry trigger.
  useEffect(() => {
    if (!isSearchModalOpen) return;
    const trimmed = debouncedQuery.trim();
    setSearchError(null);
    setActiveIndex(-1);

    if (!trimmed && !selectedType && !selectedGenre) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);

    anilistApi
      .searchAnime(
        {
          q: trimmed || undefined,
          type: selectedType || undefined,
          genres: selectedGenre || undefined,
          ...(trimmed ? {} : { order_by: "popularity", sort: "desc" }),
          limit: 15,
        },
        controller.signal,
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setResults(res.data || []);
        setIsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResults([]);
        setSearchError("Không có kết nối mạng. Vui lòng thử lại.");
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [
    debouncedQuery,
    selectedGenre,
    selectedType,
    isSearchModalOpen,
    retryTick,
  ]);

  if (!isSearchModalOpen) return null;

  const exploreParams = new URLSearchParams();
  if (debouncedQuery.trim()) exploreParams.set("q", debouncedQuery.trim());
  if (selectedGenre) exploreParams.append("genre", selectedGenre);
  if (selectedType) exploreParams.set("format", selectedType);
  const exploreHref = `/explore${exploreParams.toString() ? `?${exploreParams.toString()}` : ""}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("Tìm kiếm anime")}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain flex items-start justify-center pt-6 sm:pt-16 px-3 sm:px-4 pb-6 bg-black/85 md:backdrop-blur-md"
      onClick={closeSearchModal}
    >
      <div
        className="w-full max-w-3xl bg-[#10121b] border border-purple-500/30 rounded-2xl sm:rounded-3xl shadow-2xl shadow-black/95 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 sm:p-5 border-b border-zinc-800/80 bg-[#141724] flex items-center gap-2.5 sm:gap-3.5">
          <Search className="w-5 h-5 sm:w-6 sm:h-6 text-purple-400 shrink-0 ml-1" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Tìm tên anime (Naruto, Frieren, One Piece...)")}
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-lg font-bold text-white placeholder:text-zinc-500 focus:outline-none tracking-normal"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition shrink-0 cursor-pointer"
              title={t("Xoá")}
              aria-label={t("Xoá")}
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={closeSearchModal}
            className="sm:hidden px-2.5 py-1 rounded-lg bg-zinc-800 text-xs font-bold text-zinc-300 shrink-0"
          >
            {t("Đóng")}
          </button>
          <kbd className="hidden sm:inline-block text-xs font-semibold px-2 py-1 rounded-md bg-zinc-800 text-zinc-400 border border-zinc-700 select-none">
            ESC
          </kbd>
        </div>

        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-zinc-800/60 bg-[#0e1017] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedType(opt.value)}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${selectedType === opt.value ? "bg-[#7950f2] text-white shadow-md shadow-purple-600/30" : "bg-[#181a26] text-zinc-400 hover:text-white border border-purple-500/20"}`}
              >
                {t(opt.label)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
            {POPULAR_GENRES.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => setSelectedGenre(g.value)}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${selectedGenre === g.value ? "bg-purple-600 text-white shadow-md shadow-purple-600/30" : "bg-[#181a26] text-zinc-400 hover:text-white border border-purple-500/20"}`}
              >
                {g.value === null ? t(g.name) : g.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 max-h-[62vh] sm:max-h-[58vh] overflow-y-auto p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
          {!hasActiveFilter && recentSearches.length > 0 && (
            <div className="space-y-2 pb-2 border-b border-white/[0.07]">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400 px-1">
                <span className="flex items-center gap-1.5">
                  <Clock className="size-3.5 text-zinc-400" />
                  {t("Tìm kiếm gần đây")}
                </span>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="cursor-pointer text-[11px] font-semibold text-zinc-400 hover:text-white"
                >
                  {t("Xoá tất cả")}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] pl-2.5 pr-1 py-1 text-xs text-zinc-200"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(term)}
                      className="cursor-pointer hover:text-violet-300"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentSearch(term)}
                      aria-label={t("Xoá")}
                      className="cursor-pointer rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs sm:text-sm text-zinc-400 font-bold px-1 pb-1">
            <span className="flex items-center gap-1.5">
              {hasActiveFilter ? (
                <>
                  <Search className="w-4 h-4 text-purple-400" />
                  <span>
                    {t("Kết quả tìm kiếm")} ({results.length})
                  </span>
                </>
              ) : (
                <>
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>{t("Đang hot mùa này")}</span>
                </>
              )}
            </span>
            {isLoading && (
              <span className="text-purple-400 animate-pulse font-medium">
                {t("Đang tìm...")}
              </span>
            )}
          </div>

          {isLoading && results.length === 0 ? (
            <div className="space-y-2.5 pt-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 sm:h-24 bg-zinc-900/70 rounded-2xl animate-pulse border border-zinc-800"
                />
              ))}
            </div>
          ) : searchError ? (
            <div className="py-10 text-center text-zinc-400 space-y-3">
              <Film className="w-11 h-11 mx-auto text-zinc-600" />
              <p className="text-sm sm:text-base font-bold text-zinc-200">
                {t(searchError)}
              </p>
              <button
                type="button"
                onClick={() => setRetryTick((tick) => tick + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t("Thử tìm lại")}</span>
              </button>
            </div>
          ) : hasActiveFilter && results.length === 0 ? (
            <div className="py-10 text-center text-zinc-400 space-y-2">
              <Film className="w-11 h-11 mx-auto text-zinc-600" />
              <p className="text-sm sm:text-base font-bold text-zinc-200">
                {t("Không tìm thấy anime phù hợp")}
              </p>
              <p className="text-xs text-zinc-400">
                {t("Hãy thử tìm kiếm với từ khoá khác hoặc bỏ bớt bộ lọc.")}
              </p>
            </div>
          ) : (
            displayedItems.map((anime, idx) => {
              const poster =
                anime.coverImage?.extraLarge || anime.coverImage?.large || "";
              const displayTitle =
                anime.title?.english || anime.title?.romaji || "Unknown";
              const nativeTitle = anime.title?.native;
              const score = anime.averageScore
                ? +(anime.averageScore / 10).toFixed(2)
                : null;
              const format = anime.format === "TV_SHORT" ? "TV" : anime.format;
              const isHighlighted = idx === activeIndex;

              return (
                <Link
                  key={anime.id}
                  href={`/anime/${anime.id}`}
                  onClick={() => {
                    if (query.trim().length >= 2) addRecentSearch(query);
                    closeSearchModal();
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`group flex items-center justify-between p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer shadow-md gap-2.5 ${
                    isHighlighted
                      ? "bg-[#1f2438] border-purple-400/70 shadow-xl shadow-purple-600/20"
                      : "bg-[#141724]/80 hover:bg-[#1f2438] border-purple-500/20 hover:border-purple-500/60"
                  }`}
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                    <div className="w-12 h-16 sm:w-16 sm:h-22 rounded-xl overflow-hidden bg-zinc-900 shrink-0 border border-zinc-800 shadow-md">
                      {poster && (
                        <img
                          src={poster}
                          alt={displayTitle}
                          className="size-full object-cover group-hover:scale-103 transition-transform"
                        />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1 flex-1">
                      <p className="text-sm sm:text-lg font-bold text-white group-hover:text-purple-300 line-clamp-1 transition-colors">
                        {displayTitle}
                      </p>
                      {nativeTitle && nativeTitle !== displayTitle && (
                        <p className="text-[11px] sm:text-xs text-zinc-400 truncate">
                          {nativeTitle}
                        </p>
                      )}
                      <div className="flex items-center gap-2 text-[11px] sm:text-xs text-zinc-300 flex-wrap pt-0.5">
                        {format && (
                          <span className="font-bold text-purple-300 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-500/30">
                            {format}
                          </span>
                        )}
                        {anime.episodes && (
                          <span className="font-medium text-zinc-400">
                            {anime.episodes} {t("tập")}
                          </span>
                        )}
                        {anime.seasonYear && (
                          <span className="font-medium text-zinc-400">
                            {t("Năm")} {anime.seasonYear}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {score && (
                    <div className="flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 font-black text-xs sm:text-sm shrink-0 shadow-sm">
                      <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-400 text-amber-400" />
                      <span>{score}</span>
                    </div>
                  )}
                </Link>
              );
            })
          )}
        </div>

        <div className="px-4 sm:px-5 py-2.5 sm:py-3 border-t border-zinc-800/80 bg-[#0c0d14] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-zinc-400">
          <span>{t("Dùng ↑↓ Enter để chọn · ESC để đóng")}</span>
          {hasActiveFilter && (
            <Link
              href={exploreHref}
              onClick={() => {
                if (query.trim().length >= 2) addRecentSearch(query);
                closeSearchModal();
              }}
              className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200"
            >
              <span>{t("Xem trong Khám phá")}</span>
              <ArrowRight className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
