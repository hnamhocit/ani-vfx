"use client";

import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { indexEpisodeProgress, useUserStore } from "@/store/useUserStore";
import type { AnimeSeasonItem } from "@/types/anilist";

interface SeasonGridProps {
  seasonList: AnimeSeasonItem[];
  currentAnimeId: number;
  mode?: "detail" | "watch";
}

const RELATION_LABELS: Record<string, string> = {
  PREQUEL: "Phần trước",
  SEQUEL: "Phần tiếp theo",
  PARENT: "Phần hiện tại",
  SIDE_STORY: "Ngoại truyện",
  SPIN_OFF: "Spin-off",
};

export function SeasonGrid({
  seasonList,
  currentAnimeId,
  mode = "detail",
}: SeasonGridProps) {
  const { t } = useI18n();
  const watchProgress = useUserStore((state) => state.watchProgress);
  const progressByAnime = useMemo(
    () => indexEpisodeProgress(watchProgress),
    [watchProgress],
  );
  const pageSize = mode === "watch" ? 6 : 8;
  const totalPages = Math.max(1, Math.ceil(seasonList.length / pageSize));
  const currentItemIndex = useMemo(
    () =>
      seasonList.findIndex(
        (season) => Boolean(season.isCurrent) || season.id === currentAnimeId,
      ),
    [seasonList, currentAnimeId],
  );
  const initialPage =
    currentItemIndex >= 0 ? Math.floor(currentItemIndex / pageSize) + 1 : 1;
  const [page, setPage] = useState(initialPage);

  useEffect(() => {
    setPage(initialPage);
  }, [initialPage]);

  if (seasonList.length <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const visibleSeasons = seasonList.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <section className="space-y-3 select-none">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <Layers
            aria-hidden="true"
            className="size-5 shrink-0 text-violet-300"
          />
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-white sm:text-lg">
              {t("Thứ tự xem & các phần phim")} ({seasonList.length})
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              {t("Theo dõi trình tự phát hành và tiến độ từng phần.")}
            </p>
          </div>
        </div>

        {totalPages > 1 && (
          <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={safePage <= 1}
              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-35"
              aria-label={t("Trang trước")}
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-xs tabular-nums text-zinc-500">
              {t("Trang {page}", { page: safePage })} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setPage((value) => Math.min(totalPages, value + 1))
              }
              disabled={safePage >= totalPages}
              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-35"
              aria-label={t("Trang tiếp")}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-y-1 sm:grid-cols-2 sm:gap-x-4 xl:grid-cols-3">
        {visibleSeasons.map((season, itemIndex) => {
          const isCurrent =
            Boolean(season.isCurrent) || season.id === currentAnimeId;
          const isUnreleased = Boolean(season.unreleased);
          const relationLabel = t(
            RELATION_LABELS[season.relationType] || season.relationType,
          );
          const watchedCount =
            progressByAnime.get(season.id)?.watchedEpisodes.length ?? 0;
          const isWatched = Boolean(
            season.episodes && watchedCount >= season.episodes,
          );
          const stepNumber = (safePage - 1) * pageSize + itemIndex + 1;
          const stepLabel = isWatched
            ? t("Đã xem xong")
            : watchedCount
              ? t("Đã xem") +
                " " +
                watchedCount +
                (season.episodes ? `/${season.episodes}` : ` ${t("tập")}`)
              : null;
          const meta = [relationLabel, season.year].filter(Boolean).join(" · ");
          const initial = season.title.trim().charAt(0).toLocaleUpperCase();

          const row = (
            <div className="flex min-w-0 items-center gap-2.5 py-2.5">
              <span
                className={
                  "grid size-6 shrink-0 place-items-center rounded-full border text-[10px] font-semibold " +
                  (isWatched
                    ? "border-emerald-400/30 text-emerald-300"
                    : "border-white/10 text-zinc-500")
                }
              >
                {isWatched ? "✓" : stepNumber}
              </span>
              {season.coverImage ? (
                <img
                  src={season.coverImage}
                  alt=""
                  width={44}
                  height={60}
                  loading="lazy"
                  decoding="async"
                  className="h-[60px] w-11 shrink-0 object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="grid h-[60px] w-11 shrink-0 place-items-center bg-white/[0.04] text-sm font-semibold text-zinc-500"
                >
                  {initial || "?"}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-start gap-1.5">
                  {isCurrent && !isUnreleased && (
                    <span
                      aria-hidden="true"
                      title={t("Đang xem")}
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-violet-400"
                    />
                  )}
                  <span className="line-clamp-2 min-w-0 text-sm font-semibold leading-snug text-zinc-100">
                    {season.title}
                  </span>
                  {isUnreleased && (
                    <span className="shrink-0 pt-0.5 text-[10px] text-zinc-500">
                      {t("Chưa ra mắt")}
                    </span>
                  )}
                </span>
                <span className="mt-1 block truncate text-[11px] text-zinc-500">
                  {meta}
                </span>
                {stepLabel && (
                  <span
                    className={
                      "mt-1 block truncate text-[11px] " +
                      (isWatched ? "text-emerald-300/75" : "text-zinc-500")
                    }
                  >
                    {stepLabel}
                  </span>
                )}
              </span>
            </div>
          );

          if (isUnreleased && !isCurrent) {
            return (
              <div key={season.id} className="opacity-55">
                {row}
              </div>
            );
          }
          if (isCurrent) {
            return (
              <div key={season.id} aria-current="page" className="min-w-0">
                {row}
              </div>
            );
          }

          const href =
            mode === "watch"
              ? `/anime/${season.id}/watch?ep=1`
              : `/anime/${season.id}`;
          return (
            <Link
              key={season.id}
              href={href}
              className="block min-w-0 hover:bg-white/[0.035] focus-visible:outline-2 focus-visible:outline-violet-300"
            >
              {row}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
