import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { Artwork } from '@/components/Artwork';
import ArtworkCard from '@/components/ArtworkCard';
import { CollectionSongRow } from '@/components/collection/CollectionSongRow';
import { downloadedOnly, shuffled } from '@/components/collection/collectionUtils';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { SongActionSheet } from '@/components/SongActionSheet';
import { ErrorState } from '@/components/states/ErrorState';
import { type SkeletonShape, Skeleton, songRowShapes } from '@/components/states/Skeleton';
import { StateGlyph } from '@/components/states/StateGlyph';
import { AtmosphereGlow } from '@/components/ui/AtmosphereGlow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useArtist } from '@/hooks/queries';
import { useArtworkColors } from '@/hooks/useArtworkColors';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { colors, radii, screenPadding, sectionGap, spacing, typography } from '@/theme';
import type { AlbumSummary, Song } from '@/types';

const SCREEN_OPTIONS = { title: '', headerTransparent: true, headerBackTitle: '' };
const AVATAR = 140;
const CARD_WIDTH = 140;
const TOP_SONGS = 3;

function formatFollowers(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

function ArtistSkeleton({ top }: { top: number }) {
  const { width: window } = useWindowDimensions();
  const width = window - screenPadding * 2;
  const shapes: SkeletonShape[] = [
    { x: (width - AVATAR) / 2, y: 0, w: AVATAR, h: AVATAR, r: AVATAR / 2 },
    { x: (width - 200) / 2, y: AVATAR + 20, w: 200, h: 32, r: 8 },
    { x: (width - 150) / 2, y: AVATAR + 62, w: 150, h: 12, r: 4 },
    { x: width / 2 - 112, y: AVATAR + 92, w: 108, h: 52, r: radii.card },
    { x: width / 2 + 4, y: AVATAR + 92, w: 108, h: 52, r: radii.card },
    { x: 0, y: AVATAR + 172, w: 120, h: 20, r: 6 },
    ...songRowShapes(3, width, AVATAR + 204),
  ];
  return (
    <View style={{ paddingTop: top + spacing.lg + spacing.xxs, paddingHorizontal: screenPadding }}>
      <Skeleton
        shapes={shapes}
        width={width}
        height={AVATAR + 204 + 3 * 64}
        label="Loading artist"
      />
    </View>
  );
}

export default function ArtistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top } = useSafeAreaInsets();
  const miniPlayerInset = useMiniPlayerInset();
  const router = useRouter();
  const online = useOnline();
  const currentSongId = useCurrentSongId();

  const artistQuery = useArtist(id);
  const artist = artistQuery.data;
  const palette = useArtworkColors(artist?.artworkUrl);
  const [menuSong, setMenuSong] = useState<Song | null>(null);
  const [addingSong, setAddingSong] = useState<Song | null>(null);
  const [bioExpanded, setBioExpanded] = useState(false);

  if (!artist) {
    return (
      <>
        <Stack.Screen options={SCREEN_OPTIONS} />
        {(artistQuery.isError && !artistQuery.isFetching) || artistQuery.isPaused ? (
          <ErrorState
            title="Couldn't open this artist"
            message="They may have left JioSaavn, or the connection dropped while loading."
            onRetry={() => void artistQuery.refetch()}
            secondary={{ label: 'Go back', onPress: () => router.back(), variant: 'text' }}
          />
        ) : (
          <ArtistSkeleton top={top} />
        )}
      </>
    );
  }

  const topSongs = artist.topSongs.slice(0, TOP_SONGS);
  const hasBio = artist.bio != null && artist.bio.trim().length > 0;
  const sparse = !hasBio && artist.topAlbums.length === 0 && artist.singles.length === 0;
  const playable = (): Song[] => (online ? artist.topSongs : downloadedOnly(artist.topSongs));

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

  const openAlbum = (album: AlbumSummary) => router.push(`/album/${album.id}`);
  const seeAllSongs = () =>
    router.push({ pathname: '/artist/[id]/songs', params: { id, name: artist.name } });

  const albumRow = (title: string, albums: AlbumSummary[]) =>
    albums.length > 0 && (
      <View style={styles.section}>
        <SectionHeader title={title} style={styles.sectionHeader} />
        <FlatList
          data={albums}
          keyExtractor={(album) => album.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardRow}
          renderItem={({ item }) => (
            <ArtworkCard
              imageUrl={item.artworkUrl}
              title={item.title}
              subtitle={item.year != null ? String(item.year) : undefined}
              width={CARD_WIDTH}
              onPress={() => openAlbum(item)}
            />
          )}
        />
      </View>
    );

  return (
    <>
      <Stack.Screen options={SCREEN_OPTIONS} />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        style={styles.container}
        contentContainerStyle={{ paddingBottom: spacing.xxl + miniPlayerInset }}
        showsVerticalScrollIndicator={false}
      >
        <AtmosphereGlow palette={palette} height={560} />
        <View style={[styles.hero, { paddingTop: top + spacing.lg + spacing.xxs }]}>
          <View style={[styles.avatar, { boxShadow: '0 20px 50px rgba(0,0,0,0.4)' }]}>
            <Artwork uri={artist.artworkUrl} size={AVATAR} borderRadius={AVATAR / 2} />
          </View>
          <Text style={styles.name} accessibilityRole="header" numberOfLines={2}>
            {artist.name}
          </Text>
          {artist.followerCount != null && (
            <Text style={styles.followers}>
              {`${formatFollowers(artist.followerCount)} followers on JioSaavn`}
            </Text>
          )}
          {artist.topSongs.length > 0 && (
            <View style={styles.actions}>
              <ThemedButton label="Play" icon="play" onPress={() => handlePlay()} />
              <ThemedButton
                label="Shuffle"
                icon="shuffle"
                onPress={handleShuffle}
                variant="tonal"
              />
            </View>
          )}
        </View>

        {hasBio && (
          <View style={styles.bio}>
            <Text style={styles.bioText} numberOfLines={bioExpanded ? undefined : 3}>
              {artist.bio}
            </Text>
            <ThemedButton
              label={bioExpanded ? 'Show less' : 'Read more'}
              onPress={() => setBioExpanded((v) => !v)}
              variant="text"
              size="compact"
            />
          </View>
        )}

        {topSongs.length > 0 && (
          <View style={styles.section}>
            <SectionHeader
              title="Top songs"
              actionLabel="See all"
              onAction={seeAllSongs}
              style={styles.sectionHeader}
            />
            {topSongs.map((song) => (
              <CollectionSongRow
                key={song.id}
                song={song}
                subtitle={song.albumName ?? undefined}
                isPlaying={currentSongId === song.id}
                onPlay={handlePlay}
                onMenu={setMenuSong}
              />
            ))}
          </View>
        )}

        {albumRow('Albums', artist.topAlbums)}
        {albumRow('Singles', artist.singles)}

        {sparse && (
          <View style={styles.footnote}>
            <StateGlyph variant="flat" width={44} />
            <Text style={styles.footnoteText}>
              {`That's all JioSaavn lists for ${artist.name} so far. No ${artist.topSongs.length > 0 ? 'albums' : 'songs, albums'} or bio yet.`}
            </Text>
          </View>
        )}
      </ScrollView>
      <SongActionSheet
        song={menuSong}
        onClose={() => setMenuSong(null)}
        onAddToPlaylist={() => setAddingSong(menuSong)}
      />
      <AddToPlaylistSheet songs={addingSong && [addingSong]} onClose={() => setAddingSong(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  hero: { alignItems: 'center', paddingHorizontal: screenPadding },
  avatar: { borderRadius: AVATAR / 2 },
  name: {
    ...typography.screenTitle,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  followers: {
    ...typography.metadata,
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.xxs,
  },
  actions: { flexDirection: 'row', gap: spacing.xs + 2, marginTop: spacing.md },
  bio: {
    marginTop: sectionGap,
    marginHorizontal: screenPadding,
    paddingTop: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxs,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    alignItems: 'flex-start',
  },
  bioText: { ...typography.metadata, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  section: { marginTop: sectionGap },
  sectionHeader: { paddingHorizontal: screenPadding },
  cardRow: { paddingHorizontal: screenPadding, gap: spacing.sm },
  footnote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: sectionGap,
    marginHorizontal: screenPadding,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  footnoteText: { ...typography.metadata, flex: 1, color: colors.textSecondary },
});
