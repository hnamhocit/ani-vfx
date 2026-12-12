import { Check, Play } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { EpisodeProgressBar } from "@/components/shared/EpisodeProgressBar";
import { useI18n } from "@/i18n/LocaleProvider";
import { getLatestEpisodeProgress, useUserStore } from "@/store/useUserStore";

export interface DetailEpisodeItem {
  id: number;
  title?: string;
  filler?: boolean;
}

export function DetailEpisodeLinks({
  animeId,
  visibleEpisodes,
  episodeViewMode,
}: {
  animeId: number;
  visibleEpisodes: DetailEpisodeItem[];
  episodeViewMode: "grid" | "list";
}) {
  const { t } = useI18n();
  const isWatched = useUserStore((s) => s.isWatched);
  const getProgress = useUserStore((s) => s.getProgress);
  const watchProgress = useUserStore((s) => s.watchProgress);
  const currentEpisode = useMemo(() => {
    const latest = getLatestEpisodeProgress(watchProgress, animeId);
    return latest &&
      !latest.progress.completed &&
      latest.progress.percentage < 85
      ? latest.episode
      : null;
  }, [watchProgress, animeId]);
  return episodeViewMode === "grid" ? (
    <div className="flex max-h-[400px] max-w-[42rem] flex-wrap gap-1.5 overflow-y-auto pb-1">
      {visibleEpisodes.map((ep) => {
        const watched = isWatched(animeId, ep.id);
        const isCurrent = currentEpisode === ep.id;
        const epProg = getProgress(animeId, ep.id);
        const episodeTitle =
          ep.title && ep.title !== `Episode ${ep.id}`
            ? `${t("Tập")} ${ep.id}: ${ep.title}`
            : `${t("Tập")} ${ep.id}`;

        return (
          <Link
            key={ep.id}
            href={`/anime/${animeId}/watch?ep=${ep.id}`}
            title={episodeTitle + (isCurrent ? ` · ${t("Đang xem")}` : "")}
            aria-current={isCurrent ? "step" : undefined}
            className={`group relative flex size-10 shrink-0 flex-col items-center justify-center rounded-md text-zinc-200 transition-colors focus-visible:outline-2 focus-visible:outline-violet-300 active:scale-95 ${
              isCurrent
                ? "bg-violet-400/20 text-violet-100 ring-1 ring-violet-400/50"
                : watched
                  ? "bg-white/[0.025] text-zinc-500 hover:bg-white/[0.06]"
                  : "bg-white/[0.045] hover:bg-white/[0.1] hover:text-white"
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <span className="font-heading text-sm font-semibold tabular-nums">
                {ep.id}
              </span>
            </div>
            {watched && (
              <Check
                aria-hidden="true"
                className="absolute right-1 top-1 size-2.5 text-emerald-400/75"
              />
            )}

            {epProg && (
              <EpisodeProgressBar
                percentage={epProg.percentage}
                watched={watched}
                className="absolute inset-x-1 bottom-1"
              />
            )}
          </Link>
        );
      })}
    </div>
  ) : (
    <div className="grid max-h-[420px] grid-cols-1 gap-y-1 overflow-y-auto sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3">
      {visibleEpisodes.map((ep) => {
        const watched = isWatched(animeId, ep.id);
        const isCurrent = currentEpisode === ep.id;
        const epProg = getProgress(animeId, ep.id);
        const subTitle =
          ep.title &&
          ep.title !== `Episode ${ep.id}` &&
          ep.title !== `Tập ${ep.id}`
            ? ep.title
            : "Tập phim chính";

        return (
          <Link
            key={ep.id}
            href={`/anime/${animeId}/watch?ep=${ep.id}`}
            aria-current={isCurrent ? "step" : undefined}
            className={`group flex items-center justify-between rounded-md px-2 py-2.5 text-left transition-colors hover:bg-white/[0.045] focus-visible:outline-2 focus-visible:outline-violet-300 ${
              isCurrent
                ? "bg-violet-400/15 text-violet-100"
                : watched
                  ? "text-zinc-500"
                  : "text-zinc-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 font-heading transition-colors ${
                  isCurrent
                    ? "bg-violet-400/25 text-violet-100"
                    : watched
                      ? "bg-white/[0.03] text-zinc-500"
                      : "bg-white/[0.04] text-zinc-300 group-hover:bg-white/10"
                }`}
              >
                {watched ? <Check className="w-3.5 h-3.5" /> : ep.id}
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-purple-300 transition-colors">
                  Tập {ep.id}
                  {subTitle !== "Tập phim chính" ? ` — ${subTitle}` : ""}
                </p>
                {epProg && (
                  <EpisodeProgressBar
                    percentage={epProg.percentage}
                    watched={watched}
                    className="w-24 mt-1"
                  />
                )}
              </div>
            </div>
            <Play className="w-3.5 h-3.5 text-purple-400 group-hover:text-white fill-current shrink-0" />
          </Link>
        );
      })}
    </div>
  );
}
