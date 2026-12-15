import { VntezClient, type VntezUser } from "@vntez/sdk";
import { create } from "zustand";
import { persist } from "zustand/middleware";

// Client-side singleton for VntezClient with App ID 'ani-vfx'
let vntezInstance: VntezClient | null = null;
const POST_LOGIN_REDIRECT_KEY = "ani-vfx-post-login-redirect";

function rememberPostLoginPath() {
  if (typeof window === "undefined") return;

  const { pathname, search, hash } = window.location;
  if (pathname === "/callback" || pathname.startsWith("/callback/")) return;

  try {
    window.sessionStorage.setItem(
      POST_LOGIN_REDIRECT_KEY,
      `${pathname}${search}${hash}`,
    );
  } catch {
    // Login still works when browser storage is unavailable.
  }
}

export function consumePostLoginPath(): string {
  if (typeof window === "undefined") return "/";

  let savedPath: string | null = null;
  try {
    savedPath = window.sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
    window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
  } catch {
    return "/";
  }

  if (!savedPath || !savedPath.startsWith("/") || savedPath.startsWith("//")) {
    return "/";
  }

  try {
    const destination = new URL(savedPath, window.location.origin);
    if (
      destination.origin !== window.location.origin ||
      destination.pathname === "/callback" ||
      destination.pathname.startsWith("/callback/")
    ) {
      return "/";
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/";
  }
}

function getVntez(): VntezClient | null {
  if (typeof window === "undefined") return null;
  if (!vntezInstance) {
    vntezInstance = new VntezClient({
      appId: "ani-vfx",
      iamUrl: "https://vntez-iam.vercel.app",
      uploadUrl: "https://upload.vntez.com",
    });
  }
  return vntezInstance;
}

export interface EpisodeProgress {
  currentTime: number;
  duration: number;
  percentage: number;
  updatedAt: number;
  completed?: boolean;
}

interface UserState {
  // Auth state
  user: VntezUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Watch progress state: key is `${animeId}_${epNumber}`
  watchProgress: Record<string, EpisodeProgress>;
  autoPlayNextEpisode: boolean;
  setAutoPlayNextEpisode: (enabled: boolean) => void;
  autoSkipOpEd: boolean;
  setAutoSkipOpEd: (enabled: boolean) => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  preferredServerName: string | null;
  setPreferredServerName: (name: string | null) => void;
  syncToAniList: boolean;
  setSyncToAniList: (enabled: boolean) => void;

  // Auth actions
  login: (redirectUri?: string) => Promise<void>;
  logout: (redirectUrl?: string) => void;
  checkAuth: () => void;
  handleAuthCallback: (redirectUri?: string) => Promise<{ user: VntezUser }>;
  setUser: (user: VntezUser | null) => void;

  // Video progress & tracking actions
  saveProgress: (
    animeId: number,
    epNumber: number,
    currentTime: number,
    duration: number,
  ) => void;
  getProgress: (animeId: number, epNumber: number) => EpisodeProgress | null;
  markWatched: (animeId: number, epNumber: number) => void;
  unmarkWatched: (animeId: number, epNumber: number) => void;
  clearAnimeProgress: (animeId: number) => void;
  mergeWatchProgress: (incoming: Record<string, EpisodeProgress>) => void;
  isWatched: (animeId: number, epNumber: number) => boolean;
  getWatchedEpisodesForAnime: (animeId: number) => number[];
}

const MAX_PROGRESS_ENTRIES = 5_000;
const PROGRESS_PRUNE_THRESHOLD = 5_100;

export interface AnimeProgressIndexEntry {
  latest: { episode: number; progress: EpisodeProgress } | null;
  watchedEpisodes: number[];
}

function retainRecentProgress(
  progress: Record<string, EpisodeProgress>,
): Record<string, EpisodeProgress> {
  const entries = Object.entries(progress);
  if (entries.length <= PROGRESS_PRUNE_THRESHOLD) return progress;
  entries.sort(([, left], [, right]) => left.updatedAt - right.updatedAt);
  return Object.fromEntries(entries.slice(-MAX_PROGRESS_ENTRIES));
}

export function indexEpisodeProgress(
  watchProgress: UserState["watchProgress"],
): Map<number, AnimeProgressIndexEntry> {
  const index = new Map<number, AnimeProgressIndexEntry>();

  for (const [key, progress] of Object.entries(watchProgress)) {
    const separator = key.lastIndexOf("_");
    if (separator <= 0) continue;
    const animeId = Number(key.slice(0, separator));
    const episode = Number(key.slice(separator + 1));
    if (
      !Number.isSafeInteger(animeId) ||
      animeId <= 0 ||
      !Number.isSafeInteger(episode) ||
      episode <= 0
    )
      continue;

    let animeProgress = index.get(animeId);
    if (!animeProgress) {
      animeProgress = { latest: null, watchedEpisodes: [] };
      index.set(animeId, animeProgress);
    }

    if (
      !animeProgress.latest ||
      progress.updatedAt > animeProgress.latest.progress.updatedAt
    ) {
      animeProgress.latest = { episode, progress };
    }
    if (progress.completed || progress.percentage >= 85) {
      animeProgress.watchedEpisodes.push(episode);
    }
  }

  for (const animeProgress of index.values()) {
    animeProgress.watchedEpisodes.sort((left, right) => left - right);
  }
  return index;
}

export function getLatestEpisodeProgress(
  watchProgress: UserState["watchProgress"],
  animeId: number,
) {
  const prefix = `${animeId}_`;
  let latest: { episode: number; progress: EpisodeProgress } | null = null;
  for (const [key, prog] of Object.entries(watchProgress)) {
    if (!key.startsWith(prefix)) continue;
    const ep = Number(key.slice(prefix.length));
    if (Number.isNaN(ep)) continue;
    if (!latest || prog.updatedAt > latest.progress.updatedAt) {
      latest = { episode: ep, progress: prog };
    }
  }
  return latest;
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      watchProgress: {},
      autoPlayNextEpisode: true,
      setAutoPlayNextEpisode: (enabled) =>
        set({ autoPlayNextEpisode: enabled }),
      autoSkipOpEd: false,
      setAutoSkipOpEd: (enabled) => set({ autoSkipOpEd: enabled }),
      playbackRate: 1,
      setPlaybackRate: (rate) => {
        const clamped = Math.min(2, Math.max(0.5, rate));
        set({ playbackRate: clamped });
      },
      preferredServerName: null,
      setPreferredServerName: (preferredServerName) =>
        set({ preferredServerName }),
      syncToAniList: false,
      setSyncToAniList: (enabled) => set({ syncToAniList: enabled }),

      // Login redirect using VNTEZ IAM OAuth PKCE
      login: async (redirectUri?: string) => {
        const vntez = getVntez();
        if (!vntez) return;
        rememberPostLoginPath();
        set({ isLoading: true, error: null });
        try {
          const targetRedirect =
            redirectUri ||
            (typeof window !== "undefined"
              ? `${window.location.origin}/callback`
              : "");
          await vntez.auth.signIn({ redirectUri: targetRedirect });
        } catch (err: unknown) {
          const message =
            err instanceof Error ? err.message : "Đăng nhập thất bại";
          set({ error: message, isLoading: false });
        }
      },

      // Handle OAuth callback on /callback page
      handleAuthCallback: async (redirectUri?: string) => {
        const vntez = getVntez();
        if (!vntez) throw new Error("Chỉ hỗ trợ trên môi trường trình duyệt");
        set({ isLoading: true, error: null });
        try {
          const targetRedirect =
            redirectUri ||
            (typeof window !== "undefined"
              ? `${window.location.origin}/callback`
              : "");
          const result = await vntez.auth.handleCallback(targetRedirect);
          set({
            user: result.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
          return { user: result.user };
        } catch (err: unknown) {
          const message =
            err instanceof Error ? err.message : "Xử lý đăng nhập lỗi";
          set({ error: message, isLoading: false });
          throw err;
        }
      },

      // Check current auth status from Vntez SDK / Storage
      checkAuth: () => {
        const vntez = getVntez();
        if (!vntez) return;
        try {
          const isAuth = vntez.auth.isAuthenticated();
          const user = vntez.auth.getUser();
          set({
            isAuthenticated: isAuth && !!user,
            user: user || null,
          });
        } catch {
          set({ isAuthenticated: false, user: null });
        }
      },

      // Sign out
      logout: (redirectUrl?: string) => {
        const vntez = getVntez();
        set({ user: null, isAuthenticated: false });
        if (vntez) {
          try {
            vntez.auth.signOut(
              redirectUrl ||
                (typeof window !== "undefined"
                  ? window.location.origin
                  : undefined),
            );
          } catch {
            // Ignored
          }
        }
      },

      // Set user manually (e.g. demo mode)
      setUser: (user) => {
        set({
          user,
          isAuthenticated: !!user,
        });
      },

      // Save playback progress of an episode
      saveProgress: (
        animeId: number,
        epNumber: number,
        currentTime: number,
        duration: number,
      ) => {
        if (!animeId || !epNumber || currentTime <= 0 || duration <= 0) return;
        const key = `${animeId}_${epNumber}`;
        const percentage = Math.min(
          100,
          Math.round((currentTime / duration) * 100),
        );
        const isCompleted = percentage >= 85 || duration - currentTime <= 15;

        set((state) => ({
          watchProgress: retainRecentProgress({
            ...state.watchProgress,
            [key]: {
              currentTime: Math.floor(currentTime),
              duration: Math.floor(duration),
              percentage,
              updatedAt: Date.now(),
              completed: isCompleted,
            },
          }),
        }));
      },

      // Get progress for a specific episode
      getProgress: (animeId: number, epNumber: number) => {
        const key = `${animeId}_${epNumber}`;
        return get().watchProgress[key] || null;
      },

      // Check if episode is watched / completed
      isWatched: (animeId: number, epNumber: number) => {
        const key = `${animeId}_${epNumber}`;
        const prog = get().watchProgress[key];
        return !!prog?.completed || (prog?.percentage || 0) >= 85;
      },

      // Explicitly mark an episode as watched
      markWatched: (animeId: number, epNumber: number) => {
        const key = `${animeId}_${epNumber}`;
        const current = get().watchProgress[key];
        const duration = current?.duration || 1440;
        set((state) => ({
          watchProgress: retainRecentProgress({
            ...state.watchProgress,
            [key]: {
              currentTime: duration,
              duration,
              percentage: 100,
              updatedAt: Date.now(),
              completed: true,
            },
          }),
        }));
      },

      unmarkWatched: (animeId: number, epNumber: number) => {
        const key = `${animeId}_${epNumber}`;
        set((state) => {
          if (!(key in state.watchProgress)) return state;
          const next = { ...state.watchProgress };
          delete next[key];
          return { watchProgress: next };
        });
      },

      clearAnimeProgress: (animeId: number) => {
        const prefix = `${animeId}_`;
        set((state) => {
          const next: Record<string, EpisodeProgress> = {};
          let changed = false;
          for (const [key, value] of Object.entries(state.watchProgress)) {
            if (key.startsWith(prefix)) {
              changed = true;
            } else {
              next[key] = value;
            }
          }
          return changed ? { watchProgress: next } : state;
        });
      },

      mergeWatchProgress: (incoming: Record<string, EpisodeProgress>) => {
        set((state) => {
          const merged = { ...state.watchProgress };
          for (const [key, value] of Object.entries(incoming)) {
            if (
              !value ||
              typeof value.updatedAt !== "number" ||
              typeof value.percentage !== "number"
            )
              continue;
            const current = merged[key];
            if (!current || value.updatedAt > current.updatedAt) {
              merged[key] = value;
            }
          }
          return { watchProgress: retainRecentProgress(merged) };
        });
      },

      getWatchedEpisodesForAnime: (animeId: number) => {
        const prefix = `${animeId}_`;
        const result: number[] = [];
        for (const [key, prog] of Object.entries(get().watchProgress)) {
          if (
            key.startsWith(prefix) &&
            (prog.completed || prog.percentage >= 85)
          ) {
            const ep = Number(key.slice(prefix.length));
            if (!Number.isNaN(ep)) result.push(ep);
          }
        }
        return result.sort((a, b) => a - b);
      },
    }),
    {
      name: "ani-vfx-user-storage",
      version: 3,
      migrate: (persistedState) => {
        const state = persistedState as Partial<UserState>;
        return {
          user: null,
          isAuthenticated: false,
          watchProgress: retainRecentProgress(state.watchProgress ?? {}),
          autoPlayNextEpisode: state.autoPlayNextEpisode ?? true,
          autoSkipOpEd: state.autoSkipOpEd ?? false,
          playbackRate:
            typeof state.playbackRate === "number" ? state.playbackRate : 1,
          preferredServerName: state.preferredServerName ?? null,
          syncToAniList: state.syncToAniList ?? false,
        };
      },
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        watchProgress: state.watchProgress,
        autoPlayNextEpisode: state.autoPlayNextEpisode,
        autoSkipOpEd: state.autoSkipOpEd,
        playbackRate: state.playbackRate,
        preferredServerName: state.preferredServerName,
        syncToAniList: state.syncToAniList,
      }),
    },
  ),
);
