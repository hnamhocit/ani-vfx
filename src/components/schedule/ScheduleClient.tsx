"use client";

import { CalendarDays, Clock3 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";

interface AiringEntry {
  id: number;
  airingAt: number;
  episode: number;
  media: {
    id: number;
    title: { english?: string | null; romaji?: string | null };
    coverImage?: { medium?: string | null } | null;
    format?: string | null;
    seasonYear?: number | null;
  };
}

export function ScheduleClient() {
  const { locale, t } = useI18n();
  const history = useAnimeAppStore((state) => state.history);
  const watchlist = useAnimeAppStore((state) => state.watchlist);
  const [entries, setEntries] = useState<AiringEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [onlyLibrary, setOnlyLibrary] = useState(false);
  const savedIds = useMemo(
    () => new Set([...history, ...watchlist].map((item) => item.id)),
    [history, watchlist],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/schedule", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("schedule unavailable");
        const payload = (await response.json()) as { data?: AiringEntry[] };
        setEntries(payload.data ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const visible = onlyLibrary
    ? entries.filter((entry) => savedIds.has(entry.media.id))
    : entries;
  const grouped = new Map<string, AiringEntry[]>();
  for (const entry of visible) {
    const date = new Date(entry.airingAt * 1000);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }
  const days = [...grouped.entries()].sort(
    ([, a], [, b]) => a[0].airingAt - b[0].airingAt,
  );
  const dateLocale = locale === "vi" ? "vi-VN" : "en-US";

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-zinc-100">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <header className="border-b border-white/10 pb-6">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-300">
            <CalendarDays className="size-4" /> AniList
          </p>
          <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
            {t("Lịch phát sóng tuần")}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {t("Các tập dự kiến phát trong 7 ngày tới.")}
          </p>
          <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={onlyLibrary}
              onChange={(event) => setOnlyLibrary(event.target.checked)}
              className="size-4 accent-violet-500"
            />
            {t("Chỉ hiện anime trong thư viện")}
          </label>
        </header>

        {loading ? (
          <p className="py-16 text-center text-sm text-zinc-400">
            {t("Đang tải dữ liệu...")}
          </p>
        ) : error ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            {t("Không thể tải dữ liệu. Thử lại sau.")}
          </div>
        ) : days.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            {t(
              onlyLibrary
                ? "Không có tập nào sắp chiếu trong thư viện."
                : "Chưa có lịch phát sóng trong tuần này.",
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {days.map(([key, dayEntries]) => (
              <section key={key} className="space-y-3">
                <h2 className="border-b border-white/[0.08] pb-2 text-sm font-semibold text-zinc-300">
                  {new Date(dayEntries[0].airingAt * 1000).toLocaleDateString(
                    dateLocale,
                    { weekday: "long", day: "numeric", month: "long" },
                  )}
                </h2>
                <div className="divide-y divide-white/[0.07]">
                  {dayEntries
                    .sort((a, b) => a.airingAt - b.airingAt)
                    .map((entry) => (
                      <Link
                        key={entry.id}
                        href={`/anime/${entry.media.id}`}
                        className="group flex items-center gap-3 py-3 hover:bg-white/[0.025] sm:gap-4"
                      >
                        <span className="w-14 shrink-0 text-sm tabular-nums text-violet-300">
                          {new Date(entry.airingAt * 1000).toLocaleTimeString(
                            dateLocale,
                            { hour: "2-digit", minute: "2-digit" },
                          )}
                        </span>
                        {entry.media.coverImage?.medium && (
                          <img
                            src={entry.media.coverImage.medium}
                            alt=""
                            className="h-14 w-10 shrink-0 rounded-md object-cover"
                            loading="lazy"
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white group-hover:text-violet-200">
                            {entry.media.title.english ||
                              entry.media.title.romaji ||
                              "Unknown"}
                          </span>
                          <span className="mt-1 block text-xs text-zinc-500">
                            {entry.media.format}
                            {entry.media.seasonYear
                              ? ` · ${entry.media.seasonYear}`
                              : ""}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-zinc-400">
                          <Clock3 className="size-3.5" />
                          {t("Tập")} {entry.episode}
                        </span>
                      </Link>
                    ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
