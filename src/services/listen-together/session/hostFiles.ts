import { listenTogether } from '@/modules/listen-together/listenTogether';
import { localSongUri } from '@/services/downloads';
import {
  getNowPlayingSongIds,
  keepSessionFiles,
  sessionFileUri,
  setSessionFile,
} from '@/services/player';
import type { Song } from '@/types';
import type { FileAccess, PlaybackSnapshot } from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';

// The offline party, as a guest: the host's song files, fetched when this device hasn't downloaded them

let files: (FileAccess & { host: string }) | null = null;
// Songs the host can serve; null from a host that doesn't say (an older build), so ask for any
let servable: Set<string> | null = null;
const fetches = new Map<string, Promise<string | null>>();
// The song the player waits for while it comes from the host
let shown: Song | null = null;
// Ends the waits for host copies once nothing more comes from this host; a fetch itself carries on
let dropWaits = () => {};
let dropped = waitsDropped();

function waitsDropped() {
  return new Promise<null>((resolve) => {
    dropWaits = () => resolve(null);
  });
}

/** What the host at `host` serves, as its welcome says */
export function setHostFiles(
  host: string,
  access: FileAccess | undefined,
  withFiles: string[] | undefined,
) {
  files = access ? { ...access, host } : null;
  servable = withFiles ? new Set(withFiles) : null;
}

/** Whether the host has the song it plays, as each snapshot says */
export function noteSnapshotFile(snapshot: PlaybackSnapshot) {
  if (!snapshot.song || snapshot.hostHasFile === undefined) return;
  servable ??= new Set();
  if (snapshot.hostHasFile) servable.add(snapshot.song.id);
  else servable.delete(snapshot.song.id);
}

/** The upcoming songs the host has, as a queue message says; `current` (what plays) keeps its answer */
export function noteQueueFiles(withFiles: string[] | undefined, current: Song | null) {
  if (!withFiles) return;
  const playing = current && servable?.has(current.id) ? [current.id] : [];
  servable = new Set([...playing, ...withFiles]);
}

/** Another host, or none: nothing more comes from this one, and waits for its copies end with null */
export function forgetHostFiles() {
  files = null;
  servable = null;
  showFetch(null);
  dropWaits();
  dropped = waitsDropped();
}

export const needsHostCopy = (song: Song) =>
  files !== null &&
  (servable === null || servable.has(song.id)) &&
  !localSongUri(song.id) &&
  !sessionFileUri(song.id);

/** The host's copy of `song`, or null; one fetch per song, shared by the load and the prefetch */
export function hostCopy(song: Song): Promise<string | null> {
  if (!files || localSongUri(song.id)) return Promise.resolve(null);
  const fetched = sessionFileUri(song.id);
  if (fetched) return Promise.resolve(fetched);
  const running = fetches.get(song.id);
  if (running) return Promise.race([running, dropped]);
  const { host, port, key } = files;
  const fetch = listenTogether()
    .fetchFile(host, port, key, song.id)
    .then((uri) => {
      if (!uri || !files) return null;
      setSessionFile(song.id, uri);
      return uri;
    })
    .catch(() => null)
    .finally(() => fetches.delete(song.id));
  fetches.set(song.id, fetch);
  return Promise.race([fetch, dropped]);
}

/** The song the player shows while it comes from the host, or null once it's here */
export function showFetch(song: Song | null) {
  if (shown === song) return;
  shown = song;
  if (!song) emitSession({ type: 'fetching', song: null, fraction: 0 });
}

export function onFileProgress(songId: string, received: number, total: number) {
  if (shown?.id === songId && total > 0) {
    emitSession({ type: 'fetching', song: shown, fraction: received / total });
  }
}

/** Deletes the fetched files the queue no longer holds, and stops fetches under way */
export async function clearFetchedFiles() {
  const keep = getNowPlayingSongIds();
  keepSessionFiles(keep);
  await listenTogether().clearFetchedFiles(keep);
}
