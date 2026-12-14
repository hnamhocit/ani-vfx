export function parsePositiveInteger(
  value: string | string[] | undefined,
): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export interface AnimeStartDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
}

export interface AnimeReleaseInfo {
  status?: string | null;
  episodes?: number | null;
  nextAiringEpisode?: { episode: number } | null;
  startDate?: AnimeStartDate | null;
}

function hasFutureStartDate(startDate?: AnimeStartDate | null): boolean {
  if (!startDate?.year) return false;
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  if (startDate.year > currentYear) return true;
  if (startDate.year < currentYear) return false;

  if (!startDate.month) return false;
  const currentMonth = now.getUTCMonth() + 1;
  if (startDate.month > currentMonth) return true;
  if (startDate.month < currentMonth) return false;

  if (!startDate.day) return false;
  return startDate.day > now.getUTCDate();
}

export function getReleasedEpisodeCount(anime: AnimeReleaseInfo | null) {
  if (anime?.status === "NOT_YET_RELEASED") return 0;
  if (anime?.status !== "FINISHED" && hasFutureStartDate(anime?.startDate)) {
    return 0;
  }
  const declared = anime?.episodes;
  const total =
    typeof declared === "number" &&
    Number.isSafeInteger(declared) &&
    declared > 0
      ? declared
      : null;
  if (anime?.status === "FINISHED" && total !== null) return total;

  const next = anime?.nextAiringEpisode?.episode;
  if (typeof next === "number" && Number.isSafeInteger(next) && next > 0) {
    return total === null ? next - 1 : Math.min(total, next - 1);
  }
  return null;
}

export function isAnimeUpcoming(
  anime: AnimeReleaseInfo | null,
  episodeCount: number,
) {
  if (anime?.status === "NOT_YET_RELEASED") return true;
  if (getReleasedEpisodeCount(anime) === 0) return true;
  return !anime?.status && episodeCount === 0 && !anime?.episodes;
}
