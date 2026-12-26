import { listenTogether } from '@/modules/listen-together/listenTogether';
import {
  addToUpNext,
  getPositionSample,
  getUpcomingSongs,
  subscribePlayback,
} from '@/services/player';
import type { SessionPeer, Song, SongRequest } from '@/types';
import { sessionConfig } from './config';
import { randomId } from './identity';
import { newToken } from './invite';
import { advertise, ensureServer } from './presence';
import {
  encode,
  parseGuestMessage,
  PROTOCOL_VERSION,
  type HostMessage,
  type PlaybackSnapshot,
} from './protocol';
import { emitSession } from './sessionEvents';

// Guests correct their own drift; the heartbeat lets them notice a missed change and keeps their
// estimate of the host's position fresh.
const HEARTBEAT_MS = 2000;
const UPCOMING_COUNT = 20;

type Guest = SessionPeer & { admitted: boolean };

const guests = new Map<string, Guest>();
const requests = new Map<string, SongRequest>();
let active = false;
let token = '';
let seq = 0;
let current: Song | null = null;
let upcomingKey = '';
let heartbeat: ReturnType<typeof setInterval> | null = null;
let unsubscribePlayback: (() => void) | null = null;

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

export const isHosting = () => active;

/** Starts a session around what's playing (`song`); guests join with the returned invite's token. */
export async function startHosting(song: Song | null): Promise<void> {
  if (active) return;
  active = true;
  current = song;
  token = newToken();
  seq = 0;
  upcomingKey = '';
  const { port, address } = await ensureServer();
  emitSession({
    type: 'hosting',
    invite: address ? { address, port, token, hostName: sessionConfig.deviceName } : null,
  });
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
}

/** Ends the session for everyone; guests keep their song, paused. */
export function stopHosting() {
  if (!active) return;
  active = false;
  unsubscribePlayback?.();
  unsubscribePlayback = null;
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  const ended = encode({ t: 'ended', reason: 'host-ended' });
  guests.forEach((_, peerId) => {
    native().send(peerId, ended);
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
    case 'reaction':
      if (guest.admitted) relayReaction(guest.name, message.emoji, peerId);
      return;
    case 'status':
      if (!guest.admitted) return;
      guest.driftMs = message.driftMs;
      guest.buffering = message.buffering;
      emitSession({ type: 'peer', peer: publicPeer(guest) });
      return;
  }
}

/** Lets a guest who joined from Nearby (no token) in. */
export async function allow(peerId: string) {
  const guest = guests.get(peerId);
  if (!guest || guest.admitted) return;
  guest.admitted = true;
  guest.status = 'listening';
  emitSession({ type: 'peer', peer: publicPeer(guest) });
  const [state, upcoming] = await Promise.all([snapshot(), getUpcomingSongs(UPCOMING_COUNT)]);
  send(peerId, { t: 'welcome', hostName: sessionConfig.deviceName, state, upcoming });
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

/** The host's own reaction, shown on every guest */
export function react(emoji: string) {
  relayReaction(sessionConfig.deviceName, emoji);
}

function greet(guest: Guest, version: number, id: string, name: string, invite?: string) {
  if (version !== PROTOCOL_VERSION) {
    send(guest.peerId, { t: 'ended', reason: 'version' });
    native().kick(guest.peerId);
    return;
  }
  guest.deviceId = id;
  guest.name = name;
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

function relayReaction(from: string, emoji: string, exceptPeerId?: string) {
  const line = encode({ t: 'reaction', from, emoji });
  guests.forEach((guest, peerId) => {
    if (guest.admitted && peerId !== exceptPeerId) native().send(peerId, line);
  });
  emitSession({ type: 'reaction', from, emoji });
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
  };
}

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
  sendAll({ t: 'queue', upcoming });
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

function publicPeer({ admitted: _admitted, ...peer }: Guest): SessionPeer {
  return peer;
}
