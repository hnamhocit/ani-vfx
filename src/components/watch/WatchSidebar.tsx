"use client";

import { Sparkles, Star } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/LocaleProvider";
import { useWatchStore } from "@/store/useWatchStore";

export function WatchSidebar() {
  const { t } = useI18n();
  const animeId = useWatchStore((s) => s.animeId);
  const recommendations = useWatchStore((s) => s.recommendations);

  const items = recommendations
    .filter((rec) => rec.id !== animeId)
    .map((rec) => ({
      id: rec.id,
      title: rec.title?.english || rec.title?.romaji || "Unknown",
      thumbnail:
        rec.bannerImage ||
        rec.coverImage?.extraLarge ||
        rec.coverImage?.large ||
        "",
      score: rec.averageScore ? +(rec.averageScore / 10).toFixed(1) : null,
      format: rec.format === "TV_SHORT" ? "TV" : rec.format || "TV",
    }));

  if (items.length === 0) return null;

  return (
    <aside className="lg:col-span-4 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
          <h3 className="font-heading text-base sm:text-xl font-semibold text-white">
            {t("Đề xuất cho bạn")}
          </h3>
        </div>
      </div>

      <div className="space-y-1">
        {items.map((rec) => (
          <Link
            key={rec.id}
            href={`/anime/${rec.id}/watch?ep=1`}
            className="group flex cursor-pointer gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.035]"
          >
            <div className="relative w-20 sm:w-24 2xl:w-28 aspect-[3/2] rounded-lg overflow-hidden shrink-0 bg-zinc-900">
              {rec.thumbnail ? (
                <img
                  src={rec.thumbnail}
                  alt={rec.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-xs text-zinc-600">
                  AniVFX
                </span>
              )}
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-center py-0.5">
              <div>
                <h4
                  className="font-heading font-semibold text-sm xl:text-[15px] text-zinc-100 group-hover:text-violet-200 transition-colors line-clamp-1 leading-snug"
                  title={rec.title}
                >
                  {rec.title}
                </h4>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-1">
                  <span>{rec.format}</span>
                  {rec.score !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Star
                          aria-hidden="true"
                          className="size-3 fill-amber-300 text-amber-300"
                        />
                        {rec.score.toFixed(1)}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </aside>
  );
}
