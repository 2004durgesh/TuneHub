// Song files a Listen Together guest got from its host (the offline party), by song id: its
// queue plays them in place of the stream.
const files = new Map<string, string>();

export function setSessionFile(songId: string, uri: string) {
  files.set(songId, uri);
}

/** Forgets every file but those of `songIds`, as their files are deleted */
export function keepSessionFiles(songIds: string[]) {
  const keep = new Set(songIds);
  files.forEach((_, songId) => {
    if (!keep.has(songId)) files.delete(songId);
  });
}

export const sessionFileUri = (songId: string): string | null => files.get(songId) ?? null;
