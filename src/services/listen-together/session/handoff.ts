import { listenTogether } from '@/modules/listen-together/listenTogether';
import {
  getCurrentSong,
  getPositionSample,
  getUpcomingSongs,
  loadSessionQueue,
  pause,
  play,
} from '@/services/player';
import type { NearbyDevice } from '@/types';
import { sessionConfig } from '../shared/config';
import { encode, parseGuestMessage, parseHostMessage, PROTOCOL_VERSION } from '../shared/protocol';
import { emitSession } from '../shared/sessionEvents';
import { ANSWER_TIMEOUT_MS, connectToHost } from './hostLink';

// Move playback: this device sends what it plays to an idle one, which takes over from the same
// position. The receiver answers once it's loaded; the sender pauses as it sends, so the gap is
// the receiver's load.
const QUEUE_COUNT = 50;

let moving = false;

/** Moves playback to `device`; true once it plays there (otherwise it plays on here) */
export async function moveTo(device: NearbyDevice): Promise<boolean> {
  if (moving) return false;
  moving = true;
  const moved = await send(device.address, device.port).catch(() => false);
  moving = false;
  return moved;
}

async function send(address: string, port: number): Promise<boolean> {
  const current = await getCurrentSong();
  if (!current) return false;
  const [sample, upcoming] = await Promise.all([
    getPositionSample(listenTogether().now),
    getUpcomingSongs(QUEUE_COUNT),
  ]);
  let answered: (moved: boolean) => void = () => {};
  const answer = new Promise<boolean>((resolve) => {
    answered = resolve;
  });
  const link = await connectToHost(address, port, {
    onLine: (line) => {
      if (parseHostMessage(line)?.t === 'handoffDone') answered(true);
    },
    onClosed: () => answered(false),
  });
  if (!link) return false;
  const timeout = setTimeout(() => answered(false), ANSWER_TIMEOUT_MS);
  link.send({
    t: 'handoff',
    v: PROTOCOL_VERSION,
    from: sessionConfig.deviceName,
    songs: [current, ...upcoming.filter((song) => song.id !== current.id)],
    positionMs: sample.positionMs,
    playing: sample.playing,
  });
  if (sample.playing) await pause();
  const moved = await answer;
  clearTimeout(timeout);
  await link.close();
  if (!moved && sample.playing) await play();
  return moved;
}

/** A device moving its playback here (this one is idle) */
export async function receive(peerId: string, line: string) {
  const message = parseGuestMessage(line);
  if (message?.t !== 'handoff' || message.v !== PROTOCOL_VERSION) return;
  await loadSessionQueue(message.songs, message.positionMs / 1000, message.playing);
  listenTogether().send(peerId, encode({ t: 'handoffDone' }));
  emitSession({ type: 'handoff', from: message.from, song: message.songs[0].title });
}
