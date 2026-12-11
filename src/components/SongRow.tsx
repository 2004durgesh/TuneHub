import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { EqBars } from '@/components/ui/EqBars';
import { usePlayerStore } from '@/store';
import { colors, radii, spacing, tabularNums, typography } from '@/theme';
import type { Song } from '@/types';
import { Artwork } from './Artwork';

const ARTWORK_SIZE = 48;
const DENSE_ARTWORK_SIZE = 42;
const DENSE_ROW_HEIGHT = 54;
const ROW_PADDING = spacing.xs;
// Fixed so lists can lay rows out without measuring them (`songRowLayout`). Text scaling is capped
// so two lines of the largest allowed size still fit.
export const SONG_ROW_HEIGHT = ARTWORK_SIZE + ROW_PADDING * 2;
const MAX_FONT_SCALE = 1.4;

export const songRowLayout = (_: unknown, index: number) => ({
  length: SONG_ROW_HEIGHT,
  offset: SONG_ROW_HEIGHT * index,
  index,
});

// Fewer rows mounted off-screen than FlatList's default (~10 screens); rows are cheap to render.
export const SONG_LIST_WINDOW = {
  initialNumToRender: 12,
  maxToRenderPerBatch: 8,
  windowSize: 7,
} as const;

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return `${m}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

type Props = {
  song: Song;
  onPress: (song: Song) => void;
  /** Opens the song menu (SongActionSheet); the ⋮ button calls it too. */
  onLongPress?: (song: Song) => void;
  /** Album lists number their tracks instead of repeating the same cover. */
  leading?: 'art' | 'index' | 'none';
  /** 1-based track number for `leading="index"`. */
  index?: number;
  /** Replaces the artist line (e.g. "Arijit Singh · Aashiqui 2"). */
  subtitle?: string;
  /** Before the ⋮ button: duration, download status… */
  rightElement?: ReactNode;
  /** The current song: accent title and EQ bars. */
  isPlaying?: boolean;
  /** Offline and not downloaded: can't play right now. */
  dimmed?: boolean;
  /** Tighter rows for panels (the player's queue): 54 tall, 42 art, smaller type. */
  dense?: boolean;
  /** Subtitle colour, e.g. the player's artwork-tinted secondary text. */
  secondaryColor?: string;
  /** Older name for `leading="none"`. */
  showAlbumArt?: boolean;
};

// Its own component so only the current row follows play / pause.
function CurrentBars() {
  const playing = usePlayerStore((s) => s.playbackState === 'playing');
  return <EqBars playing={playing} />;
}

/**
 * The song list item. Stays a plain RN row: it recycles inside LazyList (one RNHostView per row),
 * where a native Host per row would double the cost of every row.
 */
export function SongRow({
  song,
  onPress,
  onLongPress,
  leading,
  index,
  subtitle,
  rightElement,
  isPlaying = false,
  dimmed = false,
  dense = false,
  secondaryColor,
  showAlbumArt = true,
}: Props) {
  const lead = leading ?? (showAlbumArt ? 'art' : 'none');

  return (
    <Pressable
      onPress={() => onPress(song)}
      onLongPress={
        onLongPress
          ? () => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onLongPress(song);
            }
          : undefined
      }
      android_ripple={{ color: colors.surfaceHigh }}
      style={({ pressed }) => [
        styles.root,
        !onLongPress && styles.noMenu,
        dense && styles.dense,
        dimmed && styles.dimmed,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${song.title}, ${subtitle ?? song.artistName}`}
      accessibilityState={{ selected: isPlaying, disabled: dimmed }}
    >
      {lead === 'art' && (
        <Artwork
          uri={song.artworkSmall}
          size={dense ? DENSE_ARTWORK_SIZE : ARTWORK_SIZE}
          borderRadius={dense ? 9 : radii.sm}
        />
      )}
      {lead === 'index' && (
        <View style={styles.index}>
          {isPlaying ? (
            <CurrentBars />
          ) : (
            <Text style={styles.indexText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {index ?? ''}
            </Text>
          )}
        </View>
      )}
      <View style={styles.info}>
        <Text
          style={[styles.title, dense && styles.denseTitle, isPlaying && styles.titlePlaying]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {song.title}
        </Text>
        <Text
          style={[
            styles.artist,
            dense && styles.denseArtist,
            secondaryColor != null && { color: secondaryColor },
          ]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {subtitle ?? song.artistName}
        </Text>
      </View>
      {isPlaying && lead !== 'index' && <CurrentBars />}
      {rightElement != null && <View style={styles.right}>{rightElement}</View>}
      {onLongPress && (
        <Pressable
          onPress={() => onLongPress(song)}
          hitSlop={4}
          style={styles.more}
          accessibilityRole="button"
          accessibilityLabel={`More for ${song.title}`}
        >
          <AppIcon name="moreVertical" size={20} color={colors.textSecondary} />
        </Pressable>
      )}
    </Pressable>
  );
}

/** The trailing duration, in tabular figures. */
export function SongDuration({ seconds }: { seconds: number }) {
  return <Text style={styles.duration}>{formatDuration(seconds)}</Text>;
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    height: SONG_ROW_HEIGHT,
    paddingLeft: spacing.md,
    paddingRight: spacing.xxs,
    gap: spacing.sm,
  },
  noMenu: { paddingRight: spacing.md },
  dense: { height: DENSE_ROW_HEIGHT },
  pressed: { opacity: 0.7 },
  dimmed: { opacity: 0.38 },
  index: { width: 24, alignItems: 'center' },
  indexText: { ...typography.label, color: colors.textTertiary, ...tabularNums },
  info: { flex: 1, gap: 3 },
  title: { ...typography.bodyStrong, color: colors.text },
  titlePlaying: { color: colors.accent },
  denseTitle: { fontSize: 15, lineHeight: 20 },
  denseArtist: { lineHeight: 17 },
  artist: { ...typography.metadata, color: colors.textSecondary },
  right: { alignItems: 'center', justifyContent: 'center' },
  more: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  duration: { ...typography.metadata, color: colors.textTertiary, ...tabularNums },
});
