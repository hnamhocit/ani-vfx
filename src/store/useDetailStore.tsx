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
    initialAnime?: AniListMedia | null,
    signal?: AbortSignal,
  ) => Promise<void>;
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

    fetchDetailData: async (id, initialAnime, signal) => {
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

      try {
        const res = await anilistApi.getAnimeBundle(id, "detail", signal);
        if (signal?.aborted || get().animeId !== id) return;

        const bundle = res.data;
        set({
          anime: bundle.anime ?? seededAnime,
          episodes: bundle.episodes ?? [],
          characters: bundle.characters ?? null,
          recommendations: bundle.recommendations ?? null,
          relations: bundle.relations ?? null,
          productionStaff: bundle.productionStaff ?? null,
          isLoading: false,
          episodesLoading: false,
          error: null,
        });
      } catch {
        if (signal?.aborted || get().animeId !== id) return;
        set({
          error: seededAnime
            ? null
            : "Không có kết nối mạng hoặc AniList đang quá tải. Vui lòng thử lại.",
          isLoading: false,
          episodesLoading: false,
        });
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
