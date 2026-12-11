import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { SeekSlider } from '@/components/native/slider/SeekSlider';
import { SongActionSheet } from '@/components/SongActionSheet';
import { StateGlyph } from '@/components/states/StateGlyph';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { usePlaybackProgress, usePlayer } from '@/hooks/usePlayer';
import { PerfProfiler } from '@/perf/perfHarness';
import { setRepeat as setRepeatService, shuffleUpcoming, useQueue } from '@/services/player';
import { usePlayerStore, useSettingsStore } from '@/store';
import { colors, motion, playerTones, radii, spacing, tabularNums, typography } from '@/theme';
import type { RepeatMode, Song } from '@/types';
import { LyricsPanel } from './LyricsPanel';
import { QueuePanel } from './QueuePanel';

const HEADER_HEIGHT = 48;
const SIDE_PADDING = spacing.lg;

export type Panel = 'lyrics' | 'queue' | null;

// NowPlaying draws the (morphing) artwork over the empty artwork slot below, so its frame is
// derived from the same layout: top padding + header row + header margin.
export function fullArtworkTop(insetTop: number): number {
  return insetTop + spacing.xs + HEADER_HEIGHT + spacing.lg;
}
export function fullArtworkSize(width: number): number {
  return width - SIDE_PADDING * 2;
}

const REPEAT_CYCLE: RepeatMode[] = ['off', 'Playlist', 'track'];
const PANEL_TITLE = { lyrics: 'LYRICS', queue: 'UP NEXT' } as const;

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** True once `active` has held for `delay` ms, so brief buffering doesn't flash a spinner. */
function useDelayed(active: boolean, delay: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [active, delay]);
  return active && shown;
}

// Its own component so the per-second position updates re-render only this row.
function ProgressRow({
  onSeek,
  secondaryText,
}: {
  onSeek: (s: number) => void;
  secondaryText: string;
}) {
  const { position, duration } = usePlaybackProgress();
  const playbackState = usePlayerStore((s) => s.playbackState);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const [scrub, setScrub] = useState<number | null>(null);
  const buffering = useDelayed(playbackState === 'buffering', motion.spinner.showAfter);
  const middle = buffering ? 'Buffering…' : playbackError ? 'Stopped' : null;

  return (
    <View style={styles.progress}>
      <SeekSlider
        value={position}
        max={duration}
        onScrub={setScrub}
        onSeek={onSeek}
        playing={playbackState === 'playing'}
      />
      <View style={styles.times}>
        <Text style={[styles.time, { color: secondaryText }]}>{formatTime(scrub ?? position)}</Text>
        {middle != null && (
          <View style={styles.status}>
            {buffering && <BusyIndicator size={16} color={secondaryText} />}
            <Text style={[styles.time, { color: secondaryText }]}>{middle}</Text>
          </View>
        )}
        <Text style={[styles.time, { color: secondaryText }]}>{formatTime(duration)}</Text>
      </View>
    </View>
  );
}

/** "Up next · {title}", from the live queue. */
function useUpNextTitle(currentId: string | undefined): string | null {
  const { queue } = useQueue();
  const at = queue.findIndex((s) => s.id === currentId);
  return at >= 0 && at + 1 < queue.length ? queue[at + 1].title : null;
}

type Props = {
  width: number;
  height: number;
  panel: Panel;
  /** The panel being drawn: also lyrics while a swipe up on the artwork is revealing them. */
  content: Panel;
  /** 0 = artwork, 1 = panel fully revealed. */
  reveal: SharedValue<number>;
  onOpenPanel: (panel: Exclude<Panel, null>) => void;
  onClosePanel: () => void;
  onCollapse: () => void;
};

/** Expanded player chrome; the artwork and backdrop are drawn by NowPlaying. */
export function FullPlayer({
  width,
  height,
  panel,
  content,
  reveal,
  onOpenPanel,
  onClosePanel,
  onCollapse,
}: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentSong, isPlaying, togglePlayPause, next, previous, seek } = usePlayer();
  const { isLiked, toggleLike } = useLikedSongs();
  const artworkColors = usePlayerStore((s) => s.artworkColors);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const dynamicAtmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const tones = playerTones(artworkColors, dynamicAtmosphere);
  const upNext = useUpNextTitle(currentSong?.id);

  const repeat = usePlayerStore((s) => s.repeat);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const setRepeatStore = usePlayerStore((s) => s.setRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  const [sheetSong, setSheetSong] = useState<Song | null>(null);
  const [addToPlaylistSong, setAddToPlaylistSong] = useState<Song | null>(null);

  const liked = currentSong ? isLiked(currentSong.id) : false;
  const artSize = fullArtworkSize(width);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * spacing.xl }],
  }));

  const handleRepeat = async () => {
    const nextMode = REPEAT_CYCLE[(REPEAT_CYCLE.indexOf(repeat) + 1) % REPEAT_CYCLE.length];
    setRepeatStore(nextMode);
    await setRepeatService(nextMode);
  };

  const handleShuffle = () => {
    const enabling = !shuffle;
    toggleShuffle();
    if (enabling) void shuffleUpcoming();
  };

  const togglePanel = (target: Exclude<Panel, null>) =>
    panel === target ? onClosePanel() : onOpenPanel(target);

  const openArtist = () => {
    if (currentSong?.artistId) router.push(`/artist/${currentSong.artistId}`);
  };

  return (
    <View
      style={[
        styles.container,
        {
          width,
          height,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: insets.bottom + spacing.sm,
        },
      ]}
    >
      <View style={styles.header}>
        <ThemedIconButton icon="chevronDown" label="Close player" onPress={onCollapse} />
        <View style={styles.headerText}>
          <Text style={[styles.overline, { color: tones.secondaryText }]}>
            {panel ? PANEL_TITLE[panel] : 'NOW PLAYING'}
          </Text>
          {currentSong?.albumName ? (
            <Text style={styles.headerAlbum} numberOfLines={1}>
              {currentSong.albumName}
            </Text>
          ) : null}
        </View>
        <ThemedIconButton
          icon="more"
          label="Song options"
          onPress={() => setSheetSong(currentSong)}
        />
      </View>

      <View style={[styles.artworkSlot, { height: artSize }]}>
        {content && (
          <Animated.View style={[styles.panel, panelStyle]}>
            <View style={styles.panelBar}>
              <Text style={[styles.overline, { color: tones.secondaryText }]}>
                {PANEL_TITLE[content]}
              </Text>
              <ThemedIconButton
                icon="close"
                label={content === 'lyrics' ? 'Close lyrics' : 'Close queue'}
                onPress={onClosePanel}
                size={44}
              />
            </View>
            <Animated.View key={content} style={styles.panelBody} entering={FadeIn.duration(200)}>
              <PerfProfiler id={content === 'lyrics' ? 'LyricsPanel' : 'QueuePanel'}>
                {content === 'lyrics' ? <LyricsPanel /> : <QueuePanel />}
              </PerfProfiler>
            </Animated.View>
          </Animated.View>
        )}
        {!content && playbackError && (
          <View style={styles.failedWrap}>
            <View style={styles.failedCard}>
              <StateGlyph variant="broken" tone="error" width={120} />
              <Text style={styles.failedTitle} accessibilityRole="header">
                {"Couldn't play this song"}
              </Text>
              <Text style={styles.failedBody}>
                The stream failed three times. You may be offline.
              </Text>
              <View style={styles.failedActions}>
                <ThemedButton label="Try again" onPress={togglePlayPause} size="compact" fill />
                <ThemedButton
                  label="Skip"
                  onPress={() => void next()}
                  variant="tonal"
                  size="compact"
                  fill
                />
              </View>
            </View>
          </View>
        )}
      </View>

      <View style={styles.infoRow}>
        <ThemedIconButton
          icon={liked ? 'heartFill' : 'heart'}
          label={liked ? 'Unlike' : 'Like'}
          onPress={() => currentSong && toggleLike(currentSong)}
          color={liked ? colors.like : tones.secondaryText}
          size={44}
        />
        <View style={styles.titleArea}>
          <Text style={styles.title} numberOfLines={1}>
            {currentSong?.title ?? '—'}
          </Text>
          <Text
            style={[styles.artist, { color: tones.secondaryText }]}
            numberOfLines={1}
            onPress={openArtist}
            accessibilityRole="link"
          >
            {currentSong?.artistName ?? '—'}
          </Text>
        </View>
        <ThemedIconButton
          icon="shuffle"
          label={shuffle ? 'Shuffle on' : 'Shuffle off'}
          onPress={handleShuffle}
          color={shuffle ? colors.accent : tones.secondaryText}
          size={44}
        />
        <ThemedIconButton
          icon={repeat === 'track' ? 'repeatOne' : 'repeat'}
          label={repeat === 'off' ? 'Repeat off' : repeat === 'track' ? 'Repeat one' : 'Repeat all'}
          onPress={() => void handleRepeat()}
          color={repeat !== 'off' ? colors.accent : tones.secondaryText}
          size={44}
        />
      </View>

      <PerfProfiler id="ProgressRow">
        <ProgressRow onSeek={seek} secondaryText={tones.secondaryText} />
      </PerfProfiler>

      <View style={styles.controls}>
        <ThemedIconButton icon="prev" label="Previous" onPress={previous} size={56} iconSize={30} />
        <ThemedIconButton
          icon={isPlaying ? 'pause' : 'play'}
          label={isPlaying ? 'Pause' : 'Play'}
          onPress={togglePlayPause}
          variant="paper"
          color={tones.mini}
          size={80}
          iconSize={34}
        />
        <ThemedIconButton icon="next" label="Next" onPress={next} size={56} iconSize={30} />
      </View>

      <View style={styles.bottomRow}>
        <ThemedButton
          label="Lyrics"
          onPress={() => togglePanel('lyrics')}
          variant={panel === 'lyrics' ? 'tonal' : 'text'}
          size="compact"
          color={panel === 'lyrics' ? colors.accent : colors.text}
        />
        <ThemedButton
          label={upNext ? `Up next · ${upNext}` : 'Your queue'}
          onPress={() => togglePanel('queue')}
          variant={panel === 'queue' ? 'tonal' : 'text'}
          size="compact"
          color={panel === 'queue' ? colors.accent : colors.text}
          style={styles.queueButton}
        />
      </View>

      <SongActionSheet
        song={sheetSong}
        onClose={() => setSheetSong(null)}
        onAddToPlaylist={() => setAddToPlaylistSong(sheetSong)}
      />
      <AddToPlaylistSheet
        songs={addToPlaylistSong && [addToPlaylistSong]}
        onClose={() => setAddToPlaylistSong(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SIDE_PADDING,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: HEADER_HEIGHT,
    marginHorizontal: -spacing.sm,
    marginBottom: spacing.lg,
  },
  headerText: {
    flex: 1,
    alignItems: 'center',
  },
  overline: {
    ...typography.overline,
  },
  headerAlbum: {
    ...typography.label,
    color: colors.text,
    marginTop: 2,
  },
  artworkSlot: {
    marginBottom: spacing.lg,
  },
  panel: {
    flex: 1,
    borderRadius: radii.xl,
    backgroundColor: colors.panelGlass,
    overflow: 'hidden',
  },
  panelBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.ml,
    paddingRight: spacing.xxs,
    height: 52,
  },
  panelBody: {
    flex: 1,
  },
  failedWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.ml,
  },
  failedCard: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: spacing.ml,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  failedTitle: {
    ...typography.sectionHeader,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  failedBody: {
    ...typography.bodySmall,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xxs,
  },
  failedActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
    alignSelf: 'stretch',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    marginHorizontal: -spacing.sm,
  },
  titleArea: {
    flex: 1,
    paddingHorizontal: spacing.xxs,
  },
  title: {
    ...typography.playerTitle,
    color: colors.text,
  },
  artist: {
    ...typography.bodySmall,
    fontFamily: typography.label.fontFamily,
    marginTop: 1,
  },
  progress: {
    marginTop: spacing.ml,
  },
  times: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxs,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  time: {
    ...typography.caption,
    ...tabularNums,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl - spacing.xxs,
    marginTop: spacing.md,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.ml,
    marginHorizontal: -spacing.xs,
  },
  queueButton: {
    flexShrink: 1,
  },
});
