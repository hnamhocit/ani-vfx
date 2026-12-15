"use client";

import { AlertCircle, ChevronLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { DetailCharactersSection } from "@/components/detail/DetailCharactersSection";
import { DetailEpisodesSection } from "@/components/detail/DetailEpisodesSection";
import { DetailHeroSection } from "@/components/detail/DetailHeroSection";
import { DetailMetadataSection } from "@/components/detail/DetailMetadataSection";
import { DetailPersonalNoteSection } from "@/components/detail/DetailPersonalNoteSection";
import { DetailProductionStaffSection } from "@/components/detail/DetailProductionStaffSection";
import { DetailRecommendationsSection } from "@/components/detail/DetailRecommendationsSection";
import { DetailThemesSection } from "@/components/detail/DetailThemesSection";
import { DetailUpcomingScreen } from "@/components/detail/DetailUpcomingScreen";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SeasonGrid } from "@/components/SeasonGrid";
import { useI18n } from "@/i18n/LocaleProvider";
import { DetailStoreProvider, useDetailStore } from "@/store/useDetailStore";
import type { AniListMedia } from "@/types/anilist";
import { isAnimeUpcoming } from "@/utils/anime";
import { buildAnimeSeasons } from "@/utils/seasons";

interface AnimeDetailClientProps {
  id: number;
  initialAnime: AniListMedia | null;
}

export function AnimeDetailClient({
  id,
  initialAnime,
}: AnimeDetailClientProps) {
  return (
    <DetailStoreProvider key={id} initialAnime={initialAnime}>
      <AnimeDetailContent id={id} initialAnime={initialAnime} />
    </DetailStoreProvider>
  );
}

function AnimeDetailContent({ id, initialAnime }: AnimeDetailClientProps) {
  const { t } = useI18n();
  const anime = useDetailStore((s) => s.anime);
  const episodes = useDetailStore((s) => s.episodes);
  const relations = useDetailStore((s) => s.relations);
  const isLoading = useDetailStore((s) => s.isLoading);
  const error = useDetailStore((s) => s.error);
  const fetchDetailData = useDetailStore((s) => s.fetchDetailData);
  const requestRef = useRef<AbortController | null>(null);

  const loadDetail = useCallback(() => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    void fetchDetailData(id, initialAnime, controller.signal);
  }, [id, initialAnime, fetchDetailData]);

  useEffect(() => {
    loadDetail();
    return () => requestRef.current?.abort();
  }, [loadDetail]);

  const upcoming = isAnimeUpcoming(anime, episodes.length);
  const seasonList = useMemo(
    () => buildAnimeSeasons(relations, upcoming),
    [relations, upcoming],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-7xl 2xl:max-w-[1540px] mx-auto w-full px-4 sm:px-6 md:px-8 py-8 space-y-8 animate-pulse">
          <div className="w-full aspect-[16/7] max-h-[380px] bg-zinc-900 rounded-3xl" />
          <div className="max-w-5xl mx-auto w-full aspect-video bg-zinc-900/80 rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-10 bg-zinc-800 rounded-xl w-2/3" />
              <div className="h-32 bg-zinc-800/60 rounded-xl" />
              <div className="h-48 bg-zinc-800/40 rounded-xl" />
            </div>
            <div className="space-y-4">
              <div className="h-64 bg-zinc-800/50 rounded-2xl" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full p-8 rounded-3xl bg-zinc-900/70 border border-zinc-800 text-center space-y-5 shadow-2xl backdrop-blur-xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-red-950/40 border border-red-500/30 flex items-center justify-center text-red-400">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white mb-2">
                {t("Không tìm thấy thông tin")}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {error
                  ? t(error)
                  : t("Không có kết nối mạng hoặc anime không tồn tại.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={loadDetail}
                className="inline-flex cursor-pointer items-center justify-center gap-2 px-5 py-3 bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-bold rounded-xl text-sm transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                {t("Thử lại")}
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30"
              >
                <ChevronLeft className="w-4 h-4" />
                {t("Quay lại Khám phá")}
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (upcoming) {
    return <DetailUpcomingScreen seasonList={seasonList} />;
  }

  return (
    <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col font-sans">
      <Navbar />
      <main className="flex-1 w-full pb-16 space-y-12">
        <DetailHeroSection />
        <div className="max-w-7xl 2xl:max-w-[1540px] mx-auto w-full px-4 sm:px-6 md:px-8 space-y-14 sm:space-y-16">
          <SeasonGrid
            seasonList={seasonList}
            currentAnimeId={id}
            mode="detail"
          />
          <DetailEpisodesSection />
          <DetailRecommendationsSection />
          <DetailThemesSection />
          <DetailCharactersSection />
          <div className="space-y-10 sm:space-y-12">
            <DetailProductionStaffSection />
            <DetailMetadataSection />
          </div>
          <DetailPersonalNoteSection />
        </div>
      </main>
      <Footer />
    </div>
  );
}
