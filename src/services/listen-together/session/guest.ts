import { listenTogether } from '@/modules/listen-together/listenTogether';
import { localSongUri } from '@/services/downloads';
import {
  forgetSessionFiles,
  getNowPlayingSongIds,
  getPositionSample,
  getUpcomingSongs,
  loadSessionQueue,
  pause,
  play,
  replaceUpcoming,
  seek,
  sessionFileUri,
  setSessionFile,
  setSpeed,
  skipToSong,
} from '@/services/player';
import type { SessionEndReason, Song } from '@/types';
import { sessionConfig } from '../shared/config';
import { deviceId } from '../shared/identity';
import { forgetSession, markSessionLeft, rememberSession } from '../joining/invite';
import {
  encode,
  parseHostMessage,
  PROTOCOL_VERSION,
  type FileAccess,
  type HostMessage,
  type PlaybackSnapshot,
} from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';

const FOLLOW_MS = 1000;
const STATUS_MS = 2000;
// Further off than this, a seek; past NUDGE_MS, a slight speed change (1% per 10 ms) catches up
// without a jump, until SETTLED_MS.
const SEEK_MS = 250;
const NUDGE_MS = 30;
const SETTLED_MS = 15;
// At most 3% faster or slower: inaudible with pitch kept, 30 ms caught up per second.
const MAX_NUDGE = 0.03;
const MAX_SEEK_LEAD_MS = 1500;
// A connection can open without the host behind it (a router or emulator NAT answering for it)
const ANSWER_TIMEOUT_MS = 6000;
// Three missed heartbeats: the host went quiet without closing the connection (its Wi-Fi dropped)
const HOST_SILENCE_MS = 6000;
// After a drop, reconnecting this long with the music playing on before the session counts as lost
const RETRY_MS = 10000;
const RETRY_GAP_MS = 2000;

let active = false;
let hostName: string | null = null;
let state: PlaybackSnapshot | null = null;
let upcoming: Song[] = [];
let offsetMs: number | null = null;
let follower: ReturnType<typeof setInterval> | null = null;
let following = false;
let speed = 1;
// How far ahead to seek so playback lands on the host's position once the seek has taken effect
let seekLeadMs = 0;
let seeked = false;
let lastStatusAt = 0;
let answerTimer: ReturnType<typeof setTimeout> | null = null;
let joined: { host: string; port: number; token?: string } | null = null;
// The host's song files (the offline party), and those coming from it, by song id
let files: (FileAccess & { host: string }) | null = null;
const fetches = new Map<string, Promise<string | null>>();
// The song the player waits for while it comes from the host
let shownFetch: Song | null = null;
// Moving to a guest who took the session over: the old host closing the connection isn't a loss
let moving = false;
// This device took the session over and waits for the old host to let go of the connection
let handingOver: (() => void) | null = null;
let lastHeardAt = 0;
// Reconnecting after a drop; `welcomed` ends a try
let reconnecting = false;
let welcomed: (() => void) | null = null;

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

export const isGuest = () => active;

/** Joins the host at `host`:`port`; with the session's token it's let in without asking. */
export async function join(target: {
  host: string;
  port: number;
  token?: string;
  hostName?: string;
  /** How many listen to it, when Nearby said */
  listeners?: number;
}): Promise<void> {
  if (active) await leave();
  active = true;
  hostName = target.hostName ?? null;
  state = null;
  upcoming = [];
  offsetMs = null;
  seekLeadMs = 0;
  joined = { host: target.host, port: target.port, token: target.token };
  emitSession({ type: 'joining', hostName, listeners: target.listeners });
  void native().clearFetchedFiles(getNowPlayingSongIds());
  if (!(await connect(target.host, target.port, target.token))) {
    active = false;
    emitSession({ type: 'ended', reason: 'unreachable', hostName });
    return;
  }
  awaitAnswer();
}

function awaitAnswer() {
  answerTimer = setTimeout(() => void end('unreachable'), ANSWER_TIMEOUT_MS);
}

// Connects and says hello; the host answers with welcome (or pending, without a token)
async function connect(host: string, port: number, token?: string): Promise<boolean> {
  try {
    await native().connect(host, port);
  } catch {
    return false;
  }
  native().sendToHost(
    encode({
      t: 'hello',
      v: PROTOCOL_VERSION,
      deviceId: deviceId(),
      name: sessionConfig.deviceName,
      token,
    }),
  );
  return true;
}

/** How many others listen to the host, as it last said */
export const othersListening = () => Math.max((state?.listeners ?? 1) - 1, 0);

/** What the host plays, as it last said */
export const hostSong = () => state?.song ?? null;

/** Stops following the host and keeps the music playing: "Play here instead" begins here. */
export async function stopFollowing() {
  if (!active) return;
  active = false;
  answered();
  if (follower) clearInterval(follower);
  follower = null;
  showFetch(null);
  await setPlaybackSpeed(1);
}

/**
 * Tells the host this device took over (and where the others find it, when it hosts them), then
 * lets go of the connection once the host has, or after a while.
 */
export async function handOver(hosting: { port: number; token: string } | null) {
  native().sendToHost(
    encode(
      hosting ? { t: 'takeOver', port: hosting.port, token: hosting.token } : { t: 'takeOver' },
    ),
  );
  forgetSession();
  files = null;
  forgetSessionFiles();
  await new Promise<void>((resolve) => {
    handingOver = resolve;
    setTimeout(resolve, ANSWER_TIMEOUT_MS);
  });
  handingOver = null;
  await native().disconnect();
}

function answered() {
  if (answerTimer) clearTimeout(answerTimer);
  answerTimer = null;
}

/** Leaves the session, keeping the song paused. */
export async function leave() {
  if (!active) return;
  await stop();
  emitSession({ type: 'left' });
}

export async function requestSong(song: Song) {
  if (active) native().sendToHost(encode({ t: 'request', song }));
}

export function react(emoji: string) {
  if (!active) return;
  native().sendToHost(encode({ t: 'reaction', emoji }));
  emitSession({ type: 'reaction', from: sessionConfig.deviceName, emoji });
}

export function onHostLine(line: string) {
  const message = parseHostMessage(line);
  if (!active || !message) return;
  lastHeardAt = Date.now();
  switch (message.t) {
    case 'welcome':
      answered();
      hostName = message.hostName;
      state = message.state;
      upcoming = message.upcoming;
      files = message.files && joined ? { ...message.files, host: joined.host } : null;
      // Let in from Nearby without one: with it, a reconnect or Rejoin needn't ask again
      if (joined && message.token) joined.token = message.token;
      if (joined) {
        rememberSession({
          address: joined.host,
          port: joined.port,
          token: joined.token ?? '',
          hostName,
        });
      }
      emitSession({
        type: 'joined',
        hostName,
        moved: moving || undefined,
        back: reconnecting || undefined,
      });
      moving = false;
      reconnecting = false;
      welcomed?.();
      emitListeners(message.state);
      startFollowing();
      void mirrorQueue().catch(() => {});
      return;
    case 'pending':
      answered();
      emitSession({ type: 'pending', hostName });
      return;
    case 'state':
      // A heartbeat can overtake a change sent just before it
      if (state && message.state.seq <= state.seq) return;
      state = message.state;
      emitListeners(state);
      void follow();
      return;
    case 'queue':
      upcoming = message.upcoming;
      void mirrorQueue().catch(() => {});
      prefetchNext();
      return;
    case 'reaction':
      emitSession({ type: 'reaction', from: message.from, emoji: message.emoji });
      return;
    case 'ended':
      void end(message.reason);
      return;
    case 'migrate':
      void moveTo(message);
      return;
  }
}

// Another guest took the session over: follow it there, without stopping the music.
async function moveTo(next: Extract<HostMessage, { t: 'migrate' }>) {
  moving = true;
  answered();
  if (follower) clearInterval(follower);
  follower = null;
  state = null;
  // Another host, another clock
  offsetMs = null;
  files = null;
  hostName = next.hostName;
  joined = { host: next.host, port: next.port, token: next.token };
  emitSession({ type: 'migrated', hostName: next.hostName });
  await setPlaybackSpeed(1);
  if (await connect(next.host, next.port, next.token)) awaitAnswer();
  else await end('unreachable');
}

// The connection dropped or the host went quiet: try it again for a while (a Wi-Fi blip), the music
// playing on, before the session counts as lost.
async function reconnect() {
  if (!active || moving || reconnecting || !joined) return;
  reconnecting = true;
  if (follower) clearInterval(follower);
  follower = null;
  state = null;
  // The host may have restarted, with another clock
  offsetMs = null;
  emitSession({ type: 'sync', driftMs: null });
  await setPlaybackSpeed(1);
  const target = joined;
  const deadline = Date.now() + RETRY_MS;
  while (reconnecting && Date.now() < deadline) {
    const welcome = new Promise<void>((resolve) => {
      welcomed = resolve;
    });
    if (await connect(target.host, target.port, target.token)) {
      await Promise.race([welcome, sleep(RETRY_GAP_MS)]);
    } else {
      await sleep(RETRY_GAP_MS);
    }
    welcomed = null;
  }
  if (!reconnecting) return;
  reconnecting = false;
  await end('lost');
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hostWentQuiet = () => state !== null && Date.now() - lastHeardAt > HOST_SILENCE_MS;

/** Progress of a song file coming from the host */
export function onFileProgress({
  songId,
  received,
  total,
}: {
  songId: string;
  received: number;
  total: number;
}) {
  if (shownFetch?.id === songId && total > 0) {
    emitSession({ type: 'fetching', song: shownFetch, fraction: received / total });
  }
}

function showFetch(song: Song | null) {
  if (shownFetch === song) return;
  shownFetch = song;
  if (!song) emitSession({ type: 'fetching', song: null, fraction: 0 });
}

// The host's copy of `song` when this device hasn't downloaded it; one fetch per song, shared by
// the load and the prefetch.
function hostCopy(song: Song): Promise<string | null> {
  if (!files || localSongUri(song.id)) return Promise.resolve(null);
  const fetched = sessionFileUri(song.id);
  if (fetched) return Promise.resolve(fetched);
  const running = fetches.get(song.id);
  if (running) return running;
  const { host, port, key } = files;
  const fetch = native()
    .fetchFile(host, port, key, song.id)
    .then((uri) => {
      if (uri && active) setSessionFile(song.id, uri);
      return active ? uri : null;
    })
    .catch(() => null)
    .finally(() => fetches.delete(song.id));
  fetches.set(song.id, fetch);
  return fetch;
}

const needsHostCopy = (song: Song) =>
  files !== null && !localSongUri(song.id) && !sessionFileUri(song.id);

// The next song, ahead of time: once it's here the queue plays the file, so the change is instant.
function prefetchNext() {
  const next = upcoming[0];
  if (!active || !next || !needsHostCopy(next)) return;
  void hostCopy(next).then((uri) => {
    if (uri) void mirrorQueue().catch(() => {});
  });
}

export function onClock(clock: { offsetMs: number }) {
  const first = offsetMs === null;
  offsetMs = clock.offsetMs;
  if (first) void follow();
}

export function onDisconnected() {
  if (handingOver) handingOver();
  else if (active && !moving && !reconnecting) void reconnect();
}

async function end(reason: SessionEndReason) {
  await stop();
  emitSession({ type: 'ended', reason, hostName });
}

function emitListeners(snapshot: PlaybackSnapshot) {
  if (snapshot.listeners !== undefined)
    emitSession({ type: 'listeners', count: snapshot.listeners });
}

async function stop() {
  if (state) markSessionLeft();
  active = false;
  moving = false;
  reconnecting = false;
  welcomed = null;
  answered();
  if (follower) clearInterval(follower);
  follower = null;
  files = null;
  forgetSessionFiles();
  showFetch(null);
  await native().disconnect();
  await setPlaybackSpeed(1);
  await pause();
  // The queue may still play some of them
  void native().clearFetchedFiles(getNowPlayingSongIds());
}

function startFollowing() {
  if (follower) clearInterval(follower);
  follower = setInterval(() => {
    if (hostWentQuiet()) void reconnect();
    else void follow();
  }, FOLLOW_MS);
  void follow();
  prefetchNext();
}

/** The host's position at host-clock time `hostNow`, plus this device's offset */
function targetAt(snapshot: PlaybackSnapshot, hostNow: number): number {
  const elapsed = snapshot.playing ? hostNow - snapshot.atMs : 0;
  return snapshot.positionMs + elapsed + sessionConfig.syncOffsetMs;
}

const hostNow = () => native().now() + (offsetMs ?? 0);

// One pass at a time: a state message and the timer can both ask.
async function follow() {
  if (following || !active || !state || offsetMs === null) return;
  following = true;
  await followOnce(state).catch(() => {});
  following = false;
}

async function followOnce(snapshot: PlaybackSnapshot) {
  const song = snapshot.song;
  if (!song) {
    await pause();
    return;
  }
  const sample = await getPositionSample(native().now);
  if (sample.songId !== song.id) {
    await setPlaybackSpeed(1);
    await load(song, snapshot);
    return;
  }
  if (!snapshot.playing) {
    await setPlaybackSpeed(1);
    if (sample.playing || sample.buffering) await pause();
    const drift = sample.positionMs - snapshot.positionMs;
    if (Math.abs(drift) > SEEK_MS) await seek(snapshot.positionMs / 1000);
    // Paused together: held at the host's position
    report(Math.abs(drift) > SEEK_MS ? null : 0, false);
    return;
  }
  if (sample.buffering) {
    report(null, true);
    return;
  }
  const drift = sample.positionMs - targetAt(snapshot, sample.atMs + (offsetMs ?? 0));
  if (seeked) {
    // The seek before this one landed `drift` off: aim that much further next time
    seeked = false;
    seekLeadMs = Math.min(Math.max(seekLeadMs - drift, 0), MAX_SEEK_LEAD_MS);
  }
  report(drift, false);
  if (!sample.playing || Math.abs(drift) > SEEK_MS) {
    await setPlaybackSpeed(1);
    await seekToHost(snapshot);
    if (!sample.playing) await play();
    return;
  }
  // Starts past NUDGE_MS, then keeps on until SETTLED_MS, so it doesn't stop short of in sync
  const nudging = speed !== 1;
  if (Math.abs(drift) > NUDGE_MS || (nudging && Math.abs(drift) > SETTLED_MS)) {
    const nudge = Math.min(Math.max(drift / 1000, -MAX_NUDGE), MAX_NUDGE);
    await setPlaybackSpeed(1 - nudge);
    return;
  }
  if (nudging) await setPlaybackSpeed(1);
}

async function load(song: Song, snapshot: PlaybackSnapshot) {
  let target = snapshot;
  let fetched = false;
  if (needsHostCopy(song)) {
    await pause();
    report(null, true);
    showFetch(song);
    fetched = (await hostCopy(song)) !== null;
    showFetch(null);
    // The host may have moved on while it came
    if (!active || !state || state.song?.id !== song.id) return;
    target = state;
  }
  const start = Math.max(targetAt(target, hostNow()) + seekLeadMs, 0) / 1000;
  // Mirrored queue: the next song is already preloaded (a song just fetched loads its file instead)
  if (!fetched && (await skipToSong(song.id))) {
    await seek(start);
    if (target.playing) await play();
    else await pause();
    await mirrorQueue();
  } else {
    const rest = upcoming.filter((next) => next.id !== song.id);
    await loadSessionQueue([song, ...rest], 0, start, target.playing);
  }
  seeked = true;
  prefetchNext();
}

async function seekToHost(snapshot: PlaybackSnapshot) {
  await seek(Math.max(targetAt(snapshot, hostNow()) + seekLeadMs, 0) / 1000);
  seeked = true;
}

// After the current song, the host's queue: Up next reads the same on every phone and the next
// song preloads.
async function mirrorQueue() {
  if (!active || !state?.song) return;
  const song = state.song;
  const sample = await getPositionSample(native().now);
  if (sample.songId !== song.id) return;
  await replaceUpcoming(upcoming);
  const queued = await getUpcomingSongs(upcoming.length + 1);
  if (sameSongs(queued, upcoming)) return;
  // What this phone queued before joining (Play next, Add to queue) still comes first, and nitro
  // can't drop it: start the host's queue over at the same spot
  const rest = upcoming.filter((next) => next.id !== song.id);
  const at = await getPositionSample(native().now);
  await loadSessionQueue([song, ...rest], 0, at.positionMs / 1000, at.playing);
  seeked = true;
}

const sameSongs = (a: Song[], b: Song[]) =>
  a.length === b.length && a.every((song, index) => song.id === b[index].id);

async function setPlaybackSpeed(next: number) {
  if (Math.abs(next - speed) < 0.001) return;
  speed = next;
  await setSpeed(next);
}

function report(driftMs: number | null, buffering: boolean) {
  emitSession({ type: 'sync', driftMs });
  const now = native().now();
  if (now - lastStatusAt < STATUS_MS) return;
  lastStatusAt = now;
  native().sendToHost(encode({ t: 'status', driftMs, buffering }));
}
