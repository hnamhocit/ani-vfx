"use client";

import { ArrowUpRight, LogIn, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { indexEpisodeProgress, useUserStore } from "@/store/useUserStore";
import {
  getWatchAction,
  translateWatchActionLabel,
} from "@/utils/watch-action";

export function WelcomeHeader() {
  const user = useUserStore((s) => s.user);
  const isAuthenticated = useUserStore((s) => s.isAuthenticated);
  const login = useUserStore((s) => s.login);
  const watchProgress = useUserStore((s) => s.watchProgress);
  const history = useAnimeAppStore((s) => s.history);
  const { t } = useI18n();
  const progressByAnime = useMemo(
    () => indexEpisodeProgress(watchProgress),
    [watchProgress],
  );

  const [greeting, setGreeting] = useState<{ text: string; emoji: string }>({
    text: "Chào buổi tối",
    emoji: "🌙",
  });

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) {
      setGreeting({ text: "Chào buổi sáng", emoji: "☀️" });
    } else if (hour >= 11 && hour < 14) {
      setGreeting({ text: "Chào buổi trưa", emoji: "🌤️" });
    } else if (hour >= 14 && hour < 18) {
      setGreeting({ text: "Chào buổi chiều", emoji: "🌇" });
    } else {
      setGreeting({ text: "Chào buổi tối", emoji: "🌙" });
    }
  }, []);

  const displayName =
    user?.name || (user?.email ? user.email.split("@")[0] : null);

  let latestAnime = history[0];
  let latest = latestAnime
    ? (progressByAnime.get(latestAnime.id)?.latest ?? null)
    : null;

  for (const anime of history.slice(1)) {
    const progress = progressByAnime.get(anime.id)?.latest ?? null;
    if (
      progress &&
      (!latest || progress.progress.updatedAt > latest.progress.updatedAt)
    ) {
      latestAnime = anime;
      latest = progress;
    }
  }

  const action = latestAnime
    ? getWatchAction(latestAnime.id, latest, latestAnime.releasedEpisodes)
    : null;

  return (
    <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 px-0.5 py-0.5 sm:px-1 sm:py-1 select-none">
      <div className="space-y-0.5 sm:space-y-1">
        <a
          href="https://hnamhocit.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-zinc-400 hover:text-purple-300 transition-colors group"
        >
          <span>{t("Made by")}</span>
          <span className="font-bold text-purple-300 group-hover:text-white underline decoration-purple-400/50 underline-offset-2">
            Nguyen Hoang Nam
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 text-purple-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </a>

        <h1 className="text-lg sm:text-xl md:text-2xl font-black text-white font-heading tracking-normal leading-tight">
          <span>{t(greeting.text)}, </span>
          <span className="bg-gradient-to-r from-white via-purple-100 to-purple-300 bg-clip-text text-transparent">
            {isAuthenticated && displayName ? displayName : t("Bạn hữu anime")}!
          </span>{" "}
          <span>{greeting.emoji}</span>
        </h1>
        {!isAuthenticated && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 pt-0.5">
            <span>
              {t(
                "Đăng nhập để lưu dấu ấn cá nhân & đồng bộ trải nghiệm xem anime mỗi ngày.",
              )}
            </span>
            <button
              type="button"
              onClick={() => void login()}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 underline decoration-violet-400/50 underline-offset-2"
            >
              <LogIn className="size-3" />
              {t("Đăng nhập ngay")}
            </button>
          </p>
        )}
      </div>

      {latestAnime && action && (
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <Link
            href={action.href}
            className="group flex items-center gap-2.5 px-3 py-2 sm:px-3.5 rounded-2xl bg-[#131624] hover:bg-[#1a1e30] border border-purple-500/25 hover:border-purple-400/60 transition shadow-md w-full md:w-auto md:max-w-[320px]"
          >
            <span className="w-8 h-8 rounded-xl bg-purple-600/25 text-purple-300 group-hover:bg-purple-600 group-hover:text-white flex items-center justify-center shrink-0 transition">
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </span>

            <div className="min-w-0 text-left">
              <p className="text-[11px] text-zinc-400 font-semibold">
                {translateWatchActionLabel(action.label, t)}
              </p>
              <p className="text-xs sm:text-sm font-bold text-white truncate">
                {latestAnime.titleEnglish || latestAnime.title}
              </p>
            </div>
          </Link>
        </div>
      )}
    </div>
  );
}
