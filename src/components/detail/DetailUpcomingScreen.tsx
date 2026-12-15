"use client";

import { Bookmark, Check, ChevronLeft, Clock3, Film, Play } from "lucide-react";
import Link from "next/link";
import { DetailRecommendationsSection } from "@/components/detail/DetailRecommendationsSection";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SeasonGrid } from "@/components/SeasonGrid";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useDetailStore } from "@/store/useDetailStore";
import type { AnimeSeasonItem } from "@/types/anilist";

export function DetailUpcomingScreen({
  seasonList,
}: {
  seasonList: AnimeSeasonItem[];
}) {
  const { t } = useI18n();
  const openTrailerModal = useAnimeAppStore((s) => s.openTrailerModal);
  const toggleBookmark = useAnimeAppStore((s) => s.toggleBookmark);
  const animeId = useDetailStore((s) => s.animeId);
  const anime = useDetailStore((s) => s.anime);
  const bookmarked = useAnimeAppStore((s) =>
    animeId ? s.watchlist.some((item) => item.id === animeId) : false,
  );
  if (!anime || !animeId) return null;

  const displayTitle = anime.title?.english || anime.title?.romaji || "Unknown";
  const nativeTitle = anime.title?.native;
  const coverImage = anime.coverImage?.extraLarge || anime.coverImage?.large;
  const description = anime.description?.replace(/<[^>]+>/g, "").trim();
  const trailerId =
    anime.trailer?.site === "youtube" ? (anime.trailer.id ?? null) : null;
  const prevSeasons = seasonList.filter((s) => !s.isCurrent && !s.unreleased);
  const previousSeason = prevSeasons.at(-1);
  const seasonLabel = anime.season
    ? t(
        {
          WINTER: "Mùa Đông",
          SPRING: "Mùa Xuân",
          SUMMER: "Mùa Hạ",
          FALL: "Mùa Thu",
        }[anime.season],
      )
    : null;

  return (
    <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 w-full max-w-7xl 2xl:max-w-[1540px] mx-auto px-4 sm:px-6 md:px-8 py-6 sm:py-10 space-y-8 sm:space-y-12">
        <div className="flex items-center gap-1.5 text-xs sm:text-sm text-zinc-400">
          <Link
            href="/"
            className="hover:text-purple-300 transition-colors flex items-center gap-1 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t("Trang chủ")}</span>
          </Link>
          <span>/</span>
          <span className="text-zinc-200 font-medium truncate">
            {displayTitle}
          </span>
        </div>

        <section className="relative isolate overflow-hidden rounded-2xl border border-white/[0.09] bg-[#11131b] shadow-2xl shadow-black/30 sm:rounded-3xl">
          {anime.bannerImage && (
            <img
              src={anime.bannerImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 size-full object-cover opacity-20"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0b0c10]/95 via-[#0b0c10]/90 to-[#0b0c10]/75"
          />

          <div className="relative grid gap-6 p-5 sm:p-8 md:grid-cols-[220px_minmax(0,1fr)] md:items-center md:gap-9 md:p-10">
            {coverImage ? (
              <img
                src={coverImage}
                alt={displayTitle}
                className="mx-auto aspect-[2/3] w-32 rounded-xl object-cover shadow-2xl shadow-black/50 ring-1 ring-white/10 sm:w-40 md:mx-0 md:w-full md:max-w-[220px] md:rounded-2xl"
              />
            ) : (
              <div className="mx-auto grid aspect-[2/3] w-32 place-items-center rounded-xl bg-white/[0.04] text-zinc-500 sm:w-40 md:mx-0 md:w-full md:max-w-[220px] md:rounded-2xl">
                <Film className="size-10" />
              </div>
            )}

            <div className="flex min-w-0 flex-col items-center text-center md:items-start md:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-3 py-1.5 text-xs font-semibold text-amber-200">
                <Clock3 className="size-3.5 shrink-0" />
                <span>{t("Sắp khởi chiếu")}</span>
              </div>

              <h1 className="mt-4 max-w-4xl text-balance font-heading text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                {displayTitle}
              </h1>

              {nativeTitle && nativeTitle !== displayTitle && (
                <p className="mt-2 max-w-3xl text-sm font-medium leading-relaxed text-violet-200/75 sm:text-base">
                  {nativeTitle}
                </p>
              )}

              {(seasonLabel ||
                anime.seasonYear ||
                anime.format ||
                anime.episodes) && (
                <div className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
                  {[seasonLabel, anime.seasonYear, anime.format]
                    .filter(Boolean)
                    .map((item) => (
                      <span
                        key={item}
                        className="rounded-md bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-zinc-300"
                      >
                        {item}
                      </span>
                    ))}
                  {anime.episodes && (
                    <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-zinc-300">
                      {anime.episodes} {t("tập")}
                    </span>
                  )}
                </div>
              )}

              <p className="mt-4 line-clamp-4 max-w-3xl text-sm leading-relaxed text-zinc-300/80 sm:text-base">
                {description ||
                  t(
                    "Phần phim này hiện đang trong giai đoạn sản xuất hoặc chưa có lịch phát sóng chính thức từ nhà sản xuất.",
                  )}
              </p>
              {description && (
                <a
                  href={`https://anilist.co/anime/${animeId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 text-[11px] text-zinc-500 underline decoration-white/15 underline-offset-2 transition-colors hover:text-zinc-300"
                >
                  {t("Mô tả giữ nguyên ngôn ngữ gốc từ AniList")}
                </a>
              )}

              <div className="mt-6 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => toggleBookmark(anime, "plan_to_watch")}
                  aria-pressed={bookmarked}
                  className={`inline-flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                    bookmarked
                      ? "border-violet-400/50 bg-violet-600/25 text-violet-100"
                      : "border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
                  }`}
                >
                  {bookmarked ? (
                    <Check className="size-4 text-emerald-300" />
                  ) : (
                    <Bookmark className="size-4" />
                  )}
                  {bookmarked
                    ? t("Đã lưu vào danh sách")
                    : t("Lưu để chờ chiếu")}
                </button>

                {trailerId && (
                  <button
                    type="button"
                    onClick={() => openTrailerModal(displayTitle, trailerId)}
                    className="inline-flex cursor-pointer min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition-colors hover:from-violet-500 hover:to-indigo-500"
                  >
                    <Film className="size-4" />
                    {t("Phát Trailer chính thức")}
                  </button>
                )}

                {previousSeason && (
                  <Link
                    href={`/anime/${previousSeason.id}`}
                    className="inline-flex min-w-0 items-center gap-3 rounded-xl border border-violet-300/20 bg-violet-300/[0.07] px-3.5 py-2.5 text-left transition-colors hover:bg-violet-300/[0.12] sm:max-w-[330px]"
                  >
                    <Play className="size-4 shrink-0 fill-current text-violet-200" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-violet-100">
                        {t("Xem phần trước")}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-zinc-400">
                        {previousSeason.title}
                      </span>
                    </span>
                  </Link>
                )}

                <Link
                  href="/"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <ChevronLeft className="size-4" />
                  {t("Quay lại Khám phá")}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <SeasonGrid seasonList={seasonList} currentAnimeId={animeId} />
        <DetailRecommendationsSection />
      </main>
      <Footer />
    </div>
  );
}
