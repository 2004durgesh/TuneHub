import { useDownloadStore } from '@/store';
import type { Song } from '@/types';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

type MetaInput = {
  kind?: string;
  year?: number | string | null;
  language?: string | null;
  songs: readonly Song[];
  /** The source's own count when it lists fewer songs than it has. */
  songCount?: number | null;
};

/** "Album · 2013 · Hindi · 12 songs · 51 min" — parts without data drop out. */
export function collectionMeta({ kind, year, language, songs, songCount }: MetaInput): string {
  const parts: string[] = [];
  if (kind) parts.push(kind);
  if (year != null && year !== '') parts.push(String(year));
  if (language) parts.push(language[0].toUpperCase() + language.slice(1));
  const count = Math.max(songCount ?? 0, songs.length);
  if (count > 0) parts.push(plural(count, 'song'));
  const seconds = songs.reduce((sum, s) => sum + (s.duration || 0), 0);
  if (seconds >= 60) {
    const minutes = Math.round(seconds / 60);
    parts.push(
      minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`,
    );
  }
  return parts.join(' · ');
}

/** Fisher–Yates copy. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A plain helper (not a hook), so components can read the store in handlers without React
// Compiler skipping them.
export function downloadedOnly(songs: readonly Song[]): Song[] {
  const downloads = useDownloadStore.getState().downloads;
  return songs.filter((s) => downloads[s.id]?.status === 'completed');
}
