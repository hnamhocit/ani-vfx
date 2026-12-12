import { useCallback, useEffect, useRef, useState } from "react";
import { CustomVideoPlayer } from "@/components/player/CustomVideoPlayer";
import { PlayerLoading } from "@/components/player/PlayerLoading";
import { useI18n } from "@/i18n/LocaleProvider";
import { useMiniPlayerStore } from "@/store/useMiniPlayerStore";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";
import type { AnimeSeasonItem } from "@/types/anilist";
import { getReleasedEpisodeCount, isAnimeUpcoming } from "@/utils/anime";
import { useWatchReminder } from "./useWatchReminder";
import type { useWatchSource } from "./useWatchSource";
import {
  WatchNextEpisodeHint,
  WatchNextEpisodePrompt,
  WatchResumePrompt,
} from "./WatchPlaybackPrompts";
import { WatchReminder } from "./WatchReminder";
import { WatchSourceError } from "./WatchSourceError";
import { WatchUnavailablePanel } from "./WatchUnavailablePanel";
import { WatchUpcomingPanel } from "./WatchUpcomingPanel";

const PROGRESS_SAVE_INTERVAL_MS = 10_000;

export function WatchPlayerSection({
  seasonList,
  source,
  onRetryStream,
}: {
  seasonList: AnimeSeasonItem[];
  source: ReturnType<typeof useWatchSource>;
  onRetryStream: () => void;
}) {
  const { t } = useI18n();
  const playerRef = useRef<HTMLDivElement | null>(null);
  const { videoRef, checkpoint } = source;
  const [nearEndEpisode, setNearEndEpisode] = useState<number | null>(null);
  const [videoTime, setVideoTime] = useState(0);
  const [skipSegments, setSkipSegments] = useState<
    Array<{ start: number; end: number; type: string }>
  >([]);
  const [lightsOff, setLightsOff] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<"synced" | "failed" | null>(
    null,
  );
  const videoTimeRef = useRef(0);
  const lastUiSecond = useRef(-1);
  const skipSegmentsRef = useRef(skipSegments);
  skipSegmentsRef.current = skipSegments;
  const lastSavedTime = useRef<{ key: string; at: number } | null>(null);
  const saveProgress = useUserStore((s) => s.saveProgress);
  const autoPlayNextEpisode = useUserStore((s) => s.autoPlayNextEpisode);
  const markWatched = useUserStore((s) => s.markWatched);
  const syncToAniList = useUserStore((s) => s.syncToAniList);

  const animeId = useWatchStore((s) => s.animeId);
  const anime = useWatchStore((s) => s.anime);
  const episodes = useWatchStore((s) => s.episodes);
  const playEpisodeOnLoad = useWatchStore((s) => s.playEpisodeOnLoad);
  const currentEpisode = useWatchStore((s) => s.currentEpisode);
  const scrollTrigger = useWatchStore((s) => s.scrollTrigger);
  const streamLoading = useWatchStore((s) => s.streamLoading);
  const streamError = useWatchStore((s) => s.streamError);
  const activeServer = useWatchStore((s) => s.activeServer);
  const playerMode = useWatchStore((s) => s.playerMode);
  const isTrailerMode = useWatchStore((s) => s.isTrailerMode);
  const resumeTime = useWatchStore((s) => s.resumeTime);
  const showResumePrompt = useWatchStore((s) => s.showResumePrompt);
  const nextEpisodeCountdown = useWatchStore((s) => s.nextEpisodeCountdown);
  const miniSession = useMiniPlayerStore((s) => s.session);
  const clearMiniPlayer = useMiniPlayerStore((s) => s.clear);
  const activateMiniPlayer = useMiniPlayerStore((s) => s.activate);

  const selectEpisode = useWatchStore((s) => s.selectEpisode);
  const streamServers = useWatchStore((s) => s.streamServers);
  const setShowResumePrompt = useWatchStore((s) => s.setShowResumePrompt);
  const setNextEpisodeCountdown = useWatchStore(
    (s) => s.setNextEpisodeCountdown,
  );
  const decrementCountdown = useWatchStore((s) => s.decrementCountdown);

  const isUpcoming = isAnimeUpcoming(anime, episodes.length);
  const totalEpisodes = isUpcoming
    ? 0
    : (getReleasedEpisodeCount(anime) ?? episodes.length);
  const watchReminder = useWatchReminder(videoRef);

  useEffect(() => {
    if (!anime?.idMal || playerMode !== "hls") {
      setSkipSegments([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/aniskip/${anime.idMal}/${currentEpisode}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          results?: Array<{
            skipType?: string;
            interval?: { startTime?: number; endTime?: number };
          }>;
        };
      })
      .then((payload) => {
        const segments = (payload?.results ?? []).flatMap((result) => {
          const start = result.interval?.startTime;
          const end = result.interval?.endTime;
          return typeof start === "number" &&
            typeof end === "number" &&
            end > start
            ? [{ start, end, type: result.skipType ?? "op" }]
            : [];
        });
        setSkipSegments(segments);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSkipSegments([]);
      });
    return () => controller.abort();
  }, [anime?.idMal, currentEpisode, playerMode]);

  useEffect(() => {
    const handlePlayerShortcut = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest(
            "input, textarea, select, [contenteditable=true], [role=dialog]",
          ))
      )
        return;
      const bounds = playerRef.current?.getBoundingClientRect();
      if (!bounds || bounds.bottom <= 0 || bounds.top >= window.innerHeight)
        return;
      const key = event.key.toLowerCase();
      if (key === "n" && currentEpisode < totalEpisodes) {
        event.preventDefault();
        const mini = useMiniPlayerStore.getState().session;
        if (mini?.animeId === animeId && mini.episode === currentEpisode)
          clearMiniPlayer();
        selectEpisode(currentEpisode + 1);
      } else if (key === "p" && currentEpisode > 1) {
        event.preventDefault();
        const mini = useMiniPlayerStore.getState().session;
        if (mini?.animeId === animeId && mini.episode === currentEpisode)
          clearMiniPlayer();
        selectEpisode(currentEpisode - 1);
      } else if (key === "s") {
        const segment = skipSegmentsRef.current.find(
          (item) =>
            videoTimeRef.current >= item.start &&
            videoTimeRef.current < item.end,
        );
        if (segment && videoRef.current) {
          event.preventDefault();
          videoRef.current.currentTime = segment.end;
        }
      } else if (key === "l") {
        event.preventDefault();
        setLightsOff((value) => !value);
      }
    };
    window.addEventListener("keydown", handlePlayerShortcut);
    return () => window.removeEventListener("keydown", handlePlayerShortcut);
  }, [
    animeId,
    clearMiniPlayer,
    currentEpisode,
    selectEpisode,
    totalEpisodes,
    videoRef,
  ]);

  useEffect(() => {
    if (scrollTrigger > 0 && document.fullscreenElement !== playerRef.current) {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      playerRef.current?.scrollIntoView({
        behavior: reduceMotion ? "instant" : "smooth",
        block: "start",
      });
    }
  }, [scrollTrigger]);

  const hasNextEpisode = currentEpisode < totalEpisodes;
  const handlePlayNextNow = useCallback(() => {
    setNextEpisodeCountdown(null);
    if (hasNextEpisode) selectEpisode(currentEpisode + 1);
  }, [currentEpisode, hasNextEpisode, selectEpisode, setNextEpisodeCountdown]);

  useEffect(() => {
    if (nextEpisodeCountdown === null) return;
    if (nextEpisodeCountdown <= 0) {
      handlePlayNextNow();
      return;
    }
    const timer = setTimeout(() => decrementCountdown(), 1000);
    return () => clearTimeout(timer);
  }, [nextEpisodeCountdown, handlePlayNextNow, decrementCountdown]);

  if (!anime || !animeId) return null;

  const displayTitle = anime.title?.english || anime.title?.romaji || "Unknown";
  const coverImage =
    anime.coverImage?.extraLarge || anime.coverImage?.large || "";
  const bannerImage = anime.bannerImage || coverImage;
  const trailerId = anime.trailer?.site === "youtube" ? anime.trailer.id : null;
  const hasTrailer = Boolean(trailerId);
  const previousSeason = seasonList.findLast(
    (s) => !s.isCurrent && !s.unreleased,
  );

  const handleVideoTimeUpdate = (
    currTime: number,
    duration: number,
    flush = false,
  ) => {
    videoTimeRef.current = currTime;
    const displayedSecond = Math.floor(currTime);
    if (displayedSecond !== lastUiSecond.current) {
      lastUiSecond.current = displayedSecond;
      setVideoTime(currTime);
    }
    if (duration <= 0 || !Number.isFinite(duration)) return;
    if (
      useWatchStore.getState().animeId !== animeId ||
      useWatchStore.getState().currentEpisode !== currentEpisode
    )
      return;
    setNearEndEpisode(currTime / duration >= 0.95 ? currentEpisode : null);
    if (currTime <= 0) return;
    if (videoRef.current) source.recordPosition(videoRef.current);
    const key = `${animeId}_${currentEpisode}`;
    const now = Date.now();
    if (
      !flush &&
      lastSavedTime.current?.key === key &&
      now - lastSavedTime.current.at < PROGRESS_SAVE_INTERVAL_MS
    )
      return;
    lastSavedTime.current = { key, at: now };
    saveProgress(animeId, currentEpisode, currTime, duration);
  };

  const handleVideoEnded = () => {
    markWatched(animeId, currentEpisode);
    if (syncToAniList) {
      setSyncFeedback(null);
      fetch("/api/auth/anilist/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId: animeId,
          progress: currentEpisode,
          totalEpisodes,
        }),
      })
        .then((response) => setSyncFeedback(response.ok ? "synced" : "failed"))
        .catch(() => setSyncFeedback("failed"));
    }
    if (hasNextEpisode && autoPlayNextEpisode) setNextEpisodeCountdown(5);
  };

  const handleResume = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = resumeTime;
    video.play().catch(() => {});
    setShowResumePrompt(false);
  };

  const handleReplayEpisode = () => {
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }
    setNearEndEpisode(null);
    setNextEpisodeCountdown(null);
  };

  const currentSkip = skipSegments.find(
    (segment) => videoTime >= segment.start && videoTime < segment.end,
  );
  const miniPlayerActive =
    miniSession?.animeId === animeId && miniSession.episode === currentEpisode;
  const resumeFromMini = () => {
    if (!miniSession) return;
    useWatchStore.getState().setResumeTime(miniSession.currentTime);
    useWatchStore.getState().setShowResumePrompt(true);
    clearMiniPlayer();
  };

  const activateMini = async () => {
    if (!anime || !animeId || !activeServer?.m3u8Url) return;
    const video = videoRef.current;
    const currentTime = video?.currentTime ?? 0;
    if (document.fullscreenElement === playerRef.current) {
      await document.exitFullscreen().catch(() => {});
    }
    video?.pause();
    activateMiniPlayer({
      animeId,
      episode: currentEpisode,
      title: displayTitle,
      poster: bannerImage,
      src: activeServer.m3u8Url,
      currentTime,
    });
  };

  return (
    <div
      ref={playerRef}
      className={`group relative box-border min-w-0 aspect-video w-full scroll-mt-32 overflow-hidden bg-black fullscreen:h-full fullscreen:rounded-none ${lightsOff ? "z-[41]" : ""}`}
    >
      {lightsOff && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[39] bg-black/75"
        />
      )}
      {isUpcoming ? (
        isTrailerMode && hasTrailer ? (
          <CustomVideoPlayer
            youtubeId={trailerId}
            title={`Trailer: ${displayTitle}`}
            poster={bannerImage}
          />
        ) : (
          <WatchUpcomingPanel
            animeId={animeId}
            displayTitle={displayTitle}
            hasTrailer={hasTrailer}
            nextAiringEpisode={anime.nextAiringEpisode}
            startDate={anime.startDate}
            previousSeason={previousSeason}
            onPlayTrailer={source.enableTrailerMode}
          />
        )
      ) : streamLoading ? (
        <PlayerLoading>
          {t("Đang tìm nguồn phát cho tập")} {currentEpisode}…
        </PlayerLoading>
      ) : activeServer ? (
        playerMode === "hls" && activeServer.m3u8Url ? (
          miniPlayerActive ? (
            <div className="grid h-full place-items-center bg-zinc-950 p-6 text-center">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-white">
                  {t("Đang phát trong mini player")}
                </p>
                <p className="text-xs text-zinc-400">
                  {t("Video tiếp tục phát ở góc màn hình.")}
                </p>
                <button
                  type="button"
                  onClick={resumeFromMini}
                  className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
                >
                  {t("Đưa video về trình phát")}
                </button>
              </div>
            </div>
          ) : (
            <CustomVideoPlayer
              key={`${animeId}:${currentEpisode}:${activeServer.id}:${source.attempt}`}
              src={activeServer.m3u8Url}
              title={`Tập ${currentEpisode} - ${displayTitle}`}
              poster={bannerImage}
              videoElementRef={videoRef}
              fullscreenRef={playerRef}
              autoPlay={playEpisodeOnLoad}
              startTime={playEpisodeOnLoad && showResumePrompt ? resumeTime : 0}
              onTimeUpdate={handleVideoTimeUpdate}
              onEnded={handleVideoEnded}
              onMiniPlayer={miniPlayerActive ? undefined : () => void activateMini()}
              isMiniPlayerActive={miniPlayerActive}
              hasPrevEpisode={currentEpisode > 1}
              hasNextEpisode={hasNextEpisode}
              onPrevEpisode={() => selectEpisode(currentEpisode - 1)}
              onNextEpisode={handlePlayNextNow}
              checkpoint={checkpoint}
              errorFallback={
                <WatchSourceError
                  alternatives={streamServers.filter(
                    (server) => server.id !== activeServer.id,
                  )}
                  onRetry={source.retry}
                  onSelectServer={source.selectServer}
                  onEmbed={
                    activeServer.embedUrl
                      ? () => source.setPlayerMode("iframe")
                      : undefined
                  }
                />
              }
            />
          )
        ) : (
          <CustomVideoPlayer
            embedUrl={activeServer.embedUrl}
            title={`Tập ${currentEpisode} - ${displayTitle}`}
            poster={bannerImage}
          />
        )
      ) : isTrailerMode && hasTrailer ? (
        <CustomVideoPlayer
          youtubeId={trailerId}
          title={`Trailer: ${displayTitle}`}
          poster={bannerImage}
        />
      ) : (
        <WatchUnavailablePanel
          error={streamError}
          links={anime.externalLinks ?? []}
          onRetry={onRetryStream}
          hasTrailer={hasTrailer}
          onPlayTrailer={source.enableTrailerMode}
        />
      )}

      {currentSkip && !miniPlayerActive && (
        <button
          type="button"
          onClick={() => {
            if (videoRef.current)
              videoRef.current.currentTime = currentSkip.end;
          }}
          className="absolute bottom-16 right-4 z-20 rounded-lg border border-white/20 bg-black/75 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur hover:bg-black"
        >
          {t("Bỏ qua {part}", {
            part: currentSkip.type === "ed" ? t("Ending") : t("Opening"),
          })}
        </button>
      )}
      {syncFeedback && (
        <output
          className={`absolute left-3 top-3 z-20 rounded-md bg-black/70 px-2.5 py-1.5 text-xs ${syncFeedback === "synced" ? "text-emerald-300" : "text-amber-300"}`}
        >
          {t(
            syncFeedback === "synced"
              ? "Đã đồng bộ tiến độ AniList."
              : "Không thể đồng bộ AniList; hãy kết nối lại trong thư viện.",
          )}
        </output>
      )}

      {activeServer &&
        playerMode === "hls" &&
        !streamLoading &&
        !checkpoint &&
        !playEpisodeOnLoad &&
        showResumePrompt &&
        resumeTime > 0 && (
          <WatchResumePrompt
            resumeTime={resumeTime}
            onResume={handleResume}
            onDismiss={() => setShowResumePrompt(false)}
          />
        )}
      {hasNextEpisode &&
        nearEndEpisode === currentEpisode &&
        !streamLoading &&
        activeServer &&
        playerMode === "hls" &&
        nextEpisodeCountdown === null && (
          <WatchNextEpisodeHint
            episode={currentEpisode + 1}
            autoPlay={autoPlayNextEpisode}
            onPlayNext={handlePlayNextNow}
          />
        )}
      {nextEpisodeCountdown !== null && (
        <WatchNextEpisodePrompt
          seconds={nextEpisodeCountdown}
          displayTitle={displayTitle}
          currentEpisode={currentEpisode}
          onPlayNext={handlePlayNextNow}
          onCancel={() => setNextEpisodeCountdown(null)}
          onReplay={handleReplayEpisode}
        />
      )}
      {watchReminder !== null && <WatchReminder minutes={watchReminder} />}
    </div>
  );
}
