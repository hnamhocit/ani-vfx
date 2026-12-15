import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useUserStore } from "@/store/useUserStore";
import { usePlayerVolume } from "./usePlayerVolume";

const HIDE_DELAY_MS = 1800;
const SEEK_STEP_SECONDS = 10;
const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface WebkitFullscreenVideo extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
}

export function usePlayerControls({
  videoRef,
  containerRef,
  fullscreenRef,
  hasError,
  isQualityMenuOpen,
  isDragging,
  isPreviewHover,
  isMiniInstance,
  onCloseQualityMenu,
  setCurrentTime,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  containerRef: RefObject<HTMLFieldSetElement | null>;
  fullscreenRef?: RefObject<HTMLElement | null>;
  hasError: boolean;
  isQualityMenuOpen: boolean;
  isDragging: boolean;
  isPreviewHover: boolean;
  isMiniInstance?: boolean;
  onCloseQualityMenu?: () => void;
  setCurrentTime: (time: number) => void;
}) {
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const { isMuted, volume, setVolume, toggleMute } = usePlayerVolume(videoRef);
  const playbackRate = useUserStore((s) => s.playbackRate);
  const setStoredPlaybackRate = useUserStore((s) => s.setPlaybackRate);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [seekFeedback, setSeekFeedback] = useState<string | null>(null);

  const showTemporaryFeedback = useCallback((label: string) => {
    setSeekFeedback(label);
    if (seekFeedbackTimerRef.current)
      clearTimeout(seekFeedbackTimerRef.current);
    seekFeedbackTimerRef.current = setTimeout(() => setSeekFeedback(null), 650);
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideControls = useCallback(() => {
    clearHideTimer();
    if (isQualityMenuOpen || isDragging || isPreviewHover) return;
    hideTimerRef.current = setTimeout(() => {
      setShowControls(false);
      hideTimerRef.current = null;
    }, HIDE_DELAY_MS);
  }, [clearHideTimer, isQualityMenuOpen, isDragging, isPreviewHover]);

  const hideControls = useCallback(() => {
    clearHideTimer();
    setShowControls(false);
  }, [clearHideTimer]);

  const revealControls = useCallback(() => {
    setShowControls(true);
    scheduleHideControls();
  }, [scheduleHideControls]);

  useEffect(() => {
    return () => {
      clearHideTimer();
      if (seekFeedbackTimerRef.current)
        clearTimeout(seekFeedbackTimerRef.current);
    };
  }, [clearHideTimer]);

  useEffect(() => {
    revealControls();
  }, [revealControls]);

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.playbackRate !== playbackRate) {
      video.playbackRate = playbackRate;
    }
  }, [playbackRate, videoRef]);

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(
        document.fullscreenElement ===
          (fullscreenRef?.current ?? containerRef.current),
      );
    onFsChange();
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [containerRef, fullscreenRef]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    revealControls();
  }, [videoRef, revealControls]);

  const skipBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      if (!Number.isFinite(video.duration)) return;
      const maxDuration = video.duration;
      const nextTime = Math.min(
        Math.max(0, video.currentTime + delta),
        maxDuration,
      );
      video.currentTime = nextTime;
      setCurrentTime(nextTime);
      showTemporaryFeedback(delta > 0 ? `+${delta}s` : `${delta}s`);
      revealControls();
    },
    [videoRef, setCurrentTime, showTemporaryFeedback, revealControls],
  );

  const handleToggleMute = useCallback(() => {
    toggleMute();
    revealControls();
  }, [toggleMute, revealControls]);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      setVolume(nextVol);
      revealControls();
    },
    [setVolume, revealControls],
  );

  const toggleFullscreen = useCallback(async () => {
    const container = fullscreenRef?.current ?? containerRef.current;
    const video = videoRef.current as WebkitFullscreenVideo | null;
    if (container?.requestFullscreen) {
      if (!document.fullscreenElement) {
        await container.requestFullscreen().catch(() => {});
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (type: string) => Promise<void>;
          };
          if (window.matchMedia("(pointer: coarse)").matches) {
            await orientation.lock?.("landscape");
          }
        } catch {
          // Orientation lock is optional and unsupported on desktop/Safari.
        }
      } else {
        await document.exitFullscreen().catch(() => {});
      }
    } else if (video?.webkitEnterFullscreen) {
      // iOS Safari native video fullscreen fallback
      try {
        video.webkitEnterFullscreen();
      } catch {
        // Ignored
      }
    }
    revealControls();
  }, [containerRef, fullscreenRef, videoRef, revealControls]);

  useEffect(() => {
    if (hasError || isMiniInstance) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const container = containerRef.current;
      const target = e.target instanceof Element ? e.target : null;
      if (
        !container ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        target?.closest(
          "input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [role=dialog], [role=menu]",
        )
      ) {
        return;
      }
      if (e.key === "Escape" && isQualityMenuOpen) {
        e.preventDefault();
        onCloseQualityMenu?.();
        return;
      }
      const inside = container.contains(target);
      const { top, bottom } = container.getBoundingClientRect();
      if (!inside && (bottom <= 0 || top >= window.innerHeight)) return;

      const lower = e.key.toLowerCase();
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        skipBy(-SEEK_STEP_SECONDS);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        skipBy(SEEK_STEP_SECONDS);
      } else if (e.key === "ArrowUp" && inside) {
        e.preventDefault();
        const nextVol = Math.min(1, +(volume + 0.1).toFixed(2));
        handleVolumeChange(nextVol);
        showTemporaryFeedback(`${Math.round(nextVol * 100)}%`);
      } else if (e.key === "ArrowDown" && inside) {
        e.preventDefault();
        const nextVol = Math.max(0, +(volume - 0.1).toFixed(2));
        handleVolumeChange(nextVol);
        showTemporaryFeedback(`${Math.round(nextVol * 100)}%`);
      } else if (
        (e.key === " " || lower === "k") &&
        !target?.closest("button, a")
      ) {
        e.preventDefault();
        togglePlay();
      } else if (lower === "m" && !target?.closest("button, a")) {
        e.preventDefault();
        handleToggleMute();
      } else if (lower === "f" && !target?.closest("button, a")) {
        e.preventDefault();
        void toggleFullscreen();
      } else if (
        /^[0-9]$/.test(e.key) &&
        !target?.closest("button, a") &&
        videoRef.current &&
        Number.isFinite(videoRef.current.duration) &&
        videoRef.current.duration > 0
      ) {
        e.preventDefault();
        const pct = Number(e.key) * 10;
        const targetTime = (videoRef.current.duration * pct) / 100;
        videoRef.current.currentTime = targetTime;
        setCurrentTime(targetTime);
        showTemporaryFeedback(`${pct}%`);
        revealControls();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasError,
    isMiniInstance,
    isQualityMenuOpen,
    onCloseQualityMenu,
    containerRef,
    videoRef,
    volume,
    skipBy,
    togglePlay,
    handleToggleMute,
    handleVolumeChange,
    toggleFullscreen,
    setCurrentTime,
    showTemporaryFeedback,
    revealControls,
  ]);

  const cyclePlaybackRate = () => {
    const video = videoRef.current;
    const currentIndex = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRate =
      PLAYBACK_RATES[(currentIndex + 1) % PLAYBACK_RATES.length] ?? 1;
    if (video) video.playbackRate = nextRate;
    setStoredPlaybackRate(nextRate);
    showTemporaryFeedback(`${nextRate}x`);
    revealControls();
  };

  return {
    clearHideTimer,
    hideControls,
    revealControls,
    showControls,
    seekFeedback,
    isMuted,
    volume,
    playbackRate,
    isFullscreen,
    togglePlay,
    skipBy,
    toggleMute: handleToggleMute,
    handleVolumeChange,
    cyclePlaybackRate,
    toggleFullscreen,
  };
}
