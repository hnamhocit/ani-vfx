"use client";

import { Clock3, Mic2, Sparkles, Tags, Tv2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/i18n/LocaleProvider";
import { useAnimeAppStore } from "@/store/useAnimeAppStore";
import { useUserStore } from "@/store/useUserStore";

interface InsightAnime {
  id: number;
  genres?: string[] | null;
  studios?: { nodes?: Array<{ name: string }> | null } | null;
  characters?: {
    edges?: Array<{
      voiceActors?: Array<{ name?: { full?: string | null } | null }> | null;
    }> | null;
  } | null;
}

function mostFrequent(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
}

export function WrappedClient() {
  const { t, locale } = useI18n();
  const history = useAnimeAppStore((state) => state.history);
  const watchlist = useAnimeAppStore((state) => state.watchlist);
  const watchProgress = useUserStore((state) => state.watchProgress);
  const [insights, setInsights] = useState<InsightAnime[]>([]);
  const [loading, setLoading] = useState(false);
  const libraryItems = useMemo(
    () =>
      [...history, ...watchlist]
        .filter(
          (item, index, all) =>
            all.findIndex((candidate) => candidate.id === item.id) === index,
        )
        .slice(0, 50),
    [history, watchlist],
  );
  const animeProgress = useMemo(() => {
    const result = new Map<number, { episodes: number; seconds: number }>();
    for (const [key, progress] of Object.entries(watchProgress)) {
      const divider = key.lastIndexOf("_");
      const id = Number(key.slice(0, divider));
      if (!Number.isSafeInteger(id) || divider < 1) continue;
      const current = result.get(id) ?? { episodes: 0, seconds: 0 };
      current.seconds += Math.max(0, progress.currentTime);
      if (progress.completed || progress.percentage >= 85)
        current.episodes += 1;
      result.set(id, current);
    }
    return result;
  }, [watchProgress]);
  const watchedAnime = useMemo(
    () =>
      [...animeProgress.entries()]
        .filter(([, data]) => data.episodes > 0)
        .sort((a, b) => b[1].episodes - a[1].episodes),
    [animeProgress],
  );
  const watchedItems = useMemo(() => {
    const watchedIds = new Set(watchedAnime.map(([id]) => id));
    return libraryItems.filter((item) => watchedIds.has(item.id));
  }, [libraryItems, watchedAnime]);
  const seconds = [...animeProgress.values()].reduce(
    (sum, item) => sum + item.seconds,
    0,
  );
  const genres = mostFrequent(insights.flatMap((item) => item.genres ?? []));
  const studios = mostFrequent(
    insights.flatMap(
      (item) => item.studios?.nodes?.map((studio) => studio.name) ?? [],
    ),
  );
  const voiceActors = mostFrequent(
    insights
      .flatMap(
        (item) =>
          item.characters?.edges?.flatMap(
            (edge) =>
              edge.voiceActors?.map((actor) => actor.name?.full ?? "") ?? [],
          ) ?? [],
      )
      .filter(Boolean),
  );

  useEffect(() => {
    const ids = watchedItems.map((item) => item.id);
    if (!ids.length) {
      setInsights([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/library/insights?ids=${ids.join(",")}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("insights unavailable");
        const data = (await response.json()) as { data?: InsightAnime[] };
        setInsights(data.data ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInsights([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [watchedItems]);

  const numberLocale = locale === "vi" ? "vi-VN" : "en-US";
  const showTitle = (id: number) =>
    libraryItems.find((item) => item.id === id)?.titleEnglish ||
    libraryItems.find((item) => item.id === id)?.title ||
    `#${id}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-zinc-100">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <header className="border-b border-white/10 pb-6">
          <Link
            href="/library"
            className="text-sm text-violet-300 hover:text-violet-200"
          >
            ← {t("Thư viện cá nhân")}
          </Link>
          <p className="mt-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-300">
            <Sparkles className="size-4" /> AniVFX Wrapped
          </p>
          <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
            {t("Hồ sơ Otaku của bạn")}
          </h1>
        </header>
        <section className="grid gap-3 sm:grid-cols-3">
          <Metric
            icon={Clock3}
            label={t("Thời gian đã xem")}
            value={`${(seconds / 3600).toLocaleString(numberLocale, { maximumFractionDigits: 1 })} ${t("giờ")}`}
          />
          <Metric
            icon={Tv2}
            label={t("Tập đã xem xong")}
            value={watchedAnime
              .reduce((sum, [, data]) => sum + data.episodes, 0)
              .toLocaleString(numberLocale)}
          />
          <Metric
            icon={Sparkles}
            label={t("Anime đã xem")}
            value={watchedAnime.length.toLocaleString(numberLocale)}
          />
        </section>

        {watchedAnime.length > 0 ? (
          <section className="rounded-2xl border border-white/10 bg-[#11131c] p-4 sm:p-5">
            <h2 className="mb-3 font-semibold text-white">
              {t("Anime xem nhiều nhất")}
            </h2>
            <div className="divide-y divide-white/[0.07]">
              {watchedAnime.slice(0, 5).map(([id, data], index) => (
                <Link
                  key={id}
                  href={`/anime/${id}`}
                  className="flex items-center gap-3 py-3"
                >
                  <span className="w-8 text-center font-bold text-violet-300">
                    #{index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-100">
                    {showTitle(id)}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {data.episodes} {t("tập")}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <p className="rounded-2xl border border-white/10 bg-[#11131c] p-8 text-center text-sm text-zinc-400">
            {t("Xem vài tập để bắt đầu tạo thống kê của bạn.")}
          </p>
        )}

        <section className="grid gap-4 md:grid-cols-3">
          <InsightList
            icon={Tags}
            title={t("Thể loại yêu thích")}
            entries={genres}
            loading={loading}
            empty={t("Chưa đủ dữ liệu thể loại.")}
          />
          <InsightList
            icon={Tv2}
            title={t("Studio xuất hiện nhiều nhất")}
            entries={studios}
            loading={loading}
            empty={t("Chưa đủ dữ liệu studio.")}
          />
          <InsightList
            icon={Mic2}
            title={t("Seiyuu thường gặp")}
            entries={voiceActors}
            loading={loading}
            empty={t("Chưa đủ dữ liệu Seiyuu.")}
          />
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#11131c] p-5">
      <Icon className="size-5 text-violet-300" />
      <p className="mt-4 text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}

function InsightList({
  icon: Icon,
  title,
  entries,
  loading,
  empty,
}: {
  icon: typeof Tags;
  title: string;
  entries: Array<[string, number]>;
  loading: boolean;
  empty: string;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#11131c] p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
        <Icon className="size-4 text-violet-300" />
        {title}
      </h2>
      {loading ? (
        <p className="mt-4 text-xs text-zinc-500">Đang tải...</p>
      ) : entries.length ? (
        <ol className="mt-3 space-y-2">
          {entries.map(([name, count], index) => (
            <li
              key={name}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-zinc-300">
                {index + 1}. {name}
              </span>
              <span className="text-xs text-zinc-500">{count}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-xs text-zinc-500">{empty}</p>
      )}
    </section>
  );
}
