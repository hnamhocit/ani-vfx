"use client";

import { Award, Sparkles, Star } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/LocaleProvider";
import { useDetailStore } from "@/store/useDetailStore";

const STATUS_MAP: Record<string, string> = {
  FINISHED: "Đã hoàn thành",
  RELEASING: "Đang phát sóng",
  NOT_YET_RELEASED: "Sắp ra mắt",
  CANCELLED: "Đã hủy",
  HIATUS: "Tạm dừng",
};

const SEASON_MAP: Record<string, string> = {
  WINTER: "Mùa Đông",
  SPRING: "Mùa Xuân",
  SUMMER: "Mùa Hạ",
  FALL: "Mùa Thu",
};

export function DetailMetadataSection() {
  const { t } = useI18n();
  const anime = useDetailStore((s) => s.anime);
  if (!anime) return null;

  const score = anime.averageScore
    ? +(anime.averageScore / 10).toFixed(2)
    : null;
  const status = t(
    (anime.status && STATUS_MAP[anime.status]) || anime.status || "Chưa rõ",
  );
  const format =
    anime.format === "TV_SHORT" ? "TV" : anime.format || t("Chưa rõ");
  const source = anime.source
    ? anime.source
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c: string) => c.toUpperCase())
    : t("Chưa rõ");
  const seasonLabel = anime.season
    ? `${t(SEASON_MAP[anime.season] || anime.season)} ${anime.seasonYear || ""}`.trim()
    : anime.seasonYear
      ? String(anime.seasonYear)
      : t("Chưa rõ");
  const topRank = anime.rankings?.find(
    (ranking) => ranking.type === "RATED" && ranking.allTime,
  )?.rank;
  const popularRank = anime.rankings?.find(
    (ranking) => ranking.type === "POPULAR" && ranking.allTime,
  )?.rank;

  return (
    <section className="grid grid-cols-1 gap-y-6 lg:grid-cols-12 lg:gap-x-8">
      <div className="space-y-5 lg:col-span-7">
        <h3 className="font-heading flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
          <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-purple-400 shrink-0" />
          <span>{t("Thông tin sản xuất & Phát sóng")}</span>
        </h3>

        <div className="grid grid-cols-2 gap-x-5 gap-y-4 text-xs sm:grid-cols-3 sm:gap-x-6 sm:gap-y-5 sm:text-sm">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Định dạng")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {format}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Trạng thái")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {status}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Mùa phát sóng")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {seasonLabel}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Số tập")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {anime.episodes
                ? `${anime.episodes} ${t("tập")}`
                : t("Đang cập nhật")}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Thời lượng")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {anime.duration
                ? `${anime.duration} ${t("phút/tập")}`
                : t("Chưa rõ")}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {t("Nguồn gốc")}
            </span>
            <span className="mt-1 block text-sm font-semibold text-zinc-100 sm:text-base">
              {source}
            </span>
          </div>
        </div>

        <div className="border-t border-white/[0.07] pt-4">
          <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500 sm:text-xs">
            {t("Studio sản xuất chính")}
          </span>
          <div className="flex gap-2 flex-wrap mt-2">
            {anime.studios?.nodes && anime.studios.nodes.length > 0 ? (
              anime.studios.nodes.map((studio) => (
                <Link
                  key={studio.id}
                  href={`/charts?category=studios&highlightStudio=${studio.id}`}
                  aria-label={`${t("Xem bảng xếp hạng studio")}: ${studio.name}`}
                  className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-purple-500/15 hover:text-violet-100 focus-visible:outline-2 focus-visible:outline-violet-300 sm:text-sm"
                >
                  {studio.name}
                </Link>
              ))
            ) : (
              <span className="text-xs sm:text-sm text-zinc-500">
                {t("Chưa rõ")}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.07] pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <h3 className="font-heading flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
          <Award className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0" />
          <span>{t("Chỉ số AniList")}</span>
        </h3>

        <div className="divide-y divide-white/[0.06] text-xs sm:text-sm">
          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-zinc-400">{t("Điểm trung bình:")}</span>
            <span className="flex items-center gap-1.5 text-base font-bold text-amber-400 sm:text-xl">
              <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-400" />
              {score ? `${score} / 10` : "N/A"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-zinc-400">{t("Xếp hạng đánh giá:")}</span>
            <span className="text-sm font-semibold text-violet-300 sm:text-base">
              {topRank ? (
                <Link
                  className="hover:text-violet-200"
                  href={`/charts?category=anime&sort=SCORE_DESC&highlight=${anime.id}`}
                >
                  #{topRank}
                </Link>
              ) : (
                "N/A"
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-zinc-400">{t("Xếp hạng phổ biến:")}</span>
            <span className="text-sm font-semibold text-zinc-200 sm:text-base">
              {popularRank ? (
                <Link
                  className="hover:text-violet-200"
                  href={`/charts?category=anime&sort=POPULARITY_DESC&highlight=${anime.id}`}
                >
                  #{popularRank}
                </Link>
              ) : (
                "N/A"
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-zinc-400">{t("Thành viên theo dõi:")}</span>
            <span className="text-sm font-semibold text-zinc-200 sm:text-base">
              {anime.popularity ? anime.popularity.toLocaleString() : "N/A"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-zinc-400">{t("Lượt yêu thích:")}</span>
            <span className="text-sm font-semibold text-zinc-200 sm:text-base">
              {anime.favourites ? anime.favourites.toLocaleString() : "N/A"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
