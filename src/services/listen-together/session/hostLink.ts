import { listenTogether } from '@/modules/listen-together/listenTogether';
import { encode, type GuestMessage } from '../shared/protocol';

/** A connection can open without the host behind it (a router or emulator NAT answering for it): its first answer comes within this */
export const ANSWER_TIMEOUT_MS = 6000;

type HostLinkHandlers = {
  onLine: (line: string) => void;
  /** The connection dropped or the host closed it; not after `close` */
  onClosed: () => void;
  onClock?: (offsetMs: number) => void;
};

/** A connection to a host, while it's the current one: a newer connect makes this one inert */
export type HostLink = {
  send: (message: GuestMessage) => void;
  close: () => Promise<void>;
};

// The native side holds one connection to a host: whoever connected last (a guest following its host,
// or a device moving its playback) gets its events
let owner: HostLinkHandlers | null = null;

/** Connects to a host, closing any connection before it; `handlers` get its events. Null when it can't connect. */
export async function connectToHost(
  host: string,
  port: number,
  handlers: HostLinkHandlers,
): Promise<HostLink | null> {
  owner = null;
  try {
    await listenTogether().connect(host, port);
  } catch {
    return null;
  }
  owner = handlers;
  return {
    send: (message) => {
      if (owner === handlers) listenTogether().sendToHost(encode(message));
    },
    close: async () => {
      if (owner !== handlers) return;
      owner = null;
      await listenTogether().disconnect();
    },
  };
}

/** Closes whatever connection there is: native state a JS restart left behind */
export async function disconnectFromHost() {
  owner = null;
  await listenTogether().disconnect();
}

export function onHostMessage(line: string) {
  owner?.onLine(line);
}

export function onHostClosed() {
  const closed = owner;
  owner = null;
  closed?.onClosed();
}

export function onHostClock(offsetMs: number) {
  owner?.onClock?.(offsetMs);
}
