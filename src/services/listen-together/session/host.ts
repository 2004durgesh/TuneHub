import { listenTogether } from '@/modules/listen-together/listenTogether';
import { downloadsDirectoryUri, localSongUri } from '@/services/downloads';
import {
  addToUpNext,
  getPositionSample,
  getUpcomingSongs,
  sessionFileUri,
  subscribePlayback,
} from '@/services/player';
import type { SessionInvite, SessionPeer, Song, SongRequest } from '@/types';
import { sessionConfig } from '../shared/config';
import { randomId } from '../shared/identity';
import { newToken } from '../joining/invite';
import { advertise, ensureServer } from '../joining/presence';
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
type Guest = SessionPeer & { admitted: boolean; address: string; moved: boolean };

const guests = new Map<string, Guest>();
const requests = new Map<string, SongRequest>();
let active = false;
let token = '';
let seq = 0;
let current: Song | null = null;
let upcomingKey = '';
let heartbeat: ReturnType<typeof setInterval> | null = null;
let unsubscribePlayback: (() => void) | null = null;
let files: FileAccess | null = null;
let takenOver: ((by: string) => void) | null = null;

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

export const isHosting = () => active;

/** Called when a guest takes the session over ("Play here instead"), with its name */
export function onTakenOver(handler: (by: string) => void) {
  takenOver = handler;
}

/**
 * Starts a session around what's playing (`song`); guests join with the returned invite's token
 * (null without a LAN address to give them).
 */
export async function startHosting(song: Song | null): Promise<SessionInvite | null> {
  if (active) return null;
  active = true;
  current = song;
  token = newToken();
  seq = 0;
  upcomingKey = '';
  const { port, address } = await ensureServer();
  const invite = address ? { address, port, token, hostName: sessionConfig.deviceName } : null;
  emitSession({ type: 'hosting', invite });
  await serveFiles();
  await advertise('host', 0, song?.title);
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
  return invite;
}

// Downloads, so guests with no internet (or to save theirs) play the host's copies
async function serveFiles() {
  const key = randomId(16);
  try {
    files = { port: await native().serveFiles(downloadsDirectoryUri(), key), key };
  } catch {
    files = null;
  }
}

/** Ends the session for everyone; guests keep their song, paused (those moved on keep playing). */
export function stopHosting() {
  if (!active) return;
  active = false;
  unsubscribePlayback?.();
  unsubscribePlayback = null;
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  files = null;
  void native().stopServingFiles();
  const ended = encode({ t: 'ended', reason: 'host-ended' });
  guests.forEach((guest, peerId) => {
    if (!guest.moved) native().send(peerId, ended);
    native().kick(peerId);
  });
  guests.clear();
  requests.clear();
}

/** A new token: invites shared so far stop working (guests already in stay). */
export function resetToken(): string {
  token = newToken();
  return token;
}

export function onPeerJoined(peerId: string, address: string) {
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
      if (guest.admitted) handOver(guest, message.port, message.token);
      return;
  }
}

// "Play here instead": the guest plays on its own now. When it hosts, the others move to it;
// either way this device stops (index ends the session).
function handOver(to: Guest, port?: number, nextToken?: string) {
  to.moved = true;
  if (port !== undefined && nextToken !== undefined) {
    const line = encode({
      t: 'migrate',
      host: to.address,
      port,
      token: nextToken,
      hostName: to.name,
    });
    guests.forEach((guest, peerId) => {
      if (!guest.admitted || guest === to) return;
      guest.moved = true;
      native().send(peerId, line);
    });
  }
  takenOver?.(to.name);
}

/** Lets a guest who joined from Nearby (no token) in. */
export async function allow(peerId: string) {
  const guest = guests.get(peerId);
  if (!guest || guest.admitted) return;
  guest.admitted = true;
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
  native().kick(peerId);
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

function greet(guest: Guest, version: number, id: string, name: string, invite?: string) {
  if (version !== PROTOCOL_VERSION) {
    send(guest.peerId, { t: 'ended', reason: 'version' });
    native().kick(guest.peerId);
    return;
  }
  guest.deviceId = id;
  guest.name = name;
  // The same phone back after a drop: its old connection may not have noticed yet
  guests.forEach((other, peerId) => {
    if (peerId === guest.peerId || other.deviceId !== id) return;
    guests.delete(peerId);
    emitSession({ type: 'peerLeft', peerId });
    native().kick(peerId);
  });
  if (invite === token) {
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
  const sample = await getPositionSample(native().now);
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
  native().send(peerId, encode(message));
}

function sendAll(message: HostMessage) {
  const line = encode(message);
  guests.forEach((guest, peerId) => {
    if (guest.admitted) native().send(peerId, line);
  });
}

function publicPeer({ admitted: _admitted, address: _address, moved: _moved, ...peer }: Guest) {
  return peer satisfies SessionPeer;
}
