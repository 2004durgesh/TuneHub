import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { downloadedOnly } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { useHeaderIcon } from '@/components/native/icon/useHeaderIcon';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { EmptyState } from '@/components/states/EmptyState';
import { useHeaderInset } from '@/components/navigation/headers';
import { ErrorState } from '@/components/states/ErrorState';
import { InlineError } from '@/components/states/InlineError';
import { Skeleton, songRowShapes } from '@/components/states/Skeleton';
import { useArtistSongs } from '@/hooks/queries';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, shuffleSongs } from '@/hooks/usePlayer';
import { usePlayerStore } from '@/store';
import { colors, screenPadding, spacing } from '@/theme';
import type { Song } from '@/types';

function SongsSkeleton() {
  const { width: window } = useWindowDimensions();
  const headerInset = useHeaderInset();
  const width = window - screenPadding * 2;
  return (
    <View style={[styles.skeleton, { paddingTop: spacing.sm + headerInset }]}>
      <Skeleton
        shapes={songRowShapes(8, width)}
        width={width}
        height={8 * 64}
        label="Loading songs"
      />
    </View>
  );
}

/** Every song by an artist, most popular first, loaded page by page as you scroll. */
export default function ArtistSongsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const router = useRouter();
  const headerInset = useHeaderInset();
  const playIcon = useHeaderIcon('play');
  const shuffleIcon = useHeaderIcon('shuffle');
  // Shows the shuffle mode, as the player's own shuffle button does
  const shuffleOn = usePlayerStore((s) => s.shuffle);
  const online = useOnline();

  const {
    data: songs,
    isError,
    isFetching,
    isPaused,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useArtistSongs(id);
  const [adding, setAdding] = useState<AddingState>(null);

  // A failed page waits for Retry instead of retrying on every scroll to the end.
  const loadMore = () => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  };

  const title = <Stack.Screen options={{ title: name || 'Songs' }} />;

  if (!songs?.length) {
    return (
      <>
        {title}
        {songs ? (
          <EmptyState
            title="No songs yet"
            subtitle="JioSaavn doesn't list any songs for this artist yet."
          />
        ) : (isError && !isFetching) || isPaused ? (
          <ErrorState
            title="Couldn't load these songs"
            message="The connection dropped while loading."
            onRetry={() => void refetch()}
            secondary={{ label: 'Go back', onPress: () => router.back(), variant: 'text' }}
          />
        ) : (
          <SongsSkeleton />
        )}
      </>
    );
  }

  const playable = (): Song[] => (online ? songs : downloadedOnly(songs));
  const handlePlay = (song?: Song) => {
    const list = playable();
    if (list.length === 0) return;
    const index = song ? list.findIndex((s) => s.id === song.id) : 0;
    void playSongs(list, Math.max(index, 0));
  };
  const handleShuffle = () => {
    const list = playable();
    if (list.length > 0) void shuffleSongs(list);
  };

  return (
    <>
      {title}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={shuffleIcon}
          selected={shuffleOn}
          tintColor={shuffleOn ? colors.accent : undefined}
          onPress={handleShuffle}
        >
          {shuffleOn ? 'Shuffle, on' : 'Shuffle'}
        </Stack.Toolbar.Button>
        <Stack.Toolbar.Button icon={playIcon} variant="prominent" onPress={() => handlePlay()}>
          Play all
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <CollectionView
        songs={songs}
        onPlay={(song) => handlePlay(song)}
        onEndReached={loadMore}
        adding={adding}
        setAdding={setAdding}
        header={<View style={{ height: spacing.sm + headerInset }} />}
        footer={
          isFetchingNextPage ? (
            <View style={styles.footer}>
              <BusyIndicator accessibilityLabel="Loading more songs" />
            </View>
          ) : isFetchNextPageError ? (
            <InlineError
              title="More songs didn't load"
              onRetry={() => void fetchNextPage()}
              style={styles.footerError}
            />
          ) : undefined
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    paddingHorizontal: screenPadding,
    backgroundColor: colors.background,
  },
  footer: { alignItems: 'center', paddingVertical: spacing.lg },
  footerError: { marginHorizontal: screenPadding, marginVertical: spacing.md },
});
