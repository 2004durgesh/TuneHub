import { Stack } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionHeader } from '@/components/collection/CollectionHeader';
import { collectionMeta, downloadedOnly, shuffled } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { EmptyState } from '@/components/states/EmptyState';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useOnline } from '@/hooks/useOnline';
import { playSongs } from '@/hooks/usePlayer';
import type { Song } from '@/types';

const SCREEN_OPTIONS = {
  headerShown: true,
  title: '',
  headerTransparent: true,
  headerBackTitle: '',
};

export default function LikedSongsScreen() {
  const { top } = useSafeAreaInsets();
  const online = useOnline();
  const { likedSongs } = useLikedSongs();
  const [adding, setAdding] = useState<AddingState>(null);

  if (likedSongs.length === 0) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        <EmptyState
          title="No liked songs yet"
          subtitle="Tap ♡ on any song and it lands here."
          invite
        />
      </>
    );
  }

  const playable = (): Song[] => (online ? likedSongs : downloadedOnly(likedSongs));

  const handlePlay = (song?: Song) => {
    const list = playable();
    if (list.length === 0) return;
    const index = song ? list.findIndex((s) => s.id === song.id) : 0;
    void playSongs(list, Math.max(index, 0));
  };

  return (
    <>
      <Stack.Screen options={SCREEN_OPTIONS} />
      <CollectionView
        songs={likedSongs}
        onPlay={(song) => handlePlay(song)}
        adding={adding}
        setAdding={setAdding}
        header={
          <CollectionHeader
            topInset={top}
            artworkUrl={likedSongs[0].artworkUrl}
            title="Liked songs"
            meta={collectionMeta({ songs: likedSongs })}
            songs={likedSongs}
            onAddAll={() => setAdding({ songs: likedSongs, name: 'Liked songs' })}
            onPlay={() => handlePlay()}
            onShuffle={() => {
              const list = playable();
              if (list.length > 0) void playSongs(shuffled(list), 0);
            }}
          />
        }
      />
    </>
  );
}
