"use client";

import {
  Bookmark,
  Download,
  History,
  Info,
  LogIn,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { Footer } from "@/components/Footer";
import { AniListSyncCard } from "@/components/library/AniListSyncCard";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/i18n/LocaleProvider";
import {
  type SavedAnimeItem,
  useAnimeAppStore,
  type WatchlistStatus,
} from "@/store/useAnimeAppStore";
import { indexEpisodeProgress, useUserStore } from "@/store/useUserStore";
import { formatRelativeDay, formatTime } from "@/utils/date-time";
import {
  getWatchAction,
  translateWatchActionLabel,
} from "@/utils/watch-action";

const STATUS_OPTIONS: Array<{ value: WatchlistStatus | "all"; label: string }> =
  [
    { value: "all", label: "Tất cả" },
    { value: "watching", label: "Đang xem" },
    { value: "plan_to_watch", label: "Muốn xem" },
    { value: "completed", label: "Hoàn thành" },
    { value: "on_hold", label: "Tạm dừng" },
    { value: "dropped", label: "Bỏ dở" },
  ];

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
  const personalReviews = useAnimeAppStore((s) => s.personalReviews);
  const toggleBookmark = useAnimeAppStore((s) => s.toggleBookmark);
  const setWatchlistStatus = useAnimeAppStore((s) => s.setWatchlistStatus);
  const removeFromHistory = useAnimeAppStore((s) => s.removeFromHistory);
  const clearHistory = useAnimeAppStore((s) => s.clearHistory);
  const restoreHistory = useAnimeAppStore((s) => s.restoreHistory);
  const importLibraryData = useAnimeAppStore((s) => s.importLibraryData);

  const isAuthenticated = useUserStore((s) => s.isAuthenticated);
  const login = useUserStore((s) => s.login);
  const isAuthLoading = useUserStore((s) => s.isLoading);
  const watchProgress = useUserStore((s) => s.watchProgress);
  const clearAnimeProgress = useUserStore((s) => s.clearAnimeProgress);
  const mergeWatchProgress = useUserStore((s) => s.mergeWatchProgress);

  const [filterText, setFilterText] = useState("");
  const [statusFilter, setStatusFilter] = useState<WatchlistStatus | "all">(
    "all",
  );
  const [deletedHistoryBackup, setDeletedHistoryBackup] = useState<
    SavedAnimeItem[] | null
  >(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const savedIds = useMemo(
    () => new Set(watchlist.map((item) => item.id)),
    [watchlist],
  );
  const progressByAnime = useMemo(
    () => indexEpisodeProgress(watchProgress),
    [watchProgress],
  );
  const historyById = useMemo(
    () => new Map(history.map((item) => [item.id, item])),
    [history],
  );

  const rawItems = activeTab === "watchlist" ? watchlist : history;
  const items = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return rawItems.filter((item) => {
      if (activeTab === "watchlist" && statusFilter !== "all") {
        const st = item.status ?? "plan_to_watch";
        if (st !== statusFilter) return false;
      }
      if (!q) return true;
      const title = (item.titleEnglish || item.title || "").toLowerCase();
      return title.includes(q) || item.title.toLowerCase().includes(q);
    });
  }, [rawItems, filterText, activeTab, statusFilter]);

  const handleClearHistory = () => {
    setDeletedHistoryBackup(history);
    clearHistory();
  };

  const handleUndoClear = () => {
    if (!deletedHistoryBackup) return;
    restoreHistory(deletedHistoryBackup);
    setDeletedHistoryBackup(null);
  };

  const handleExportJson = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      watchlist,
      history,
      personalReviews,
      watchProgress,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `anivfx-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(t("Đã xuất file sao lưu thành công."));
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        watchlist?: SavedAnimeItem[];
        history?: SavedAnimeItem[];
        personalReviews?: Record<
          number,
          { rating: number | null; note: string }
        >;
        watchProgress?: typeof watchProgress;
      };
      importLibraryData({
        watchlist: parsed.watchlist,
        history: parsed.history,
        personalReviews: parsed.personalReviews,
      });
      if (parsed.watchProgress && typeof parsed.watchProgress === "object") {
        mergeWatchProgress(parsed.watchProgress);
      }
      setBackupNotice(t("Đã khôi phục dữ liệu sao lưu."));
    } catch {
      setBackupNotice(t("File sao lưu không hợp lệ."));
    }
  };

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

        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border border-white/10 text-xs font-semibold transition"
            title={t("Xuất sao lưu")}
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">{t("Xuất sao lưu")}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border border-white/10 text-xs font-semibold transition"
            title={t("Nhập sao lưu")}
          >
            <Upload className="size-3.5" />
            <span className="hidden sm:inline">{t("Nhập sao lưu")}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportJson(e)}
            className="hidden"
          />

          {activeTab === "history" && history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="px-3 py-2.5 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 text-xs font-bold transition cursor-pointer"
            >
              {t("Xóa tất cả")}
            </button>
          )}
        </div>
      </div>

      {deletedHistoryBackup && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span>{t("Đã xóa toàn bộ lịch sử xem.")}</span>
          <button
            type="button"
            onClick={handleUndoClear}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1 font-bold text-amber-100 hover:bg-amber-500/30"
          >
            <RotateCcw className="size-3.5" />
            {t("Hoàn tác")}
          </button>
        </div>
      )}

      {backupNotice && (
        <p className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-4 py-2 text-xs text-violet-200">
          {backupNotice}
        </p>
      )}

      <div className="grid gap-1 sm:grid-cols-2">
        <Link
          href="/library/wrapped"
          className="rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-white/[0.04]"
        >
          <span className="block text-sm font-semibold text-white">
            {t("Anime Wrapped")}
          </span>
          <span className="mt-1 block text-xs text-zinc-400">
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
          <span className="mt-1 block text-xs text-zinc-400">
            {t("Theo dõi tập mới trong 7 ngày tới.")}
          </span>
        </Link>
      </div>

      <AniListSyncCard />

      {!isAuthenticated && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-violet-400/25 bg-gradient-to-r from-violet-950/40 via-[#141724] to-[#141724] px-4 py-3.5">
          <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
            {t(
              "👋 Bạn đang dùng AniVFX ở chế độ khách. Đăng nhập nhanh (10 giây) để xác nhận tài khoản cá nhân và mở khóa đầy đủ trải nghiệm cùng AniList Sync!",
            )}
          </p>
          <button
            type="button"
            disabled={isAuthLoading}
            onClick={() => void login()}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-violet-600/30 transition disabled:opacity-60"
          >
            <LogIn className="size-4" />
            {t("Đăng nhập ngay")}
          </button>
        </div>
      )}

      {rawItems.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {activeTab === "watchlist" ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`cursor-pointer shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === opt.value
                      ? "bg-violet-600 text-white"
                      : "bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  {t(opt.label)}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-400" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={t("Lọc theo tên anime...")}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white/[0.02] space-y-3">
          <p className="text-base sm:text-lg font-bold text-zinc-300">
            {rawItems.length > 0
              ? t("Không tìm thấy anime phù hợp")
              : activeTab === "watchlist"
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
            const review = personalReviews[item.id];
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
            const translatedActionLabel = translateWatchActionLabel(
              action.label,
              t,
            );
            const isSaved = savedIds.has(item.id);

            return (
              <div key={item.id} className="group relative min-w-0">
                <Link
                  href={action.href}
                  aria-label={`${translatedActionLabel}: ${displayTitle}`}
                  className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-zinc-900"
                >
                  <img
                    src={item.coverImage}
                    alt={displayTitle}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  {latest && (
                    <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/70">
                      <div
                        className={`h-full ${
                          latest.progress.completed ||
                          latest.progress.percentage >= 85
                            ? "bg-emerald-400"
                            : "bg-violet-500"
                        }`}
                        style={{
                          width: `${Math.min(100, latest.progress.percentage)}%`,
                        }}
                      />
                    </div>
                  )}
                </Link>

                {review?.rating && (
                  <span className="pointer-events-none absolute left-1.5 top-1.5 z-10 inline-flex items-center gap-0.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-md">
                    <Star className="size-3 fill-current" />
                    {review.rating}/10
                  </span>
                )}

                <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-1">
                  <Link
                    href={`/anime/${item.id}`}
                    title={t("Chi tiết anime")}
                    aria-label={t("Chi tiết anime")}
                    className="inline-flex size-8 items-center justify-center rounded-full bg-black/55 text-white/80 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white"
                  >
                    <Info className="size-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(item)}
                    aria-label={isSaved ? t("Bỏ lưu") : t("Lưu anime")}
                    aria-pressed={isSaved}
                    title={isSaved ? t("Bỏ lưu") : t("Lưu anime")}
                    className={`inline-flex cursor-pointer size-8 items-center justify-center rounded-full backdrop-blur-md transition-colors ${
                      isSaved
                        ? "bg-violet-600 text-white"
                        : "bg-black/55 text-white/80 hover:bg-black/75 hover:text-white"
                    }`}
                  >
                    <Bookmark
                      className={`size-4 ${isSaved ? "fill-current" : ""}`}
                    />
                  </button>
                </div>

                <div className="mt-2 flex min-w-0 items-start gap-1.5">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/anime/${item.id}`}
                      className="block truncate text-sm font-semibold leading-5 text-zinc-100 transition-colors duration-150 group-hover:text-violet-200"
                      title={displayTitle}
                    >
                      {displayTitle}
                    </Link>
                    <Link
                      href={action.href}
                      className="mt-0.5 block truncate text-[11px] font-semibold text-violet-300 hover:text-violet-200"
                    >
                      {translatedActionLabel}
                    </Link>
                    <p
                      className={`mt-0.5 truncate text-[11px] ${latest ? "text-emerald-300" : "text-zinc-400"}`}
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
                        (item.year ?? item.format ?? t("Chưa rõ"))
                      )}
                    </p>
                    {activeTab === "watchlist" && (
                      <select
                        value={item.status ?? "plan_to_watch"}
                        onChange={(e) =>
                          setWatchlistStatus(
                            item.id,
                            e.target.value as WatchlistStatus,
                          )
                        }
                        aria-label={t("Trạng thái")}
                        className="mt-1.5 w-full cursor-pointer rounded-lg border border-white/10 bg-[#141724] px-2 py-1 text-[11px] font-medium text-zinc-300 focus:border-violet-400 focus:outline-none"
                      >
                        {STATUS_OPTIONS.filter((o) => o.value !== "all").map(
                          (opt) => (
                            <option key={opt.value} value={opt.value}>
                              {t(opt.label)}
                            </option>
                          ),
                        )}
                      </select>
                    )}
                  </div>
                  {activeTab === "history" && (
                    <button
                      type="button"
                      onClick={() => {
                        removeFromHistory(item.id);
                        clearAnimeProgress(item.id);
                      }}
                      className="mt-0.5 inline-flex cursor-pointer size-7 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-rose-950/40 hover:text-rose-300"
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
