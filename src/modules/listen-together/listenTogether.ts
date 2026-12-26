import { requireOptionalNativeModule, type EventEmitter } from 'expo';

/** A TuneHub device advertising on the local network; Android also reports the address it resolved */
export type FoundService = {
  id: string;
  txt: Record<string, string>;
  host?: string | null;
  port?: number;
};

type ListenTogetherEvents = {
  onServiceFound: (service: FoundService) => void;
  onServiceLost: (event: { id: string }) => void;
  onPeerJoined: (event: { peerId: string; address: string }) => void;
  onPeerLeft: (event: { peerId: string }) => void;
  /** A JSON line from a guest (host side) or from the host (`peerId` "host") */
  onMessage: (event: { peerId: string; line: string }) => void;
  /** The host went away; not sent when JS disconnected */
  onDisconnected: (event: { reason: 'lost' }) => void;
  /** The guest's best estimate of the host's clock: add `offsetMs` to `now()` for the host's */
  onClock: (event: { offsetMs: number; roundTripMs: number }) => void;
};

type ListenTogetherModule = EventEmitter<ListenTogetherEvents> & {
  /** Monotonic milliseconds, the clock all session timing uses */
  now: () => number;
  lanAddress: () => Promise<string | null>;
  /** Starts the session server on `preferredPort` (another when it's taken), or keeps it; returns its port */
  startServer: (preferredPort: number) => Promise<number>;
  stopServer: () => Promise<void>;
  advertise: (name: string, port: number, txt: Record<string, string>) => Promise<void>;
  stopAdvertising: () => Promise<void>;
  send: (peerId: string, line: string) => void;
  broadcast: (line: string) => void;
  kick: (peerId: string) => void;
  startBrowsing: () => Promise<void>;
  stopBrowsing: () => Promise<void>;
  connect: (host: string, port: number) => Promise<void>;
  sendToHost: (line: string) => void;
  disconnect: () => Promise<void>;
};

/**
 * The native transport beside this file. Optional on purpose: an OTA can reach a binary built before it, which then
 * has no Listen Together.
 */
export const listenTogether =
  requireOptionalNativeModule<ListenTogetherModule>('ListenTogetherModule');
