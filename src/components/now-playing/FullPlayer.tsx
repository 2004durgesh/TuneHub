import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { AppIcon } from '@/components/app-icon';
import { ListenTogetherSheet } from '@/components/listen-together/ListenTogetherSheet';
import { REACTION_BAR_HEIGHT, ReactionBar } from '@/components/listen-together/guest/ReactionBar';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { LinearProgress } from '@/components/native/progress/LinearProgress';
import { ProgressRing } from '@/components/native/progress/ProgressRing';
import { SeekSlider } from '@/components/native/slider/SeekSlider';
import { SongActionSheet } from '@/components/SongActionSheet';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useFetchingSong, useHostOwner } from '@/hooks/useListenTogether';
import { followingHost, usePlaybackProgress, usePlayer } from '@/hooks/usePlayer';
import { PerfProfiler } from '@/perf/perfHarness';
import { setRepeat as setRepeatService, shuffleUpcoming, useQueue } from '@/services/player';
import { listenTogetherAvailable } from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import {
  colors,
  motion,
  playerTones,
  radii,
  spacing,
  tabularNums,
  timings,
  typography,
} from '@/theme';
import type { RepeatMode, Song } from '@/types';
import { LyricsPanel } from './LyricsPanel';
import { QueuePanel } from './QueuePanel';

const HEADER_HEIGHT = 48;
const SIDE_PADDING = spacing.lg;
const PLAY_SIZE = 80;
// Between the play button and its ring (buffering, a song coming from the host)
const RING_GAP = 10;

export type Panel = 'lyrics' | 'queue' | null;

// NowPlaying draws the (morphing) artwork over the empty artwork slot below, so its frame is
// derived from the same layout: top padding + header row + header margin.
export function fullArtworkTop(insetTop: number): number {
  return insetTop + spacing.xs + HEADER_HEIGHT + spacing.lg;
}
// A guest's caption and reactions under the controls: the artwork gives up their height, so the
// Lyrics / Up next row stays where it is
const GUEST_ROWS = typography.metadata.lineHeight + spacing.sm + REACTION_BAR_HEIGHT;

export function fullArtworkSize(width: number, guest = false): number {
  return width - SIDE_PADDING * 2 - (guest ? spacing.sm + GUEST_ROWS : 0);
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
        {playbackError && <Text style={[styles.time, { color: secondaryText }]}>Stopped</Text>}
        <Text style={[styles.time, { color: secondaryText }]}>{formatTime(duration)}</Text>
      </View>
    </View>
  );
}

// A guest waiting for the host's copy of the song: how much has come, in place of the seek bar.
function FetchRow({ owner, secondaryText }: { owner: string; secondaryText: string }) {
  const fraction = useSessionStore((s) => s.fetching?.fraction ?? 0);
  return (
    <View style={styles.progress}>
      <View style={styles.fetchBar}>
        <LinearProgress progress={fraction} />
      </View>
      <View style={styles.times}>
        <Text style={[styles.time, { color: secondaryText }]} numberOfLines={1}>
          Getting song from {owner}’s phone…
        </Text>
        <Text style={[styles.time, { color: secondaryText }]}>{Math.round(fraction * 100)}%</Text>
      </View>
    </View>
  );
}

// Around the play button: how much of the host's copy has come, or spinning while buffering
// (after a moment, so a brief stall doesn't flash it).
function PlayRing({ size }: { size: number }) {
  const fetched = useSessionStore((s) => s.fetching?.fraction ?? null);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const buffering = useDelayed(playbackState === 'buffering', motion.spinner.showAfter);
  if (fetched === null && !buffering) return null;
  return (
    <View style={styles.playRing} pointerEvents="none">
      <ProgressRing progress={fetched} size={size} />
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
  const {
    currentSong: playingSong,
    isPlaying,
    togglePlayPause,
    next,
    previous,
    seek,
  } = usePlayer();
  const fetchingSong = useFetchingSong();
  const currentSong = fetchingSong ?? playingSong;
  const { isLiked, toggleLike } = useLikedSongs();
  const artworkColors = usePlayerStore((s) => s.artworkColors);
  const dynamicAtmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const tones = playerTones(artworkColors, dynamicAtmosphere);
  const upNext = useUpNextTitle(currentSong?.id);

  const repeat = usePlayerStore((s) => s.repeat);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const setRepeatStore = usePlayerStore((s) => s.setRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  const [sheetSong, setSheetSong] = useState<Song | null>(null);
  const [addToPlaylistSong, setAddToPlaylistSong] = useState<Song | null>(null);
  const [togetherOpen, setTogetherOpen] = useState(false);
  const inSession = useSessionStore((s) => s.role !== 'idle');
  const guestOf = useHostOwner();

  const liked = currentSong ? isLiked(currentSong.id) : false;
  const artSize = fullArtworkSize(width, guestOf != null);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * spacing.xl }],
  }));

  const handleRepeat = async () => {
    if (followingHost()) return;
    const nextMode = REPEAT_CYCLE[(REPEAT_CYCLE.indexOf(repeat) + 1) % REPEAT_CYCLE.length];
    setRepeatStore(nextMode);
    await setRepeatService(nextMode);
  };

  const handleShuffle = () => {
    if (followingHost()) return;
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
          {guestOf ? (
            <View style={styles.sessionChip}>
              <AppIcon name="listenTogether" size={16} color={colors.accent} />
              <Text style={styles.sessionChipText} numberOfLines={1}>
                Listening with {guestOf}
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.overline, { color: tones.secondaryText }]}>NOW PLAYING</Text>
              {currentSong?.albumName ? (
                <Text style={styles.headerAlbum} numberOfLines={1}>
                  {currentSong.albumName}
                </Text>
              ) : null}
            </>
          )}
        </View>
        {listenTogetherAvailable && (
          <ThemedIconButton
            icon="listenTogether"
            label="Listen Together"
            onPress={() => setTogetherOpen(true)}
            variant={inSession || togetherOpen ? 'pill' : 'plain'}
            size={44}
          />
        )}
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
        <View>
          <ThemedIconButton
            icon="shuffle"
            label={shuffle ? 'Shuffle on' : 'Shuffle off'}
            onPress={handleShuffle}
            color={shuffle ? colors.accent : tones.secondaryText}
            size={44}
          />
          <Animated.View
            pointerEvents="none"
            style={[styles.onDot, { opacity: shuffle ? 1 : 0 }]}
          />
        </View>
        <ThemedIconButton
          icon={repeat === 'track' ? 'repeatOne' : 'repeat'}
          label={repeat === 'off' ? 'Repeat off' : repeat === 'track' ? 'Repeat one' : 'Repeat all'}
          onPress={() => void handleRepeat()}
          color={repeat !== 'off' ? colors.accent : tones.secondaryText}
          size={44}
        />
      </View>

      {fetchingSong && guestOf ? (
        <FetchRow owner={guestOf} secondaryText={tones.secondaryText} />
      ) : (
        <PerfProfiler id="ProgressRow">
          <ProgressRow onSeek={seek} secondaryText={tones.secondaryText} />
        </PerfProfiler>
      )}

      <View style={styles.controlsArea}>
        <View style={[styles.controls, guestOf != null && styles.following]}>
          <ThemedIconButton
            icon="prev"
            label="Previous"
            onPress={previous}
            size={56}
            iconSize={30}
          />
          <ThemedIconButton
            icon={isPlaying ? 'pause' : 'play'}
            label={isPlaying ? 'Pause' : 'Play'}
            onPress={togglePlayPause}
            variant="paper"
            color={tones.mini}
            size={PLAY_SIZE}
            iconSize={34}
          />
          <ThemedIconButton icon="next" label="Next" onPress={next} size={56} iconSize={30} />
        </View>
        {/* Over the controls, which a guest sees dimmed */}
        <PlayRing size={PLAY_SIZE + RING_GAP * 2} />
      </View>
      {guestOf != null && (
        <View style={styles.guest}>
          <Text style={[styles.guestCaption, { color: tones.secondaryText }]}>
            {guestOf} controls playback · volume is yours
          </Text>
          <ReactionBar glass />
        </View>
      )}

      <View style={styles.bottomRow}>
        <ThemedButton
          label="Lyrics"
          icon="lyrics"
          onPress={() => togglePanel('lyrics')}
          variant="pill"
          selected={panel === 'lyrics'}
          size="compact"
        />
        <ThemedButton
          label={upNext ? `Up next · ${upNext}` : 'Your queue'}
          icon="queue"
          onPress={() => togglePanel('queue')}
          variant="pill"
          selected={panel === 'queue'}
          size="compact"
          shrinkToEnd
        />
      </View>

      <SongActionSheet
        song={sheetSong}
        onClose={() => setSheetSong(null)}
        onAddToPlaylist={() => setAddToPlaylistSong(sheetSong)}
      />
      <ListenTogetherSheet visible={togetherOpen} onClose={() => setTogetherOpen(false)} />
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
  sessionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: 16,
    backgroundColor: colors.glass,
  },
  sessionChipText: {
    ...typography.label,
    color: colors.text,
  },
  following: {
    opacity: 0.45,
  },
  guest: {
    height: GUEST_ROWS,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  guestCaption: {
    ...typography.metadata,
    textAlign: 'center',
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
  time: {
    ...typography.caption,
    ...tabularNums,
  },
  fetchBar: {
    justifyContent: 'center',
    minHeight: 32,
  },
  playRing: {
    position: 'absolute',
    top: -RING_GAP,
    left: '50%',
    marginLeft: -(PLAY_SIZE / 2 + RING_GAP),
  },
  controlsArea: {
    marginTop: spacing.md,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl - spacing.xxs,
  },
  onDot: {
    position: 'absolute',
    bottom: 4,
    left: 20,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    transitionProperty: 'opacity',
    transitionDuration: timings.fast.duration,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.ml,
  },
});
