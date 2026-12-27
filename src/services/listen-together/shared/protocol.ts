import type { SessionEndReason, Song } from '@/types';

/** Raised when a message changes incompatibly; devices on different versions can't share a session */
export const PROTOCOL_VERSION = 1;

/** Where a session listens when it can, so a join code needn't carry the port */
export const SESSION_PORT = 47474;

/** The host's playback at host-clock time `atMs` (milliseconds, `now()` plus the guest's offset) */
export type PlaybackSnapshot = {
  song: Song | null;
  positionMs: number;
  atMs: number;
  playing: boolean;
  seq: number;
  /** Guests listening, this one included */
  listeners?: number;
  /** The host can serve this song's file (the offline party) */
  hostHasFile?: boolean;
};

/** The reasons a host ends a guest's session (the others are the guest's own: lost, unreachable) */
type EndReason = Extract<SessionEndReason, 'host-ended' | 'version' | 'denied'>;

/** Where the host serves its song files (the offline party), for holders of `key` */
export type FileAccess = { port: number; key: string };

export type HostMessage =
  | {
      t: 'welcome';
      hostName: string;
      state: PlaybackSnapshot;
      upcoming: Song[];
      files?: FileAccess;
      /** Of `upcoming`, the songs whose files the host can serve */
      withFiles?: string[];
      /** The session's token, so a guest let in from Nearby can reconnect without asking */
      token?: string;
    }
  | { t: 'pending' }
  | { t: 'state'; state: PlaybackSnapshot }
  | { t: 'queue'; upcoming: Song[]; withFiles?: string[] }
  | { t: 'ended'; reason: EndReason }
  /** A guest took the session over: join it, at `host`:`port` with `token` */
  | { t: 'migrate'; host: string; port: number; token: string; hostName: string }
  /** An idle device took over the playback a `handoff` moved to it */
  | { t: 'handoffDone' };

export type GuestMessage =
  | { t: 'hello'; v: number; deviceId: string; name: string; token?: string }
  | { t: 'request'; song: Song }
  | { t: 'status'; driftMs: number | null; buffering: boolean }
  /**
   * "Play here instead": this guest plays on its own now and the host stops. When it hosts the
   * others, they move to it at `hosting.port` (its address is the one it connected from) with its token.
   */
  | { t: 'takeOver'; hosting?: { port: number; token: string } }
  /** Move playback: an idle device plays `songs` from `positionMs` and the sender stops */
  | {
      t: 'handoff';
      v: number;
      from: string;
      songs: Song[];
      positionMs: number;
      playing: boolean;
    };

export const encode = (message: HostMessage | GuestMessage) => JSON.stringify(message);

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;
const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// What a peer sends is checked as far as it's used: the fields playback and the UI read.
function isSong(value: unknown): value is Song {
  return (
    isObject(value) &&
    isString(value.id) &&
    isString(value.title) &&
    isString(value.artistName) &&
    isString(value.streamUrl) &&
    isString(value.artworkUrl) &&
    isNumber(value.duration)
  );
}

const isSongs = (value: unknown): value is Song[] => Array.isArray(value) && value.every(isSong);

const songIds = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every(isString) ? value : undefined;

function isFileAccess(value: unknown): value is FileAccess {
  return isObject(value) && isNumber(value.port) && isString(value.key);
}

function isSnapshot(value: unknown): value is PlaybackSnapshot {
  return (
    isObject(value) &&
    (value.song === null || isSong(value.song)) &&
    isNumber(value.positionMs) &&
    isNumber(value.atMs) &&
    typeof value.playing === 'boolean' &&
    isNumber(value.seq) &&
    (value.listeners === undefined || isNumber(value.listeners)) &&
    (value.hostHasFile === undefined || typeof value.hostHasFile === 'boolean')
  );
}

function parse(line: string): Json | null {
  try {
    const value: unknown = JSON.parse(line);
    return isObject(value) && isString(value.t) ? value : null;
  } catch {
    return null;
  }
}

export function parseHostMessage(line: string): HostMessage | null {
  const message = parse(line);
  switch (message?.t) {
    case 'welcome':
      return isString(message.hostName) && isSnapshot(message.state) && isSongs(message.upcoming)
        ? {
            t: 'welcome',
            hostName: message.hostName,
            state: message.state,
            upcoming: message.upcoming,
            files: isFileAccess(message.files) ? message.files : undefined,
            withFiles: songIds(message.withFiles),
            token: isString(message.token) ? message.token : undefined,
          }
        : null;
    case 'pending':
      return { t: 'pending' };
    case 'state':
      return isSnapshot(message.state) ? { t: 'state', state: message.state } : null;
    case 'queue':
      return isSongs(message.upcoming)
        ? { t: 'queue', upcoming: message.upcoming, withFiles: songIds(message.withFiles) }
        : null;
    case 'ended':
      return message.reason === 'host-ended' ||
        message.reason === 'version' ||
        message.reason === 'denied'
        ? { t: 'ended', reason: message.reason }
        : null;
    case 'handoffDone':
      return { t: 'handoffDone' };
    case 'migrate':
      return isString(message.host) &&
        isNumber(message.port) &&
        isString(message.token) &&
        isString(message.hostName)
        ? {
            t: 'migrate',
            host: message.host,
            port: message.port,
            token: message.token,
            hostName: message.hostName,
          }
        : null;
    default:
      return null;
  }
}

export function parseGuestMessage(line: string): GuestMessage | null {
  const message = parse(line);
  switch (message?.t) {
    case 'hello':
      return isNumber(message.v) && isString(message.deviceId) && isString(message.name)
        ? {
            t: 'hello',
            v: message.v,
            deviceId: message.deviceId,
            name: message.name.slice(0, 40),
            token: isString(message.token) ? message.token : undefined,
          }
        : null;
    case 'request':
      return isSong(message.song) ? { t: 'request', song: message.song } : null;
    case 'status':
      return (message.driftMs === null || isNumber(message.driftMs)) &&
        typeof message.buffering === 'boolean'
        ? { t: 'status', driftMs: message.driftMs, buffering: message.buffering }
        : null;
    case 'takeOver': {
      const { hosting } = message;
      if (hosting === undefined) return { t: 'takeOver' };
      return isObject(hosting) && isNumber(hosting.port) && isString(hosting.token)
        ? { t: 'takeOver', hosting: { port: hosting.port, token: hosting.token } }
        : null;
    }
    case 'handoff':
      return isNumber(message.v) &&
        isString(message.from) &&
        isSongs(message.songs) &&
        message.songs.length > 0 &&
        isNumber(message.positionMs) &&
        typeof message.playing === 'boolean'
        ? {
            t: 'handoff',
            v: message.v,
            from: message.from.slice(0, 40),
            songs: message.songs,
            positionMs: message.positionMs,
            playing: message.playing,
          }
        : null;
    default:
      return null;
  }
}
