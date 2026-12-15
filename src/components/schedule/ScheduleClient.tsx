"use client";

import { CalendarDays, Clock3, Play, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [nowSeconds, setNowSeconds] = useState(0);
  const [timezone, setTimezone] = useState("");

  const savedIds = useMemo(
    () => new Set([...history, ...watchlist].map((item) => item.id)),
    [history, watchlist],
  );

  const loadSchedule = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    fetch("/api/schedule", { signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("schedule unavailable");
        const payload = (await response.json()) as { data?: AiringEntry[] };
        setEntries(payload.data ?? []);
      })
      .catch(() => {
        if (!signal?.aborted) setError(true);
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSchedule(controller.signal);
    setNowSeconds(Math.floor(Date.now() / 1000));
    try {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {}
    const timer = setInterval(
      () => setNowSeconds(Math.floor(Date.now() / 1000)),
      60_000,
    );
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [loadSchedule]);

  const visible = useMemo(
    () =>
      onlyLibrary
        ? entries.filter((entry) => savedIds.has(entry.media.id))
        : entries,
    [onlyLibrary, entries, savedIds],
  );

  const days = useMemo(() => {
    const grouped = new Map<string, AiringEntry[]>();
    for (const entry of visible) {
      const date = new Date(entry.airingAt * 1000);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const existing = grouped.get(key);
      if (existing) existing.push(entry);
      else grouped.set(key, [entry]);
    }
    return [...grouped.entries()]
      .map(
        ([key, list]) =>
          [key, [...list].sort((a, b) => a.airingAt - b.airingAt)] as const,
      )
      .sort(([, a], [, b]) => a[0].airingAt - b[0].airingAt);
  }, [visible]);

  const activeDays =
    selectedDay === "all" ? days : days.filter(([key]) => key === selectedDay);

  const dateLocale = locale === "vi" ? "vi-VN" : "en-US";

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-zinc-100">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <header className="border-b border-white/10 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-300">
              <CalendarDays className="size-4" /> AniList
            </p>
            {timezone && (
              <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-400">
                {t("Múi giờ")}: {timezone}
              </span>
            )}
          </div>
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
              onChange={(event) => {
                setOnlyLibrary(event.target.checked);
                setSelectedDay("all");
              }}
              className="size-4 accent-violet-500"
            />
            {t("Chỉ hiện anime trong thư viện")}
          </label>
        </header>

        {!loading && !error && days.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedDay("all")}
              className={`cursor-pointer shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                selectedDay === "all"
                  ? "bg-violet-600 text-white"
                  : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
              }`}
            >
              {t("Tất cả")} ({visible.length})
            </button>
            {days.map(([key, list]) => {
              const label = new Date(
                list[0].airingAt * 1000,
              ).toLocaleDateString(dateLocale, {
                weekday: "short",
                day: "numeric",
                month: "numeric",
              });
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDay(key)}
                  className={`cursor-pointer shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedDay === key
                      ? "bg-violet-600 text-white"
                      : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
                  }`}
                >
                  {label} ({list.length})
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-16 rounded-xl bg-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-sm text-zinc-400">
              {t("Không thể tải dữ liệu. Thử lại sau.")}
            </p>
            <button
              type="button"
              onClick={() => loadSchedule()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
            >
              <RefreshCw className="size-3.5" />
              {t("Thử lại")}
            </button>
          </div>
        ) : activeDays.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            {t(
              onlyLibrary
                ? "Không có tập nào sắp chiếu trong thư viện."
                : "Chưa có lịch phát sóng trong tuần này.",
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {activeDays.map(([key, dayEntries]) => (
              <section key={key} className="space-y-3">
                <h2 className="border-b border-white/[0.08] pb-2 text-sm font-semibold text-zinc-300">
                  {new Date(dayEntries[0].airingAt * 1000).toLocaleDateString(
                    dateLocale,
                    { weekday: "long", day: "numeric", month: "long" },
                  )}
                </h2>
                <div className="divide-y divide-white/[0.07]">
                  {dayEntries.map((entry) => {
                    const aired = entry.airingAt <= nowSeconds;
                    return (
                      <div
                        key={entry.id}
                        className="group flex items-center gap-3 py-3 hover:bg-white/[0.025] sm:gap-4 rounded-lg px-2 -mx-2"
                      >
                        <span className="w-14 shrink-0 text-sm tabular-nums text-violet-300">
                          {new Date(entry.airingAt * 1000).toLocaleTimeString(
                            dateLocale,
                            { hour: "2-digit", minute: "2-digit" },
                          )}
                        </span>
                        <Link
                          href={`/anime/${entry.media.id}`}
                          className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4"
                        >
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
                            <span className="mt-1 block text-xs text-zinc-400">
                              {entry.media.format}
                              {entry.media.seasonYear
                                ? ` · ${entry.media.seasonYear}`
                                : ""}
                            </span>
                          </span>
                        </Link>
                        {aired ? (
                          <Link
                            href={`/anime/${entry.media.id}/watch?ep=${entry.episode}`}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
                          >
                            <Play className="size-3 fill-current" />
                            {t("Tập")} {entry.episode}
                          </Link>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-zinc-400">
                            <Clock3 className="size-3.5" />
                            {t("Tập")} {entry.episode}
                          </span>
                        )}
                      </div>
                    );
                  })}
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
