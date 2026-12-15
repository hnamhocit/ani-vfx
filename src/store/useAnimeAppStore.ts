import { create } from "zustand";
import { type AnimeReleaseInfo, getReleasedEpisodeCount } from "@/utils/anime";

interface TrailerModalState {
  isOpen: boolean;
  title: string;
  youtubeId?: string | null;
  embedUrl?: string | null;
}

export type WatchlistStatus =
  | "watching"
  | "plan_to_watch"
  | "completed"
  | "on_hold"
  | "dropped";

export interface SavedAnimeItem {
  id: number;
  title: string;
  titleEnglish?: string | null;
  coverImage: string;
  score?: number | null;
  format?: string | null;
  year?: number | null;
  episodes?: number | null;
  releasedEpisodes?: number | null;
  status?: WatchlistStatus;
  timestamp: number;
}

export interface AnimeInput extends AnimeReleaseInfo {
  id: number;
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  } | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  } | null;
  averageScore?: number | null;
  format?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
}

const STORAGE_KEYS = {
  WATCHLIST: "anilist_watchlist_v1",
  HISTORY: "anilist_history_v1",
  PERSONAL_REVIEWS: "anilist_personal_reviews_v1",
  RECENT_SEARCHES: "anilist_recent_searches_v1",
};

const VALID_STATUSES = new Set<WatchlistStatus>([
  "watching",
  "plan_to_watch",
  "completed",
  "on_hold",
  "dropped",
]);

export interface PersonalAnimeReview {
  rating: number | null;
  note: string;
}

function toSavedItem(anime: AnimeInput | SavedAnimeItem): SavedAnimeItem {
  if ("timestamp" in anime && typeof anime.coverImage === "string") {
    return { ...anime, timestamp: Date.now() };
  }
  const a = anime as AnimeInput;
  return {
    id: a.id,
    title: a.title?.romaji || a.title?.english || "Unknown",
    titleEnglish: a.title?.english ?? null,
    coverImage: a.coverImage?.extraLarge || a.coverImage?.large || "",
    score: a.averageScore ? +(a.averageScore / 10).toFixed(2) : null,
    format: a.format ?? null,
    year: a.seasonYear ?? null,
    episodes: a.episodes ?? null,
    releasedEpisodes: getReleasedEpisodeCount(a),
    timestamp: Date.now(),
  };
}

function persistStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// One-time migration từ key cũ mal_* sang anilist_*
function migrateOldKeys() {
  if (typeof window === "undefined") return;
  const map: Record<string, string> = {
    mal_watchlist_v1: STORAGE_KEYS.WATCHLIST,
    mal_history_v1: STORAGE_KEYS.HISTORY,
  };
  for (const [oldKey, newKey] of Object.entries(map)) {
    const raw = localStorage.getItem(oldKey);
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const migrated = Array.isArray(parsed)
        ? parsed.filter(isRecord).map((item) => ({
            ...item,
            id: item.id ?? item.mal_id,
            coverImage: item.coverImage ?? item.image_url ?? "",
            titleEnglish: item.titleEnglish ?? item.title_english,
          }))
        : parsed;
      localStorage.setItem(newKey, JSON.stringify(migrated));
    } catch {}
    localStorage.removeItem(oldKey);
  }
}

interface AnimeAppState {
  watchlist: SavedAnimeItem[];
  history: SavedAnimeItem[];
  personalReviews: Record<number, PersonalAnimeReview>;
  recentSearches: string[];
  isHydrated: boolean;

  trailerModal: TrailerModalState;
  isSearchModalOpen: boolean;

  hydrateFromStorage: () => void;
  isBookmarked: (id: number) => boolean;
  toggleBookmark: (
    anime: AnimeInput | SavedAnimeItem,
    status?: WatchlistStatus,
  ) => void;
  setWatchlistStatus: (id: number, status: WatchlistStatus) => void;
  removeFromWatchlist: (id: number) => void;
  addToHistory: (anime: AnimeInput | SavedAnimeItem) => void;
  setPersonalReview: (id: number, patch: Partial<PersonalAnimeReview>) => void;
  removeFromHistory: (id: number) => void;
  clearHistory: () => void;
  restoreHistory: (items: SavedAnimeItem[]) => void;
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  importLibraryData: (payload: {
    watchlist?: SavedAnimeItem[];
    history?: SavedAnimeItem[];
    personalReviews?: Record<number, PersonalAnimeReview>;
  }) => void;
  openTrailerModal: (
    title: string,
    youtubeId?: string | null,
    embedUrl?: string | null,
  ) => void;
  closeTrailerModal: () => void;
  openSearchModal: () => void;
  closeSearchModal: () => void;
  toggleSearchModal: () => void;
}

export const useAnimeAppStore = create<AnimeAppState>((set, get) => ({
  watchlist: [],
  history: [],
  personalReviews: {},
  recentSearches: [],
  isHydrated: false,
  trailerModal: { isOpen: false, title: "", youtubeId: null, embedUrl: null },
  isSearchModalOpen: false,

  hydrateFromStorage: () => {
    if (typeof window === "undefined" || get().isHydrated) return;
    migrateOldKeys();
    try {
      const rawSearches: unknown = JSON.parse(
        localStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES) || "[]",
      );
      set({
        watchlist: JSON.parse(
          localStorage.getItem(STORAGE_KEYS.WATCHLIST) || "[]",
        ),
        history: JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || "[]"),
        recentSearches: Array.isArray(rawSearches)
          ? rawSearches
              .filter(
                (s): s is string =>
                  typeof s === "string" && s.trim().length > 0,
              )
              .slice(0, 8)
          : [],
        personalReviews: Object.fromEntries(
          Object.entries(
            JSON.parse(
              localStorage.getItem(STORAGE_KEYS.PERSONAL_REVIEWS) || "{}",
            ) as Record<string, unknown>,
          ).flatMap(([rawId, value]) => {
            const id = Number(rawId);
            if (!Number.isInteger(id) || id <= 0 || !isRecord(value)) return [];
            const rating = value.rating;
            const note = value.note;
            return [
              [
                id,
                {
                  rating:
                    typeof rating === "number" && rating >= 1 && rating <= 10
                      ? Math.round(rating)
                      : null,
                  note: typeof note === "string" ? note.slice(0, 500) : "",
                },
              ],
            ];
          }),
        ),
        isHydrated: true,
      });
    } catch {
      set({ isHydrated: true });
    }
  },

  isBookmarked: (id) => get().watchlist.some((item) => item.id === id),

  toggleBookmark: (anime, status = "plan_to_watch") =>
    set((state) => {
      const item = { ...toSavedItem(anime), status };
      const exists = state.watchlist.some((w) => w.id === item.id);
      const updated = exists
        ? state.watchlist.filter((w) => w.id !== item.id)
        : [item, ...state.watchlist.filter((w) => w.id !== item.id)];
      persistStorage(STORAGE_KEYS.WATCHLIST, updated);
      return { watchlist: updated };
    }),

  setWatchlistStatus: (id, status) =>
    set((state) => {
      if (!VALID_STATUSES.has(status)) return state;
      const updated = state.watchlist.map((item) =>
        item.id === id ? { ...item, status, timestamp: Date.now() } : item,
      );
      persistStorage(STORAGE_KEYS.WATCHLIST, updated);
      return { watchlist: updated };
    }),

  removeFromWatchlist: (id) =>
    set((state) => {
      const updated = state.watchlist.filter((item) => item.id !== id);
      persistStorage(STORAGE_KEYS.WATCHLIST, updated);
      return { watchlist: updated };
    }),

  addToHistory: (anime) =>
    set((state) => {
      const item = toSavedItem(anime);
      const updated = [
        item,
        ...state.history.filter((h) => h.id !== item.id),
      ].slice(0, 100);
      persistStorage(STORAGE_KEYS.HISTORY, updated);
      return { history: updated };
    }),

  setPersonalReview: (id, patch) =>
    set((state) => {
      const current = state.personalReviews[id] ?? { rating: null, note: "" };
      const next = { ...current, ...patch };
      const personalReviews = { ...state.personalReviews, [id]: next };
      persistStorage(STORAGE_KEYS.PERSONAL_REVIEWS, personalReviews);
      return { personalReviews };
    }),

  removeFromHistory: (id) =>
    set((state) => {
      const updated = state.history.filter((item) => item.id !== id);
      persistStorage(STORAGE_KEYS.HISTORY, updated);
      return { history: updated };
    }),

  clearHistory: () => {
    persistStorage(STORAGE_KEYS.HISTORY, []);
    set({ history: [] });
  },

  restoreHistory: (items) => {
    persistStorage(STORAGE_KEYS.HISTORY, items);
    set({ history: items });
  },

  addRecentSearch: (raw) => {
    const query = raw.trim();
    if (query.length < 2) return;
    set((state) => {
      const updated = [
        query,
        ...state.recentSearches.filter(
          (item) => item.toLowerCase() !== query.toLowerCase(),
        ),
      ].slice(0, 8);
      persistStorage(STORAGE_KEYS.RECENT_SEARCHES, updated);
      return { recentSearches: updated };
    });
  },

  removeRecentSearch: (query) =>
    set((state) => {
      const updated = state.recentSearches.filter((item) => item !== query);
      persistStorage(STORAGE_KEYS.RECENT_SEARCHES, updated);
      return { recentSearches: updated };
    }),

  clearRecentSearches: () => {
    persistStorage(STORAGE_KEYS.RECENT_SEARCHES, []);
    set({ recentSearches: [] });
  },

  importLibraryData: (payload) =>
    set((state) => {
      const mergeItems = (
        existing: SavedAnimeItem[],
        incoming?: SavedAnimeItem[],
        limit = 500,
      ) => {
        if (!Array.isArray(incoming)) return existing;
        const map = new Map<number, SavedAnimeItem>();
        for (const item of existing) map.set(item.id, item);
        for (const item of incoming) {
          if (!item || typeof item.id !== "number" || item.id <= 0) continue;
          const prev = map.get(item.id);
          if (!prev || (item.timestamp ?? 0) > (prev.timestamp ?? 0)) {
            map.set(item.id, item);
          }
        }
        return [...map.values()]
          .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
          .slice(0, limit);
      };

      const watchlist = mergeItems(state.watchlist, payload.watchlist, 1000);
      const history = mergeItems(state.history, payload.history, 100);
      const personalReviews = { ...state.personalReviews };
      if (payload.personalReviews && isRecord(payload.personalReviews)) {
        for (const [rawId, val] of Object.entries(payload.personalReviews)) {
          const id = Number(rawId);
          if (!Number.isInteger(id) || id <= 0 || !isRecord(val)) continue;
          personalReviews[id] = {
            rating:
              typeof val.rating === "number" &&
              val.rating >= 1 &&
              val.rating <= 10
                ? Math.round(val.rating)
                : null,
            note: typeof val.note === "string" ? val.note.slice(0, 500) : "",
          };
        }
      }
      persistStorage(STORAGE_KEYS.WATCHLIST, watchlist);
      persistStorage(STORAGE_KEYS.HISTORY, history);
      persistStorage(STORAGE_KEYS.PERSONAL_REVIEWS, personalReviews);
      return { watchlist, history, personalReviews };
    }),

  openTrailerModal: (title, youtubeId = null, embedUrl = null) =>
    set({ trailerModal: { isOpen: true, title, youtubeId, embedUrl } }),
  closeTrailerModal: () =>
    set({
      trailerModal: {
        isOpen: false,
        title: "",
        youtubeId: null,
        embedUrl: null,
      },
    }),

  openSearchModal: () => set({ isSearchModalOpen: true }),
  closeSearchModal: () => set({ isSearchModalOpen: false }),
  toggleSearchModal: () =>
    set((s) => ({ isSearchModalOpen: !s.isSearchModalOpen })),
}));
