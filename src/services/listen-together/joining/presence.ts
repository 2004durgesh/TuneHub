import { listenTogether } from '@/modules/listen-together/listenTogether';
import type { NearbyDevice } from '@/types';
import { sessionConfig } from '../shared/config';
import { deviceId } from '../shared/identity';
import { PROTOCOL_VERSION, SESSION_PORT } from '../shared/protocol';

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

/**
 * Starts the session server if it isn't running; returns its port and this device's LAN address.
 * Native start keeps a running server, so it's asked each time: a port remembered here would
 * outlive a server something else stopped.
 */
export async function ensureServer(): Promise<{ port: number; address: string | null }> {
  const port = await native().startServer(SESSION_PORT);
  return { port, address: await native().lanAddress() };
}

/** Advertises this device, as a host or as idle (so others can move playback to it) */
export async function advertise(role: NearbyDevice['role'], listeners: number, song?: string) {
  const { port, address } = await ensureServer();
  const id = deviceId();
  await native().advertise(`TuneHub ${id.slice(0, 6)}`, port, {
    v: String(PROTOCOL_VERSION),
    id,
    name: sessionConfig.deviceName,
    role,
    n: String(listeners),
    a: address ?? '',
    p: String(port),
    // A TXT entry holds up to 255 bytes
    s: (song ?? '').slice(0, 60),
  });
}

export async function stopServer() {
  await native().stopAdvertising();
  await native().stopServer();
}

/** A found service as a NearbyDevice, or null for this device's own */
export function toNearbyDevice(service: {
  id: string;
  txt: Record<string, string>;
  host?: string | null;
  port?: number;
}): NearbyDevice | null {
  const { txt } = service;
  if (!txt.id || txt.id === deviceId()) return null;
  return {
    id: service.id,
    deviceId: txt.id,
    name: txt.name || service.id,
    role: txt.role === 'host' ? 'host' : 'idle',
    listeners: Number(txt.n) || 0,
    song: txt.s || null,
    address: txt.a || service.host || null,
    port: Number(txt.p) || service.port || null,
    compatible: Number(txt.v) === PROTOCOL_VERSION,
  };
}
