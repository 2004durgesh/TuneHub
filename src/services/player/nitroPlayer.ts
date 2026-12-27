import { Platform } from 'react-native';
import { PlayerQueue, TrackPlayer } from 'react-native-nitro-player';
import type { PlaybackState, RepeatMode, Song } from '@/types';
import { sessionFileUri } from './sessionFiles';
import { songToTrack, trackToSong } from './trackAdapter';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let configured = false;

export async function setupPlayer(): Promise<void> {
  if (configured) return;
  await TrackPlayer.configure({
    showInNotification: true,
    lookaheadCount: 5,
  });
  configured = true;
}

// ---------------------------------------------------------------------------
// Transport controls (thin wrappers)
// ---------------------------------------------------------------------------

/**
 * A failed track (or a finished queue) leaves the player idle, where play() alone does nothing:
 * after hours in the background a song looked stuck until another one was picked. So a stopped
 * track is reloaded where it stopped before playing.
 */
export async function play(): Promise<void> {
  const { currentState, currentTrack, currentPosition } = await TrackPlayer.getState();
  if (currentState === 'stopped' && currentTrack) {
    await inOrder(() => loadNowPlayingAt(currentTrack.id, currentPosition));
  }
  await TrackPlayer.play();
}

export async function pause(): Promise<void> {
  await TrackPlayer.pause();
}

export async function next(): Promise<void> {
  await TrackPlayer.skipToNext();
}

export async function previous(): Promise<void> {
  // skipToPrevious on the first track stops playback; restart the song instead.
  const { currentIndex } = await TrackPlayer.getState();
  if (currentIndex <= 0) {
    await TrackPlayer.seek(0);
    return;
  }
  await TrackPlayer.skipToPrevious();
}

export async function seek(pos: number): Promise<void> {
  await TrackPlayer.seek(pos);
}

export async function setVolume(v: number): Promise<void> {
  await TrackPlayer.setVolume(v);
}

export async function setRepeat(mode: RepeatMode): Promise<void> {
  await TrackPlayer.setRepeatMode(mode);
}

export async function setSpeed(s: number): Promise<void> {
  await TrackPlayer.setPlaybackSpeed(s);
}

// ---------------------------------------------------------------------------
// Now-playing queue
// ---------------------------------------------------------------------------

export const NOW_PLAYING_NAME = '__nowplaying__';
let nowPlayingId: string | null = null;

// Changing the now-playing playlist takes several native calls. Two at once (two quick taps, a
// Listen Together guest's load and its queue mirror) deleted the playlist the other was loading,
// so they run one after another.
let queueWork: Promise<unknown> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const run = queueWork.then(task, task);
  queueWork = run.catch(() => {});
  return run;
}

/**
 * Ensure the dedicated now-playing playlist exists and return its id.
 * Looks it up by name first (survives module reloads), then creates it once.
 */
async function ensureNowPlaying(): Promise<string> {
  if (nowPlayingId) return nowPlayingId;
  const existing = PlayerQueue.getAllPlaylists().find((p) => p.name === NOW_PLAYING_NAME);
  if (existing) {
    nowPlayingId = existing.id;
    return nowPlayingId;
  }
  nowPlayingId = await PlayerQueue.createPlaylist(NOW_PLAYING_NAME);
  return nowPlayingId;
}

/**
 * Replace the now-playing queue with `songs` and start playback at
 * `startIndex`. Playback is playlist-based, so we recreate the dedicated
 * queue playlist each time to guarantee a clean slate. With `shuffle`, the
 * tapped song plays first and all the others follow in random order.
 */
export function playNow(songs: Song[], startIndex = 0, shuffle = false): Promise<void> {
  if (songs.length === 0) return Promise.resolve();
  return inOrder(async () => {
    const playlistId = await loadQueue(songs, startIndex);
    // Once loaded, the tapped song is the current track, which the shuffle pins first.
    if (shuffle) await PlayerQueue.shufflePlaylist(playlistId);
    await TrackPlayer.play();
  });
}

// Recreates the now-playing playlist with `songs` (a clean slate) and loads it at `startIndex`.
async function loadQueue(songs: Song[], startIndex: number): Promise<string> {
  const prev = PlayerQueue.getAllPlaylists().find((p) => p.name === NOW_PLAYING_NAME);
  if (prev) {
    await PlayerQueue.deletePlaylist(prev.id);
  }
  nowPlayingId = await PlayerQueue.createPlaylist(NOW_PLAYING_NAME);
  await PlayerQueue.addTracksToPlaylist(nowPlayingId, songs.map(queueTrack));
  await PlayerQueue.loadPlaylist(nowPlayingId, startIndex);
  return nowPlayingId;
}

// Only the now-playing queue plays a host's files: a saved playlist would outlive them.
const queueTrack = (song: Song) => songToTrack(song, sessionFileUri(song.id));

/** The songs in the now-playing queue */
export function getNowPlayingSongIds(): string[] {
  const playlist = PlayerQueue.getAllPlaylists().find((p) => p.name === NOW_PLAYING_NAME);
  return playlist ? playlist.tracks.map((track) => track.id) : [];
}

/** Listen Together: `songs` from the first, at `position` (seconds), playing or paused */
export function loadSessionQueue(songs: Song[], position: number, playing: boolean): Promise<void> {
  if (songs.length === 0) return Promise.resolve();
  return inOrder(async () => {
    await loadQueue(songs, 0);
    if (position > 0) await TrackPlayer.seek(position);
    if (playing) await TrackPlayer.play();
  });
}

/** Where playback is and when: `atMs` is on `now`'s clock, halfway through the read. */
export type PositionSample = {
  songId: string | null;
  positionMs: number;
  atMs: number;
  playing: boolean;
  buffering: boolean;
};

/**
 * Whether changing the speed costs playback time. iOS's AVPlayer sets its time back 15–35 ms on every
 * rate change (measured against the Mac's clock on simulators); ExoPlayer ramps the new speed in
 * over ~300 ms instead, with no jump.
 */
export const speedChangeSlips = Platform.OS === 'ios';

// The position is read somewhere inside the native call, so the call's span is the sample's
// uncertainty. On iOS it's ~0.2 ms; on Android often 8–20 ms and now and then far longer, which made
// guests chase noise. The tightest of a few reads keeps that out of the sync.
const SAMPLE_TRIES = 3;
const TIGHT_MS = 2;

async function readPosition(now: () => number) {
  const before = now();
  const { currentTrack, currentPosition, totalDuration, currentState } =
    await TrackPlayer.getState();
  const after = now();
  // iOS reports NaN once the queue has ended: say where it stopped
  const position = Number.isFinite(currentPosition)
    ? currentPosition
    : Number.isFinite(totalDuration)
      ? totalDuration
      : 0;
  const sample: PositionSample = {
    songId: currentTrack?.id ?? null,
    positionMs: position * 1000,
    atMs: (before + after) / 2,
    playing: currentState === 'playing',
    buffering: currentState === 'buffering',
  };
  return { sample, span: after - before };
}

export async function getPositionSample(now: () => number): Promise<PositionSample> {
  let best = await readPosition(now);
  for (let tries = 1; tries < SAMPLE_TRIES && best.span > TIGHT_MS; tries++) {
    const next = await readPosition(now);
    if (next.span < best.span) best = next;
  }
  return best.sample;
}

export async function getCurrentSong(): Promise<Song | null> {
  const { currentTrack } = await TrackPlayer.getState();
  return currentTrack ? trackToSong(currentTrack) : null;
}

/** Up to `limit` songs after the current one, in the order they'll play. */
export async function getUpcomingSongs(limit: number): Promise<Song[]> {
  const [queue, { currentTrack }] = await Promise.all([
    TrackPlayer.getActualQueue(),
    TrackPlayer.getState(),
  ]);
  const start = currentTrack ? queue.findIndex((track) => track.id === currentTrack.id) + 1 : 0;
  return queue.slice(start, start + limit).map(trackToSong);
}

/** Plays `songId` if it's queued (already preloaded when it's next); false when it isn't. */
export function skipToSong(songId: string): Promise<boolean> {
  return inOrder(async () => {
    const queue = await TrackPlayer.getActualQueue();
    const index = queue.findIndex((track) => track.id === songId);
    if (index < 0) return false;
    return TrackPlayer.skipToIndex(index);
  });
}

export type RestoredPlayback = {
  song: Song;
  position: number;
  duration: number;
  state: PlaybackState;
};

/**
 * Reopens the last queue after a cold start: loads the saved now-playing playlist (nitro-player
 * persists playlists) at `trackId`, paused at `position`. When the player still has a track — the
 * JS restarted (reload, OTA) while playback carried on — that one is returned, untouched.
 */
export async function restoreNowPlaying(
  trackId: string | null,
  position: number,
): Promise<RestoredPlayback | null> {
  const state = await TrackPlayer.getState();
  if (state.currentTrack) {
    return {
      song: trackToSong(state.currentTrack),
      position: state.currentPosition,
      duration: state.totalDuration,
      state: state.currentState,
    };
  }
  if (!trackId) return null;
  const loaded = await inOrder(() => loadNowPlayingAt(trackId, position));
  if (!loaded) return null;
  const { track, start } = loaded;
  return { song: trackToSong(track), position: start, duration: track.duration, state: 'paused' };
}

/**
 * Loads the now-playing playlist at `trackId`, paused, and seeks to `position`; a track that had
 * (nearly) finished starts over. Returns the track and where it starts, or null when it's gone.
 */
async function loadNowPlayingAt(trackId: string, position: number) {
  const playlist = PlayerQueue.getAllPlaylists().find((p) => p.name === NOW_PLAYING_NAME);
  const index = playlist ? playlist.tracks.findIndex((track) => track.id === trackId) : -1;
  if (!playlist || index < 0) return null;
  const track = playlist.tracks[index];

  nowPlayingId = playlist.id;
  // Loading prepares without playing: only play() starts playback.
  await PlayerQueue.loadPlaylist(playlist.id, index);
  const start = position < track.duration - 5 ? position : 0;
  if (start > 0) await TrackPlayer.seek(start);
  return { track, start };
}

/**
 * Queue a song to play immediately after the current track.
 * Registers the track first so the temporary queue can resolve it by id.
 */
export function playNext(song: Song): Promise<void> {
  return inOrder(async () => {
    const track = songToTrack(song);
    await PlayerQueue.addTracksToPlaylist(await ensureNowPlaying(), [track]);
    await TrackPlayer.playNext(track.id);
  });
}

/** Append a song to the end of the up-next queue. */
export function addToUpNext(song: Song): Promise<void> {
  return inOrder(async () => {
    const track = songToTrack(song);
    await PlayerQueue.addTracksToPlaylist(await ensureNowPlaying(), [track]);
    await TrackPlayer.addToUpNext(track.id);
  });
}

/** Alias kept for call sites that think in terms of a generic "add to queue". */
export const addToQueue = addToUpNext;

/** The song that plays after the current one, in actual play order, or null at the end. */
export async function getUpNextSong(): Promise<Song | null> {
  const [queue, { currentTrack }] = await Promise.all([
    TrackPlayer.getActualQueue(),
    TrackPlayer.getState(),
  ]);
  if (!currentTrack) return null;
  const next = queue[queue.findIndex((track) => track.id === currentTrack.id) + 1];
  return next ? trackToSong(next) : null;
}

/**
 * Shuffle the now-playing queue: the current track moves to the front and keeps
 * playing uninterrupted, and every other track (already-played ones too) is
 * shuffled behind it. One native pass that also updates the live queue.
 */
export async function shuffleUpcoming(): Promise<void> {
  // Ask the player what's playing: the module cache (`nowPlayingId`) is empty after a JS reload
  // while native playback carries on. Only ever shuffle our reserved queue playlist, never a
  // user's saved one (the shuffle is persisted).
  const playlistId = PlayerQueue.getCurrentPlaylistId();
  if (!playlistId || PlayerQueue.getPlaylist(playlistId)?.name !== NOW_PLAYING_NAME) return;
  await PlayerQueue.shufflePlaylist(playlistId);
}

/**
 * Makes `upcoming` play after the current track, which keeps playing untouched: every other track
 * leaves the now-playing queue, then `upcoming` is appended. False when our queue isn't playing.
 */
export function replaceUpcoming(upcoming: Song[]): Promise<boolean> {
  return inOrder(() => replaceUpcomingNow(upcoming));
}

async function replaceUpcomingNow(upcoming: Song[]): Promise<boolean> {
  const playlistId = PlayerQueue.getCurrentPlaylistId();
  const playlist = playlistId ? PlayerQueue.getPlaylist(playlistId) : null;
  if (!playlistId || playlist?.name !== NOW_PLAYING_NAME) return false;
  const { currentTrack } = await TrackPlayer.getState();
  if (!currentTrack) return false;
  const others = playlist.tracks.filter((t) => t.id !== currentTrack.id).map((t) => t.id);
  if (others.length > 0) await PlayerQueue.removeTracksFromPlaylist(playlistId, others);
  const rest = upcoming.filter((song) => song.id !== currentTrack.id).map(queueTrack);
  if (rest.length > 0) await PlayerQueue.addTracksToPlaylist(playlistId, rest);
  return true;
}
