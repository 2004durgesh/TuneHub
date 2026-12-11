import { DownloadStatus } from '@/components/DownloadStatus';
import { SongDuration, SongRow } from '@/components/SongRow';
import { showToast } from '@/components/Toast';
import { downloadSong, useDownload } from '@/hooks/useDownloads';
import { useOnline } from '@/hooks/useOnline';
import type { Song } from '@/types';

type Props = {
  song: Song;
  /** 1-based; set to number the rows (albums). */
  index?: number;
  isPlaying: boolean;
  onPlay: (song: Song) => void;
  onMenu: (song: Song) => void;
};

/**
 * A song row in a collection. Subscribes to its own download record, so a download's progress
 * re-renders that row only.
 */
export function CollectionSongRow({ song, index, isPlaying, onPlay, onMenu }: Props) {
  const download = useDownload(song.id);
  const online = useOnline();
  const playable = online || download?.status === 'completed';

  return (
    <SongRow
      song={song}
      leading={index != null ? 'index' : 'art'}
      index={index}
      isPlaying={isPlaying}
      dimmed={!playable}
      onPress={(s) => (playable ? onPlay(s) : showToast('Not downloaded · connect to play'))}
      onLongPress={onMenu}
      rightElement={
        download ? (
          <DownloadStatus download={download} onRetry={() => downloadSong(download.song)} />
        ) : song.duration > 0 ? (
          <SongDuration seconds={song.duration} />
        ) : undefined
      }
    />
  );
}
