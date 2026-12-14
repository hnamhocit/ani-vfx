"use client";

import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { useRef } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import type { AniListMedia } from "@/types/anilist";
import { AnimeCard, AnimeCardSkeleton } from "./AnimeCard";

interface AnimeRowProps {
  title: string;
  subtitle?: string;
  animes: AniListMedia[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function AnimeRow({
  title,
  subtitle,
  animes,
  isLoading = false,
  error = null,
  onRetry,
}: AnimeRowProps) {
  const { t } = useI18n();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    const amount =
      direction === "left"
        ? -scrollContainerRef.current.clientWidth * 0.75
        : scrollContainerRef.current.clientWidth * 0.75;
    scrollContainerRef.current.scrollBy({ left: amount, behavior: "smooth" });
  };

  // Dedupe by AniList id
  const uniqueAnimes = Array.from(
    new Map(animes.map((a) => [a.id, a])).values(),
  );

  return (
    <section className="space-y-4 py-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-heading text-lg sm:text-xl md:text-2xl font-bold text-white tracking-normal">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] sm:text-xs md:text-sm text-zinc-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {!isLoading && !error && uniqueAnimes.length > 0 && (
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scroll("left")}
              className="p-2.5 rounded-xl bg-[#1a1d2e] hover:bg-[#242940] text-zinc-300 hover:text-white border border-purple-500/25 hover:border-purple-500/60 transition-all shadow-md active:scale-95 cursor-pointer"
              aria-label={t("Cuộn sang trái")}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              className="p-2.5 rounded-xl bg-[#1a1d2e] hover:bg-[#242940] text-zinc-300 hover:text-white border border-purple-500/25 hover:border-purple-500/60 transition-all shadow-md active:scale-95 cursor-pointer"
              aria-label={t("Cuộn sang phải")}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {error ? (
        <div className="p-8 rounded-2xl bg-red-950/20 border border-red-900/40 flex flex-col items-center justify-center text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mb-2" />
          <p className="text-sm font-medium text-red-200">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-red-600/30 hover:bg-red-600/50 text-red-200 border border-red-500/40 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              {t("Thử lại")}
            </button>
          )}
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex items-stretch gap-3 sm:gap-4 md:gap-5 overflow-x-auto pb-4 pt-1.5 no-scrollbar md:scroll-smooth snap-x"
        >
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={`skeleton-${i}`}
                  className="w-[152px] sm:w-[195px] md:w-[225px] lg:w-[260px] xl:w-[290px] flex-shrink-0 flex flex-col"
                >
                  <AnimeCardSkeleton className="h-full" />
                </div>
              ))
            : uniqueAnimes.map((anime, idx) => (
                <div
                  key={`${anime.id}-${idx}`}
                  className="w-[152px] sm:w-[195px] md:w-[225px] lg:w-[260px] xl:w-[290px] flex-shrink-0 snap-start flex flex-col"
                >
                  <AnimeCard anime={anime} className="h-full" />
                </div>
              ))}
        </div>
      )}
    </section>
  );
}
