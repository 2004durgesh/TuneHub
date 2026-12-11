import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EdgeFadeItem, useEdgeFade } from '@/components/EdgeFade';
import { Skeleton, type SkeletonShape } from '@/components/states/Skeleton';
import { StatePanel } from '@/components/states/StatePanel';
import { useLyrics } from '@/hooks/queries';
import type { Lyrics } from '@/services/music';
import { usePlayerStore } from '@/store';
import { colors, spacing, typography } from '@/theme';

const LINE_WIDTHS = [0.82, 0.64, 0.74, 0.5, 0.78, 0.58];
const LINE_HEIGHT = typography.lyric.lineHeight;

function lyricShapes(width: number): SkeletonShape[] {
  return LINE_WIDTHS.map((fraction, i) => ({
    x: 0,
    y: i * (LINE_HEIGHT + spacing.xs) + (i >= 3 ? spacing.md : 0),
    w: width * fraction,
    h: 22,
    r: 6,
  }));
}

/** Lyrics for the current song, shown in place of the artwork in the expanded player. */
export function LyricsPanel() {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const lyricsId = currentSong ? (currentSong.lyricsId ?? currentSong.id) : null;
  const lyricsQuery = useLyrics(lyricsId);
  const lyrics = lyricsQuery.data;
  const { width } = useWindowDimensions();

  if (lyrics) return <LyricsBody key={lyricsId} lyrics={lyrics} />;

  if (lyrics === null) {
    return (
      <StatePanel
        glyph="flat"
        title="No lyrics for this song"
        body="JioSaavn doesn't have the words for it yet. Just listen."
        compact
        style={styles.state}
      />
    );
  }

  // A failed fetch isn't "no lyrics": say so and offer a retry.
  if ((lyricsQuery.isError && !lyricsQuery.isFetching) || lyricsQuery.isPaused) {
    return (
      <StatePanel
        glyph="broken"
        title="Lyrics didn't load"
        body="That's the connection, not the song. The music keeps playing."
        primary={{ label: 'Retry', onPress: () => void lyricsQuery.refetch() }}
        compact
        style={styles.state}
      />
    );
  }

  const skeletonWidth = width - spacing.lg * 2 - spacing.ml * 2;
  return (
    <View style={styles.loading}>
      <Skeleton
        shapes={lyricShapes(skeletonWidth)}
        width={skeletonWidth}
        height={LINE_WIDTHS.length * (LINE_HEIGHT + spacing.xs) + spacing.md}
        label="Loading lyrics"
      />
    </View>
  );
}

function LyricsBody({ lyrics }: { lyrics: Lyrics }) {
  const fade = useEdgeFade();
  const lines = lyrics.text.split(/\n\s*\n/).flatMap((stanza) =>
    stanza
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, i) => ({ text, startsStanza: i === 0 })),
  );

  return (
    <Animated.ScrollView
      {...fade.scrollProps}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {lines.map((line, i) => (
        <EdgeFadeItem
          key={i}
          frame={fade.frame}
          style={line.startsStanza && i > 0 ? styles.stanzaStart : undefined}
        >
          <Text style={styles.line}>{line.text}</Text>
        </EdgeFadeItem>
      ))}
      {lyrics.copyright && <Text style={styles.copyright}>{lyrics.copyright}</Text>}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  state: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  loading: {
    paddingHorizontal: spacing.ml,
    paddingTop: spacing.xxs,
  },
  content: {
    paddingHorizontal: spacing.ml,
    paddingTop: spacing.xxs,
    paddingBottom: spacing.xxl,
    gap: spacing.xxs + 2,
  },
  stanzaStart: { marginTop: spacing.md + 2 },
  line: {
    ...typography.lyric,
    color: colors.text,
  },
  copyright: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.lg,
  },
});
