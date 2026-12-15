"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FastForward,
  Film,
  Lightbulb,
  LoaderCircle,
  Play,
  Server,
} from "lucide-react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";
import { getReleasedEpisodeCount, isAnimeUpcoming } from "@/utils/anime";

import type { useWatchSource } from "./useWatchSource";

const focusClass =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300";
const buttonClass = `inline-flex min-h-11 cursor-pointer sm:min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm ${focusClass}`;
const utilityClass = `${buttonClass} border border-white/10 bg-white/[0.035] text-zinc-300 hover:bg-white/10 hover:text-white aria-pressed:border-violet-400/40 aria-pressed:bg-violet-500/15 aria-pressed:text-violet-100`;

const playerModes = [
  { id: "hls", label: "HLS" },
  { id: "iframe", label: "Embed" },
] as const;

export function WatchControlBar({
  source,
}: {
  source: ReturnType<typeof useWatchSource>;
}) {
  const { t } = useI18n();
  const animeId = useWatchStore((s) => s.animeId);
  const anime = useWatchStore((s) => s.anime);
  const episodes = useWatchStore((s) => s.episodes);
  const currentEpisode = useWatchStore((s) => s.currentEpisode);
  const streamLoading = useWatchStore((s) => s.streamLoading);
  const streamServers = useWatchStore((s) => s.streamServers);
  const activeServer = useWatchStore((s) => s.activeServer);
  const playerMode = useWatchStore((s) => s.playerMode);
  const isTrailerMode = useWatchStore((s) => s.isTrailerMode);
  const lightsOff = useWatchStore((s) => s.lightsOff);
  const toggleLightsOff = useWatchStore((s) => s.toggleLightsOff);

  const selectEpisode = useWatchStore((s) => s.selectEpisode);

  const autoPlayNextEpisode = useUserStore((s) => s.autoPlayNextEpisode);
  const setAutoPlayNextEpisode = useUserStore((s) => s.setAutoPlayNextEpisode);
  const autoSkipOpEd = useUserStore((s) => s.autoSkipOpEd);
  const setAutoSkipOpEd = useUserStore((s) => s.setAutoSkipOpEd);
  const watchProgress = useUserStore((s) => s.watchProgress);
  const markWatched = useUserStore((s) => s.markWatched);
  const unmarkWatched = useUserStore((s) => s.unmarkWatched);
  const syncToAniList = useUserStore((s) => s.syncToAniList);

  if (!anime || !animeId) return null;
  const selectWatchEpisode = (episode: number) => {
    selectEpisode(episode);
  };

  const progressKey = `${animeId}_${currentEpisode}`;
  const currentProgress = watchProgress[progressKey];
  const isCurrentWatched = Boolean(
    currentProgress?.completed || (currentProgress?.percentage ?? 0) >= 85,
  );

  const handleToggleWatched = () => {
    if (isCurrentWatched) {
      unmarkWatched(animeId, currentEpisode);
    } else {
      markWatched(animeId, currentEpisode);
      if (syncToAniList) {
        void fetch("/api/auth/anilist/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: animeId,
            progress: currentEpisode,
          }),
        }).catch(() => {});
      }
    }
  };

  const isUpcoming = isAnimeUpcoming(anime, episodes.length);
  const totalEpisodes = isUpcoming
    ? 0
    : (getReleasedEpisodeCount(anime) ?? episodes.length);
  const hasTrailer = Boolean(
    anime.trailer?.site === "youtube" && anime.trailer?.id,
  );

  return (
    <div className="@container border-t border-white/10 bg-[#0d0f18] px-3 py-3 sm:px-4">
      {isUpcoming ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="flex items-center gap-2 text-xs font-semibold text-amber-200 sm:text-sm">
            <Clock
              aria-hidden="true"
              className="size-4 shrink-0 text-amber-400"
            />
            {t("Phần phim chưa phát sóng chính thức")}
          </p>
          {hasTrailer && (
            <button
              type="button"
              aria-pressed={isTrailerMode}
              onClick={source.toggleTrailerMode}
              className={utilityClass}
            >
              <Film aria-hidden="true" className="size-4" />
              {isTrailerMode ? t("Đóng trailer") : t("Xem trailer")}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-col gap-2.5 @min-[52rem]:flex-row @min-[52rem]:items-center @min-[52rem]:justify-between">
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-zinc-400">
                <Server aria-hidden="true" className="size-4 text-zinc-500" />
                {t("Máy chủ")}
              </span>

              {streamServers.length > 0 ? (
                streamServers.map((server) => (
                  <button
                    key={server.id}
                    type="button"
                    aria-pressed={
                      !isTrailerMode && activeServer?.id === server.id
                    }
                    onClick={() => source.selectServer(server)}
                    className={`${buttonClass} max-w-full border border-white/10 bg-white/[0.035] text-zinc-300 hover:bg-white/10 aria-pressed:border-emerald-400/30 aria-pressed:bg-emerald-400/10 aria-pressed:text-emerald-200`}
                  >
                    <Play
                      aria-hidden="true"
                      className="size-3.5 shrink-0 fill-current"
                    />
                    <span className="truncate">{server.serverName}</span>
                  </button>
                ))
              ) : (
                <output className="inline-flex min-h-10 items-center gap-2 text-xs font-medium text-zinc-400">
                  {streamLoading && (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 text-violet-300 motion-safe:animate-spin"
                    />
                  )}
                  {streamLoading
                    ? t("Đang tìm nguồn phát…")
                    : t("Chưa có máy chủ")}
                </output>
              )}

              {activeServer?.m3u8Url &&
                activeServer.embedUrl &&
                !isTrailerMode && (
                  <fieldset
                    aria-label={t("Chế độ phát")}
                    className="flex shrink-0 items-center rounded-lg border border-white/10 bg-[#090b13] p-0.5"
                  >
                    {playerModes.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={playerMode === id}
                        onClick={() => source.setPlayerMode(id)}
                        className={`min-h-10 cursor-pointer sm:min-h-9 rounded-md px-2.5 text-xs font-semibold text-zinc-400 transition-colors hover:text-white aria-pressed:bg-violet-500/20 aria-pressed:text-violet-100 ${focusClass}`}
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                )}

              {hasTrailer && (
                <button
                  type="button"
                  aria-pressed={isTrailerMode}
                  onClick={source.toggleTrailerMode}
                  className={utilityClass}
                >
                  <Film aria-hidden="true" className="size-4" />
                  {isTrailerMode ? t("Quay lại tập phim") : t("Xem trailer")}
                </button>
              )}
            </div>

            <fieldset
              aria-label={t("Chuyển tập")}
              className="flex shrink-0 items-center gap-1.5"
            >
              <button
                type="button"
                disabled={currentEpisode <= 1}
                onClick={() => selectWatchEpisode(currentEpisode - 1)}
                className={utilityClass}
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
                {t("Tập trước")}
              </button>
              <button
                type="button"
                disabled={currentEpisode >= totalEpisodes}
                onClick={() => selectWatchEpisode(currentEpisode + 1)}
                className={`${buttonClass} border border-violet-400/30 bg-violet-500/15 text-violet-100 enabled:hover:bg-violet-500/30`}
              >
                {t("Tập tiếp")}
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-zinc-300">
                <input
                  type="checkbox"
                  checked={autoPlayNextEpisode}
                  onChange={(event) => {
                    setAutoPlayNextEpisode(event.currentTarget.checked);
                    if (!event.currentTarget.checked)
                      useWatchStore.getState().setNextEpisodeCountdown(null);
                  }}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="relative h-5 w-9 shrink-0 rounded-full bg-zinc-700 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-violet-600 peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet-300"
                />
                {t("Tự phát tập tiếp theo")}
              </label>

              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-zinc-300">
                <input
                  type="checkbox"
                  checked={autoSkipOpEd}
                  onChange={(event) =>
                    setAutoSkipOpEd(event.currentTarget.checked)
                  }
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="relative h-5 w-9 shrink-0 rounded-full bg-zinc-700 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-amber-500 peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet-300"
                />
                <FastForward
                  aria-hidden="true"
                  className="size-3.5 text-amber-300"
                />
                {t("Tự bỏ qua OP/ED")}
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={isCurrentWatched}
                onClick={handleToggleWatched}
                className={`${buttonClass} !min-h-9 border border-white/10 bg-white/[0.035] text-zinc-300 hover:bg-white/10 hover:text-white aria-pressed:border-emerald-400/40 aria-pressed:bg-emerald-500/15 aria-pressed:text-emerald-200`}
              >
                <Check aria-hidden="true" className="size-3.5" />
                {isCurrentWatched ? t("Đã xem") : t("Đánh dấu đã xem")}
              </button>

              <button
                type="button"
                aria-pressed={lightsOff}
                onClick={toggleLightsOff}
                title="Phím tắt: L"
                className={`${utilityClass} !min-h-9`}
              >
                <Lightbulb aria-hidden="true" className="size-3.5" />
                {lightsOff ? t("Bật đèn") : t("Tắt đèn")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
