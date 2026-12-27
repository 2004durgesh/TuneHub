import { listenTogether } from '@/modules/listen-together/listenTogether';
import {
  getPositionSample,
  getUpcomingSongs,
  loadSessionQueue,
  pause,
  play,
  replaceUpcoming,
  seek,
  skipToSong,
} from '@/services/player';
import type { SessionEndReason, Song } from '@/types';
import { forgetSession, markSessionLeft, rememberSession } from '../joining/invite';
import { sessionConfig } from '../shared/config';
import { deviceId } from '../shared/identity';
import {
  parseHostMessage,
  PROTOCOL_VERSION,
  type HostMessage,
  type PlaybackSnapshot,
} from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';
import {
  clearFetchedFiles,
  forgetHostFiles,
  hostCopy,
  needsHostCopy,
  noteQueueFiles,
  noteSnapshotFile,
  setHostFiles,
  showFetch,
} from './hostFiles';
import { ANSWER_TIMEOUT_MS, connectToHost, type HostLink } from './hostLink';
import {
  aimAt,
  correct,
  holdPaused,
  noteCorrection,
  noteSeek,
  resetSync,
  setPlaybackSpeed,
  type HostTarget,
} from './sync';

const FOLLOW_MS = 1000;
const STATUS_MS = 2000;
// Three missed heartbeats: the host went quiet without closing the connection (its Wi-Fi dropped)
const HOST_SILENCE_MS = 6000;
// After a drop, reconnecting this long with the music playing on before the session counts as lost
const RETRY_MS = 10000;
const RETRY_GAP_MS = 2000;

/** How a join turned out: in, left before it was, or why it ended */
export type JoinOutcome = 'joined' | 'left' | SessionEndReason;

// One join, from its first connect to its end. Work still running for a session that's over
// (a pass, a reconnect, a late line) sees `session` isn't it any more and stops.
type Session = {
  host: string;
  port: number;
  token?: string;
  hostName: string | null;
  link: HostLink | null;
  state: PlaybackSnapshot | null;
  upcoming: Song[];
  offsetMs: number | null;
  lastHeardAt: number;
  follower: ReturnType<typeof setInterval> | null;
  answerTimer: ReturnType<typeof setTimeout> | null;
  // Moving to a guest who took the session over
  moving: boolean;
  // Reconnecting after a drop; `welcomed` ends a try
  reconnecting: boolean;
  welcomed: (() => void) | null;
  // Took the session over: waits for the old host to let go of the connection
  handingOver: (() => void) | null;
  settle: (outcome: JoinOutcome) => void;
};

let session: Session | null = null;
// One pass at a time: a state message and the timer can both ask
let pass: Promise<void> | null = null;
let mirroring: Promise<void> = Promise.resolve();
let lastStatusAt = 0;

export const isGuest = () => session !== null;

/** Joins the host at `host`:`port`; with the session's token it's let in without asking. */
export async function join(target: {
  host: string;
  port: number;
  token?: string;
  hostName?: string;
  /** How many listen to it, when Nearby said */
  listeners?: number;
}): Promise<JoinOutcome> {
  await leave();
  let settle: (outcome: JoinOutcome) => void = () => {};
  const outcome = new Promise<JoinOutcome>((resolve) => {
    settle = resolve;
  });
  const s: Session = {
    host: target.host,
    port: target.port,
    token: target.token,
    hostName: target.hostName ?? null,
    link: null,
    state: null,
    upcoming: [],
    offsetMs: null,
    lastHeardAt: 0,
    follower: null,
    answerTimer: null,
    moving: false,
    reconnecting: false,
    welcomed: null,
    handingOver: null,
    settle,
  };
  session = s;
  resetSync();
  emitSession({ type: 'joining', hostName: s.hostName, listeners: target.listeners });
  void clearFetchedFiles();
  if (await connect(s)) {
    awaitAnswer(s);
  } else if (session === s) {
    session = null;
    finish(s, 'unreachable');
  }
  return outcome;
}

/** Leaves the session, keeping the song paused. */
export async function leave() {
  const s = session;
  if (!s) return;
  await stop(s);
  s.settle('left');
  emitSession({ type: 'left' });
}

export async function requestSong(song: Song) {
  session?.link?.send({ t: 'request', song });
}

/** How many others listen to the host, as it last said */
export const othersListening = () => Math.max((session?.state?.listeners ?? 1) - 1, 0);

/**
 * Stops following the host and keeps the music playing: "Play here instead" begins here. Then the
 * returned hand-over tells the host (and where the others find this device, when it hosts them).
 */
export async function stopFollowing() {
  const s = session;
  if (!s) return null;
  session = null;
  resetHost(s);
  await setPlaybackSpeed(1);
  return (hosting: { port: number; token: string } | null) => handOver(s, hosting);
}

// Lets go of the connection once the host has, or after a while
async function handOver(s: Session, hosting: { port: number; token: string } | null) {
  s.link?.send(hosting ? { t: 'takeOver', hosting } : { t: 'takeOver' });
  forgetSession();
  await new Promise<void>((resolve) => {
    s.handingOver = resolve;
    setTimeout(resolve, ANSWER_TIMEOUT_MS);
  });
  await s.link?.close();
}

// Connects to the session's host and says hello; the host answers with welcome (or pending, without a token)
async function connect(s: Session): Promise<boolean> {
  const link = await connectToHost(s.host, s.port, {
    onLine: (line) => onLine(s, line),
    onClosed: () => onClosed(s),
    onClock: (offsetMs) => onClock(s, offsetMs),
  });
  if (!link) return false;
  if (session !== s) {
    await link.close();
    return false;
  }
  s.link = link;
  link.send({
    t: 'hello',
    v: PROTOCOL_VERSION,
    deviceId: deviceId(),
    name: sessionConfig.deviceName,
    token: s.token,
  });
  return true;
}

function awaitAnswer(s: Session) {
  s.answerTimer = setTimeout(() => void end(s, 'unreachable'), ANSWER_TIMEOUT_MS);
}

function answered(s: Session) {
  if (s.answerTimer) clearTimeout(s.answerTimer);
  s.answerTimer = null;
}

// Another host, or the same one after a drop: what it said before no longer holds, and it may keep
// another clock
function resetHost(s: Session) {
  s.state = null;
  s.offsetMs = null;
  answered(s);
  if (s.follower) clearInterval(s.follower);
  s.follower = null;
  forgetHostFiles();
}

function onLine(s: Session, line: string) {
  if (session !== s) return;
  // Any line shows the host is there, even one this version can't read
  s.lastHeardAt = Date.now();
  const message = parseHostMessage(line);
  if (!message) return;
  switch (message.t) {
    case 'welcome':
      welcome(s, message);
      return;
    case 'pending':
      answered(s);
      emitSession({ type: 'pending', hostName: s.hostName });
      return;
    case 'state':
      // A heartbeat can overtake a change sent just before it
      if (s.state && message.state.seq <= s.state.seq) return;
      s.state = message.state;
      noteSnapshotFile(s.state);
      emitListeners(s.state);
      follow();
      return;
    case 'queue':
      s.upcoming = message.upcoming;
      noteQueueFiles(message.withFiles, s.state?.song ?? null);
      void mirrorQueue(s);
      prefetchNext(s);
      return;
    case 'ended':
      void end(s, message.reason);
      return;
    case 'migrate':
      void moveTo(s, message);
      return;
  }
}

function welcome(s: Session, message: Extract<HostMessage, { t: 'welcome' }>) {
  answered(s);
  s.hostName = message.hostName;
  s.state = message.state;
  s.upcoming = message.upcoming;
  setHostFiles(s.host, message.files, message.withFiles);
  noteSnapshotFile(message.state);
  // Let in from Nearby without one: with it, a reconnect or Rejoin needn't ask again
  s.token = message.token ?? s.token;
  rememberSession({ address: s.host, port: s.port, token: s.token ?? '', hostName: s.hostName });
  emitSession({
    type: 'joined',
    hostName: s.hostName,
    moved: s.moving || undefined,
    back: s.reconnecting || undefined,
  });
  s.moving = false;
  s.reconnecting = false;
  s.welcomed?.();
  s.settle('joined');
  emitListeners(message.state);
  startFollowing(s);
  void mirrorQueue(s);
}

// Another guest took the session over: follow it there, without stopping the music.
async function moveTo(s: Session, next: Extract<HostMessage, { t: 'migrate' }>) {
  s.moving = true;
  s.hostName = next.hostName;
  s.host = next.host;
  s.port = next.port;
  s.token = next.token;
  resetHost(s);
  emitSession({ type: 'migrated', hostName: next.hostName });
  await setPlaybackSpeed(1);
  if (await connect(s)) awaitAnswer(s);
  else await end(s, 'unreachable');
}

function onClosed(s: Session) {
  if (s.handingOver) s.handingOver();
  else if (!s.moving && !s.reconnecting) void reconnect(s);
}

// The connection dropped or the host went quiet: try it again for a while (a Wi-Fi blip), the music
// playing on, before the session counts as lost.
async function reconnect(s: Session) {
  if (session !== s || s.moving || s.reconnecting) return;
  // Dropped before the host ever answered: nothing to get back to
  if (!s.state) {
    await end(s, 'unreachable');
    return;
  }
  s.reconnecting = true;
  resetHost(s);
  emitSession({ type: 'sync', driftMs: null });
  await setPlaybackSpeed(1);
  const deadline = Date.now() + RETRY_MS;
  while (session === s && s.reconnecting && Date.now() < deadline) {
    const welcomed = new Promise<void>((resolve) => {
      s.welcomed = resolve;
    });
    if (await connect(s)) await Promise.race([welcomed, sleep(RETRY_GAP_MS)]);
    else await sleep(RETRY_GAP_MS);
    s.welcomed = null;
  }
  if (session !== s || !s.reconnecting) return;
  s.reconnecting = false;
  await end(s, 'lost');
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function onClock(s: Session, offsetMs: number) {
  const first = s.offsetMs === null;
  s.offsetMs = offsetMs;
  if (first) follow();
}

async function end(s: Session, reason: SessionEndReason) {
  if (session !== s) return;
  await stop(s);
  finish(s, reason);
}

function finish(s: Session, reason: SessionEndReason) {
  s.settle(reason);
  emitSession({ type: 'ended', reason, hostName: s.hostName });
}

function emitListeners(snapshot: PlaybackSnapshot) {
  if (snapshot.listeners !== undefined)
    emitSession({ type: 'listeners', count: snapshot.listeners });
}

// Lets what's still running for it finish first (it stops early now), so the pause comes last
async function stop(s: Session) {
  if (s.state) markSessionLeft();
  session = null;
  s.welcomed = null;
  resetHost(s);
  await pass;
  await mirroring;
  await s.link?.close();
  await setPlaybackSpeed(1);
  await pause();
  void clearFetchedFiles();
}

function startFollowing(s: Session) {
  if (s.follower) clearInterval(s.follower);
  s.follower = setInterval(() => {
    if (Date.now() - s.lastHeardAt > HOST_SILENCE_MS) void reconnect(s);
    else follow();
  }, FOLLOW_MS);
  follow();
  prefetchNext(s);
}

// Where `snapshot` puts the host's playback, on this device's clock, plus this device's offset
function hostTarget(s: Session, snapshot: PlaybackSnapshot): HostTarget {
  return (atMs) => {
    const elapsed = snapshot.playing ? atMs + (s.offsetMs ?? 0) - snapshot.atMs : 0;
    return snapshot.positionMs + elapsed + sessionConfig.syncOffsetMs;
  };
}

function follow() {
  const s = session;
  if (pass || !s?.state || s.offsetMs === null) return;
  pass = followOnce(s, s.state)
    .catch(() => {})
    .finally(() => {
      pass = null;
    });
}

async function followOnce(s: Session, snapshot: PlaybackSnapshot) {
  const song = snapshot.song;
  if (!song) {
    await pause();
    return;
  }
  const sample = await getPositionSample(listenTogether().now);
  if (session !== s) return;
  if (sample.songId !== song.id) {
    await setPlaybackSpeed(1);
    await load(s, song, snapshot);
    return;
  }
  if (!snapshot.playing) {
    report(s, await holdPaused(sample, snapshot.positionMs), false);
    return;
  }
  if (sample.buffering) {
    report(s, null, true);
    return;
  }
  const drift = await correct(sample, hostTarget(s, snapshot));
  if (drift !== null) report(s, drift, false);
}

async function load(s: Session, song: Song, snapshot: PlaybackSnapshot) {
  let target = snapshot;
  let fetched = false;
  if (needsHostCopy(song)) {
    await pause();
    report(s, null, true);
    showFetch(song);
    fetched = (await hostCopy(song)) !== null;
    showFetch(null);
    // The host may have moved on while it came
    if (session !== s || s.state?.song?.id !== song.id) return;
    target = s.state;
  }
  const start = aimAt(hostTarget(s, target));
  // Mirrored queue: the next song is already preloaded (a song just fetched loads its file instead)
  if (!fetched && (await skipToSong(song.id))) {
    await seek(start);
    if (target.playing) await play();
    else await pause();
    await mirrorQueue(s);
  } else {
    await loadSessionQueue(queueFrom(s, song), start, target.playing);
  }
  noteCorrection();
  prefetchNext(s);
}

// The next song, ahead of time: once it's here the queue plays the file, so the change is instant.
function prefetchNext(s: Session) {
  const next = s.upcoming[0];
  if (session !== s || !next || !needsHostCopy(next)) return;
  void hostCopy(next).then((uri) => {
    if (uri) void mirrorQueue(s);
  });
}

// After the current song, the host's queue: Up next reads the same on every phone and the next
// song preloads. One at a time: each can start the queue over.
function mirrorQueue(s: Session): Promise<void> {
  mirroring = mirroring.then(() => mirrorOnce(s)).catch(() => {});
  return mirroring;
}

async function mirrorOnce(s: Session) {
  const song = s.state?.song;
  if (session !== s || !song) return;
  const sample = await getPositionSample(listenTogether().now);
  if (sample.songId !== song.id) return;
  await replaceUpcoming(s.upcoming);
  const queued = await getUpcomingSongs(s.upcoming.length + 1);
  if (session !== s || sameSongs(queued, s.upcoming)) return;
  // What this phone queued before joining (Play next, Add to queue) still comes first, and nitro
  // can't drop it: start the host's queue over at the same spot
  const at = await getPositionSample(listenTogether().now);
  await loadSessionQueue(queueFrom(s, song), at.positionMs / 1000, at.playing);
  noteSeek();
}

const queueFrom = (s: Session, song: Song) => [
  song,
  ...s.upcoming.filter((next) => next.id !== song.id),
];

const sameSongs = (a: Song[], b: Song[]) =>
  a.length === b.length && a.every((song, index) => song.id === b[index].id);

function report(s: Session, driftMs: number | null, buffering: boolean) {
  emitSession({ type: 'sync', driftMs });
  const now = listenTogether().now();
  if (now - lastStatusAt < STATUS_MS) return;
  lastStatusAt = now;
  s.link?.send({ t: 'status', driftMs, buffering });
}
