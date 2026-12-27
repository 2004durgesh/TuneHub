import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { shuffled } from '@/components/collection/collectionUtils';
import type { Song } from '@/types';
import { hostOwner } from '@/services/listen-together';
import { getPlaybackSession, savePlaybackSession } from '@/services/storage/session';
import { showToast } from '@/components/Toast';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import { loadArtworkImage } from './useArtworkImage';
import { recordPlay } from './useHistory';
import {
  getUpNextSong,
  restoreNowPlaying,
  setupPlayer,
  setRepeat as setRepeatService,
  subscribePlayback,
  playNow as playNowService,
  play as playService,
  pause as pauseService,
  next as nextService,
  previous as previousService,
  seek as seekService,
  replaceUpcoming,
  setEqualizerEnabled,
  applyEqualizerPreset,
} from '@/services/player';

/**
 * Bridges the native player events into `playerStore` and exposes transport
 * actions. Mount ONCE near the app root (e.g. in the root layout) so the
 * subscription and setup run a single time.
 */
export function usePlayerBridge() {
  useEffect(() => {
    const { setCurrentSong, setPlaybackState, setProgress } = usePlayerStore.getState();
    void setupPlayer()
      .then(restorePlayback)
      .catch(() => {});
    const stopSaving = saveSessionOnChange();
    // Apply any persisted equalizer settings once the player is up.
    const { equalizerEnabled, equalizerPreset } = useSettingsStore.getState();
    if (equalizerEnabled) {
      void setEqualizerEnabled(true);
      void applyEqualizerPreset(equalizerPreset);
    }
    const unsubscribe = subscribePlayback({
      onTrackChange: (song) => {
        setCurrentSong(song);
        if (!song) return;
        recordPlay(song);
        // Warm the next cover so skipping dissolves straight into it.
        void getUpNextSong()
          .then((upNext) => upNext && loadArtworkImage(upNext.artworkUrl))
          .catch(() => {});
      },
      onStateChange: setPlaybackState,
      onProgress: setProgress,
    });
    return () => {
      unsubscribe();
      stopSaving();
    };
  }, []);
}

// Reopens the last queue, paused where it stopped, so a restart doesn't come back empty.
async function restorePlayback() {
  const session = getPlaybackSession();
  const { setCurrentSong, setPlaybackState, setProgress, setRepeat, setShuffle } =
    usePlayerStore.getState();
  if (session) {
    setShuffle(session.shuffle);
    setRepeat(session.repeat);
    if (session.repeat !== 'off') await setRepeatService(session.repeat);
  }
  const restored = await restoreNowPlaying(session?.trackId ?? null, session?.position ?? 0);
  if (!restored) return;
  setCurrentSong(restored.song);
  setProgress(restored.position, restored.duration);
  setPlaybackState(restored.state);
}

// Saves the session as it changes: the track, its position (every progress tick) and the modes.
function saveSessionOnChange() {
  return usePlayerStore.subscribe((state, prev) => {
    const song = state.currentSong;
    if (!song) return;
    const sameSong = song.id === prev.currentSong?.id;
    if (
      sameSong &&
      state.position === prev.position &&
      state.shuffle === prev.shuffle &&
      state.repeat === prev.repeat
    ) {
      return;
    }
    savePlaybackSession({
      trackId: song.id,
      // A new track still carries the previous one's position until its first progress report.
      position: sameSong ? state.position : 0,
      shuffle: state.shuffle,
      repeat: state.repeat,
    });
  });
}

// Shuffle is a mode: with it on, a new list starts at the tapped song and the rest play shuffled.
export async function playSongs(songs: Song[], startIndex = 0) {
  if (followingHost()) return;
  return playNowService(songs, startIndex, usePlayerStore.getState().shuffle);
}

/**
 * A list's Shuffle button: turns shuffle on (the player and the list's header show it). When the
 * playing song is in the list it keeps playing and the rest of the list follows it, shuffled;
 * otherwise the list starts shuffled.
 */
export async function shuffleSongs(songs: Song[]) {
  if (followingHost()) return;
  const { currentSong, setShuffle } = usePlayerStore.getState();
  setShuffle(true);
  const currentId = currentSong?.id;
  if (currentId != null && songs.some((song) => song.id === currentId)) {
    if (await replaceUpcoming(shuffled(songs))) return playService();
  }
  return playNowService(shuffled(songs), 0, false);
}

// Reflect a seek right away; nitro's next progress report can be up to a second out, and the
// seek bar and time label would show the old position until then.
function seek(seconds: number) {
  const { duration: total, setProgress } = usePlayerStore.getState();
  setProgress(seconds, total);
  return seekService(seconds);
}

/**
 * Playback controls + current state for any screen/component. Position isn't included: it ticks
 * every second, and it would re-render every caller — use `usePlaybackProgress` where it's shown.
 * Screens that only start playback import `playSongs` instead; this re-renders on every track and
 * play/pause change.
 */
export function usePlayer() {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const playbackState = usePlayerStore((s) => s.playbackState);

  return {
    currentSong,
    playbackState,
    isPlaying: playbackState === 'playing',
    playSongs,
    togglePlayPause: () => {
      if (followingHost()) return;
      return playbackState === 'playing' ? pauseService() : playService();
    },
    next: () => (followingHost() ? undefined : nextService()),
    previous: () => (followingHost() ? undefined : previousService()),
    seek: (seconds: number) => (followingHost() ? undefined : seek(seconds)),
  };
}

/**
 * True (and says so) while this device follows a Listen Together host, which controls playback: every
 * way to start or steer playback here checks it
 */
export function followingHost(): boolean {
  const { role, hostName } = useSessionStore.getState();
  if (role !== 'guest') return false;
  showToast(`${hostOwner(hostName)} controls playback`);
  return true;
}

/** The current song's id, for highlighting its row; doesn't re-render on play/pause. */
export function useCurrentSongId() {
  return usePlayerStore((s) => s.currentSong?.id);
}

const playedFraction = ({ position, duration }: { position: number; duration: number }) =>
  position / Math.max(duration, 1);

/** How much of the current track has played (0–1), read without subscribing. */
export const getPlayedFraction = () => playedFraction(usePlayerStore.getState());

/** Calls `onChange` with the played fraction as playback moves, without re-rendering anything. */
export function subscribePlayedFraction(onChange: (fraction: number) => void) {
  return usePlayerStore.subscribe((state, prev) => {
    if (state.position === prev.position && state.duration === prev.duration) return;
    onChange(playedFraction(state));
  });
}

export function usePlaybackProgress() {
  return usePlayerStore(useShallow((s) => ({ position: s.position, duration: s.duration })));
}
