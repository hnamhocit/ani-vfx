"use client";

import { useEffect, useRef, useState } from "react";
import { EmbedVideoPlayer } from "./EmbedVideoPlayer";
import { PlayerControlsOverlay } from "./PlayerControlsOverlay";
import { PlayerLoading } from "./PlayerLoading";
import type { CustomVideoPlayerProps } from "./types";
import { useHlsEngine } from "./useHlsEngine";
import { usePlayerControls } from "./usePlayerControls";

export function CustomVideoPlayer(props: CustomVideoPlayerProps) {
  if (props.src)
    return <HlsVideoPlayer key={props.src} {...props} src={props.src} />;
  const embedSrc =
    props.embedUrl ||
    (props.youtubeId
      ? `https://www.youtube.com/embed/${props.youtubeId}?autoplay=1&rel=0`
      : null);
  return embedSrc ? (
    <EmbedVideoPlayer
      key={embedSrc}
      src={embedSrc}
      title={props.title ?? "Video Player"}
    />
  ) : null;
}

function HlsVideoPlayer({
  src,
  title = "Video Player",
  poster,
  videoElementRef,
  autoPlay,
  startTime = 0,
  fullscreenRef,
  hasPrevEpisode,
  hasNextEpisode,
  onPrevEpisode,
  onNextEpisode,
  onMiniPlayer,
  isMiniPlayerActive,
  skipSegments,
  disableSeekPreview,
  isMiniInstance,
  onTimeUpdate,
  onEnded,
  checkpoint,
  errorFallback,
}: CustomVideoPlayerProps & { src: string }) {
  const containerRef = useRef<HTMLFieldSetElement | null>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = videoElementRef ?? internalVideoRef;
  const pointerType = useRef("mouse");
  const lastTouchTapRef = useRef<{
    at: number;
    side: "left" | "right" | "center";
  }>({
    at: 0,
    side: "center",
  });
  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;

  const {
    hasError,
    setHasError,
    qualityLevels,
    selectedQuality,
    activeAutoHeight,
    selectQuality,
  } = useHlsEngine(videoRef, src);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [isQualityMenuOpen, setIsQualityMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isPreviewHover, setIsPreviewHover] = useState(false);
  const [dragTime, setDragTime] = useState(0);

  const [loading, setLoading] = useState<"initial" | "buffering" | null>(
    "initial",
  );
  const {
    clearHideTimer,
    revealControls,
    showControls,
    hideControls,
    seekFeedback,
    isMuted,
    volume,
    playbackRate,
    isFullscreen,
    togglePlay,
    skipBy,
    toggleMute,
    handleVolumeChange,
    cyclePlaybackRate,
    toggleFullscreen,
  } = usePlayerControls({
    videoRef,
    containerRef,
    fullscreenRef,
    hasError,
    isQualityMenuOpen,
    isDragging,
    isPreviewHover,
    isMiniInstance,
    onCloseQualityMenu: () => setIsQualityMenuOpen(false),
    setCurrentTime,
  });

  // Flush playback progress when user closes tab or backgrounds mobile browser
  useEffect(() => {
    const flush = () => {
      const video = videoRef.current;
      if (
        video &&
        !video.ended &&
        video.currentTime > 0 &&
        Number.isFinite(video.duration) &&
        video.duration > 0
      ) {
        onTimeUpdateRef.current?.(video.currentTime, video.duration, true);
      }
    };
    const onVisibility = () => {
      if (document.hidden) flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [videoRef]);

  const controlsVisible =
    showControls || isQualityMenuOpen || isDragging || isPreviewHover;
  const activeQualityLabel =
    selectedQuality === -1
      ? activeAutoHeight
        ? `Auto (${activeAutoHeight}p)`
        : "Auto"
      : qualityLevels.find((q) => q.index === selectedQuality)?.label || "HD";

  return (
    <fieldset
      ref={containerRef}
      aria-label={title}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: Focusing the player enables its scoped keyboard shortcuts.
      tabIndex={0}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) revealControls();
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") revealControls();
      }}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType;
      }}
      onDoubleClick={(event) => {
        if (
          hasError ||
          pointerType.current !== "mouse" ||
          (event.target instanceof Element &&
            event.target.closest("button, input, [role=slider]"))
        )
          return;
        void toggleFullscreen();
      }}
      onClick={(event) => {
        if (
          hasError ||
          (event.target instanceof Element &&
            event.target.closest("button, input, [role=slider]"))
        )
          return;
        if (isQualityMenuOpen) {
          setIsQualityMenuOpen(false);
          return;
        }
        if (pointerType.current === "touch" || pointerType.current === "pen") {
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - rect.left) / Math.max(1, rect.width);
          const side =
            ratio < 0.35 ? "left" : ratio > 0.65 ? "right" : "center";
          const now = Date.now();
          if (
            side !== "center" &&
            lastTouchTapRef.current.side === side &&
            now - lastTouchTapRef.current.at < 300
          ) {
            lastTouchTapRef.current = { at: 0, side: "center" };
            skipBy(side === "right" ? 10 : -10);
            return;
          }
          lastTouchTapRef.current = { at: now, side };
          if (controlsVisible) hideControls();
          else revealControls();
        } else {
          togglePlay();
        }
      }}
      className={`relative box-border m-0 min-h-0 min-w-0 h-full w-full border-0 p-0 bg-black select-none overflow-hidden ${
        !controlsVisible && isPlaying ? "cursor-none" : ""
      }`}
    >
      <video
        ref={videoRef}
        poster={poster}
        playsInline
        preload="auto"
        muted={isMuted}
        onLoadedMetadata={(e) => {
          const video = e.currentTarget;
          const dur = Number.isFinite(video.duration) ? video.duration : 0;
          setDuration(dur);
          video.playbackRate = playbackRate;
          const compatibleCheckpoint =
            checkpoint &&
            Math.abs(dur - checkpoint.duration) <= Math.max(5, dur * 0.03);
          const targetTime = compatibleCheckpoint ? checkpoint.time : startTime;
          if (targetTime > 0 && targetTime < dur)
            video.currentTime = targetTime;
          if (checkpoint ? checkpoint.wasPlaying : autoPlay) {
            void video.play().catch(revealControls);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={(event) => {
          setIsPlaying(false);
          const video = event.currentTarget;
          if (video.readyState >= 2) setLoading(null);
          if (!video.ended)
            onTimeUpdate?.(video.currentTime, video.duration, true);
        }}
        onCanPlay={() => setLoading(null)}
        onPlaying={() => setLoading(null)}
        onWaiting={(event) => {
          if (!event.currentTarget.paused || event.currentTarget.seeking) {
            setLoading((phase) => phase ?? "buffering");
          }
        }}
        onSeeking={(event) => {
          if (event.currentTarget.readyState < 3)
            setLoading((phase) => phase ?? "buffering");
        }}
        onSeeked={(event) => {
          if (event.currentTarget.paused || event.currentTarget.readyState >= 3)
            setLoading(null);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setLoading(null);
          onEnded?.();
        }}
        onTimeUpdate={(e) => {
          const video = e.currentTarget;
          const curr = video.currentTime;
          const dur = Number.isFinite(video.duration) ? video.duration : 0;
          if (!isDragging) setCurrentTime(curr);
          if (dur > 0) setDuration(dur);
          if (!video.ended) onTimeUpdate?.(curr, dur);
        }}
        onProgress={({ currentTarget: video }) => {
          const ranges = video.buffered;
          setBuffered(ranges.length ? ranges.end(ranges.length - 1) : 0);
        }}
        onError={() => setHasError(true)}
        className="absolute inset-0 block h-full w-full object-contain"
      />

      {hasError ? (
        (errorFallback ?? (
          <p
            role="alert"
            className="absolute inset-0 grid place-items-center bg-zinc-950 text-white"
          >
            Không thể phát video
          </p>
        ))
      ) : (
        <>
          {loading && (
            <PlayerLoading>
              {loading === "initial" ? "Đang tải video…" : "Đang tải bộ đệm…"}
            </PlayerLoading>
          )}

          {seekFeedback && (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/80 border border-white/15 text-white font-heading font-black text-xs sm:text-sm shadow-xl">
              {seekFeedback}
            </div>
          )}

          <PlayerControlsOverlay
            src={src}
            visible={controlsVisible}
            title={title}
            activeQualityLabel={activeQualityLabel}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            buffered={buffered}
            isDragging={isDragging}
            dragTime={dragTime}
            isMuted={isMuted}
            volume={volume}
            playbackRate={playbackRate}
            isFullscreen={isFullscreen}
            hasPrevEpisode={hasPrevEpisode}
            hasNextEpisode={hasNextEpisode}
            onMiniPlayer={onMiniPlayer}
            isMiniPlayerActive={isMiniPlayerActive}
            skipSegments={skipSegments}
            disableSeekPreview={disableSeekPreview}
            qualityLevels={qualityLevels}
            selectedQuality={selectedQuality}
            activeAutoHeight={activeAutoHeight}
            isQualityMenuOpen={isQualityMenuOpen}
            onTogglePlay={togglePlay}
            onSkipBy={skipBy}
            onPrevEpisode={onPrevEpisode}
            onNextEpisode={onNextEpisode}
            onPreviewHover={setIsPreviewHover}
            onDragStart={(time) => {
              setIsDragging(true);
              setDragTime(time);
              clearHideTimer();
            }}
            onDragMove={(time) => setDragTime(time)}
            onDragEnd={(time) => {
              if (videoRef.current) videoRef.current.currentTime = time;
              setCurrentTime(time);
              setIsDragging(false);
              revealControls();
            }}
            onDragCancel={() => {
              setIsDragging(false);
              revealControls();
            }}
            onToggleMute={toggleMute}
            onVolumeChange={handleVolumeChange}
            onCyclePlaybackRate={cyclePlaybackRate}
            onToggleQualityMenu={() => setIsQualityMenuOpen((p) => !p)}
            onSelectQuality={(idx) => {
              selectQuality(idx);
              setIsQualityMenuOpen(false);
              revealControls();
            }}
            onToggleFullscreen={toggleFullscreen}
          />
        </>
      )}
    </fieldset>
  );
}
