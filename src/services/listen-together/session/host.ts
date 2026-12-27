import { listenTogether } from '@/modules/listen-together/listenTogether';
import { downloadsDirectoryUri, localSongUri } from '@/services/downloads';
import {
  addToUpNext,
  getCurrentSong,
  getPositionSample,
  getUpcomingSongs,
  pause,
  sessionFileUri,
  subscribePlayback,
} from '@/services/player';
import type { SessionInvite, SessionPeer, Song, SongRequest } from '@/types';
import { sessionConfig } from '../shared/config';
import { randomId } from '../shared/identity';
import { newToken } from '../joining/invite';
import { advertise, ensureServer, stopServer } from '../joining/presence';
import {
  encode,
  parseGuestMessage,
  PROTOCOL_VERSION,
  type FileAccess,
  type HostMessage,
  type PlaybackSnapshot,
} from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';

// Guests correct their own drift; the heartbeat lets them notice a missed change and keeps their
// estimate of the host's position fresh.
const HEARTBEAT_MS = 2000;
const UPCOMING_COUNT = 20;

// `address` is where it connected from; `moved` once it was sent to a guest who took over
type Guest = SessionPeer & { deviceId: string; admitted: boolean; address: string; moved: boolean };

const guests = new Map<string, Guest>();
const requests = new Map<string, SongRequest>();
// Phones let in this session: back after a drop, one is let in again, though the token was reset since
const admittedDevices = new Set<string>();
let active = false;
let token = '';
let invite: SessionInvite | null = null;
let seq = 0;
let current: Song | null = null;
let upcomingKey = '';
let heartbeat: ReturnType<typeof setInterval> | null = null;
let unsubscribePlayback: (() => void) | null = null;
let files: FileAccess | null = null;

export const isHosting = () => active;

// Starting and ending run one after another: an end asked for while it starts waits for it
let lifecycle: Promise<unknown> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const run = lifecycle.then(task, task);
  lifecycle = run.catch(() => {});
  return run;
}

/**
 * Starts a session around what's playing, or keeps the one running; guests join with the returned
 * invite's token (null without a LAN address to give them).
 */
export const startHosting = () => inOrder(start);

/** Ends the session for everyone (guests keep their song, paused; those moved on keep playing) */
export const endHosting = () => inOrder(end);

async function start(): Promise<SessionInvite | null> {
  if (active) return invite;
  active = true;
  token = newToken();
  seq = 0;
  upcomingKey = '';
  admittedDevices.clear();
  unsubscribePlayback = subscribePlayback({
    onTrackChange: (next) => {
      current = next;
      void sendState();
      void sendQueue();
      void readvertise();
    },
    onStateChange: () => void sendState(),
    onSeek: () => void sendState(),
    onQueueChange: () => void sendQueue(),
  });
  heartbeat = setInterval(() => void sendState(), HEARTBEAT_MS);
  try {
    current = await getCurrentSong();
    const { port, address } = await ensureServer();
    invite = address ? { address, port, token, hostName: sessionConfig.deviceName } : null;
    emitSession({ type: 'hosting', invite });
    await serveFiles();
    await advertise('host', 0, current?.title);
  } catch {
    await end();
    return null;
  }
  return invite;
}

// Downloads, so guests with no internet (or to save theirs) play the host's copies
async function serveFiles() {
  const key = randomId(16);
  try {
    files = { port: await listenTogether().serveFiles(downloadsDirectoryUri(), key), key };
  } catch {
    files = null;
  }
}

async function end() {
  if (!active) return;
  active = false;
  unsubscribePlayback?.();
  unsubscribePlayback = null;
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  files = null;
  invite = null;
  void listenTogether().stopServingFiles();
  const ended = encode({ t: 'ended', reason: 'host-ended' });
  guests.forEach((guest, peerId) => {
    if (!guest.moved) listenTogether().send(peerId, ended);
    listenTogether().kick(peerId);
  });
  guests.clear();
  requests.clear();
  await stopServer();
  emitSession({ type: 'left' });
}

/** A new token: invites shared so far stop working (guests already in stay). */
export function resetToken() {
  token = newToken();
  invite = invite && { ...invite, token };
  emitSession({ type: 'hosting', invite });
}

export function onPeerJoined(peerId: string, address: string) {
  // An idle device's server takes moved playback (handoff), not guests
  if (!active) return;
  // Not shown until it says who it is (`hello`)
  guests.set(peerId, {
    peerId,
    deviceId: '',
    name: address,
    status: 'pending',
    driftMs: null,
    buffering: false,
    admitted: false,
    address,
    moved: false,
  });
}

export function onPeerLeft(peerId: string) {
  const guest = guests.get(peerId);
  if (!guest) return;
  guests.delete(peerId);
  emitSession({ type: 'peerLeft', peerId });
  if (guest.admitted) void readvertise();
}

export function onGuestLine(peerId: string, line: string) {
  const guest = guests.get(peerId);
  const message = parseGuestMessage(line);
  if (!active || !guest || !message) return;
  switch (message.t) {
    case 'hello':
      greet(guest, message.v, message.deviceId, message.name, message.token);
      return;
    case 'request':
      if (guest.admitted) receiveRequest(guest, message.song);
      return;
    case 'status':
      if (!guest.admitted) return;
      guest.driftMs = message.driftMs;
      guest.buffering = message.buffering;
      emitSession({ type: 'peer', peer: publicPeer(guest) });
      return;
    case 'takeOver':
      if (guest.admitted) void handOver(guest, message.hosting);
      return;
  }
}

// "Play here instead": the guest plays on its own now. When it hosts, the others move to it;
// either way the session ends here and the music stops.
async function handOver(to: Guest, hosting?: { port: number; token: string }) {
  to.moved = true;
  if (hosting) {
    const line = encode({
      t: 'migrate',
      host: to.address,
      port: hosting.port,
      token: hosting.token,
      hostName: to.name,
    });
    guests.forEach((guest, peerId) => {
      if (!guest.admitted || guest === to) return;
      guest.moved = true;
      listenTogether().send(peerId, line);
    });
  }
  await endHosting();
  await pause();
  emitSession({ type: 'takenOver', by: to.name });
}

/** Lets a guest who joined from Nearby (no token) in. */
export async function allow(peerId: string) {
  const guest = guests.get(peerId);
  if (!guest || guest.admitted) return;
  guest.admitted = true;
  admittedDevices.add(guest.deviceId);
  guest.status = 'listening';
  emitSession({ type: 'peer', peer: publicPeer(guest) });
  const [state, upcoming] = await Promise.all([snapshot(), getUpcomingSongs(UPCOMING_COUNT)]);
  send(peerId, {
    t: 'welcome',
    hostName: sessionConfig.deviceName,
    state,
    upcoming,
    files: files ?? undefined,
    withFiles: servable(upcoming),
    token,
  });
  void readvertise();
}

export function deny(peerId: string) {
  send(peerId, { t: 'ended', reason: 'denied' });
  listenTogether().kick(peerId);
}

export async function acceptRequest(id: string) {
  const request = requests.get(id);
  if (!request) return;
  requests.delete(id);
  emitSession({ type: 'requestDone', id });
  await addToUpNext(request.song);
}

export function dismissRequest(id: string) {
  if (requests.delete(id)) emitSession({ type: 'requestDone', id });
}

function greet(guest: Guest, version: number, id: string, name: string, given?: string) {
  if (version !== PROTOCOL_VERSION) {
    send(guest.peerId, { t: 'ended', reason: 'version' });
    listenTogether().kick(guest.peerId);
    return;
  }
  guest.deviceId = id;
  guest.name = name;
  // The same phone back after a drop: its old connection may not have noticed yet
  guests.forEach((other, peerId) => {
    if (peerId === guest.peerId || other.deviceId !== id) return;
    guests.delete(peerId);
    emitSession({ type: 'peerLeft', peerId });
    listenTogether().kick(peerId);
  });
  if (given === token || admittedDevices.has(id)) {
    void allow(guest.peerId);
    return;
  }
  if (sessionConfig.inviteOnly) {
    deny(guest.peerId);
    return;
  }
  send(guest.peerId, { t: 'pending' });
  emitSession({ type: 'peer', peer: publicPeer(guest) });
}

function receiveRequest(guest: Guest, song: Song) {
  const request = { id: randomId(8), song, from: guest.name };
  if (sessionConfig.autoAccept) {
    emitSession({ type: 'request', request, accepted: true });
    void addToUpNext(song);
    return;
  }
  requests.set(request.id, request);
  emitSession({ type: 'request', request, accepted: false });
}

async function snapshot(): Promise<PlaybackSnapshot> {
  const sample = await getPositionSample(listenTogether().now);
  seq += 1;
  return {
    song: current,
    positionMs: sample.positionMs,
    atMs: sample.atMs,
    playing: sample.playing,
    seq,
    listeners: [...guests.values()].filter((guest) => guest.admitted).length,
    hostHasFile: current ? canServe(current.id) : false,
  };
}

// What the file server has: downloads, and files this device got from a host before taking over.
// Guests ask only for these, so a song the host streams costs them no round trip at a track change.
const canServe = (songId: string) =>
  files !== null && (localSongUri(songId) !== null || sessionFileUri(songId) !== null);

const servable = (songs: Song[]) =>
  songs.filter((song) => canServe(song.id)).map((song) => song.id);

async function sendState() {
  if (!active || !hasListeners()) return;
  sendAll({ t: 'state', state: await snapshot() });
}

async function sendQueue() {
  if (!active || !hasListeners()) return;
  const upcoming = await getUpcomingSongs(UPCOMING_COUNT);
  const key = upcoming.map((song) => song.id).join(',');
  if (key === upcomingKey) return;
  upcomingKey = key;
  sendAll({ t: 'queue', upcoming, withFiles: servable(upcoming) });
}

function readvertise() {
  const listening = [...guests.values()].filter((guest) => guest.admitted).length;
  return advertise('host', listening, current?.title);
}

const hasListeners = () => [...guests.values()].some((guest) => guest.admitted);

function send(peerId: string, message: HostMessage) {
  listenTogether().send(peerId, encode(message));
}

function sendAll(message: HostMessage) {
  const line = encode(message);
  guests.forEach((guest, peerId) => {
    if (guest.admitted) listenTogether().send(peerId, line);
  });
}

function publicPeer({
  deviceId: _deviceId,
  admitted: _admitted,
  address: _address,
  moved: _moved,
  ...peer
}: Guest) {
  return peer satisfies SessionPeer;
}
