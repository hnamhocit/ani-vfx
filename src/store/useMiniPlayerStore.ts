import { create } from "zustand";

export interface MiniPlayerSession {
  animeId: number;
  episode: number;
  title: string;
  poster: string;
  src: string;
  currentTime: number;
}

interface MiniPlayerState {
  session: MiniPlayerSession | null;
  activate: (session: MiniPlayerSession) => void;
  updateTime: (currentTime: number) => void;
  clear: () => void;
}

export const useMiniPlayerStore = create<MiniPlayerState>((set) => ({
  session: null,
  activate: (session) => set({ session }),
  updateTime: (currentTime) =>
    set((state) =>
      state.session ? { session: { ...state.session, currentTime } } : state,
    ),
  clear: () => set({ session: null }),
}));
