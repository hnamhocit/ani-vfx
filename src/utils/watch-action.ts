import type { EpisodeProgress } from "@/store/useUserStore";

export function getWatchAction(
  animeId: number,
  latest: { episode: number; progress: EpisodeProgress } | null,
  releasedEpisodes?: number | null,
) {
  let episode = latest?.episode ?? 1;
  let label = "Xem ngay";

  if (latest) {
    if (latest.progress.completed || latest.progress.percentage >= 85) {
      if (releasedEpisodes != null && episode < releasedEpisodes) {
        episode += 1;
        label = `Xem tập tiếp theo · Tập ${episode}`;
      } else {
        label = `Xem lại Tập ${episode}`;
      }
    } else {
      label = `Xem tiếp Tập ${episode}`;
    }
  }

  return { href: `/anime/${animeId}/watch?ep=${episode}`, label };
}

export function translateWatchActionLabel(
  label: string,
  t: (text: string, values?: Record<string, string | number>) => string,
) {
  const next = label.match(/^Xem tập tiếp theo · Tập (\d+)$/);
  if (next) return t("Xem tập tiếp theo · Tập {episode}", { episode: next[1] });
  const replay = label.match(/^Xem lại Tập (\d+)$/);
  if (replay) return t("Xem lại Tập {episode}", { episode: replay[1] });
  const resume = label.match(/^Xem tiếp Tập (\d+)$/);
  if (resume) return t("Xem tiếp Tập {episode}", { episode: resume[1] });
  return t(label);
}
