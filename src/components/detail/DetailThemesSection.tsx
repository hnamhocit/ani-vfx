"use client";

import { ExternalLink, Music2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { anilistApi } from "@/services/anilist";
import { useDetailStore } from "@/store/useDetailStore";
import type { AniListAnimeThemes } from "@/types/anilist";

function searchUrl(service: "youtube" | "spotify", title: string) {
  const query = encodeURIComponent(title);
  return service === "youtube"
    ? `https://www.youtube.com/results?search_query=${query}`
    : `https://open.spotify.com/search/${query}`;
}

export function DetailThemesSection() {
  const { t } = useI18n();
  const anime = useDetailStore((state) => state.anime);
  const [themes, setThemes] = useState<AniListAnimeThemes | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(anime?.idMal));

  useEffect(() => {
    if (!anime?.idMal) {
      setThemes(null);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    anilistApi
      .getAnimeThemes(anime.idMal, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setThemes(response.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setThemes(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [anime?.idMal]);

  if (
    !anime?.idMal ||
    (!isLoading && !themes?.openings.length && !themes?.endings.length)
  )
    return null;

  const groups = [
    { label: "Nhạc mở đầu", songs: themes?.openings ?? [] },
    { label: "Nhạc kết thúc", songs: themes?.endings ?? [] },
  ].filter((group) => group.songs.length > 0);

  return (
    <section className="space-y-4" aria-busy={isLoading}>
      <div>
        <h2 className="flex items-center gap-2 text-lg font-black text-white sm:text-2xl">
          <Music2
            aria-hidden="true"
            className="size-5 text-violet-300 sm:size-6"
          />
          {t("Nhạc mở đầu & kết thúc")}
        </h2>
        <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
          {t("Tìm bài hát trên YouTube hoặc Spotify")}
        </p>
      </div>
      {isLoading && groups.length === 0 ? (
        <div className="h-14 animate-pulse bg-white/[0.035]" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.label}
              className="border-l-2 border-violet-400/60 pl-4"
            >
              <h3 className="mb-2 text-xs font-bold text-zinc-400">
                {t(group.label)}
              </h3>
              <ul className="space-y-1.5">
                {group.songs.slice(0, 8).map((song) => (
                  <li key={song} className="flex min-w-0 items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                      {song}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {(["youtube", "spotify"] as const).map((service) => (
                        <a
                          key={service}
                          href={searchUrl(service, song)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md px-2 py-1 text-[11px] font-semibold text-zinc-400 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-violet-300"
                          aria-label={
                            (service === "youtube"
                              ? "YouTube: "
                              : "Spotify: ") + song
                          }
                        >
                          {service === "youtube" ? "YouTube" : "Spotify"}
                        </a>
                      ))}
                      <ExternalLink
                        aria-hidden="true"
                        className="size-3 text-zinc-600"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
