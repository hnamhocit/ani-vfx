"use client";

import { Bookmark, History, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { Footer } from "@/components/Footer";
import { AniListSyncCard } from "@/components/library/AniListSyncCard";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { indexEpisodeProgress, useUserStore } from "@/store/useUserStore";
import { formatRelativeDay, formatTime } from "@/utils/date-time";
import {
  getWatchAction,
  translateWatchActionLabel,
} from "@/utils/watch-action";

export default function LibraryPage() {
  return (
    <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col font-sans">
      <Navbar />
      <Suspense fallback={<main className="flex-1" />}>
        <LibraryContent />
      </Suspense>
      <Footer />
    </div>
  );
}

function LibraryContent() {
  const { t, locale } = useI18n();
  const searchParams = useSearchParams();
  const activeTab =
    searchParams.get("tab") === "watchlist" ? "watchlist" : "history";

  const watchlist = useAnimeAppStore((s) => s.watchlist);
  const history = useAnimeAppStore((s) => s.history);
  const toggleBookmark = useAnimeAppStore((s) => s.toggleBookmark);
  const removeFromHistory = useAnimeAppStore((s) => s.removeFromHistory);
  const clearHistory = useAnimeAppStore((s) => s.clearHistory);
  const savedIds = useMemo(
    () => new Set(watchlist.map((item) => item.id)),
    [watchlist],
  );

  const watchProgress = useUserStore((s) => s.watchProgress);
  const progressByAnime = useMemo(
    () => indexEpisodeProgress(watchProgress),
    [watchProgress],
  );

  const items = activeTab === "watchlist" ? watchlist : history;
  const historyById = new Map(history.map((item) => [item.id, item]));

  return (
    <main className="flex-1 max-w-7xl 2xl:max-w-[1540px] w-full mx-auto px-4 sm:px-6 md:px-8 py-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">
            {t("Thư viện cá nhân")}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            {t("Quản lý tủ phim đã lưu, lịch sử xem và tiến độ từng tập")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/library?tab=history"
            aria-current={activeTab === "history" ? "page" : undefined}
            scroll={false}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
              activeTab === "history"
                ? "bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-600/30"
                : "bg-[#141724] text-zinc-300 border-purple-500/20 hover:text-white"
            }`}
          >
            <History className="w-4 h-4" />
            <span>
              {t("Lịch sử xem")} ({history.length})
            </span>
          </Link>

          <Link
            href="/library?tab=watchlist"
            aria-current={activeTab === "watchlist" ? "page" : undefined}
            scroll={false}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
              activeTab === "watchlist"
                ? "bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-600/30"
                : "bg-[#141724] text-zinc-300 border-purple-500/20 hover:text-white"
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>
              {t("Đã lưu")} ({watchlist.length})
            </span>
          </Link>

          {activeTab === "history" && history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="px-3 py-2.5 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 text-xs font-bold transition cursor-pointer"
            >
              {t("Xóa tất cả")}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-1 sm:grid-cols-2">
        <Link
          href="/library/wrapped"
          className="rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-white/[0.04]"
        >
          <span className="block text-sm font-semibold text-white">
            {t("Anime Wrapped")}
          </span>
          <span className="mt-1 block text-xs text-zinc-500">
            {t("Xem thời gian, thể loại và anime bạn xem nhiều nhất.")}
          </span>
        </Link>
        <Link
          href="/schedule"
          className="rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-white/[0.04]"
        >
          <span className="block text-sm font-semibold text-white">
            {t("Lịch phát sóng tuần")}
          </span>
          <span className="mt-1 block text-xs text-zinc-500">
            {t("Theo dõi tập mới trong 7 ngày tới.")}
          </span>
        </Link>
      </div>

      <AniListSyncCard />

      {items.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white/[0.02] space-y-3">
          <p className="text-base sm:text-lg font-bold text-zinc-300">
            {activeTab === "watchlist"
              ? t("Bạn chưa lưu bộ anime nào.")
              : t("Chưa có lịch sử xem gần đây.")}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold transition"
          >
            {t("Khám phá anime ngay")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
          {items.map((item) => {
            const displayTitle = item.titleEnglish || item.title;
            const animeProgress = progressByAnime.get(item.id);
            const watchedEps = animeProgress?.watchedEpisodes ?? [];
            const latest = animeProgress?.latest ?? null;
            const historyItem = historyById.get(item.id);
            const releaseInfo =
              historyItem && historyItem.timestamp >= item.timestamp
                ? historyItem
                : item;
            const action = getWatchAction(
              item.id,
              latest,
              releaseInfo.releasedEpisodes ?? item.releasedEpisodes,
            );
            const isSaved = savedIds.has(item.id);

            return (
              <div key={item.id} className="group relative min-w-0">
                <Link
                  href={action.href}
                  aria-label={`${translateWatchActionLabel(action.label, t)}: ${displayTitle}`}
                  className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-zinc-900"
                >
                  <img
                    src={item.coverImage}
                    alt={displayTitle}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </Link>

                <button
                  type="button"
                  onClick={() => toggleBookmark(item)}
                  aria-label={isSaved ? t("Bỏ lưu") : t("Lưu anime")}
                  aria-pressed={isSaved}
                  title={isSaved ? t("Bỏ lưu") : t("Lưu anime")}
                  className={`absolute right-1.5 top-1.5 z-10 inline-flex size-8 items-center justify-center rounded-full backdrop-blur-md transition-colors ${
                    isSaved
                      ? "bg-violet-600 text-white"
                      : "bg-black/55 text-white/80 hover:bg-black/75 hover:text-white"
                  }`}
                >
                  <Bookmark
                    className={`size-4 ${isSaved ? "fill-current" : ""}`}
                  />
                </button>

                <div className="mt-2 flex min-w-0 items-start gap-1.5">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={action.href}
                      className="block truncate text-sm font-semibold leading-5 text-zinc-100 transition-colors duration-150 group-hover:text-violet-200"
                      title={displayTitle}
                    >
                      {displayTitle}
                    </Link>
                    <p
                      className={`mt-1 truncate text-[11px] ${latest ? "text-emerald-300" : "text-zinc-500"}`}
                    >
                      {latest ? (
                        <>
                          {formatRelativeDay(latest.progress.updatedAt, locale)}
                          {" · "}
                          {t("Tập")} {latest.episode} (
                          {formatTime(latest.progress.currentTime)})
                        </>
                      ) : watchedEps.length > 0 ? (
                        <>
                          {t("Đã xem")} {watchedEps.length} {t("tập")}
                        </>
                      ) : item.score ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Star className="size-3 fill-current" />{" "}
                          {item.score.toFixed(1)}
                        </span>
                      ) : (
                        <>{item.year ?? item.format ?? t("Chưa rõ")}</>
                      )}
                    </p>
                  </div>
                  {activeTab === "history" && (
                    <button
                      type="button"
                      onClick={() => removeFromHistory(item.id)}
                      className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-rose-950/40 hover:text-rose-300"
                      title={t("Xóa khỏi lịch sử")}
                      aria-label={t("Xóa khỏi lịch sử")}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
