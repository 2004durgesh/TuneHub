import { Stack } from 'expo-router';
import { useState } from 'react';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { showAlert } from '@/components/native/alert/Alert';
import { CollectionHeader } from '@/components/collection/CollectionHeader';
import { collectionMeta, downloadedOnly } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { EmptyState } from '@/components/states/EmptyState';
import { useHistory } from '@/hooks/useHistory';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, shuffleSongs } from '@/hooks/usePlayer';
import type { Song } from '@/types';

const SCREEN_OPTIONS = {
  headerShown: true,
  title: '',
  headerTransparent: true,
  headerBackTitle: '',
};

// History can hold the same song more than once.
const historyKey = (song: Song, index: number) => `${song.id}-${index}`;

export default function HistoryScreen() {
  const { top } = useSafeAreaInsets();
  const online = useOnline();
  const { history, clearHistory } = useHistory();
  const [adding, setAdding] = useState<AddingState>(null);

  if (history.length === 0) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        <EmptyState title="Nothing played yet" subtitle="Songs you play show up here." />
      </>
    );
  }

  const handleClear = () => {
    showAlert('Clear History', 'Remove all recently played songs?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearHistory },
    ]);
  };

  // Queue the whole history so next/previous move through it (a one-song queue just stops).
  const playable = (): Song[] => (online ? history : downloadedOnly(history));

  const handlePlay = (song?: Song, at?: number) => {
    const list = playable();
    if (list.length === 0) return;
    const index = song ? (online ? (at ?? 0) : list.findIndex((s) => s.id === song.id)) : 0;
    void playSongs(list, Math.max(index, 0));
  };

  return (
    <>
      <Stack.Screen
        options={{
          ...SCREEN_OPTIONS,
          headerRight: () => (
            <ThemedIconButton icon="trash" label="Clear history" onPress={handleClear} size={44} />
          ),
        }}
      />
      <CollectionView
        songs={history}
        keyExtractor={historyKey}
        onPlay={(song, index) => handlePlay(song, index)}
        adding={adding}
        setAdding={setAdding}
        header={
          <CollectionHeader
            topInset={top}
            artworkUrl={history[0].artworkUrl}
            title="Recently played"
            meta={collectionMeta({ songs: history })}
            songs={history}
            onAddAll={() => setAdding({ songs: history, name: 'Recently played' })}
            onPlay={() => handlePlay()}
            onShuffle={() => {
              const list = playable();
              if (list.length > 0) void shuffleSongs(list);
            }}
          />
        }
      />
    </>
  );
}
