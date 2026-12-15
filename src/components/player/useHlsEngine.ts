import Hls from "hls.js";
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { QualityOption } from "./types";

const MAX_NETWORK_RETRIES = 2;
const MAX_MEDIA_RETRIES = 2;

export function useHlsEngine(
  videoRef: RefObject<HTMLVideoElement | null>,
  src?: string,
  previewStartTime?: number,
) {
  const hlsRef = useRef<Hls | null>(null);

  const [hasError, setHasError] = useState(false);
  const [qualityLevels, setQualityLevels] = useState<QualityOption[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [activeAutoHeight, setActiveAutoHeight] = useState<number | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    setHasError(false);
    let networkRetries = 0;
    let mediaRetries = 0;

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        ...(previewStartTime === undefined
          ? {
              maxBufferLength: 30,
              maxMaxBufferLength: 60,
            }
          : {
              startPosition: previewStartTime,
              startLevel: 0,
              maxBufferLength: 4,
              maxMaxBufferLength: 8,
              backBufferLength: 0,
              capLevelToPlayerSize: true,
            }),
      });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        networkRetries = 0;
        if (previewStartTime !== undefined) {
          hls.loadLevel = 0;
          return;
        }
        const mapped: QualityOption[] = data.levels
          .map((lvl, idx) => ({
            index: idx,
            height: lvl.height || 0,
            label: lvl.height ? `${lvl.height}p` : `Mức ${idx + 1}`,
          }))
          .sort((a, b) => b.height - a.height);

        const unique = mapped.filter(
          (item, pos, arr) =>
            arr.findIndex((other) => other.label === item.label) === pos,
        );
        setQualityLevels(unique);
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        if (previewStartTime !== undefined) return;
        const lvl = hls.levels[data.level];
        if (lvl?.height) {
          setActiveAutoHeight(lvl.height);
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;

        // Fail fast on hard 404/403/410 manifest errors or preview errors
        const httpCode = data.response?.code;
        const isHardHttpFailure =
          httpCode === 404 || httpCode === 403 || httpCode === 410;

        if (previewStartTime === undefined && !isHardHttpFailure) {
          if (
            data.type === Hls.ErrorTypes.NETWORK_ERROR &&
            networkRetries < MAX_NETWORK_RETRIES
          ) {
            networkRetries += 1;
            hls.startLoad();
            return;
          }
          if (
            data.type === Hls.ErrorTypes.MEDIA_ERROR &&
            mediaRetries < MAX_MEDIA_RETRIES
          ) {
            mediaRetries += 1;
            hls.recoverMediaError();
            return;
          }
        }

        setHasError(true);
      });
      hls.loadSource(src);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
    } else {
      setHasError(true);
    }

    return () => {
      const hls = hlsRef.current;
      hlsRef.current = null;
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [src, videoRef, previewStartTime]);

  const selectQuality = useCallback((levelIndex: number) => {
    setSelectedQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  }, []);

  return {
    hasError,
    setHasError,
    qualityLevels,
    selectedQuality,
    activeAutoHeight,
    selectQuality,
  };
}
