import { create } from 'zustand';
import type { ArtworkColors, PlaybackState, RepeatMode, Song } from '@/types';

// NOTE: this store must NOT import the player service — that would pull the
// native react-native-nitro-player import into the store layer. The hooks
// layer bridges player events into these pure setters.

type PlayerState = {
  currentSong: Song | null;
  playbackState: PlaybackState;
  position: number;
  duration: number;
  repeat: RepeatMode;
  shuffle: boolean;
  artworkColors: ArtworkColors | null;
  /** The stream failed and nitro stopped trying; cleared once something plays. */
  playbackError: boolean;
};

// Mirrors the player service's StateChangeReason (the store can't import the service).
type StateChangeReason = 'user_action' | 'skip' | 'end' | 'error' | 'repeat';

type PlayerStore = PlayerState & {
  setCurrentSong: (song: Song | null) => void;
  setPlaybackState: (state: PlaybackState, reason?: StateChangeReason) => void;
  setProgress: (position: number, duration: number) => void;
  setRepeat: (mode: RepeatMode) => void;
  setShuffle: (shuffle: boolean) => void;
  toggleShuffle: () => void;
  setArtworkColors: (colors: ArtworkColors | null) => void;
  reset: () => void;
};

const initialState: PlayerState = {
  currentSong: null,
  playbackState: 'stopped',
  position: 0,
  duration: 0,
  repeat: 'off',
  shuffle: false,
  artworkColors: null,
  playbackError: false,
};

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  ...initialState,

  setCurrentSong: (currentSong) =>
    set((s) =>
      currentSong?.id === s.currentSong?.id
        ? { currentSong }
        : {
            currentSong,
            playbackError: false,
            // A track that fails before it loads never reports progress.
            position: 0,
            duration: currentSong?.duration ?? 0,
          },
    ),
  setPlaybackState: (playbackState, reason) =>
    set((s) => ({
      playbackState,
      playbackError:
        playbackState === 'stopped' && reason === 'error'
          ? true
          : playbackState === 'playing'
            ? false
            : s.playbackError,
    })),
  setProgress: (position, duration) => set({ position, duration }),
  setRepeat: (repeat) => set({ repeat }),
  setShuffle: (shuffle) => set({ shuffle }),
  toggleShuffle: () => set({ shuffle: !get().shuffle }),
  setArtworkColors: (artworkColors) => set({ artworkColors }),
  reset: () => set({ ...initialState }),
}));
