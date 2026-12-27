import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import ArtworkCard from '@/components/ArtworkCard';
import { Artwork } from '@/components/Artwork';
import { DownloadedBadge } from '@/components/DownloadStatus';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { InlineError } from '@/components/states/InlineError';
import { Skeleton, cardRowShapes, type SkeletonShape } from '@/components/states/Skeleton';
import { EqBars } from '@/components/ui/EqBars';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { HomeSection } from '@/hooks/useHomeData';
import { usePlayerStore } from '@/store';
import { colors, radii, screenPadding, sectionGap, spacing, typography } from '@/theme';
import type { ArtistSummary, DiscoveryItem, Song } from '@/types';

const TILE_HEIGHT = 56;
const TILE_GAP = spacing.xs;

// ── Header ──────────────────────────────────────────────────────────────────

function greeting(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeHeader() {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={styles.wordmark}>tunehub</Text>
        <Text style={styles.greeting} accessibilityRole="header">
          {greeting(new Date().getHours())}
        </Text>
      </View>
      <ThemedIconButton
        icon="settings"
        label="Settings"
        variant="tonal"
        size={48}
        onPress={() => router.push('/settings')}
      />
    </View>
  );
}

export function SearchEntry() {
  const router = useRouter();
  return (
    <Pressable
      style={({ pressed }) => [styles.searchEntry, pressed && styles.pressed]}
      // A new value each tap: the Search tab focuses its field for it, keyboard up
      onPress={() => router.push({ pathname: '/search', params: { focus: String(Date.now()) } })}
      accessibilityRole="search"
      accessibilityLabel="Search songs, artists, albums"
    >
      <AppIcon name="search" size={20} color={colors.textSecondary} />
      <Text style={styles.searchPlaceholder}>Songs, artists, albums…</Text>
    </Pressable>
  );
}

// ── Recently played tiles ───────────────────────────────────────────────────

// Its own component so only the current tile follows play / pause.
function CurrentBars() {
  const playing = usePlayerStore((s) => s.playbackState === 'playing');
  return <EqBars playing={playing} />;
}

type RecentTilesProps = {
  songs: Song[];
  currentSongId: string | undefined;
  offline: boolean;
  isDownloaded: (id: string) => boolean;
  onPress: (song: Song) => void;
  onLongPress: (song: Song) => void;
  onSeeAll: () => void;
};

export function RecentTiles({
  songs,
  currentSongId,
  offline,
  isDownloaded,
  onPress,
  onLongPress,
  onSeeAll,
}: RecentTilesProps) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - screenPadding * 2 - TILE_GAP) / 2;

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Recently played"
        actionLabel="See all"
        onAction={onSeeAll}
        style={styles.padded}
      />
      <View style={[styles.tiles, styles.padded]}>
        {songs.slice(0, 6).map((song) => {
          const downloaded = isDownloaded(song.id);
          const current = song.id === currentSongId;
          return (
            <Pressable
              key={song.id}
              style={({ pressed }) => [
                styles.tile,
                { width: tileWidth },
                offline && !downloaded && styles.dimmed,
                pressed && styles.pressed,
              ]}
              onPress={() => onPress(song)}
              onLongPress={() => onLongPress(song)}
              accessibilityRole="button"
              accessibilityLabel={`${song.title}, ${song.artistName}`}
              accessibilityState={{ selected: current, disabled: offline && !downloaded }}
            >
              <Artwork uri={song.artworkSmall} size={TILE_HEIGHT} borderRadius={0} />
              <Text style={styles.tileTitle} numberOfLines={1}>
                {song.title}
              </Text>
              {current && <CurrentBars />}
              {offline && downloaded && <DownloadedBadge />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ── First run: today's top chart ────────────────────────────────────────────

export function HeroChart({ chart, onOpen }: { chart: DiscoveryItem; onOpen: () => void }) {
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Top chart, ${chart.title}`}
    >
      <Image
        source={{ uri: chart.artworkUrl }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={200}
      />
      <View style={styles.heroScrim} />
      <Text style={styles.heroEyebrow}>START HERE · TOP CHART</Text>
      <Text style={styles.heroTitle} numberOfLines={2}>
        {chart.title}
      </Text>
      <View style={styles.heroFoot}>
        <Text style={styles.heroBody}>
          {"What everyone's playing right now. Home fills in with your music as you listen."}
        </Text>
        <ThemedIconButton
          icon="play"
          label={`Open ${chart.title}`}
          variant="accent"
          size={60}
          onPress={onOpen}
        />
      </View>
    </Pressable>
  );
}

// ── Card rows ───────────────────────────────────────────────────────────────

type CardSectionProps<T extends DiscoveryItem | ArtistSummary> = {
  title: string;
  section: HomeSection<T>;
  cardWidth: number;
  offline: boolean;
  onPress: (item: T) => void;
  circle?: boolean;
};

const keyOf = (item: DiscoveryItem | ArtistSummary) => item.id;

export function CardSection<T extends DiscoveryItem | ArtistSummary>({
  title,
  section,
  cardWidth,
  offline,
  onPress,
  circle = false,
}: CardSectionProps<T>) {
  if (section.failed) {
    return (
      <View style={[styles.section, styles.padded]}>
        <SectionHeader title={title} />
        <InlineError
          title={`${title} didn't load`}
          body="Everything else on Home is fresh."
          onRetry={section.retry}
        />
      </View>
    );
  }
  if (section.items.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader
        title={title}
        style={styles.padded}
        right={offline ? <Text style={styles.note}>Needs a connection</Text> : undefined}
      />
      <FlatList
        data={section.items}
        keyExtractor={keyOf}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardList}
        renderItem={({ item }) => (
          <ArtworkCard
            imageUrl={item.artworkUrl}
            title={'name' in item ? item.name : item.title}
            subtitle={'subtitle' in item ? (item.subtitle ?? undefined) : undefined}
            width={cardWidth}
            shape={circle ? 'circle' : 'square'}
            dimmed={offline}
            onPress={() => onPress(item)}
          />
        )}
      />
    </View>
  );
}

// ── Loading (first install: nothing cached yet) ─────────────────────────────

export function HomeSkeleton() {
  const { width: screen } = useWindowDimensions();
  const width = screen - screenPadding * 2;
  const tile = (width - TILE_GAP) / 2;
  const shapes: SkeletonShape[] = [{ x: 0, y: 9, w: 150, h: 22, r: 6 }];
  for (let i = 0; i < 6; i++) {
    shapes.push({
      x: (i % 2) * (tile + TILE_GAP),
      y: 50 + Math.floor(i / 2) * (TILE_HEIGHT + TILE_GAP),
      w: tile,
      h: TILE_HEIGHT,
      r: radii.md,
    });
  }
  const cardsTop = 50 + 3 * (TILE_HEIGHT + TILE_GAP) + sectionGap;
  shapes.push({ x: 0, y: cardsTop + 9, w: 96, h: 22, r: 6 });
  shapes.push(...cardRowShapes(width + screenPadding, 160, cardsTop + 50));
  return (
    <Skeleton
      shapes={shapes}
      width={width + screenPadding}
      height={cardsTop + 50 + 160 + 44}
      label="Loading Home"
      style={styles.skeleton}
    />
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: screenPadding },
  pressed: { opacity: 0.8 },
  dimmed: { opacity: 0.4 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
  },
  headerText: { flexShrink: 1 },
  wordmark: { ...typography.wordmark, color: colors.accent, marginBottom: spacing.xxs },
  greeting: { ...typography.screenTitle, color: colors.text },
  searchEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    marginHorizontal: screenPadding,
    paddingHorizontal: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.surfaceHigh,
  },
  searchPlaceholder: { ...typography.body, color: colors.textSecondary },
  section: { gap: spacing.xs + 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    height: TILE_HEIGHT,
    paddingRight: spacing.xs + 2,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceElevated,
  },
  tileTitle: { ...typography.label, color: colors.text, flex: 1 },
  hero: {
    height: 220,
    marginHorizontal: screenPadding,
    padding: spacing.ml,
    borderRadius: radii.xxl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.surfaceElevated,
  },
  heroScrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  heroEyebrow: { ...typography.overline, color: colors.text },
  heroTitle: { ...typography.heroTitle, color: colors.text, marginTop: spacing.xxs + 2 },
  heroFoot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.xs + 2,
  },
  heroBody: { ...typography.metadata, fontSize: 14, lineHeight: 19, color: colors.text, flex: 1 },
  cardList: { paddingHorizontal: screenPadding, gap: spacing.sm },
  note: { ...typography.caption, color: colors.textSecondary },
  skeleton: { marginLeft: screenPadding },
});
