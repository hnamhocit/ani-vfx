"use client";

import { Clock, LayoutGrid, List, Search, Tv } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/LocaleProvider";
import { useDetailStore } from "@/store/useDetailStore";
import { listAnimeEpisodes } from "@/utils/episodes";
import { DetailEpisodeLinks } from "./DetailEpisodeLinks";

const CHUNK_SIZE = 100;

export function DetailEpisodesSection() {
  const { t } = useI18n();
  const animeId = useDetailStore((s) => s.animeId);
  const anime = useDetailStore((s) => s.anime);
  const episodes = useDetailStore((s) => s.episodes);
  const episodeViewMode = useDetailStore((s) => s.episodeViewMode);
  const episodeSearch = useDetailStore((s) => s.episodeSearch);
  const episodesLoading = useDetailStore((s) => s.episodesLoading);

  const setEpisodeViewMode = useDetailStore((s) => s.setEpisodeViewMode);
  const setEpisodeSearch = useDetailStore((s) => s.setEpisodeSearch);

  const [chunkSelection, setChunkSelection] = useState({ animeId, index: 0 });
  const selectedChunk =
    chunkSelection.animeId === animeId ? chunkSelection.index : 0;

  const isUpcoming = anime?.status === "NOT_YET_RELEASED";

  const allEpisodes = useMemo(
    () => listAnimeEpisodes(anime, episodes),
    [anime, episodes],
  );
  const totalEpisodes = allEpisodes.length;

  const chunks = useMemo(() => {
    if (totalEpisodes <= CHUNK_SIZE) return [];
    const count = Math.ceil(totalEpisodes / CHUNK_SIZE);
    return Array.from({ length: count }, (_, idx) => {
      const start = idx * CHUNK_SIZE + 1;
      const end = Math.min((idx + 1) * CHUNK_SIZE, totalEpisodes);
      return { index: idx, label: `${start} - ${end}` };
    });
  }, [totalEpisodes]);

  const visibleEpisodes = useMemo(() => {
    const query = episodeSearch.trim().toLowerCase();
    if (query) {
      const numericQuery = query.replace(/\D/g, "");
      const exactNum = numericQuery ? Number(numericQuery) : null;
      const matches = allEpisodes.filter((ep) => {
        const matchesNumber = String(ep.id).includes(numericQuery || query);
        const matchesTitle = (ep.title || "").toLowerCase().includes(query);
        return matchesNumber || matchesTitle;
      });
      if (exactNum !== null) {
        matches.sort((a, b) =>
          a.id === exactNum ? -1 : b.id === exactNum ? 1 : a.id - b.id,
        );
      }
      return matches;
    }

    if (chunks.length === 0) return allEpisodes;
    const start = selectedChunk * CHUNK_SIZE;
    return allEpisodes.slice(start, start + CHUNK_SIZE);
  }, [allEpisodes, episodeSearch, chunks.length, selectedChunk]);

  if (!anime || !animeId) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Tv aria-hidden="true" className="size-5 shrink-0 text-violet-300" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading text-base sm:text-xl font-black text-white">
                {t("Danh sách tập phim")}
              </h2>
              <span className="text-xs font-semibold text-zinc-500">
                {isUpcoming || totalEpisodes === 0
                  ? t("Chưa khởi chiếu")
                  : `${totalEpisodes} ${t("tập")}`}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isUpcoming || totalEpisodes === 0
                ? t(
                    "Thông tin các tập phim sẽ được cập nhật khi có lịch chiếu chính thức",
                  )
                : t("Chọn tập phim bên dưới để bắt đầu xem ngay")}
            </p>
          </div>
        </div>

        {!isUpcoming && totalEpisodes > 0 && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={episodeSearch}
                onChange={(e) => setEpisodeSearch(e.target.value)}
                placeholder={t("Tìm tập ({total})...", {
                  total: totalEpisodes,
                })}
                className="w-full border-b border-white/15 bg-transparent py-2 pl-8 pr-3 text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-violet-400 sm:text-sm"
              />
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setEpisodeViewMode("grid")}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  episodeViewMode === "grid"
                    ? "bg-[#7950f2] text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
                title={t("Dạng lưới gọn")}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEpisodeViewMode("list")}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  episodeViewMode === "list"
                    ? "bg-[#7950f2] text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
                title={t("Dạng danh sách")}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {chunks.length > 0 && !episodeSearch.trim() && !episodesLoading && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {chunks.map((chunk) => {
            const active = chunk.index === selectedChunk;
            return (
              <button
                key={chunk.index}
                type="button"
                onClick={() =>
                  setChunkSelection({ animeId, index: chunk.index })
                }
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-violet-400/15 text-violet-100"
                    : "text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                }`}
              >
                {chunk.label}
              </button>
            );
          })}
        </div>
      )}

      {episodesLoading ? (
        <div className="flex max-w-[42rem] flex-wrap gap-1.5 pt-1">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="size-10 animate-pulse bg-white/[0.04]" />
          ))}
        </div>
      ) : isUpcoming || totalEpisodes === 0 || visibleEpisodes.length === 0 ? (
        <div className="p-6 sm:p-12 text-center bg-[#151724]/70 rounded-2xl border border-purple-500/20 space-y-3">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-xl font-bold text-white font-heading">
              {isUpcoming || totalEpisodes === 0
                ? t("Phần phim này hiện chưa có tập phát sóng")
                : t("Không tìm thấy tập nào")}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
              {isUpcoming || totalEpisodes === 0
                ? t(
                    "Phim đang trong quá trình sản xuất hoặc chưa có lịch khởi chiếu chính thức.",
                  )
                : t("Không tìm thấy tập phim nào phù hợp với từ khóa.")}
            </p>
          </div>
        </div>
      ) : (
        <DetailEpisodeLinks
          {...{ animeId, visibleEpisodes, episodeViewMode }}
        />
      )}
    </section>
  );
}
