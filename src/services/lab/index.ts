import {
  endSession,
  joinSession,
  leaveSession,
  playHereInstead,
  requestSong,
  sessionNow,
  startHosting,
  subscribeSession,
  writeSystemLog,
} from '@/services/listen-together';
import {
  getPositionSample,
  next,
  pause,
  play,
  playNow,
  previous,
  seek,
  setSpeed,
  setVolume,
} from '@/services/player';
import { getHistory } from '@/services/storage/history';
import type { SessionEvent, Song } from '@/types';

/**
 * The sync lab: `tunehub://lab?do=…` deep links drive the app and `[lab]` log
 * lines report what it plays, so the same test runs on dev and release builds. On in dev builds;
 * in release only when built with EXPO_PUBLIC_SYNC_LAB=1.
 */
export const LAB_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_SYNC_LAB === '1';

// Natively, so the collector sees the same lines from dev and release builds alike
export function labLog(line: string) {
  writeSystemLog(`[lab] ${line}`);
}

const round = (value: number) => Math.round(value * 10) / 10;

// A click every second, 20 minutes: the driver puts it in the host's downloads as this id
const CLICKS: Song = {
  id: 'synctest2',
  title: 'Sync test clicks',
  artistName: 'TuneHub lab',
  artistId: '',
  albumName: null,
  albumId: null,
  artworkUrl: '',
  artworkSmall: '',
  duration: 1200,
  streamUrl: 'https://invalid.example/synctest2.m4a',
  hasLyrics: false,
  lyricsId: null,
  language: '',
  year: null,
};

let probe: ReturnType<typeof setInterval> | null = null;
let stopEvents: (() => void) | null = null;

/** Logs `s <at> <position> <song> <state> <span>` every `ms` and every session event */
function startProbe(ms: number) {
  stopProbe();
  probe = setInterval(() => {
    const before = sessionNow();
    void getPositionSample(sessionNow).then((sample) => {
      const state = sample.playing ? 'p' : sample.buffering ? 'b' : 'x';
      labLog(
        `s ${round(sample.atMs)} ${round(sample.positionMs)} ${sample.songId ?? '-'} ${state} ${round(sessionNow() - before)}`,
      );
    });
  }, ms);
  stopEvents = subscribeSession((event) => labLog(`e ${round(sessionNow())} ${describe(event)}`));
}

function stopProbe() {
  if (probe) clearInterval(probe);
  probe = null;
  stopEvents?.();
  stopEvents = null;
}

function describe(event: SessionEvent): string {
  switch (event.type) {
    case 'sync':
      return `sync ${event.driftMs === null ? '-' : round(event.driftMs)}`;
    case 'ended':
      return `ended ${event.reason}`;
    case 'fetching':
      return `fetching ${event.song ? Math.round(event.fraction * 100) : '-'}`;
    case 'peer':
      return `peer ${event.peer.status} ${event.peer.driftMs === null ? '-' : round(event.peer.driftMs)}`;
    case 'listeners':
      return `listeners ${event.count}`;
    case 'hosting':
      return event.invite
        ? `invite ${event.invite.address} ${event.invite.port} ${event.invite.token}`
        : 'invite -';
    default:
      return event.type;
  }
}

function pickSong(which: string | undefined): Song[] {
  if (which === 'clicks') return [CLICKS];
  const history = getHistory().filter((song) => song.id !== CLICKS.id);
  const start = Number(which?.replace('history:', '') ?? 0) || 0;
  return history.slice(start, start + 10);
}

/** One lab command (deep link query); settings commands are the route's */
export async function runLabCommand(command: string, params: Record<string, string>) {
  const at = sessionNow();
  labLog(`c ${round(at)} ${command}`);
  switch (command) {
    case 'probe':
      if (Number(params.ms) > 0) startProbe(Number(params.ms));
      else stopProbe();
      break;
    case 'host': {
      const songs = pickSong(params.song);
      await playNow(songs);
      if (params.at) await seek(Number(params.at));
      await startHosting(songs[0] ?? null);
      break;
    }
    case 'join':
      await joinSession({
        address: params.h,
        port: Number(params.p),
        token: params.t,
        hostName: params.n ?? 'host',
      });
      break;
    case 'leave':
      await leaveSession();
      break;
    case 'end':
      await endSession();
      break;
    case 'play':
      await play();
      break;
    case 'pause':
      await pause();
      break;
    case 'seek':
      await seek(Number(params.s));
      break;
    case 'next':
      await next();
      break;
    case 'prev':
      await previous();
      break;
    case 'playhere':
      await playHereInstead();
      break;
    case 'request': {
      const [song] = pickSong(params.song);
      if (song) await requestSong(song);
      break;
    }
    case 'volume':
      await setVolume(Number(params.v));
      break;
    case 'speed':
      await setSpeed(Number(params.v));
      break;
    default:
      labLog(`unknown ${command}`);
      return;
  }
  labLog(`d ${round(sessionNow())} ${command} ${round(sessionNow() - at)}`);
}
