import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionHeader } from '@/components/collection/CollectionHeader';
import { CollectionSkeleton } from '@/components/collection/CollectionSkeleton';
import { collectionMeta, downloadedOnly, shuffled } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { ErrorState } from '@/components/states/ErrorState';
import { useAlbum } from '@/hooks/queries';
import { useOnline } from '@/hooks/useOnline';
import { playSongs } from '@/hooks/usePlayer';
import type { Song } from '@/types';

const SCREEN_OPTIONS = { title: '', headerTransparent: true, headerBackTitle: '' };

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const online = useOnline();

  const albumQuery = useAlbum(id);
  const album = albumQuery.data;
  const [adding, setAdding] = useState<AddingState>(null);

  if (!album) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        {(albumQuery.isError && !albumQuery.isFetching) || albumQuery.isPaused ? (
          <ErrorState
            title="Couldn't open this album"
            message="It may have left JioSaavn, or the connection dropped while loading."
            onRetry={() => void albumQuery.refetch()}
            secondary={{ label: 'Go back', onPress: () => router.back(), variant: 'text' }}
          />
        ) : (
          <CollectionSkeleton topInset={top} label="Loading album" leading="index" />
        )}
      </>
    );
  }

  // Offline, only downloaded songs can play.
  const playable = (): Song[] => (online ? album.songs : downloadedOnly(album.songs));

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
        songs={album.songs}
        numbered
        onPlay={(song) => handlePlay(song)}
        adding={adding}
        setAdding={setAdding}
        header={
          <CollectionHeader
            topInset={top}
            artworkUrl={album.artworkUrl}
            title={album.title}
            subtitle={album.artistName}
            onSubtitlePress={
              album.artistId ? () => router.push(`/artist/${album.artistId}`) : undefined
            }
            meta={collectionMeta({
              kind: 'Album',
              year: album.year,
              language: album.language,
              songs: album.songs,
              songCount: album.songCount,
            })}
            songs={album.songs}
            collection={{
              id: `album:${album.id}`,
              kind: 'album',
              title: album.title,
              artworkUrl: album.artworkUrl,
            }}
            onAddAll={() => setAdding({ songs: album.songs, name: album.title })}
            onPlay={() => handlePlay()}
            onShuffle={handleShuffle}
          />
        }
      />
    </>
  );
}
