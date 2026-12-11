import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { downloadedOnly, shuffled } from '@/components/collection/collectionUtils';
import { type AddingState, CollectionView } from '@/components/collection/CollectionView';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState } from '@/components/states/ErrorState';
import { InlineError } from '@/components/states/InlineError';
import { Skeleton, songRowShapes } from '@/components/states/Skeleton';
import { useArtistSongs } from '@/hooks/queries';
import { useOnline } from '@/hooks/useOnline';
import { playSongs } from '@/hooks/usePlayer';
import { colors, screenPadding, spacing } from '@/theme';
import type { Song } from '@/types';

function SongsSkeleton() {
  const { width: window } = useWindowDimensions();
  const width = window - screenPadding * 2;
  return (
    <View style={styles.skeleton}>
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

  return (
    <>
      {title}
      <CollectionView
        songs={songs}
        onPlay={(song) => handlePlay(song)}
        onEndReached={loadMore}
        adding={adding}
        setAdding={setAdding}
        header={
          <View style={styles.actions}>
            <ThemedButton label="Play all" onPress={() => handlePlay()} />
            <ThemedButton
              label="Shuffle"
              onPress={() => {
                const list = playable();
                if (list.length > 0) void playSongs(shuffled(list), 0);
              }}
              variant="tonal"
            />
          </View>
        }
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
    paddingTop: spacing.sm,
    paddingHorizontal: screenPadding,
    backgroundColor: colors.background,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  footer: { alignItems: 'center', paddingVertical: spacing.lg },
  footerError: { marginHorizontal: screenPadding, marginVertical: spacing.md },
});
