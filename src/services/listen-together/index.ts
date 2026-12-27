import { listenTogether } from '@/modules/listen-together/listenTogether';
import { getNowPlayingSongIds, pause } from '@/services/player';
import type { NearbyDevice, SessionInvite, Song } from '@/types';
import { inviteFromLink } from './joining/invite';
import { configureSession, type SessionConfig } from './shared/config';
import * as guest from './session/guest';
import * as handoff from './session/handoff';
import * as host from './session/host';
import { advertise, stopServer, toNearbyDevice } from './joining/presence';
import { emitSession } from './shared/sessionEvents';

export { subscribeSession } from './shared/sessionEvents';
export { defaultDeviceName, ownerName } from './shared/identity';
export { copyText, startHotspot, stopHotspot, wifiCode } from './joining/hotspot';
export type { Hotspot } from './joining/hotspot';
export {
  getRecentSession,
  inviteLink,
  joinCode,
  normalizeCode,
  parseInvite,
  parseJoinCode,
} from './joining/invite';
export type { RecentSession } from './joining/invite';
export type { SessionConfig };

/** False in builds made before Listen Together (an OTA can reach them): hide the feature there */
export const listenTogetherAvailable = listenTogether != null;

let wired = false;
let browsing = false;

// The native events, once: guests' lines go to the host side, the host's ("host") to the guest side.
function wire() {
  if (wired || !listenTogether) return;
  wired = true;
  listenTogether.addListener('onPeerJoined', ({ peerId, address }) =>
    host.onPeerJoined(peerId, address),
  );
  listenTogether.addListener('onPeerLeft', ({ peerId }) => host.onPeerLeft(peerId));
  listenTogether.addListener('onMessage', ({ peerId, line }) => {
    if (peerId === 'host') {
      if (handoff.isMoving()) handoff.onReply(line);
      else guest.onHostLine(line);
    } else if (host.isHosting()) {
      host.onGuestLine(peerId, line);
    } else {
      void handoff.receive(peerId, line);
    }
  });
  listenTogether.addListener('onDisconnected', () => {
    if (handoff.isMoving()) handoff.onDisconnected();
    else guest.onDisconnected();
  });
  listenTogether.addListener('onClock', (clock) => guest.onClock(clock));
  listenTogether.addListener('onFileProgress', (progress) => guest.onFileProgress(progress));
  listenTogether.addListener('onLocalNetwork', ({ denied }) =>
    emitSession({ type: 'localNetwork', denied }),
  );
  host.onTakenOver((by) => void takenOver(by));
  listenTogether.addListener('onServiceFound', (service) => {
    const device = toNearbyDevice(service);
    if (device) emitSession({ type: 'nearby', device });
  });
  listenTogether.addListener('onServiceLost', ({ id }) => emitSession({ type: 'nearbyLost', id }));
}

/**
 * Native state outlives the JS that set it up (a reload, an OTA restart): a server still advertising
 * a session nobody runs, or a connection nobody follows. Clears it once, as the app starts.
 */
export async function resetListenTogether() {
  if (!listenTogether) return;
  await listenTogether.disconnect();
  await stopServer();
  await listenTogether.stopServingFiles();
  await listenTogether.clearFetchedFiles(getNowPlayingSongIds());
}

export function updateSessionConfig(config: Partial<SessionConfig>) {
  configureSession(config);
}

export async function startHosting(currentSong: Song | null) {
  wire();
  await guest.leave();
  await host.startHosting(currentSong);
}

export async function endSession() {
  host.stopHosting();
  await stopServer();
  emitSession({ type: 'left' });
}

export async function joinSession(invite: SessionInvite) {
  wire();
  if (host.isHosting()) await endSession();
  await guest.join({
    host: invite.address,
    port: invite.port,
    token: invite.token,
    hostName: invite.hostName,
  });
}

/** Joins a host found nearby; it asks its host to let this device in */
export async function joinNearby(device: NearbyDevice) {
  if (!device.address || !device.port) return;
  wire();
  if (host.isHosting()) await endSession();
  await guest.join({
    host: device.address,
    port: device.port,
    hostName: device.name,
    listeners: device.listeners,
  });
}

export const leaveSession = () => guest.leave();

/**
 * "Play here instead": this guest takes the session over and the host stops. With others
 * listening it hosts them (they move to it); on its own it just keeps playing.
 */
export async function playHereInstead() {
  if (!guest.isGuest()) return;
  const others = guest.othersListening() > 0;
  const song = guest.hostSong();
  await guest.stopFollowing();
  const invite = others ? await host.startHosting(song) : null;
  if (!invite) emitSession({ type: 'left' });
  emitSession({ type: 'tookOver', hosting: invite !== null });
  await guest.handOver(invite && { port: invite.port, token: invite.token });
}

// A guest took the session over: the others moved to it, and playback stops here.
async function takenOver(by: string) {
  host.stopHosting();
  await stopServer();
  await pause();
  emitSession({ type: 'left' });
  emitSession({ type: 'takenOver', by });
}

/** Moves playback to an idle device nearby; true once it plays there */
export async function movePlayback(device: NearbyDevice, current: Song): Promise<boolean> {
  if (host.isHosting() || guest.isGuest()) return false;
  wire();
  return handoff.moveTo(device, current);
}

export const allowGuest = (peerId: string) => host.allow(peerId);
export const denyGuest = (peerId: string) => host.deny(peerId);
export const acceptRequest = (id: string) => host.acceptRequest(id);
export const dismissRequest = (id: string) => host.dismissRequest(id);
export const requestSong = (song: Song) => guest.requestSong(song);

/** A new invite token; the old QR code, code and links stop working */
export const resetInviteToken = () => host.resetToken();

/**
 * Scans a session's QR code: its invite, `cancelled`, `typeCode` (iOS's "Type a code instead") or
 * `other` for a QR code that isn't one. Rejects where the device can't scan or the camera isn't
 * allowed. `colors` style iOS's card.
 */
export async function scanForInvite(
  colors: Record<string, string>,
): Promise<SessionInvite | 'cancelled' | 'typeCode' | 'other'> {
  if (!listenTogether) return 'cancelled';
  const text = await listenTogether.scanCode(colors);
  if (text === null) return 'cancelled';
  if (text === '#type-code') return 'typeCode';
  return inviteFromLink(text) ?? 'other';
}

/** The session's clock (monotonic ms): what positions and clock sync are timed by */
export const sessionNow = (): number => (listenTogether ? listenTogether.now() : performance.now());

/** A line in the system log, which any build keeps (the sync lab's output) */
export function writeSystemLog(line: string) {
  listenTogether?.log(line);
}

/** This device's address on the local network, for reading a typed join code */
export async function ownLanAddress(): Promise<string | null> {
  return listenTogether ? listenTogether.lanAddress() : null;
}

/** Looks for TuneHub devices on the Wi-Fi until `stopNearby` */
export async function startNearby() {
  if (!listenTogether || browsing) return;
  wire();
  browsing = true;
  await listenTogether.startBrowsing();
}

export async function stopNearby() {
  if (!listenTogether || !browsing) return;
  browsing = false;
  await listenTogether.stopBrowsing();
}

/** Advertises this device as idle so others can find it, or stops; a host stays advertised */
export async function setVisible(visible: boolean) {
  if (!listenTogether || host.isHosting() || guest.isGuest()) return;
  wire();
  if (visible) await advertise('idle', 0);
  else await stopServer();
}
