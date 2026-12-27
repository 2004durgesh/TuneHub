import {
  listenTogether,
  listenTogetherAvailable,
  type ScanColors,
} from '@/modules/listen-together/listenTogether';
import { setSpeed } from '@/services/player';
import type { NearbyDevice, SessionInvite, Song } from '@/types';
import { inviteFromLink } from './joining/invite';
import { advertise, stopServer, toNearbyDevice } from './joining/presence';
import * as guest from './session/guest';
import type { JoinOutcome } from './session/guest';
import * as handoff from './session/handoff';
import { clearFetchedFiles, onFileProgress } from './session/hostFiles';
import * as host from './session/host';
import { disconnectFromHost, onHostClock, onHostClosed, onHostMessage } from './session/hostLink';
import { configureSession, type SessionConfig } from './shared/config';
import { emitSession } from './shared/sessionEvents';

export { subscribeSession } from './shared/sessionEvents';
export { defaultDeviceName, hostOwner } from './shared/identity';
export { canMakeHotspot, copyText, startHotspot, stopHotspot, wifiCode } from './joining/hotspot';
export {
  getRecentSession,
  inviteLink,
  joinCode,
  joinCodeParts,
  normalizeCode,
  parseInvite,
  parseJoinCode,
} from './joining/invite';
export type { JoinOutcome, ScanColors, SessionConfig };
export { listenTogetherAvailable };

if (listenTogetherAvailable) {
  const native = listenTogether();
  native.addListener('onPeerJoined', ({ peerId, address }) => host.onPeerJoined(peerId, address));
  native.addListener('onPeerLeft', ({ peerId }) => host.onPeerLeft(peerId));
  // A guest's line, or an idle device's server taking moved playback (a guest follows its host instead)
  native.addListener('onMessage', ({ peerId, line }) => {
    if (host.isHosting()) host.onGuestLine(peerId, line);
    else if (!guest.isGuest()) void handoff.receive(peerId, line);
  });
  native.addListener('onHostMessage', ({ line }) => onHostMessage(line));
  native.addListener('onDisconnected', onHostClosed);
  native.addListener('onClock', ({ offsetMs }) => onHostClock(offsetMs));
  native.addListener('onFileProgress', ({ songId, received, total }) =>
    onFileProgress(songId, received, total),
  );
  native.addListener('onLocalNetwork', ({ denied }) =>
    emitSession({ type: 'localNetwork', denied }),
  );
  native.addListener('onServiceFound', (service) => {
    const device = toNearbyDevice(service);
    if (device) emitSession({ type: 'nearby', device });
  });
  native.addListener('onServiceLost', ({ id }) => emitSession({ type: 'nearbyLost', id }));
}

let browsing = false;
let reset: Promise<void> | null = null;

/**
 * Native state outlives the JS that set it up (a reload, an OTA restart): a server still advertising
 * a session nobody runs, a connection nobody follows, a guest's speed nudge. Cleared once, before
 * anything starts a session: a link that opened the app runs before the root layout's effects.
 */
export function resetListenTogether(): Promise<void> {
  reset ??= clearNativeState().catch(() => {});
  return reset;
}

async function clearNativeState() {
  await disconnectFromHost();
  await stopServer();
  await listenTogether().stopServingFiles();
  await clearFetchedFiles();
  await setSpeed(1);
}

export function updateSessionConfig(config: Partial<SessionConfig>) {
  configureSession(config);
}

/** Starts a session around what's playing */
export async function startHosting() {
  await resetListenTogether();
  await guest.leave();
  await host.startHosting();
}

export const endSession = () => host.endHosting();

/** Joins the session `invite` is for; how it turned out once in, left or ended (not while asking) */
export async function joinSession(invite: SessionInvite): Promise<JoinOutcome> {
  await resetListenTogether();
  await host.endHosting();
  return guest.join({
    host: invite.address,
    port: invite.port,
    token: invite.token,
    hostName: invite.hostName,
  });
}

/** Joins a host found nearby; it asks its host to let this device in */
export async function joinNearby(device: NearbyDevice) {
  await resetListenTogether();
  await host.endHosting();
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
  const others = guest.othersListening() > 0;
  const handOver = await guest.stopFollowing();
  if (!handOver) return;
  const invite = others ? await host.startHosting() : null;
  if (!host.isHosting()) emitSession({ type: 'left' });
  emitSession({ type: 'tookOver', hosting: host.isHosting() });
  await handOver(invite && { port: invite.port, token: invite.token });
}

/** Moves what plays here to an idle device nearby; true once it plays there */
export async function movePlayback(device: NearbyDevice): Promise<boolean> {
  if (host.isHosting() || guest.isGuest()) return false;
  await resetListenTogether();
  return handoff.moveTo(device);
}

export const allowGuest = (peerId: string) => host.allow(peerId);
export const denyGuest = (peerId: string) => host.deny(peerId);
export const acceptRequest = (id: string) => host.acceptRequest(id);
export const dismissRequest = (id: string) => host.dismissRequest(id);
export const requestSong = (song: Song) => guest.requestSong(song);

/** A new invite token: the old QR code, code and links stop working */
export const resetInviteToken = () => host.resetToken();

/**
 * Scans a session's QR code: its invite, `cancelled`, `typeCode` (iOS's "Type a code instead"),
 * `other` for a QR code that isn't one, `cameraDenied` (iOS) or `unavailable` where the device can't
 * scan. `colors` style iOS's card.
 */
export async function scanForInvite(
  colors: ScanColors,
): Promise<SessionInvite | 'cancelled' | 'typeCode' | 'other' | 'cameraDenied' | 'unavailable'> {
  const result = await listenTogether()
    .scanCode(colors)
    .catch(() => 'unavailable' as const);
  if (result === null) return 'cancelled';
  if (result === 'unavailable') return result;
  if (result.kind === 'text') return inviteFromLink(result.text) ?? 'other';
  return result.kind;
}

/** The session's clock (monotonic ms): what positions and clock sync are timed by */
export const sessionNow = (): number =>
  listenTogetherAvailable ? listenTogether().now() : performance.now();

/** A line in the system log, which any build keeps (the sync lab's output) */
export function writeSystemLog(line: string) {
  if (listenTogetherAvailable) listenTogether().log(line);
}

/** This device's address on the local network, for reading a typed join code */
export function ownLanAddress(): Promise<string | null> {
  return listenTogether().lanAddress();
}

/** Looks for TuneHub devices on the Wi-Fi until `stopNearby` */
export async function startNearby() {
  if (browsing) return;
  browsing = true;
  await listenTogether().startBrowsing();
}

export async function stopNearby() {
  if (!browsing) return;
  browsing = false;
  await listenTogether().stopBrowsing();
}

/** Advertises this device as idle so others can find it (not while in a session), or stops; a host keeps its own */
export async function setVisible(visible: boolean) {
  await resetListenTogether();
  if (host.isHosting()) return;
  if (!visible) await stopServer();
  else if (!guest.isGuest()) await advertise('idle', 0);
}
