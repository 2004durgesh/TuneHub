import { listenTogether } from '@/modules/listen-together/listenTogether';
import {
  pause,
  play,
  seek,
  setSpeed,
  speedChangeSlips,
  type PositionSample,
} from '@/services/player';

// Further off than this, a seek; past NUDGE_MS, a slight speed change (1% per 10 ms, so it's caught
// up by the next pass) until SETTLED_MS. Measured against the Mac's clock on simulators, the old
// 30 / 15 ms band left guests parked anywhere within ±30 ms; samples are good to a few ms now.
const SEEK_MS = 250;
const NUDGE_MS = 6;
const SETTLED_MS = 2;
// Where a speed change costs time (iOS), nudging never got closer than ~30 ms: past this, two passes
// in a row, it seeks instead. Real clocks drift a few ms a minute, so that's minutes apart.
const SLIP_SEEK_MS = 15;
// Right after a correction the lead has just been learned from where it landed: up to REFINES more
// seeks close the rest (each a seek's micro-gap, but only then). Not under REFINE_MS: a streamed
// song's seeks scatter about that much, so another seek there is as likely to land further off.
const REFINE_MS = 8;
const REFINES = 3;
// The first miss is mostly this player's real seek delay: learnt whole. Later ones on a streamed song
// scatter ±50 ms, so only part of each is learnt, which averages that out.
const LEAD_GAIN = 0.6;
// A seek takes a moment to land: a pass before then (a state message can start one 90 ms later) read
// a half-done seek and taught the lead a wrong value
const SEEK_SETTLE_MS = 500;
// At most 3% faster or slower: inaudible with pitch kept, 30 ms caught up per second.
const MAX_NUDGE = 0.03;
const MAX_SEEK_LEAD_MS = 1500;
// A player can land ahead of where it was asked to: the lead may go that far the other way
const MIN_SEEK_LEAD_MS = -200;

/** Where the host's playback is (ms, this device's offset included) at a time on this device's clock */
export type HostTarget = (atMs: number) => number;

let speed = 1;
// How far ahead to seek so playback lands on the host's position once the seek has taken effect
let seekLeadMs = 0;
let leadLearnt = false;
let seeked = false;
let seekedAt = 0;
// The last pass found it this far off, where a speed change costs time (two in a row to seek)
let offBy = 0;
let refinesLeft = 0;

export function resetSync() {
  seekLeadMs = 0;
  leadLearnt = false;
  seeked = false;
  offBy = 0;
  refinesLeft = 0;
}

/** The seek (seconds) that lands on `target` once it has taken effect */
export function aimAt(target: HostTarget): number {
  return Math.max(target(listenTogether().now()) + seekLeadMs, 0) / 1000;
}

/** Playback just moved (a seek, a reload): the next pass waits for it to land, then learns from where it did */
export function noteSeek() {
  seeked = true;
  seekedAt = listenTogether().now();
}

/** Playback was just placed at `aimAt`: as `noteSeek`, and a few finer seeks may follow */
export function noteCorrection() {
  noteSeek();
  refinesLeft = REFINES;
}

export async function setPlaybackSpeed(next: number) {
  if (Math.abs(next - speed) < 0.001) return;
  speed = next;
  await setSpeed(next);
}

/** One pass while the host is paused: held at its position (`positionMs`). 0 when it's there, null as it seeks there */
export async function holdPaused(
  sample: PositionSample,
  positionMs: number,
): Promise<number | null> {
  await setPlaybackSpeed(1);
  if (sample.playing || sample.buffering) await pause();
  if (Math.abs(sample.positionMs - positionMs) <= SEEK_MS) return 0;
  await seek(positionMs / 1000);
  return null;
}

/**
 * One pass while the host plays: learns the seek lead from the last seek, then seeks, nudges the speed
 * or holds. How far off it was (+ ahead); null while a seek lands.
 */
export async function correct(sample: PositionSample, target: HostTarget): Promise<number | null> {
  if (seeked && sample.atMs - seekedAt < SEEK_SETTLE_MS) return null;
  const drift = sample.positionMs - target(sample.atMs);
  const justSeeked = seeked;
  if (seeked) {
    // The seek before this one landed `drift` off: aim that much further next time
    seeked = false;
    seekLeadMs = Math.min(
      Math.max(seekLeadMs - drift * (leadLearnt ? LEAD_GAIN : 1), MIN_SEEK_LEAD_MS),
      MAX_SEEK_LEAD_MS,
    );
    leadLearnt = true;
  }
  if (!sample.playing || Math.abs(drift) > SEEK_MS) {
    await setPlaybackSpeed(1);
    await seekTo(target);
    refinesLeft = REFINES;
    if (!sample.playing) await play();
    return drift;
  }
  if (speedChangeSlips) {
    if (justSeeked && refinesLeft > 0 && Math.abs(drift) > REFINE_MS) {
      refinesLeft -= 1;
      await seekTo(target);
      return drift;
    }
    refinesLeft = 0;
    const off = Math.abs(drift) > SLIP_SEEK_MS ? Math.sign(drift) : 0;
    if (off !== 0 && off === offBy) {
      offBy = 0;
      refinesLeft = REFINES;
      await seekTo(target);
      return drift;
    }
    offBy = off;
    return drift;
  }
  // Starts past NUDGE_MS, then keeps on until SETTLED_MS, so it doesn't stop short of in sync
  const nudging = speed !== 1;
  if (Math.abs(drift) > NUDGE_MS || (nudging && Math.abs(drift) > SETTLED_MS)) {
    await setPlaybackSpeed(1 - Math.min(Math.max(drift / 1000, -MAX_NUDGE), MAX_NUDGE));
    return drift;
  }
  if (nudging) await setPlaybackSpeed(1);
  return drift;
}

async function seekTo(target: HostTarget) {
  await seek(aimAt(target));
  noteSeek();
}
