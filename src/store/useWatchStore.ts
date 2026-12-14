import { create } from "zustand";
import { anilistApi } from "@/services/anilist";
import { fetchEpisodeStream } from "@/services/streaming";
import type { EpisodeProgress } from "@/store/useUserStore";
import type { AniListMedia, AniListMediaForSeasons } from "@/types/anilist";
import type { StreamServer } from "@/types/stream";
import { isAnimeUpcoming } from "@/utils/anime";
import type { AnimeEpisodeItem } from "@/utils/episodes";

interface WatchState {
  animeId: number | null;
  anime: AniListMedia | null;
  episodes: AnimeEpisodeItem[];
  recommendations: AniListMedia[];
  relations: AniListMediaForSeasons | null;
  isLoading: boolean;
  error: string | null;

  currentEpisode: number;
  playEpisodeOnLoad: boolean;
  scrollTrigger: number;
  streamServers: StreamServer[];
  activeServer: StreamServer | null;
  streamLoading: boolean;
  streamError: string | null;
  isTrailerMode: boolean;
  playerMode: "hls" | "iframe";

  showResumePrompt: boolean;
  resumeTime: number;
  setResumeTime: (time: number) => void;
  nextEpisodeCountdown: number | null;

  liked: boolean;
  likeCount: number;
  copied: boolean;
  episodeSearch: string;

  fetchWatchData: (
    id: number,
    initialEpisode: number,
    addToHistory: (anime: AniListMedia) => void,
  ) => Promise<void>;
  fetchStream: (
    episode: number,
    getProgress: (id: number, ep: number) => EpisodeProgress | null | undefined,
    signal: AbortSignal,
  ) => Promise<void>;
  selectEpisode: (epNum: number) => void;
  selectServer: (server: StreamServer) => void;
  setPlayerMode: (mode: "hls" | "iframe") => void;
  enableTrailerMode: () => void;
  setShowResumePrompt: (show: boolean) => void;
  setNextEpisodeCountdown: (value: number | null) => void;
  decrementCountdown: () => void;
  toggleLike: () => void;
  shareCurrentUrl: () => void;
  setEpisodeSearch: (query: string) => void;
}

export const useWatchStore = create<WatchState>((set, get) => ({
  animeId: null,
  anime: null,
  episodes: [],
  recommendations: [],
  relations: null,
  isLoading: true,
  error: null,
  currentEpisode: 1,
  playEpisodeOnLoad: false,
  scrollTrigger: 0,
  streamServers: [],
  activeServer: null,
  streamLoading: false,
  streamError: null,
  isTrailerMode: false,
  playerMode: "hls",
  showResumePrompt: false,
  resumeTime: 0,
  setResumeTime: (resumeTime) => set({ resumeTime }),
  nextEpisodeCountdown: null,
  liked: false,
  likeCount: 0,
  copied: false,
  episodeSearch: "",

  fetchWatchData: async (id, initialEpisode, addToHistory) => {
    set({
      animeId: id,
      currentEpisode: initialEpisode,
      playEpisodeOnLoad: false,
      scrollTrigger: 0,
      isLoading: true,
      error: null,
      anime: null,
      episodes: [],
      recommendations: [],
      relations: null,
      streamServers: [],
      activeServer: null,
      streamLoading: true,
      streamError: null,
      resumeTime: 0,
      showResumePrompt: false,
      isTrailerMode: false,
      nextEpisodeCountdown: null,
      episodeSearch: "",
      liked: false,
    });

    const [animeRes, epsRes, recsRes, relsRes] = await Promise.allSettled([
      anilistApi.getAnimeFull(id),
      anilistApi.getAnimeEpisodes(id),
      anilistApi.getAnimeRecommendations(id),
      anilistApi.getAnimeRelations(id),
    ]);

    if (get().animeId !== id) return;

    if (animeRes.status === "fulfilled" && animeRes.value.data) {
      const animeData = animeRes.value.data;
      addToHistory(animeData);
      set({
        anime: animeData,
        likeCount:
          animeData.favourites ||
          Math.floor((animeData.averageScore || 80) * 120) ||
          1540,
      });
    } else {
      set({ error: "Không thể tải thông tin anime này." });
    }

    const recommendations =
      recsRes.status === "fulfilled"
        ? (recsRes.value.data.nodes?.flatMap((node) =>
            node.mediaRecommendation ? [node.mediaRecommendation] : [],
          ) ?? [])
        : [];

    set({
      episodes: epsRes.status === "fulfilled" ? epsRes.value.data || [] : [],
      recommendations: recommendations.slice(0, 15),
      relations: relsRes.status === "fulfilled" ? relsRes.value.data : null,
      isLoading: false,
    });
  },

  fetchStream: async (currentEpisode, getProgress, signal) => {
    const { anime, animeId, currentEpisode: selectedEpisode, episodes } = get();
    if (!anime || !animeId || currentEpisode !== selectedEpisode) return;

    const isUpcoming = isAnimeUpcoming(anime, episodes.length);

    if (isUpcoming) {
      set({
        streamLoading: false,
        streamServers: [],
        activeServer: null,
        streamError: null,
        resumeTime: 0,
        showResumePrompt: false,
        isTrailerMode: false,
      });
      return;
    }

    const progress = getProgress(animeId, currentEpisode);
    const hasResume =
      progress !== null &&
      progress !== undefined &&
      progress.currentTime > 0 &&
      !progress.completed &&
      progress.percentage < 85;

    set({
      streamLoading: true,
      streamError: null,
      isTrailerMode: false,
      nextEpisodeCountdown: null,
      resumeTime: hasResume ? (progress?.currentTime ?? 0) : 0,
      showResumePrompt: hasResume,
    });

    try {
      const res = await fetchEpisodeStream(
        {
          anilistId: animeId,
          episode: currentEpisode,
          title: anime.title?.romaji ?? undefined,
          englishTitle: anime.title?.english ?? undefined,
        },
        signal,
      );

      if (
        signal.aborted ||
        get().animeId !== animeId ||
        get().currentEpisode !== currentEpisode
      )
        return;

      if (res.success && res.servers.length > 0) {
        set({
          streamServers: res.servers,
          activeServer: res.servers[0],
          isTrailerMode: false,
          playerMode: res.servers[0].m3u8Url ? "hls" : "iframe",
          streamLoading: false,
        });
      } else {
        set({
          streamServers: [],
          activeServer: null,
          isTrailerMode: false,
          streamError:
            res.message || `Chưa tìm thấy nguồn cho Tập ${currentEpisode}.`,
          streamLoading: false,
        });
      }
    } catch {
      if (
        signal.aborted ||
        get().animeId !== animeId ||
        get().currentEpisode !== currentEpisode
      )
        return;
      set({
        streamServers: [],
        activeServer: null,
        isTrailerMode: false,
        streamError: "Không có kết nối mạng.",
        streamLoading: false,
      });
    }
  },

  selectEpisode: (epNum) => {
    const { animeId, currentEpisode } = get();
    if (epNum === currentEpisode || !animeId) return;
    set((s) => ({
      currentEpisode: epNum,
      playEpisodeOnLoad: true,
      activeServer: null,
      streamServers: [],
      streamLoading: true,
      streamError: null,
      showResumePrompt: false,
      nextEpisodeCountdown: null,
      scrollTrigger: s.scrollTrigger + 1,
    }));
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        `/anime/${animeId}/watch?ep=${epNum}`,
      );
    }
  },

  selectServer: (server) =>
    set({
      activeServer: server,
      isTrailerMode: false,
      playerMode: server.m3u8Url ? "hls" : "iframe",
    }),

  setPlayerMode: (mode) => set({ playerMode: mode }),
  enableTrailerMode: () => set({ isTrailerMode: true, activeServer: null }),
  setShowResumePrompt: (show) => set({ showResumePrompt: show }),
  setNextEpisodeCountdown: (value) => set({ nextEpisodeCountdown: value }),
  decrementCountdown: () =>
    set((s) => ({
      nextEpisodeCountdown:
        s.nextEpisodeCountdown !== null ? s.nextEpisodeCountdown - 1 : null,
    })),

  toggleLike: () =>
    set((s) => ({
      liked: !s.liked,
      likeCount: !s.liked ? s.likeCount + 1 : s.likeCount - 1,
    })),

  shareCurrentUrl: () => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href);
    set({ copied: true });
    setTimeout(() => set({ copied: false }), 2500);
  },

  setEpisodeSearch: (query) => set({ episodeSearch: query }),
}));
