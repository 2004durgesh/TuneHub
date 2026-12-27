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
  /** A song file coming from the host, in bytes */
  onFileProgress: (event: { songId: string; received: number; total: number }) => void;
  /** iOS: whether Local Network access is off (the browser waits, denied), or back on */
  onLocalNetwork: (event: { denied: boolean }) => void;
};

type ListenTogetherModule = EventEmitter<ListenTogetherEvents> & {
  /** Monotonic milliseconds, the clock all session timing uses */
  now: () => number;
  /** Writes a line to the system log (logcat tag TuneHubLab / os_log): the sync lab's output */
  log: (line: string) => void;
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
  /**
   * Serves `<songId>.m4a` from the directory at `directoryUri` (and the songs this device fetched) to holders of
   * `key`, for the offline party; starts or keeps the file server and returns its port.
   */
  serveFiles: (directoryUri: string, key: string) => Promise<number>;
  stopServingFiles: () => Promise<void>;
  /** Fetches a song file from the host's file server: its `file://` URI, or null when the host hasn't got it */
  fetchFile: (host: string, port: number, key: string, songId: string) => Promise<string | null>;
  /** Cancels fetches under way and deletes the fetched files but those of `keep` (song ids) */
  clearFetchedFiles: (keep: string[]) => Promise<void>;
  /**
   * Scans a QR code with the platform's scanner (Google's on Android, VisionKit on iOS, with a card in
   * `colors`): its text, `#type-code` for "Type a code instead" (iOS), or null when closed. Rejects
   * where the device can't scan or the camera isn't allowed (iOS).
   */
  scanCode: (colors: Record<string, string>) => Promise<string | null>;
  /** Android: starts a local-only hotspot (asks for permission first); its network name and password */
  startLocalHotspot: () => Promise<{ ssid: string; password: string }>;
  stopLocalHotspot: () => Promise<void>;
  copyText: (text: string) => Promise<void>;
};

/**
 * The native transport beside this file. Optional on purpose: an OTA can reach a binary built before it, which then
 * has no Listen Together.
 */
export const listenTogether =
  requireOptionalNativeModule<ListenTogetherModule>('ListenTogetherModule');
