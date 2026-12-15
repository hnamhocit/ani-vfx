"use client";

import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SeasonGrid } from "@/components/SeasonGrid";
import { useWatchSource } from "@/components/watch/useWatchSource";
import { WatchBreadcrumb } from "@/components/watch/WatchBreadcrumb";
import { WatchControlBar } from "@/components/watch/WatchControlBar";
import { WatchEpisodeSelector } from "@/components/watch/WatchEpisodeSelector";
import { WatchInfoHeader } from "@/components/watch/WatchInfoHeader";
import { WatchPlayerSection } from "@/components/watch/WatchPlayerSection";
import { WatchSidebar } from "@/components/watch/WatchSidebar";
import { WatchSynopsisCard } from "@/components/watch/WatchSynopsisCard";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useMiniPlayerStore } from "@/store/useMiniPlayerStore";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";
import type { AniListMedia } from "@/types/anilist";
import { buildAnimeSeasons } from "@/utils/seasons";

interface AnimeWatchClientProps {
  id: number;
  initialEpisode?: number;
  initialAnime?: AniListMedia | null;
}

export function AnimeWatchClient({
  id,
  initialEpisode = 1,
  initialAnime = null,
}: AnimeWatchClientProps) {
  const { t } = useI18n();
  const addToHistory = useAnimeAppStore((s) => s.addToHistory);
  const getProgress = useUserStore((s) => s.getProgress);

  const storeAnimeId = useWatchStore((s) => s.animeId);
  const anime = useWatchStore((s) => s.anime);
  const relations = useWatchStore((s) => s.relations);
  const isLoading = useWatchStore((s) => s.isLoading);
  const error = useWatchStore((s) => s.error);
  const currentEpisode = useWatchStore((s) => s.currentEpisode);

  const source = useWatchSource(id, currentEpisode);

  const fetchWatchData = useWatchStore((s) => s.fetchWatchData);
  const dataRequest = useRef<AbortController | null>(null);
  const streamRequest = useRef<AbortController | null>(null);
  const fetchStream = useWatchStore((s) => s.fetchStream);

  const loadWatchData = useCallback(() => {
    dataRequest.current?.abort();
    const controller = new AbortController();
    dataRequest.current = controller;
    void fetchWatchData(
      id,
      initialEpisode,
      addToHistory,
      initialAnime,
      controller.signal,
    );
  }, [id, initialEpisode, addToHistory, initialAnime, fetchWatchData]);

  useEffect(() => {
    loadWatchData();
    return () => dataRequest.current?.abort();
  }, [loadWatchData]);

  // Prevent double audio: if GlobalMiniPlayer is playing a DIFFERENT anime or episode,
  // clear it as soon as the user navigates to a new watch target.
  useEffect(() => {
    const mini = useMiniPlayerStore.getState().session;
    if (mini && (mini.animeId !== id || mini.episode !== currentEpisode)) {
      useMiniPlayerStore.getState().clear();
    }
  }, [id, currentEpisode]);

  const loadStream = useCallback(() => {
    streamRequest.current?.abort();
    const controller = new AbortController();
    streamRequest.current = controller;
    void fetchStream(currentEpisode, getProgress, controller.signal);
  }, [currentEpisode, fetchStream, getProgress]);

  useEffect(() => {
    if (storeAnimeId !== id || !anime || isLoading) return;
    loadStream();
    return () => streamRequest.current?.abort();
  }, [storeAnimeId, id, anime, isLoading, loadStream]);

  const seasonList = useMemo(() => buildAnimeSeasons(relations), [relations]);

  // Avoid flashing previous anime content during route transition before effect hydrates
  const isMismatch = storeAnimeId !== id;

  if (isLoading || isMismatch) {
    return (
      <div className="min-h-screen bg-[#07080c] text-zinc-100 flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
          <Loader2 className="w-12 h-12 text-[#7950f2] animate-spin" />
          <p className="text-zinc-400 font-semibold text-base">
            {t("Đang tải dữ liệu phim và máy chủ stream...")}
          </p>
        </div>
        <Footer />
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div className="min-h-screen bg-[#07080c] text-zinc-100 flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20 px-4 text-center">
          <AlertCircle className="w-16 h-16 text-rose-500" />
          <h2 className="text-2xl font-black text-white">
            {error ? t(error) : t("Không có kết nối mạng.")}
          </h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadWatchData}
              className="inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold transition"
            >
              <RefreshCw className="w-4 h-4" />
              {t("Thử lại")}
            </button>
            <Link
              href="/"
              className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition"
            >
              {t("Quay lại trang chủ")}
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080c] text-zinc-100 flex flex-col font-sans">
      <Navbar />
      <WatchBreadcrumb />
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 xl:gap-10 items-start">
          <div className="lg:col-span-8 space-y-6 sm:space-y-8">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f18] shadow-xl">
              <WatchPlayerSection
                seasonList={seasonList}
                source={source}
                onRetryStream={loadStream}
              />
              <WatchControlBar source={source} />
            </div>
            <WatchInfoHeader />
            <SeasonGrid
              seasonList={seasonList}
              currentAnimeId={id}
              mode="watch"
            />
            <div className="lg:hidden">
              <WatchEpisodeSelector />
            </div>
            <WatchSynopsisCard />
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="hidden lg:block">
              <WatchEpisodeSelector />
            </div>
            <WatchSidebar />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
