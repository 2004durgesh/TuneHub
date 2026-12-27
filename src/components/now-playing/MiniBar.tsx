import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useSessionLabel, useShownSong } from '@/hooks/useListenTogether';
import { MINI_PLAYER_HEIGHT } from '@/hooks/useMiniPlayerPlacement';
import { getPlayedFraction, subscribePlayedFraction, usePlayer } from '@/hooks/usePlayer';
import { usePlayerStore, useSettingsStore } from '@/store';
import { colors, fonts, playerTones, spacing, timings, typography } from '@/theme';
import type { ArtworkColors } from '@/types';

const PROGRESS_HEIGHT = 2;
const PLAY_SIZE = 48;

// NowPlaying draws the (morphing) artwork over this empty slot, so these must match the layout.
export const MINI_ART_SIZE = 48;
export const MINI_ART_LEFT = spacing.xs;
export const MINI_ART_TOP = (MINI_PLAYER_HEIGHT - MINI_ART_SIZE) / 2;
/** NowPlaying's hairline border around the collapsed bar. */
export const MINI_BORDER = 1;

type Props = {
  width: number;
  palette: ArtworkColors | null;
  onExpand: () => void;
};

/** Collapsed now-playing bar: artwork slot, title, like and play, progress line along the bottom. */
export function MiniBar({ width, palette, onExpand }: Props) {
  const { isPlaying, playbackState, togglePlayPause } = usePlayer();
  const currentSong = useShownSong();
  const { toggleLike, isLiked } = useLikedSongs();
  const sessionLabel = useSessionLabel();
  const dynamicAtmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const tones = playerTones(palette, dynamicAtmosphere);

  // Fed straight from the store: the per-second position ticks never re-render the bar.
  const progress = useSharedValue(getPlayedFraction());
  const trackWidth = useSharedValue(0);
  useEffect(
    () => subscribePlayedFraction((fraction) => progress.set(withTiming(fraction, timings.fast))),
    [progress],
  );
  const progressStyle = useAnimatedStyle(() => ({ width: trackWidth.value * progress.value }));

  // Fire-and-forget colour changes per track: CSS transitions on the UI thread.
  const tintStyle = {
    backgroundColor: tones.mini,
    transitionProperty: 'backgroundColor',
    transitionDuration: timings.atmosphere.duration,
  } as const;
  const lineStyle = {
    backgroundColor: tones.line,
    transitionProperty: 'backgroundColor',
    transitionDuration: timings.atmosphere.duration,
  } as const;

  if (!currentSong) return null;
  const liked = isLiked(currentSong.id);

  return (
    <View style={[styles.bar, { width }]}>
      <Animated.View style={[StyleSheet.absoluteFill, tintStyle]} pointerEvents="none" />

      <Pressable
        style={styles.content}
        onPress={onExpand}
        accessibilityRole="button"
        accessibilityLabel={`Open player, ${currentSong.title}`}
      >
        <View style={styles.artSlot} />

        <View style={styles.textContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {currentSong.title}
          </Text>
          {playbackError ? (
            <Text style={[styles.subtitle, styles.error]} numberOfLines={1}>
              {"Couldn't play · Tap to retry"}
            </Text>
          ) : sessionLabel ? (
            <View style={styles.session}>
              <AppIcon name="listenTogether" size={14} color={colors.accent} />
              <Text style={[styles.subtitle, styles.sessionText]} numberOfLines={1}>
                {sessionLabel}
              </Text>
            </View>
          ) : (
            <Text style={[styles.subtitle, { color: tones.secondaryText }]} numberOfLines={1}>
              {playbackState === 'paused'
                ? `${currentSong.artistName} · Paused`
                : currentSong.artistName}
            </Text>
          )}
        </View>
      </Pressable>

      <View style={styles.actions}>
        <ThemedIconButton
          icon={liked ? 'heartFill' : 'heart'}
          label={liked ? 'Unlike' : 'Like'}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            toggleLike(currentSong);
          }}
          color={liked ? colors.like : tones.secondaryText}
          size={44}
          iconSize={22}
        />
        <View style={styles.play}>
          <ThemedIconButton
            icon={isPlaying ? 'pause' : 'play'}
            label={playbackError ? 'Retry' : isPlaying ? 'Pause' : 'Play'}
            onPress={togglePlayPause}
            variant="paper"
            color={tones.mini}
            size={PLAY_SIZE}
            iconSize={22}
          />
          {playbackState === 'buffering' && (
            <View style={styles.busy} pointerEvents="none">
              <BusyIndicator size={PLAY_SIZE} color={colors.accent} />
            </View>
          )}
        </View>
      </View>

      <View
        style={styles.progressTrack}
        onLayout={(e) => {
          trackWidth.set(e.nativeEvent.layout.width);
        }}
        pointerEvents="none"
      >
        <Animated.View style={[styles.progressFill, progressStyle, lineStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: MINI_PLAYER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: MINI_ART_LEFT,
    gap: spacing.sm,
  },
  artSlot: {
    width: MINI_ART_SIZE,
    height: MINI_ART_SIZE,
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.bodyStrong,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  session: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  sessionText: {
    fontFamily: fonts.semiBold,
    color: colors.onAccentContainer,
  },
  subtitle: {
    ...typography.metadata,
  },
  error: {
    color: colors.onErrorSurface,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.xs - 2,
  },
  play: {
    width: PLAY_SIZE,
    height: PLAY_SIZE,
  },
  // Centred: iOS's spinner is smaller than the button and would sit in its corner
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
  },
  progressTrack: {
    position: 'absolute',
    left: spacing.sm + 2,
    right: spacing.sm + 2,
    // The bar is laid out inside NowPlaying's border, so its last 2 × border overhang the
    // container; Android clips them (iOS doesn't), which hid the line.
    bottom: MINI_BORDER * 2,
    height: PROGRESS_HEIGHT,
    borderRadius: 1,
    backgroundColor: colors.track,
  },
  progressFill: {
    height: PROGRESS_HEIGHT,
    borderRadius: 1,
  },
});
