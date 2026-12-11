import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Artwork } from '@/components/Artwork';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { Skeleton, songRowShapes } from '@/components/states/Skeleton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { homeQueries } from '@/hooks/queries';
import { colors, fonts, radii, screenPadding, spacing, typography } from '@/theme';
import type { ArtistSummary, DiscoveryItem, Song } from '@/types';

const EMPTY_CHARTS: DiscoveryItem[] = [];
const TILE_GAP = spacing.sm - 2;

/** Charts from Home's cache: never fetches on its own (no extra request from Search). */
export function useCachedCharts(): DiscoveryItem[] {
  return useQuery({ ...homeQueries.charts, enabled: false }).data ?? EMPTY_CHARTS;
}

// ── Recent searches ─────────────────────────────────────────────────────────

type RecentSearchesProps = {
  history: string[];
  onSelect: (query: string) => void;
  onRemove: (query: string) => void;
  onClear: () => void;
};

export function RecentSearches({ history, onSelect, onRemove, onClear }: RecentSearchesProps) {
  if (history.length === 0) return null;
  return (
    <View>
      <SectionHeader
        title="Recent searches"
        actionLabel="Clear all"
        onAction={onClear}
        style={styles.padded}
      />
      {history.map((query) => (
        <View key={query} style={styles.recentItem}>
          <Pressable
            style={({ pressed }) => [styles.recentRow, pressed && styles.pressed]}
            onPress={() => onSelect(query)}
            accessibilityRole="button"
            accessibilityLabel={`Search ${query}`}
          >
            <AppIcon name="history" size={20} color={colors.textTertiary} />
            <Text style={styles.recentText} numberOfLines={1}>
              {query}
            </Text>
          </Pressable>
          <ThemedIconButton
            icon="close"
            label={`Remove ${query}`}
            onPress={() => onRemove(query)}
            size={44}
            iconSize={16}
            color={colors.textTertiary}
          />
        </View>
      ))}
    </View>
  );
}

// ── Trending charts (2 × 2) ─────────────────────────────────────────────────

export function TrendingCharts({
  charts,
  onPress,
}: {
  charts: DiscoveryItem[];
  onPress: (item: DiscoveryItem) => void;
}) {
  const { width } = useWindowDimensions();
  if (charts.length === 0) return null;
  const tileWidth = (width - screenPadding * 2 - TILE_GAP) / 2;
  return (
    <View style={styles.trending}>
      <SectionHeader title="Trending charts" />
      <View style={styles.tiles}>
        {charts.slice(0, 4).map((chart) => (
          <Pressable
            key={chart.id}
            style={({ pressed }) => [
              styles.chartTile,
              { width: tileWidth },
              pressed && styles.pressed,
            ]}
            onPress={() => onPress(chart)}
            accessibilityRole="button"
            accessibilityLabel={chart.title}
          >
            <Image
              source={{ uri: chart.artworkUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <View style={styles.tileScrim} />
            <Text style={styles.chartTitle} numberOfLines={2}>
              {chart.title}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ── Top result ──────────────────────────────────────────────────────────────

export type TopResult = { kind: 'artist'; artist: ArtistSummary } | { kind: 'song'; song: Song };

/** The first artist whose name matches the query, else the first song. */
export function pickTopResult(
  query: string,
  artists: ArtistSummary[],
  songs: Song[],
): TopResult | null {
  const q = query.trim().toLowerCase();
  const artist = artists.find((a) => a.name.toLowerCase().includes(q));
  if (artist) return { kind: 'artist', artist };
  if (songs[0]) return { kind: 'song', song: songs[0] };
  return null;
}

type TopResultCardProps = {
  result: TopResult;
  onOpen: () => void;
  onPlay: () => void;
};

export function TopResultCard({ result, onOpen, onPlay }: TopResultCardProps) {
  const artist = result.kind === 'artist';
  const title = artist ? result.artist.name : result.song.title;
  const artwork = artist ? result.artist.artworkUrl : result.song.artworkUrl;
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.topCard, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Top result, ${title}`}
    >
      <Artwork uri={artwork} size={80} borderRadius={artist ? 40 : radii.md} />
      <View style={styles.topText}>
        <Text style={styles.topEyebrow}>
          {artist ? 'TOP RESULT · ARTIST' : 'TOP RESULT · SONG'}
        </Text>
        <Text style={styles.topTitle} numberOfLines={2}>
          {title}
        </Text>
        {!artist && (
          <Text style={styles.topSub} numberOfLines={1}>
            {result.song.artistName}
          </Text>
        )}
      </View>
      <ThemedIconButton
        icon="play"
        label={`Play ${title}`}
        variant="accent"
        size={52}
        onPress={onPlay}
      />
    </Pressable>
  );
}

// ── Searching ───────────────────────────────────────────────────────────────

export function SearchSkeleton() {
  const { width: screen } = useWindowDimensions();
  const width = screen - screenPadding * 2;
  const shapes = [
    { x: 0, y: 0, w: width, h: 112, r: radii.xl },
    { x: 0, y: 136, w: 80, h: 20, r: 6 },
    ...songRowShapes(4, width, 168),
  ];
  return (
    <Skeleton
      shapes={shapes}
      width={width}
      height={168 + 4 * 64}
      label="Searching"
      style={styles.padded}
    />
  );
}

// ── No results: recent searches to pick up ──────────────────────────────────

export function RecentChips({
  history,
  onSelect,
}: {
  history: string[];
  onSelect: (query: string) => void;
}) {
  if (history.length === 0) return null;
  return (
    <View style={styles.chipsBlock}>
      <Text style={styles.overline}>OR PICK UP A RECENT SEARCH</Text>
      <View style={styles.chips}>
        {history.slice(0, 6).map((query) => (
          <ThemedButton
            key={query}
            label={query}
            onPress={() => onSelect(query)}
            variant="tonal"
            size="compact"
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: { marginHorizontal: screenPadding },
  pressed: { opacity: 0.8 },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.xxs,
  },
  recentRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 52,
    paddingLeft: screenPadding,
  },
  recentText: { ...typography.body, color: colors.text, flex: 1 },
  trending: { gap: spacing.sm, paddingHorizontal: screenPadding },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  chartTile: {
    height: 88,
    padding: spacing.sm,
    borderRadius: radii.card,
    overflow: 'hidden',
    justifyContent: 'flex-start',
    backgroundColor: colors.surfaceElevated,
  },
  tileScrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  chartTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 18,
    lineHeight: 20,
    letterSpacing: -0.4,
    color: colors.text,
  },
  topCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 112,
    marginHorizontal: screenPadding,
    paddingHorizontal: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceElevated,
  },
  topText: { flex: 1, gap: spacing.xxs },
  topEyebrow: { ...typography.overline, color: colors.textSecondary },
  topTitle: { ...typography.sectionHeader, fontSize: 24, lineHeight: 28, color: colors.text },
  topSub: { ...typography.metadata, color: colors.textSecondary },
  chipsBlock: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  overline: { ...typography.overline, color: colors.textTertiary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs },
});
