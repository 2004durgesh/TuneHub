import type { ReactElement } from 'react';
import { useState } from 'react';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { LazyList } from '@/components/native/lazy-list/LazyList';
import { SongActionSheet } from '@/components/SongActionSheet';
import { SONG_ROW_HEIGHT } from '@/components/SongRow';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { useCurrentSongId } from '@/hooks/usePlayer';
import { spacing } from '@/theme';
import type { Song } from '@/types';
import { CollectionSongRow } from './CollectionSongRow';

export type AddingState = { songs: readonly Song[]; name?: string } | null;

type Props = {
  songs: Song[];
  header: ReactElement;
  /** Shown after the header when there are no songs. */
  empty?: ReactElement;
  /** After the rows, e.g. a paging spinner or retry. */
  footer?: ReactElement;
  onEndReached?: () => void;
  /** Number the rows instead of repeating the cover (albums). */
  numbered?: boolean;
  /** History can hold the same song twice. */
  keyExtractor?: (song: Song, index: number) => string;
  onPlay: (song: Song, index: number) => void;
  /** Replaces the song menu, e.g. to offer "Remove from playlist" first. */
  onMenu?: (song: Song, openMenu: () => void) => void;
  adding: AddingState;
  setAdding: (adding: AddingState) => void;
};

const songKey = (song: Song) => song.id;

/** A collection's song list with its header, song menu and add-to-playlist sheet. */
export function CollectionView({
  songs,
  header,
  empty,
  footer,
  onEndReached,
  numbered = false,
  keyExtractor = songKey,
  onPlay,
  onMenu,
  adding,
  setAdding,
}: Props) {
  const miniPlayerInset = useMiniPlayerInset();
  const currentSongId = useCurrentSongId();
  const [menuSong, setMenuSong] = useState<Song | null>(null);

  return (
    <>
      <LazyList
        data={songs}
        estimatedItemSize={SONG_ROW_HEIGHT}
        keyExtractor={keyExtractor}
        bottomInset={spacing.xxl + miniPlayerInset}
        header={header}
        footer={songs.length === 0 ? empty : footer}
        onEndReached={onEndReached}
        renderItem={({ item, index }) => (
          <CollectionSongRow
            song={item}
            index={numbered ? index + 1 : undefined}
            isPlaying={currentSongId === item.id}
            onPlay={() => onPlay(item, index)}
            onMenu={(song) => (onMenu ? onMenu(song, () => setMenuSong(song)) : setMenuSong(song))}
          />
        )}
      />
      <SongActionSheet
        song={menuSong}
        onClose={() => setMenuSong(null)}
        onAddToPlaylist={() => menuSong && setAdding({ songs: [menuSong] })}
      />
      <AddToPlaylistSheet
        songs={adding?.songs ?? null}
        suggestedName={adding?.name}
        onClose={() => setAdding(null)}
      />
    </>
  );
}
