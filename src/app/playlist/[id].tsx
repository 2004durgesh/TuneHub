import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionHeader } from '@/components/collection/CollectionHeader';
import { CollectionSkeleton } from '@/components/collection/CollectionSkeleton';
import { collectionMeta, downloadedOnly, shuffled } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { ErrorState } from '@/components/states/ErrorState';
import { usePlaylist } from '@/hooks/queries';
import { useOnline } from '@/hooks/useOnline';
import { playSongs } from '@/hooks/usePlayer';
import type { Song } from '@/types';

const SCREEN_OPTIONS = { title: '', headerTransparent: true, headerBackTitle: '' };

/** A JioSaavn playlist or chart. */
export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const online = useOnline();

  const playlistQuery = usePlaylist(id);
  const playlist = playlistQuery.data;
  const [adding, setAdding] = useState<AddingState>(null);

  if (!playlist) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        {(playlistQuery.isError && !playlistQuery.isFetching) || playlistQuery.isPaused ? (
          <ErrorState
            title="Couldn't open this playlist"
            message="It may have left JioSaavn, or the connection dropped while loading."
            onRetry={() => void playlistQuery.refetch()}
            secondary={{ label: 'Go back', onPress: () => router.back(), variant: 'text' }}
          />
        ) : (
          <CollectionSkeleton topInset={top} label="Loading playlist" />
        )}
      </>
    );
  }

  const playable = (): Song[] => (online ? playlist.songs : downloadedOnly(playlist.songs));

  const handlePlay = (song?: Song) => {
    const list = playable();
    if (list.length === 0) return;
    const index = song ? list.findIndex((s) => s.id === song.id) : 0;
    void playSongs(list, Math.max(index, 0));
  };

  const handleShuffle = () => {
    const list = playable();
    if (list.length > 0) void playSongs(shuffled(list), 0);
  };

  return (
    <>
      <Stack.Screen options={SCREEN_OPTIONS} />
      <CollectionView
        songs={playlist.songs}
        onPlay={(song) => handlePlay(song)}
        adding={adding}
        setAdding={setAdding}
        header={
          <CollectionHeader
            topInset={top}
            artworkUrl={playlist.artworkUrl}
            title={playlist.title}
            description={playlist.description}
            meta={collectionMeta({
              kind: 'Playlist',
              songs: playlist.songs,
              songCount: playlist.songCount,
            })}
            songs={playlist.songs}
            collection={{
              id: `playlist:${playlist.id}`,
              kind: 'playlist',
              title: playlist.title,
              artworkUrl: playlist.artworkUrl,
            }}
            onAddAll={() => setAdding({ songs: playlist.songs, name: playlist.title })}
            onPlay={() => handlePlay()}
            onShuffle={handleShuffle}
          />
        }
      />
    </>
  );
}
