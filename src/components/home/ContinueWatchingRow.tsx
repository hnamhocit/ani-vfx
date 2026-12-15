"use client";

import { Play, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import {
  type SavedAnimeItem,
  useAnimeAppStore,
} from "@/store/useAnimeAppStore";
import { indexEpisodeProgress, useUserStore } from "@/store/useUserStore";
import { formatRelativeDay, formatTime } from "@/utils/date-time";
import {
  getWatchAction,
  translateWatchActionLabel,
} from "@/utils/watch-action";

export function ContinueWatchingRow() {
  const { t, locale } = useI18n();
  const history = useAnimeAppStore((s) => s.history);
  const watchlist = useAnimeAppStore((s) => s.watchlist);
  const watchProgress = useUserStore((s) => s.watchProgress);
  const clearAnimeProgress = useUserStore((s) => s.clearAnimeProgress);

  const items = useMemo(() => {
    const progressByAnime = indexEpisodeProgress(watchProgress);
    const metaMap = new Map<number, SavedAnimeItem>();
    for (const item of watchlist) metaMap.set(item.id, item);
    for (const item of history) metaMap.set(item.id, item);

    const list: Array<{
      meta: SavedAnimeItem;
      episode: number;
      currentTime: number;
      duration: number;
      percentage: number;
      updatedAt: number;
      href: string;
      actionLabel: string;
    }> = [];

    for (const [animeId, entry] of progressByAnime.entries()) {
      if (!entry.latest) continue;
      const meta = metaMap.get(animeId);
      if (!meta) continue;
      const action = getWatchAction(
        animeId,
        entry.latest,
        meta.releasedEpisodes ?? meta.episodes,
      );
      list.push({
        meta,
        episode: entry.latest.episode,
        currentTime: entry.latest.progress.currentTime,
        duration: entry.latest.progress.duration,
        percentage: entry.latest.progress.percentage,
        updatedAt: entry.latest.progress.updatedAt,
        href: action.href,
        actionLabel: action.label,
      });
    }

    return list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 10);
  }, [history, watchlist, watchProgress]);

  if (items.length === 0) return null;

  return (
    <section aria-label={t("Tiếp tục xem")} className="space-y-3 sm:space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg sm:text-xl md:text-2xl font-black text-white flex items-center gap-2">
            <RotateCcw className="size-5 text-violet-400 shrink-0" />
            <span>{t("Tiếp tục xem")}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
            {t("Quay lại đúng tập và đoạn bạn đang xem dở")}
          </p>
        </div>
        <Link
          href="/library?tab=history"
          className="text-xs sm:text-sm font-semibold text-violet-300 hover:text-violet-200 transition-colors shrink-0"
        >
          {t("Xem tất cả")}
        </Link>
      </div>

      <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 no-scrollbar snap-x">
        {items.map((item) => {
          const title = item.meta.titleEnglish || item.meta.title;
          return (
            <div
              key={item.meta.id}
              className="group relative w-[240px] sm:w-[270px] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#121420] hover:border-violet-400/50 transition-all shadow-lg"
            >
              <Link
                href={item.href}
                className="flex items-center gap-3 p-2.5 pr-9"
              >
                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  {item.meta.coverImage && (
                    <img
                      src={item.meta.coverImage}
                      alt={title}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play className="size-5 fill-white text-white" />
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className="truncate text-sm font-bold text-white group-hover:text-violet-200 transition-colors"
                    title={title}
                  >
                    {title}
                  </p>
                  <p className="truncate text-xs font-semibold text-violet-300">
                    {translateWatchActionLabel(item.actionLabel, t)}
                  </p>
                  <p className="text-[11px] text-zinc-400 tabular-nums">
                    {formatTime(item.currentTime)} / {formatTime(item.duration)}{" "}
                    · {formatRelativeDay(item.updatedAt, locale)}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => clearAnimeProgress(item.meta.id)}
                title={t("Ẩn khỏi Tiếp tục xem")}
                aria-label={t("Ẩn khỏi Tiếp tục xem")}
                className="absolute right-2 top-2 z-10 cursor-pointer rounded-lg p-1 text-zinc-400 opacity-70 hover:bg-white/10 hover:text-white hover:opacity-100 transition"
              >
                <X className="size-3.5" />
              </button>

              <div className="h-1 w-full bg-white/10">
                <div
                  className={`h-full transition-all ${
                    item.percentage >= 85 ? "bg-emerald-400" : "bg-violet-500"
                  }`}
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
