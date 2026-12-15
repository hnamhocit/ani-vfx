import { create } from "zustand";
import { anilistApi } from "@/services/anilist";
import { fetchEpisodeStream } from "@/services/streaming";
import { type EpisodeProgress, useUserStore } from "@/store/useUserStore";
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
  setPlayEpisodeOnLoad: (play: boolean) => void;
  lightsOff: boolean;
  toggleLightsOff: () => void;
  setLightsOff: (value: boolean) => void;
  nextEpisodeCountdown: number | null;
  episodeSearch: string;

  fetchWatchData: (
    id: number,
    initialEpisode: number,
    addToHistory: (anime: AniListMedia) => void,
    initialAnime?: AniListMedia | null,
    signal?: AbortSignal,
  ) => Promise<void>;
  fetchStream: (
    episode: number,
    getProgress: (id: number, ep: number) => EpisodeProgress | null | undefined,
    signal: AbortSignal,
  ) => Promise<void>;
  selectEpisode: (epNum: number) => void;
  selectServer: (server: StreamServer) => void;
  setPlayerMode: (mode: "hls" | "iframe") => void;
  toggleTrailerMode: () => void;
  enableTrailerMode: () => void;
  setShowResumePrompt: (show: boolean) => void;
  setNextEpisodeCountdown: (value: number | null) => void;
  decrementCountdown: () => void;
  setEpisodeSearch: (query: string) => void;
}

function pickPreferredServer(
  servers: StreamServer[],
  preferredName: string | null,
): StreamServer {
  if (!preferredName || servers.length <= 1) return servers[0];
  const lower = preferredName.toLowerCase();
  const exact = servers.find((s) => s.serverName.toLowerCase() === lower);
  if (exact) return exact;
  const isDub = /lồng tiếng|thuyết minh|dub/i.test(lower);
  const byAudio = servers.find((s) =>
    isDub
      ? /lồng tiếng|thuyết minh|dub/i.test(s.serverName)
      : /vietsub|sub/i.test(s.serverName),
  );
  return byAudio ?? servers[0];
}

function updateDocumentTitle(anime: AniListMedia | null, episode: number) {
  if (typeof document === "undefined" || !anime) return;
  const title = anime.title?.english || anime.title?.romaji;
  if (title) {
    document.title = `${title} Tập ${episode} | AniVFX`;
  }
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
  setPlayEpisodeOnLoad: (playEpisodeOnLoad) => set({ playEpisodeOnLoad }),
  lightsOff: false,
  toggleLightsOff: () => set((s) => ({ lightsOff: !s.lightsOff })),
  setLightsOff: (lightsOff) => set({ lightsOff }),
  nextEpisodeCountdown: null,
  episodeSearch: "",

  fetchWatchData: async (
    id,
    initialEpisode,
    addToHistory,
    initialAnime = null,
    signal,
  ) => {
    const existing = get();
    // Navigating to another episode of the already-loaded anime shouldn't re-fetch AniList metadata
    if (existing.animeId === id && existing.anime && !existing.error) {
      if (existing.currentEpisode !== initialEpisode) {
        get().selectEpisode(initialEpisode);
      }
      return;
    }

    const seededAnime = initialAnime ?? null;
    if (seededAnime) {
      addToHistory(seededAnime);
      updateDocumentTitle(seededAnime, initialEpisode);
    }

    set({
      animeId: id,
      currentEpisode: initialEpisode,
      playEpisodeOnLoad: false,
      scrollTrigger: 0,
      isLoading: !seededAnime,
      error: null,
      anime: seededAnime,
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
    });

    try {
      const res = await anilistApi.getAnimeBundle(id, "watch", signal);
      if (signal?.aborted || get().animeId !== id) return;

      const bundle = res.data;
      const animeData = bundle.anime ?? seededAnime;
      if (animeData) {
        if (!seededAnime) addToHistory(animeData);
        updateDocumentTitle(animeData, get().currentEpisode);
      }

      const recommendations =
        bundle.recommendations?.nodes?.flatMap((node) =>
          node.mediaRecommendation ? [node.mediaRecommendation] : [],
        ) ?? [];

      set({
        anime: animeData,
        episodes: bundle.episodes ?? [],
        recommendations: recommendations.slice(0, 15),
        relations: bundle.relations ?? null,
        isLoading: false,
        error: animeData ? null : "Không thể tải thông tin anime này.",
      });
    } catch {
      if (signal?.aborted || get().animeId !== id) return;
      set({
        error: seededAnime ? null : "Không thể tải thông tin anime này.",
        isLoading: false,
      });
    }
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
      progress.currentTime >= 5 &&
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
        const preferred = useUserStore.getState().preferredServerName;
        const chosen = pickPreferredServer(res.servers, preferred);
        set({
          streamServers: res.servers,
          activeServer: chosen,
          isTrailerMode: false,
          playerMode: chosen.m3u8Url ? "hls" : "iframe",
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
    const { animeId, anime, currentEpisode } = get();
    if (epNum === currentEpisode || !animeId) return;
    updateDocumentTitle(anime, epNum);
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

  selectServer: (server) => {
    useUserStore.getState().setPreferredServerName(server.serverName);
    set({
      activeServer: server,
      isTrailerMode: false,
      playerMode: server.m3u8Url ? "hls" : "iframe",
    });
  },

  setPlayerMode: (mode) => set({ playerMode: mode }),
  toggleTrailerMode: () =>
    set((s) => {
      if (s.isTrailerMode) {
        return {
          isTrailerMode: false,
          activeServer: s.activeServer ?? s.streamServers[0] ?? null,
        };
      }
      return { isTrailerMode: true };
    }),
  enableTrailerMode: () => set({ isTrailerMode: true }),
  setShowResumePrompt: (show) => set({ showResumePrompt: show }),
  setNextEpisodeCountdown: (value) => set({ nextEpisodeCountdown: value }),
  decrementCountdown: () =>
    set((s) => ({
      nextEpisodeCountdown:
        s.nextEpisodeCountdown !== null ? s.nextEpisodeCountdown - 1 : null,
    })),

  setEpisodeSearch: (query) => set({ episodeSearch: query }),
}));
