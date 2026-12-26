import { listenTogether } from '@/modules/listen-together/listenTogether';
import {
  getPositionSample,
  loadSessionQueue,
  pause,
  play,
  replaceUpcoming,
  seek,
  setSpeed,
  skipToSong,
} from '@/services/player';
import type { SessionEndReason, Song } from '@/types';
import { sessionConfig } from './config';
import { deviceId } from './identity';
import { markSessionLeft, rememberSession } from './invite';
import { encode, parseHostMessage, PROTOCOL_VERSION, type PlaybackSnapshot } from './protocol';
import { emitSession } from './sessionEvents';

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
  try {
    await native().connect(target.host, target.port);
  } catch {
    active = false;
    emitSession({ type: 'ended', reason: 'unreachable', hostName });
    return;
  }
  native().sendToHost(
    encode({
      t: 'hello',
      v: PROTOCOL_VERSION,
      deviceId: deviceId(),
      name: sessionConfig.deviceName,
      token: target.token,
    }),
  );
  answerTimer = setTimeout(() => void end('unreachable'), ANSWER_TIMEOUT_MS);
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
  switch (message.t) {
    case 'welcome':
      answered();
      hostName = message.hostName;
      state = message.state;
      upcoming = message.upcoming;
      if (joined) {
        rememberSession({
          address: joined.host,
          port: joined.port,
          token: joined.token ?? '',
          hostName,
        });
      }
      emitSession({ type: 'joined', hostName });
      emitListeners(message.state);
      startFollowing();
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
      void mirrorQueue();
      return;
    case 'reaction':
      emitSession({ type: 'reaction', from: message.from, emoji: message.emoji });
      return;
    case 'ended':
      void end(message.reason);
      return;
  }
}

export function onClock(clock: { offsetMs: number }) {
  const first = offsetMs === null;
  offsetMs = clock.offsetMs;
  if (first) void follow();
}

export function onDisconnected() {
  if (active) void end('lost');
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
  answered();
  if (follower) clearInterval(follower);
  follower = null;
  await native().disconnect();
  await setPlaybackSpeed(1);
  await pause();
}

function startFollowing() {
  if (follower) clearInterval(follower);
  follower = setInterval(() => void follow(), FOLLOW_MS);
  void follow();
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
  const start = Math.max(targetAt(snapshot, hostNow()) + seekLeadMs, 0) / 1000;
  // Mirrored queue: the next song is already preloaded
  if (await skipToSong(song.id)) {
    await seek(start);
    if (snapshot.playing) await play();
    else await pause();
  } else {
    const rest = upcoming.filter((next) => next.id !== song.id);
    await loadSessionQueue([song, ...rest], 0, start, snapshot.playing);
  }
  seeked = true;
}

async function seekToHost(snapshot: PlaybackSnapshot) {
  await seek(Math.max(targetAt(snapshot, hostNow()) + seekLeadMs, 0) / 1000);
  seeked = true;
}

async function mirrorQueue() {
  if (!active || !state?.song) return;
  const sample = await getPositionSample(native().now);
  if (sample.songId === state.song.id) await replaceUpcoming(upcoming);
}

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
