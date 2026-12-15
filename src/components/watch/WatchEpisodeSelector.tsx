"use client";

import {
  ArrowDownUp,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Play,
  Search,
  Tv,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EpisodeProgressBar } from "@/components/shared/EpisodeProgressBar";
import { useI18n } from "@/i18n/LocaleProvider";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";
import { formatTime } from "@/utils/date-time";
import { listAnimeEpisodes } from "@/utils/episodes";

const CHUNK_SIZE = 100;

export function WatchEpisodeSelector() {
  const { t } = useI18n();
  // Subscribe directly to watchProgress so watched checkmarks & bars update live
  const watchProgress = useUserStore((s) => s.watchProgress);

  const animeId = useWatchStore((s) => s.animeId);
  const anime = useWatchStore((s) => s.anime);
  const episodes = useWatchStore((s) => s.episodes);
  const currentEpisode = useWatchStore((s) => s.currentEpisode);
  const episodeSearch = useWatchStore((s) => s.episodeSearch);
  const setEpisodeSearch = useWatchStore((s) => s.setEpisodeSearch);
  const selectEpisode = useWatchStore((s) => s.selectEpisode);

  const episodeGridRef = useRef<HTMLDivElement | null>(null);
  const activeButtonRef = useRef<HTMLButtonElement | null>(null);

  const allEpisodes = useMemo(
    () => listAnimeEpisodes(anime, episodes),
    [anime, episodes],
  );
  const totalEpisodes = allEpisodes.length;

  const watchedCount = useMemo(() => {
    if (!animeId) return 0;
    const prefix = `${animeId}_`;
    let count = 0;
    for (const [key, prog] of Object.entries(watchProgress)) {
      if (key.startsWith(prefix) && (prog.completed || prog.percentage >= 85)) {
        count++;
      }
    }
    return count;
  }, [animeId, watchProgress]);

  const [selectedChunk, setSelectedChunk] = useState(0);
  const [newestFirst, setNewestFirst] = useState(false);

  const currentChunk = Math.max(
    0,
    Math.floor((Math.max(1, currentEpisode) - 1) / CHUNK_SIZE),
  );

  useEffect(() => {
    if (currentEpisode > 0) {
      setSelectedChunk(Math.floor((currentEpisode - 1) / CHUNK_SIZE));
    }
  }, [currentEpisode]);

  useEffect(() => {
    if (currentEpisode <= 0 || selectedChunk < 0) return;
    const grid = episodeGridRef.current;
    const btn = activeButtonRef.current;
    if (!grid || !btn) return;
    // Scroll only inside the episode list container so the page window stays on the player
    const btnTop = btn.offsetTop;
    const btnBottom = btnTop + btn.offsetHeight;
    if (btnTop < grid.scrollTop) {
      grid.scrollTop = btnTop;
    } else if (btnBottom > grid.scrollTop + grid.clientHeight) {
      grid.scrollTop = btnBottom - grid.clientHeight;
    }
  }, [currentEpisode, selectedChunk]);

  const chunks = useMemo(() => {
    if (totalEpisodes <= CHUNK_SIZE) return [];
    const totalChunks = Math.ceil(totalEpisodes / CHUNK_SIZE);
    return Array.from({ length: totalChunks }, (_, idx) => {
      const start = idx * CHUNK_SIZE + 1;
      const end = Math.min((idx + 1) * CHUNK_SIZE, totalEpisodes);
      return { index: idx, label: `${start} – ${end}` };
    });
  }, [totalEpisodes]);

  const visibleEpisodes = useMemo(() => {
    const query = episodeSearch.trim();
    if (query) {
      const numericQuery = query.replace(/\D/g, "");
      const exactNum = numericQuery ? Number(numericQuery) : null;
      const matches = allEpisodes.filter((ep) =>
        String(ep.id).includes(numericQuery || query),
      );
      if (exactNum !== null) {
        matches.sort((a, b) =>
          a.id === exactNum ? -1 : b.id === exactNum ? 1 : a.id - b.id,
        );
      }
      return matches.slice(0, 120);
    }

    const slice =
      chunks.length === 0
        ? allEpisodes
        : allEpisodes.slice(
            selectedChunk * CHUNK_SIZE,
            selectedChunk * CHUNK_SIZE + CHUNK_SIZE,
          );
    return newestFirst ? [...slice].reverse() : slice;
  }, [allEpisodes, episodeSearch, chunks.length, selectedChunk, newestFirst]);

  if (!anime || !animeId || totalEpisodes === 0) return null;

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseInt(episodeSearch.replace(/\D/g, ""), 10);
    if (!Number.isNaN(target) && target >= 1 && target <= totalEpisodes) {
      selectEpisode(target);
      setEpisodeSearch("");
    }
  };

  return (
    <section className="space-y-3.5 p-4 sm:p-5 rounded-2xl bg-[#111320] border border-white/10 shadow-xl">
      <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tv className="w-5 h-5 text-emerald-400 shrink-0" />
            <h3 className="font-heading text-base font-black text-white">
              {t("Chọn tập phim")}
            </h3>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-950/80 text-purple-300 border border-purple-500/30 tabular-nums">
              {totalEpisodes} {t("tập")}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {watchedCount > 0 && (
              <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                {watchedCount}/{totalEpisodes} {t("đã xem")}
              </span>
            )}
            <button
              type="button"
              onClick={() => setNewestFirst((v) => !v)}
              title={newestFirst ? t("Tập cũ trước") : t("Tập mới trước")}
              aria-pressed={newestFirst}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-white/10 hover:text-white aria-pressed:border-violet-400/40 aria-pressed:bg-violet-500/20 aria-pressed:text-violet-100 transition"
            >
              <ArrowDownUp className="size-3" />
              <span>{newestFirst ? "N→1" : "1→N"}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickJump} className="relative w-full">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            inputMode="numeric"
            value={episodeSearch}
            onChange={(e) => setEpisodeSearch(e.target.value)}
            placeholder={t("Tìm tập ({total})...", { total: totalEpisodes })}
            className="w-full bg-[#171a29] border border-white/10 rounded-xl pl-9 pr-16 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-400 transition"
          />
          {episodeSearch.trim() && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEpisodeSearch("")}
                aria-label={t("Xoá")}
                className="p-1 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <button
                type="submit"
                title={t("Nhảy tới tập này")}
                className="p-1 rounded-lg bg-purple-600 text-white hover:bg-purple-500 transition cursor-pointer"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </form>

        {chunks.length > 0 && !episodeSearch.trim() && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={selectedChunk <= 0}
              onClick={() => setSelectedChunk((c) => Math.max(0, c - 1))}
              aria-label={t("Nhóm tập trước")}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#171a29] text-zinc-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition"
            >
              <ChevronLeft className="size-4" />
            </button>

            <select
              value={selectedChunk}
              onChange={(e) => setSelectedChunk(Number(e.target.value))}
              aria-label={t("Chọn khoảng tập")}
              className="min-w-0 flex-1 h-9 cursor-pointer rounded-xl border border-violet-400/35 bg-[#171a29] px-3 text-xs sm:text-sm font-bold text-white focus:border-violet-400 focus:outline-none tabular-nums"
            >
              {chunks.map((chunk) => (
                <option key={chunk.index} value={chunk.index}>
                  {t("Tập")} {chunk.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={selectedChunk >= chunks.length - 1}
              onClick={() =>
                setSelectedChunk((c) => Math.min(chunks.length - 1, c + 1))
              }
              aria-label={t("Nhóm tập tiếp")}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#171a29] text-zinc-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition"
            >
              <ChevronRight className="size-4" />
            </button>

            {selectedChunk !== currentChunk && (
              <button
                type="button"
                onClick={() => setSelectedChunk(currentChunk)}
                className="h-9 shrink-0 cursor-pointer rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                {t("Tập")} {currentEpisode}
              </button>
            )}

            {selectedChunk !== chunks.length - 1 && (
              <button
                type="button"
                onClick={() => setSelectedChunk(chunks.length - 1)}
                className="h-9 shrink-0 cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition"
              >
                {t("Mới nhất")}
              </button>
            )}
          </div>
        )}
      </div>

      {visibleEpisodes.length === 0 ? (
        <p className="py-6 text-center text-xs text-zinc-400">
          {t("Không tìm thấy tập phù hợp.")}
        </p>
      ) : (
        <div
          ref={episodeGridRef}
          className="relative grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-1.5 py-1 pr-1.5 max-h-[360px] overflow-y-auto overscroll-contain"
        >
          {visibleEpisodes.map((ep) => {
            const isCurrent = ep.id === currentEpisode;
            const epProg = watchProgress[`${animeId}_${ep.id}`] ?? null;
            const watched = Boolean(
              epProg?.completed || (epProg?.percentage ?? 0) >= 85,
            );

            return (
              <button
                key={ep.id}
                ref={isCurrent ? activeButtonRef : null}
                type="button"
                onClick={() => {
                  selectEpisode(ep.id);
                  if (episodeSearch.trim()) setEpisodeSearch("");
                }}
                title={
                  epProg && epProg.currentTime > 0
                    ? `${t("Tập")} ${ep.id} - ${t("Đã xem đến")} ${formatTime(epProg.currentTime)}`
                    : `${t("Tập")} ${ep.id}`
                }
                className={`relative flex flex-col items-center justify-center min-h-[38px] px-1.5 py-1.5 rounded-lg border transition-all cursor-pointer font-heading font-bold text-xs sm:text-[13px] tabular-nums active:scale-95 ${
                  isCurrent
                    ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400 ring-1 ring-emerald-400/70 shadow-md shadow-emerald-600/25"
                    : watched
                      ? "bg-[#171a28] text-emerald-400 border-emerald-500/30 hover:border-violet-400"
                      : "bg-[#171926] text-zinc-200 border-white/[0.08] hover:bg-[#22253a] hover:border-violet-400/60 hover:text-white"
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  {isCurrent ? (
                    <Play className="w-3 h-3 fill-current shrink-0" />
                  ) : watched ? (
                    <Check className="w-3 h-3 shrink-0" />
                  ) : null}
                  <span>{ep.id}</span>
                </div>

                {epProg && !isCurrent && (
                  <EpisodeProgressBar
                    percentage={epProg.percentage}
                    watched={watched}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
