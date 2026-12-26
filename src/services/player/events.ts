import { PlayerQueue, TrackPlayer } from 'react-native-nitro-player';
import type { PlaybackState, Song } from '@/types';
import { trackToSong } from './trackAdapter';

// Registers TrackPlayer event callbacks and forwards them as plain domain values.

/** Why nitro changed state; `error` after it gives up on a stream. */
export type StateChangeReason = 'user_action' | 'skip' | 'end' | 'error' | 'repeat';

export type PlaybackHandlers = {
  onTrackChange?: (song: Song | null) => void;
  onStateChange?: (state: PlaybackState, reason?: StateChangeReason) => void;
  onProgress?: (position: number, duration: number) => void;
  /** A seek landed, at `position` seconds */
  onSeek?: (position: number) => void;
  /** Songs were queued (play next / up next) or the queue was reshaped */
  onQueueChange?: () => void;
};

const subscribers = new Set<PlaybackHandlers>();
let registered = false;

// Each registration adds a native listener that can't be removed, so they're registered once and
// fan out to every subscriber (the player bridge, Listen Together's host).
function register() {
  if (registered) return;
  registered = true;
  TrackPlayer.onChangeTrack((track) => {
    const song = track ? trackToSong(track) : null;
    subscribers.forEach((handlers) => handlers.onTrackChange?.(song));
  });
  TrackPlayer.onPlaybackStateChange((state, reason) => {
    subscribers.forEach((handlers) => handlers.onStateChange?.(state as PlaybackState, reason));
  });
  TrackPlayer.onPlaybackProgressChange((position, duration) => {
    subscribers.forEach((handlers) => handlers.onProgress?.(position, duration));
  });
  TrackPlayer.onSeek((position) => {
    subscribers.forEach((handlers) => handlers.onSeek?.(position));
  });
  const queueChanged = () => subscribers.forEach((handlers) => handlers.onQueueChange?.());
  TrackPlayer.onTemporaryQueueChange(queueChanged);
  PlayerQueue.onPlaylistChanged(queueChanged);
}

/** Calls `handlers` on player events until the returned cleanup runs. */
export function subscribePlayback(handlers: PlaybackHandlers): () => void {
  register();
  subscribers.add(handlers);
  return () => {
    subscribers.delete(handlers);
  };
}
