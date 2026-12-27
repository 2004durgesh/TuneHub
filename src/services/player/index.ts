export {
  setupPlayer,
  play,
  pause,
  next,
  previous,
  seek,
  setVolume,
  setRepeat,
  setSpeed,
  playNow,
  playNext,
  addToUpNext,
  addToQueue,
  shuffleUpcoming,
  replaceUpcoming,
  getUpNextSong,
  restoreNowPlaying,
  loadSessionQueue,
  getPositionSample,
  getCurrentSong,
  getUpcomingSongs,
  skipToSong,
  getNowPlayingSongIds,
  speedChangeSlips,
} from './nitroPlayer';
export { setSessionFile, keepSessionFiles, sessionFileUri } from './sessionFiles';
export type { RestoredPlayback, PositionSample } from './nitroPlayer';

export { setEqualizerEnabled, applyEqualizerPreset, getEqualizerPresets } from './equalizer';

export {
  createPlaylist,
  deletePlaylist,
  renamePlaylist,
  getAllPlaylists,
  getPlaylist,
  addSongsToPlaylist,
  removeSongFromPlaylist,
  reorderSong,
} from './playerQueue';

export { songToTrack, trackToSong } from './trackAdapter';

export { subscribePlayback } from './events';
export type { PlaybackHandlers, StateChangeReason } from './events';

export { useQueue } from './queue';
