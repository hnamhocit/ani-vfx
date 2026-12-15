"use client";

import { ExternalLink, PictureInPicture2, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useRef } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useMiniPlayerStore } from "@/store/useMiniPlayerStore";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";

const CustomVideoPlayer = dynamic(
  () => import("./CustomVideoPlayer").then((mod) => mod.CustomVideoPlayer),
  { ssr: false },
);

export function GlobalMiniPlayer() {
  const session = useMiniPlayerStore((state) => state.session);
  const updateTime = useMiniPlayerStore((state) => state.updateTime);
  const clear = useMiniPlayerStore((state) => state.clear);
  const saveProgress = useUserStore((state) => state.saveProgress);
  const markWatched = useUserStore((state) => state.markWatched);
  const syncToAniList = useUserStore((state) => state.syncToAniList);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastUiSecond = useRef(-1);
  const lastPersistAt = useRef(0);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const { t } = useI18n();

  const handleTimeUpdate = useCallback(
    (time: number, duration: number, flush = false) => {
      const activeSession = sessionRef.current;
      if (!activeSession) return;
      const second = Math.floor(time);
      if (second !== lastUiSecond.current) {
        lastUiSecond.current = second;
        updateTime(time);
      }
      const now = Date.now();
      if (duration > 0 && (flush || now - lastPersistAt.current >= 10_000)) {
        lastPersistAt.current = now;
        saveProgress(
          activeSession.animeId,
          activeSession.episode,
          time,
          duration,
        );
      }
    },
    [saveProgress, updateTime],
  );

  const handleEnded = useCallback(() => {
    const activeSession = sessionRef.current;
    if (!activeSession) return;
    markWatched(activeSession.animeId, activeSession.episode);
    if (syncToAniList) {
      void fetch("/api/auth/anilist/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId: activeSession.animeId,
          progress: activeSession.episode,
        }),
      }).catch(() => {});
    }
  }, [markWatched, syncToAniList]);

  if (!session) return null;

  const openPictureInPicture = async () => {
    const video = videoRef.current;
    if (!video || !("requestPictureInPicture" in video)) return;
    try {
      await video.requestPictureInPicture();
    } catch {
      // The browser may deny PiP until the user has started playback.
    }
  };

  const closePlayer = () => {
    const time = videoRef.current?.currentTime ?? session.currentTime;
    const duration = videoRef.current?.duration ?? 0;
    if (duration > 0)
      saveProgress(session.animeId, session.episode, time, duration);
    const watch = useWatchStore.getState();
    // Only hand off timestamp if the active watch page matches this mini-player episode
    if (
      watch.animeId === session.animeId &&
      watch.currentEpisode === session.episode
    ) {
      watch.setResumeTime(time);
      watch.setPlayEpisodeOnLoad(true);
      watch.setShowResumePrompt(true);
    }
    clear();
  };

  return (
    <aside className="fixed bottom-4 right-4 z-[80] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/15 bg-[#10121a] shadow-2xl shadow-black/60">
      <div className="flex items-center gap-2 px-3 py-2">
        <Link
          href={`/anime/${session.animeId}/watch?ep=${session.episode}`}
          className="group flex min-w-0 flex-1 items-center gap-1.5 truncate text-xs font-semibold text-zinc-200 hover:text-violet-300"
          title={`${session.title} · ${t("Tập")} ${session.episode}`}
        >
          <span className="truncate">
            {session.title} · {t("Tập")} {session.episode}
          </span>
          <ExternalLink className="size-3 shrink-0 opacity-60 group-hover:opacity-100" />
        </Link>
        <button
          type="button"
          onClick={() => void openPictureInPicture()}
          title={t("Mở cửa sổ PiP")}
          aria-label={t("Mở cửa sổ PiP")}
          className="cursor-pointer rounded-md p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <PictureInPicture2 className="size-4" />
        </button>
        <button
          type="button"
          onClick={closePlayer}
          title={t("Đóng mini player")}
          aria-label={t("Đóng mini player")}
          className="cursor-pointer rounded-md p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="aspect-video bg-black">
        <CustomVideoPlayer
          key={`${session.animeId}:${session.episode}:${session.src}`}
          src={session.src}
          title={`${session.title} · ${t("Tập")} ${session.episode}`}
          poster={session.poster}
          videoElementRef={videoRef}
          autoPlay
          startTime={session.currentTime}
          disableSeekPreview
          isMiniInstance
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
        />
      </div>
    </aside>
  );
}
