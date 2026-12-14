"use client";

import {
  Bookmark,
  Check,
  Clock,
  Film,
  Play,
  Sparkles,
  Tv,
  Users,
} from "lucide-react";
import Link from "next/link";
import { ExpandableSynopsis } from "@/components/shared/ExpandableSynopsis";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useDetailStore } from "@/store/useDetailStore";
import { getLatestEpisodeProgress, useUserStore } from "@/store/useUserStore";
import { getReleasedEpisodeCount } from "@/utils/anime";
import {
  getWatchAction,
  translateWatchActionLabel,
} from "@/utils/watch-action";
import { AiringCountdown } from "./AiringCountdown";
import { DetailHeroBanner } from "./DetailHeroBanner";
import { DetailHeroPoster } from "./DetailHeroPoster";

function getStatusBadge(
  status: string | null | undefined,
  t: (text: string) => string,
) {
  switch (status) {
    case "RELEASING":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {t("Đang phát sóng")}
        </span>
      );
    case "FINISHED":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/35">
          {t("Đã hoàn thành")}
        </span>
      );
    case "NOT_YET_RELEASED":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
          {t("Sắp ra mắt")}
        </span>
      );
    case "HIATUS":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-500/15 text-orange-300 border border-orange-500/35">
          {t("Tạm dừng")}
        </span>
      );
    default:
      return null;
  }
}

export function DetailHeroSection() {
  const { t } = useI18n();
  const toggleBookmark = useAnimeAppStore((s) => s.toggleBookmark);
  const openTrailerModal = useAnimeAppStore((s) => s.openTrailerModal);

  const latest = useUserStore((s) => s.watchProgress);
  const animeId = useDetailStore((s) => s.animeId);
  const anime = useDetailStore((s) => s.anime);
  const bookmarked = useAnimeAppStore((s) =>
    animeId ? s.watchlist.some((item) => item.id === animeId) : false,
  );

  if (!anime || !animeId) return null;

  const action = getWatchAction(
    animeId,
    getLatestEpisodeProgress(latest, animeId),
    getReleasedEpisodeCount(anime),
  );

  const displayTitle = anime.title?.english || anime.title?.romaji || "Unknown";
  const nativeTitle = anime.title?.native;
  const poster = anime.coverImage?.extraLarge || anime.coverImage?.large || "";
  const bannerImage = anime.bannerImage;

  const score = anime.averageScore
    ? +(anime.averageScore / 10).toFixed(2)
    : null;
  const topRank = anime.rankings?.find(
    (r) => r.type === "RATED" && r.allTime,
  )?.rank;
  const format = anime.format === "TV_SHORT" ? "TV" : anime.format;
  const synopsis = anime.description
    ? anime.description.replace(/<[^>]+>/g, "").trim()
    : null;

  const trailerId =
    anime.trailer?.site === "youtube" ? (anime.trailer.id ?? null) : null;

  const studioName = anime.studios?.nodes?.[0]?.name;
  const sourceText = anime.source
    ? anime.source.toLowerCase().replace(/_/g, " ")
    : null;

  return (
    <section className="relative w-full border-b border-purple-500/15 pb-8 sm:pb-12">
      <DetailHeroBanner
        animeId={animeId}
        displayTitle={displayTitle}
        bannerImage={bannerImage}
        poster={poster}
      />
      <div className="relative z-10 max-w-7xl 2xl:max-w-[1540px] mx-auto px-4 sm:px-6 md:px-8 -mt-20 sm:-mt-28 md:-mt-32">
        <div className="flex flex-col md:flex-row gap-6 lg:gap-9 items-center md:items-end">
          <DetailHeroPoster
            poster={poster}
            displayTitle={displayTitle}
            score={score}
            topRank={topRank}
            animeId={animeId}
          />
          <div className="flex-1 min-w-0 text-center md:text-left space-y-4 pb-1">
            <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
              {format && (
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-purple-600/25 text-purple-200 border border-purple-400/35">
                  {format}
                </span>
              )}
              {getStatusBadge(anime.status, t)}
              {anime.season && anime.seasonYear && (
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-zinc-800/90 text-zinc-200 border border-zinc-700 capitalize">
                  {anime.season.toLowerCase()} {anime.seasonYear}
                </span>
              )}
              {anime.popularity && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-zinc-800/90 text-zinc-300 border border-zinc-700">
                  <Users className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{anime.popularity.toLocaleString()}</span>
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h1 className="font-heading text-2xl sm:text-4xl lg:text-5xl font-black text-white leading-tight tracking-normal">
                {displayTitle}
              </h1>
              {nativeTitle && nativeTitle !== displayTitle && (
                <p className="text-sm sm:text-base text-zinc-400 font-medium">
                  {nativeTitle}
                </p>
              )}
            </div>

            <div className="flex items-center justify-center md:justify-start gap-x-5 gap-y-2 flex-wrap text-xs sm:text-sm text-zinc-300 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Tv className="w-4 h-4 text-purple-400" />
                {anime.episodes
                  ? `${anime.episodes} ${t("tập")}`
                  : t("Đang cập nhật")}
              </span>
              {anime.duration && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-purple-400" />
                  {anime.duration} {t("phút/tập")}
                </span>
              )}
              {studioName && (
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  {studioName}
                </span>
              )}
              {sourceText && (
                <span className="inline-flex items-center gap-1.5 capitalize">
                  <Film className="w-4 h-4 text-indigo-400" />
                  {sourceText}
                </span>
              )}
            </div>

            {anime.genres && anime.genres.length > 0 && (
              <div className="flex items-center justify-center md:justify-start gap-1.5 flex-wrap">
                {anime.genres.map((g) => (
                  <Link
                    key={g}
                    href={`/explore?genre=${encodeURIComponent(g)}`}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#151828] text-zinc-300 border border-white/10"
                  >
                    {g}
                  </Link>
                ))}
                {(anime.tags ?? [])
                  .filter((tag) => !tag.isAdult)
                  .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))
                  .slice(0, 6)
                  .map((tag) => (
                    <Link
                      key={tag.name}
                      href={`/explore?tag=${encodeURIComponent(tag.name)}`}
                      className="hidden sm:inline-flex rounded-lg border border-violet-400/20 bg-violet-400/[0.06] px-2.5 py-1 text-xs font-semibold text-violet-200/90 hover:bg-violet-400/15 hover:text-white"
                    >
                      {tag.name}
                    </Link>
                  ))}
              </div>
            )}

            <div className="flex items-center justify-center md:justify-start gap-2.5 sm:gap-3 flex-wrap pt-1">
              <Link
                href={action.href}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-[#7950f2] to-[#9775fa] hover:from-[#6741d9] hover:to-[#845ef7] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-purple-600/30 transition-all active:scale-98"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
                <span>{translateWatchActionLabel(action.label, t)}</span>
              </Link>

              {trailerId && (
                <button
                  type="button"
                  onClick={() => openTrailerModal(displayTitle, trailerId)}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-xl bg-[#161927] hover:bg-[#1f2336] text-zinc-200 font-bold text-sm sm:text-base border border-white/10 transition cursor-pointer active:scale-98"
                >
                  <Film className="w-4 h-4 text-purple-400" />
                  <span>{t("Xem trailer")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleBookmark(anime)}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-xl font-bold text-sm sm:text-base border transition-all cursor-pointer active:scale-98 ${
                  bookmarked
                    ? "bg-emerald-600/20 text-emerald-300 border-emerald-500/40"
                    : "bg-[#161927] hover:bg-[#1f2336] text-zinc-200 border-white/10"
                }`}
              >
                {bookmarked ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{t("Đã lưu")}</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 text-purple-400" />
                    <span>{t("Lưu phim")}</span>
                  </>
                )}
              </button>
            </div>

            {anime.nextAiringEpisode?.airingAt && (
              <AiringCountdown
                episode={anime.nextAiringEpisode.episode}
                airingAt={anime.nextAiringEpisode.airingAt}
              />
            )}
          </div>
        </div>

        {synopsis && (
          <div className="mt-6 px-1 py-4 sm:mt-8 sm:py-5">
            <ExpandableSynopsis
              text={synopsis}
              textClassName="text-xs sm:text-sm md:text-base text-zinc-300 leading-relaxed"
              expandLabel={t("Xem thêm")}
            />
            <a
              href={`https://anilist.co/anime/${animeId}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-[11px] text-zinc-500 underline decoration-white/15 underline-offset-2 hover:text-zinc-300"
            >
              {t("Mô tả giữ nguyên ngôn ngữ gốc từ AniList")}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
