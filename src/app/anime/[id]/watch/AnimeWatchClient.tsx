"use client";

import { AlertCircle, Loader2 } from "lucide-react";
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
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useUserStore } from "@/store/useUserStore";
import { useWatchStore } from "@/store/useWatchStore";
import { buildAnimeSeasons } from "@/utils/seasons";

interface AnimeWatchClientProps {
  id: number;
  initialEpisode?: number;
}

export function AnimeWatchClient({
  id,
  initialEpisode = 1,
}: AnimeWatchClientProps) {
  const addToHistory = useAnimeAppStore((s) => s.addToHistory);
  const getProgress = useUserStore((s) => s.getProgress);

  const anime = useWatchStore((s) => s.anime);
  const relations = useWatchStore((s) => s.relations);
  const isLoading = useWatchStore((s) => s.isLoading);
  const error = useWatchStore((s) => s.error);
  const currentEpisode = useWatchStore((s) => s.currentEpisode);

  const source = useWatchSource(id, currentEpisode);

  const fetchWatchData = useWatchStore((s) => s.fetchWatchData);
  const streamRequest = useRef<AbortController | null>(null);
  const fetchStream = useWatchStore((s) => s.fetchStream);

  useEffect(() => {
    fetchWatchData(id, initialEpisode, addToHistory);
  }, [id, initialEpisode, addToHistory, fetchWatchData]);

  const loadStream = useCallback(() => {
    streamRequest.current?.abort();
    const controller = new AbortController();
    streamRequest.current = controller;
    void fetchStream(currentEpisode, getProgress, controller.signal);
  }, [currentEpisode, fetchStream, getProgress]);

  useEffect(() => {
    if (!anime || isLoading) return;
    loadStream();
    return () => streamRequest.current?.abort();
  }, [anime, isLoading, loadStream]);

  const seasonList = useMemo(() => buildAnimeSeasons(relations), [relations]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#07080c] text-zinc-100 flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
          <Loader2 className="w-12 h-12 text-[#7950f2] animate-spin" />
          <p className="text-zinc-400 font-semibold text-base">
            Đang tải dữ liệu phim và máy chủ stream...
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
            {error || "Không có kết nối mạng."}
          </h2>
          <Link
            href="/"
            className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition"
          >
            Quay lại trang chủ
          </Link>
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
            <WatchEpisodeSelector />
            <WatchSynopsisCard />
          </div>
          <WatchSidebar />
        </div>
      </main>
      <Footer />
    </div>
  );
}
