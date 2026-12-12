import { ExpandableSynopsis } from "@/components/shared/ExpandableSynopsis";
import { useWatchStore } from "@/store/useWatchStore";
import { useI18n } from "@/i18n/LocaleProvider";

export function WatchSynopsisCard() {
  const { t } = useI18n();
  const anime = useWatchStore((s) => s.anime);

  if (!anime) return null;

  const description = anime.description?.replace(/<[^>]+>/g, "");
  const genres: string[] = anime.genres || [];
  const studios: Array<{ name: string }> = anime.studios?.nodes || [];

  return (
    <div className="space-y-3 border-b border-white/10 px-1 py-4 sm:py-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h4 className="font-heading font-semibold text-base sm:text-lg text-white">
          {t("Nội dung anime")}
        </h4>
        {genres.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {genres.slice(0, 3).map((g) => (
              <span
                key={g}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#181a28] text-purple-300 border border-purple-500/30"
              >
                {g}
              </span>
            ))}
          </div>
        )}
      </div>

      <ExpandableSynopsis
        text={description || t("Chưa có tóm tắt chi tiết cho bộ phim này.")}
      />
      {description && (
        <a
          href={`https://anilist.co/anime/${anime.id}`}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-[11px] text-zinc-500 underline decoration-white/15 underline-offset-2 hover:text-zinc-300"
        >
          {t("Mô tả giữ nguyên ngôn ngữ gốc từ AniList")}
        </a>
      )}

      {studios.length > 0 && (
        <div className="pt-2 text-xs text-zinc-400">
          <span>{t("Studio sản xuất")}: </span>
          <span className="text-zinc-200 font-semibold">
            {studios.map((s) => s.name).join(", ")}
          </span>
        </div>
      )}
    </div>
  );
}
