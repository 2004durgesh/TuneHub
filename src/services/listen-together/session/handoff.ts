import { listenTogether } from '@/modules/listen-together/listenTogether';
import { getPositionSample, getUpcomingSongs, loadSessionQueue, pause } from '@/services/player';
import type { NearbyDevice, Song } from '@/types';
import { sessionConfig } from '../shared/config';
import { encode, parseGuestMessage, parseHostMessage, PROTOCOL_VERSION } from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';

// Move playback: this device sends what it plays to an idle one, which takes over from the same
// position. The receiver answers once it's loaded; the sender pauses as it sends, so the gap is
// the receiver's load.
const ANSWER_TIMEOUT_MS = 6000;
const QUEUE_COUNT = 50;

let waiting: ((moved: boolean) => void) | null = null;

function native() {
  if (!listenTogether) throw new Error('Listen Together needs a newer app build');
  return listenTogether;
}

export const isMoving = () => waiting !== null;

/** Moves playback to `device`; true once it plays there */
export async function moveTo(device: NearbyDevice, current: Song): Promise<boolean> {
  if (!device.address || !device.port || waiting) return false;
  const [sample, upcoming] = await Promise.all([
    getPositionSample(native().now),
    getUpcomingSongs(QUEUE_COUNT),
  ]);
  try {
    await native().connect(device.address, device.port);
  } catch {
    return false;
  }
  const answer = new Promise<boolean>((resolve) => {
    waiting = resolve;
  });
  const timeout = setTimeout(() => finish(false), ANSWER_TIMEOUT_MS);
  native().sendToHost(
    encode({
      t: 'handoff',
      v: PROTOCOL_VERSION,
      from: sessionConfig.deviceName,
      songs: [current, ...upcoming.filter((song) => song.id !== current.id)],
      positionMs: sample.positionMs,
      playing: sample.playing,
    }),
  );
  if (sample.playing) await pause();
  const moved = await answer;
  clearTimeout(timeout);
  await native().disconnect();
  return moved;
}

function finish(moved: boolean) {
  const resolve = waiting;
  waiting = null;
  resolve?.(moved);
}

/** The receiver's answer (on the sender's connection) */
export function onReply(line: string) {
  if (parseHostMessage(line)?.t === 'handoffDone') finish(true);
}

/** The connection closed before the receiver answered */
export function onDisconnected() {
  finish(false);
}

/** A device moving its playback here (this one is idle) */
export async function receive(peerId: string, line: string) {
  const message = parseGuestMessage(line);
  if (message?.t !== 'handoff' || message.v !== PROTOCOL_VERSION) return;
  await loadSessionQueue(message.songs, 0, message.positionMs / 1000, message.playing);
  native().send(peerId, encode({ t: 'handoffDone' }));
  emitSession({ type: 'handoff', from: message.from, song: message.songs[0].title });
}
