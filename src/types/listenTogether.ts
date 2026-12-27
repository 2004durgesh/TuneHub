import type { Song } from './song';

/** Why a session ended for this device */
export type SessionEndReason = 'host-ended' | 'version' | 'denied' | 'lost' | 'unreachable';

/** A TuneHub device found on the local network */
export type NearbyDevice = {
  /** The advertised service's name, unique on the network */
  id: string;
  name: string;
  role: 'idle' | 'host';
  listeners: number;
  /** What a host plays, when it says */
  song: string | null;
  address: string;
  port: number;
  /** Speaks this app's session protocol */
  compatible: boolean;
};

/** A guest, as its host sees it */
export type SessionPeer = {
  peerId: string;
  name: string;
  status: 'pending' | 'listening';
  /** How far its playback is from the host's (+ ahead), when known */
  driftMs: number | null;
  buffering: boolean;
};

export type SongRequest = { id: string; song: Song; from: string };

/** Everything a guest needs to join: the host's address, its port and the session's token (and the host's name, when known) */
export type SessionInvite = { address: string; port: number; token: string; hostName?: string };

/** As a guest: the song coming from the host's phone (the offline party), and how much of it has */
export type FetchingSong = { song: Song; fraction: number };

/** Android: the local-only Wi-Fi network this phone runs for Listen Together */
export type Hotspot = { ssid: string; password: string };

/** What the session service reports, for the session store and the toasts */
export type SessionEvent =
  | { type: 'hosting'; invite: SessionInvite | null }
  | { type: 'joining'; hostName: string | null; listeners?: number }
  | { type: 'pending'; hostName: string | null }
  /**
   * In the session; `moved` when it followed a guest who took the session over, `back` when it
   * reconnected after a drop
   */
  | { type: 'joined'; hostName: string; moved?: boolean; back?: boolean }
  | { type: 'left' }
  | { type: 'ended'; reason: SessionEndReason; hostName: string | null }
  | { type: 'peer'; peer: SessionPeer }
  | { type: 'peerLeft'; peerId: string }
  | { type: 'request'; request: SongRequest; accepted: boolean }
  | { type: 'requestDone'; id: string }
  | { type: 'nearby'; device: NearbyDevice }
  | { type: 'nearbyLost'; id: string }
  | { type: 'sync'; driftMs: number | null }
  /** As a guest: how many are listening to the host, this device included */
  | { type: 'listeners'; count: number }
  /** Another device moved its playback here */
  | { type: 'handoff'; from: string; song: string }
  /** As a guest: getting the host's copy of `song` (the offline party); null once it has it */
  | { type: 'fetching'; song: Song | null; fraction: number }
  /** As a guest: another guest took the session over and this device moves to it */
  | { type: 'migrated'; hostName: string }
  /** This guest took the session over ("Play here instead"), hosting the others or on its own */
  | { type: 'tookOver'; hosting: boolean }
  /** As the host: a guest took the session over, so playback stopped here */
  | { type: 'takenOver'; by: string }
  /** iOS: Local Network access is off for TuneHub (or back on) */
  | { type: 'localNetwork'; denied: boolean };
