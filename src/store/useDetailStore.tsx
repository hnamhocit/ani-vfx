import { createContext, type ReactNode, useContext, useRef } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { anilistApi } from "@/services/anilist";
import type {
  AniListCharacterCollection,
  AniListMedia,
  AniListMediaForSeasons,
  AniListProductionStaffCollection,
  AniListRecommendationCollection,
} from "@/types/anilist";
import type { AnimeEpisodeItem } from "@/utils/episodes";

interface DetailState {
  animeId: number | null;
  anime: AniListMedia | null;
  episodes: AnimeEpisodeItem[];
  characters: AniListCharacterCollection | null;
  recommendations: AniListRecommendationCollection | null;
  relations: AniListMediaForSeasons | null;
  productionStaff: AniListProductionStaffCollection | null;

  episodeViewMode: "grid" | "list";
  episodeSearch: string;

  isLoading: boolean;
  episodesLoading: boolean;
  error: string | null;

  fetchDetailData: (
    id: number,
    addToHistory: (anime: AniListMedia) => void,
    initialAnime?: AniListMedia | null,
  ) => Promise<void>;
  fetchEpisodes: (id: number) => Promise<void>;
  setEpisodeViewMode: (mode: "grid" | "list") => void;
  setEpisodeSearch: (query: string) => void;
}

const DetailStoreContext = createContext<StoreApi<DetailState> | null>(null);

function createDetailStore(initialAnime: AniListMedia | null) {
  return createStore<DetailState>()((set, get) => ({
    animeId: initialAnime?.id ?? null,
    anime: initialAnime,
    episodes: [],
    characters: null,
    recommendations: null,
    relations: null,
    productionStaff: null,
    episodeViewMode: "grid",
    episodeSearch: "",
    isLoading: !initialAnime,
    episodesLoading: true,
    error: null,

    fetchDetailData: async (id, addToHistory, initialAnime) => {
      const seededAnime = initialAnime ?? null;
      set({
        animeId: id,
        anime: seededAnime,
        episodes: [],
        characters: null,
        recommendations: null,
        relations: null,
        productionStaff: null,
        episodeSearch: "",
        isLoading: !seededAnime,
        episodesLoading: true,
        error: null,
      });

      if (seededAnime) addToHistory(seededAnime);
      const animeRequest = seededAnime
        ? Promise.resolve({ data: seededAnime })
        : anilistApi.getAnimeFull(id);

      try {
        const [animeRes, charsRes, recsRes, relsRes, staffRes] =
          await Promise.allSettled([
            animeRequest,
            anilistApi.getAnimeCharacters(id),
            anilistApi.getAnimeRecommendations(id),
            anilistApi.getAnimeRelations(id),
            anilistApi.getAnimeProductionStaff(id),
          ]);

        if (get().animeId !== id) return;

        if (animeRes.status === "fulfilled" && animeRes.value.data) {
          if (!seededAnime) addToHistory(animeRes.value.data);
          set({ anime: animeRes.value.data });
        } else if (!seededAnime) {
          set({ error: "Không tìm thấy thông tin anime này." });
        }

        set({
          characters:
            charsRes.status === "fulfilled" ? charsRes.value.data : null,
          recommendations:
            recsRes.status === "fulfilled" ? recsRes.value.data : null,
          relations: relsRes.status === "fulfilled" ? relsRes.value.data : null,
          productionStaff:
            staffRes.status === "fulfilled" ? staffRes.value.data : null,
          isLoading: false,
        });
      } catch {
        if (get().animeId !== id) return;
        set({
          error: seededAnime
            ? null
            : "Không có kết nối mạng. Vui lòng thử lại.",
          isLoading: false,
        });
      }
    },

    fetchEpisodes: async (id) => {
      set({ episodesLoading: true });
      try {
        const res = await anilistApi.getAnimeEpisodes(id);
        if (get().animeId !== id) return;
        set({ episodes: res.data || [], episodesLoading: false });
      } catch {
        if (get().animeId !== id) return;
        set({ episodesLoading: false });
      }
    },

    setEpisodeViewMode: (mode) => set({ episodeViewMode: mode }),
    setEpisodeSearch: (query) => set({ episodeSearch: query }),
  }));
}

export function DetailStoreProvider({
  initialAnime,
  children,
}: {
  initialAnime: AniListMedia | null;
  children: ReactNode;
}) {
  const storeRef = useRef<StoreApi<DetailState> | null>(null);
  if (!storeRef.current) storeRef.current = createDetailStore(initialAnime);
  return (
    <DetailStoreContext.Provider value={storeRef.current}>
      {children}
    </DetailStoreContext.Provider>
  );
}

export function useDetailStore<T>(selector: (state: DetailState) => T): T {
  const store = useContext(DetailStoreContext);
  if (!store) throw new Error("useDetailStore requires DetailStoreProvider");
  return useStore(store, selector);
}
