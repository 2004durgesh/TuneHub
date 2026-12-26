import type { SessionEvent } from '@/types';

type SessionListener = (event: SessionEvent) => void;

const listeners = new Set<SessionListener>();

/** Calls `listener` with everything the session reports until the returned cleanup runs */
export function subscribeSession(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitSession(event: SessionEvent) {
  listeners.forEach((listener) => listener(event));
}
