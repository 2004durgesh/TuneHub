// Song files a Listen Together guest got from its host (the offline party), by song id: its
// queue plays them in place of the stream.
const files = new Map<string, string>();

export function setSessionFile(songId: string, uri: string) {
  files.set(songId, uri);
}

export function forgetSessionFiles() {
  files.clear();
}

export const sessionFileUri = (songId: string): string | null => files.get(songId) ?? null;
