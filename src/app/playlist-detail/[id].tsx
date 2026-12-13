import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Playlist } from 'react-native-nitro-player';

import { showAlert } from '@/components/native/alert/Alert';
import { CollectionHeader } from '@/components/collection/CollectionHeader';
import { collectionMeta, downloadedOnly } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { PlaylistNameSheet, promptPlaylistName } from '@/components/collection/PlaylistNameSheet';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState } from '@/components/states/ErrorState';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, shuffleSongs } from '@/hooks/usePlayer';
import {
  deletePlaylist,
  getPlaylist,
  removeSongFromPlaylist,
  renamePlaylist,
} from '@/services/player/playerQueue';
import { trackToSong } from '@/services/player/trackAdapter';
import type { Song } from '@/types';

const SCREEN_OPTIONS = { title: '', headerTransparent: true, headerBackTitle: '' };

/** One of your playlists (saved on this device). */
export default function PlaylistDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const online = useOnline();

  // A synchronous native read, so it happens during render instead of in an effect.
  const [loaded, setLoaded] = useState<{ id: string; playlist: Playlist | null }>(() => ({
    id,
    playlist: getPlaylist(id),
  }));
  if (loaded.id !== id) setLoaded({ id, playlist: getPlaylist(id) });
  const playlist = loaded.playlist;
  const load = () => setLoaded({ id, playlist: getPlaylist(id) });

  const [adding, setAdding] = useState<AddingState>(null);
  const [renaming, setRenaming] = useState(false);

  if (!playlist) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        <ErrorState
          title="This playlist is gone"
          message="It was deleted on this device."
          secondary={{ label: 'Go back', onPress: () => router.back(), variant: 'text' }}
        />
      </>
    );
  }

  const songs: Song[] = playlist.tracks.map(trackToSong);
  const artworkUrl = playlist.artwork ?? songs[0]?.artworkUrl ?? '';

  const rename = (name: string) => void renamePlaylist(id, name).then(load);

  const handleOptions = () => {
    showAlert(playlist.name, undefined, [
      {
        text: 'Rename',
        onPress: () => {
          if (!promptPlaylistName('Rename playlist', playlist.name, rename)) setRenaming(true);
        },
      },
      {
        text: 'Delete playlist',
        style: 'destructive',
        onPress: () =>
          showAlert('Delete Playlist', `Delete "${playlist.name}"? This cannot be undone.`, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => void deletePlaylist(id).then(() => router.back()),
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // The row menu offers removing it from this playlist first, then the usual song menu.
  const handleMenu = (song: Song, openMenu: () => void) => {
    showAlert(song.title, undefined, [
      {
        text: 'Remove from playlist',
        style: 'destructive',
        onPress: () => void removeSongFromPlaylist(id, song.id).then(load),
      },
      { text: 'More options', onPress: openMenu },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const playable = (): Song[] => (online ? songs : downloadedOnly(songs));

  const handlePlay = (song?: Song) => {
    const list = playable();
    if (list.length === 0) return;
    const index = song ? list.findIndex((s) => s.id === song.id) : 0;
    void playSongs(list, Math.max(index, 0));
  };

  const screenOptions = {
    ...SCREEN_OPTIONS,
    headerRight: () => (
      <ThemedIconButton icon="more" label="Playlist options" onPress={handleOptions} size={44} />
    ),
  };

  return (
    <>
      <Stack.Screen options={screenOptions} />
      {songs.length === 0 ? (
        <EmptyState title="This playlist is empty" subtitle="Add songs from any song's ⋮ menu." />
      ) : (
        <CollectionView
          songs={songs}
          onPlay={(song) => handlePlay(song)}
          onMenu={handleMenu}
          adding={adding}
          setAdding={setAdding}
          header={
            <CollectionHeader
              topInset={top}
              artworkUrl={artworkUrl}
              title={playlist.name}
              meta={collectionMeta({ kind: 'Your playlist', songs })}
              songs={songs}
              collection={{
                id: `library:${playlist.id}`,
                kind: 'playlist',
                title: playlist.name,
                artworkUrl,
              }}
              onPlay={() => handlePlay()}
              onShuffle={() => {
                const list = playable();
                if (list.length > 0) void shuffleSongs(list);
              }}
            />
          }
        />
      )}
      <PlaylistNameSheet
        visible={renaming}
        title="Rename playlist"
        initialName={playlist.name}
        confirmLabel="Rename"
        onConfirm={rename}
        onClose={() => setRenaming(false)}
      />
    </>
  );
}
