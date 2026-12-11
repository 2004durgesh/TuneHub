import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Playlist } from 'react-native-nitro-player';

import { AppIcon, type IconName } from '@/components/app-icon';
import { Artwork } from '@/components/Artwork';
import { DownloadedBadge } from '@/components/DownloadStatus';
import { useCreatePlaylist } from '@/components/library/useCreatePlaylist';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { LinearProgress } from '@/components/native/progress/LinearProgress';
import { StatePanel } from '@/components/states/StatePanel';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDownloadCollections, useDownloads } from '@/hooks/useDownloads';
import { useHistory } from '@/hooks/useHistory';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { profiled } from '@/perf/perfHarness';
import { trackToSong } from '@/services/player';
import { getAllPlaylists } from '@/services/player/playerQueue';
import { colors, radii, screenPadding, sectionGap, spacing, typography } from '@/theme';
import type { Download } from '@/types';

const MOSAIC = 56;

const songCount = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

function formatLength(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

// ── Tiles ────────────────────────────────────────────────────────────────────

type TileProps = {
  icon: IconName;
  iconColor: string;
  label: string;
  detail: string;
  background: string;
  detailColor: string;
  muted: boolean;
  onPress: () => void;
};

function Tile({
  icon,
  iconColor,
  label,
  detail,
  background,
  detailColor,
  muted,
  onPress,
}: TileProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: background },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${detail}`}
    >
      <View style={muted && styles.mutedIcon}>
        <AppIcon name={icon} size={24} color={iconColor} />
      </View>
      <View>
        <Text style={styles.tileLabel}>{label}</Text>
        <Text style={[styles.tileDetail, { color: detailColor }]} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

// ── Active download strip ────────────────────────────────────────────────────

type ActiveDownload = { title: string; artworkUrl: string; done: number; total: number };

function activeDownload(
  downloads: Download[],
  byId: Record<string, Download>,
  collections: ReturnType<typeof useDownloadCollections>,
): ActiveDownload | null {
  const isActive = (d: Download | undefined) =>
    d?.status === 'queued' || d?.status === 'downloading';
  for (const collection of collections) {
    const items = collection.songIds.map((id) => byId[id]);
    if (items.some(isActive)) {
      return {
        title: collection.title,
        artworkUrl: collection.artworkUrl,
        done: items.filter((d) => d?.status === 'completed').length,
        total: collection.songIds.length,
      };
    }
  }
  const singles = downloads.filter(isActive);
  if (singles.length === 0) return null;
  return {
    title: singles.length === 1 ? singles[0].song.title : songCount(singles.length),
    artworkUrl: singles[0].song.artworkSmall,
    done: 0,
    total: singles.length,
  };
}

function DownloadStrip({ active, onPress }: { active: ActiveDownload; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.strip, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Downloading ${active.title}, ${active.done} of ${active.total}. Open downloads`}
    >
      <Artwork uri={active.artworkUrl} size={40} borderRadius={radii.xs} />
      <View style={styles.stripText}>
        <Text style={styles.stripTitle} numberOfLines={1}>
          {`Downloading ${active.title} · ${active.done} of ${active.total}`}
        </Text>
        <LinearProgress progress={active.total ? active.done / active.total : 0} />
      </View>
      <AppIcon name="chevronRight" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

// ── Playlist rows ────────────────────────────────────────────────────────────

function Mosaic({ playlist }: { playlist: Playlist }) {
  const covers = playlist.tracks.slice(0, 4).map((t) => trackToSong(t).artworkSmall);
  if (covers.length < 4) {
    return covers[0] ? (
      <Artwork uri={covers[0]} size={MOSAIC} borderRadius={radii.md} />
    ) : (
      <View style={[styles.mosaic, styles.mosaicEmpty]}>
        <AppIcon name="queue" size={24} color={colors.textTertiary} />
      </View>
    );
  }
  return (
    <View style={styles.mosaic}>
      {covers.map((uri, i) => (
        <Artwork key={i} uri={uri} size={MOSAIC / 2} borderRadius={0} />
      ))}
    </View>
  );
}

type PlaylistRowProps = {
  playlist: Playlist;
  downloaded: boolean;
  onPress: () => void;
};

function PlaylistRow({ playlist, downloaded, onPress }: PlaylistRowProps) {
  const seconds = playlist.tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
  const detail =
    playlist.tracks.length === 0
      ? 'Empty'
      : `${songCount(playlist.tracks.length)} · ${formatLength(seconds)}`;
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.surfaceHigh }}
      style={({ pressed }) => [styles.playlistRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${playlist.name}, ${detail}`}
    >
      <Mosaic playlist={playlist} />
      <View style={styles.playlistText}>
        <Text style={styles.playlistName} numberOfLines={1}>
          {playlist.name}
        </Text>
        <Text style={styles.playlistDetail}>{detail}</Text>
      </View>
      {downloaded && <DownloadedBadge />}
    </Pressable>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

function LibraryScreen() {
  const { top } = useSafeAreaInsets();
  const miniPlayerInset = useMiniPlayerInset(true);
  const router = useRouter();
  const { likedSongs } = useLikedSongs();
  const { history } = useHistory();
  const { downloads, byId } = useDownloads();
  const collections = useDownloadCollections();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);

  useFocusEffect(useCallback(() => setPlaylists(getAllPlaylists()), []));
  const newPlaylist = useCreatePlaylist((id) => {
    setPlaylists(getAllPlaylists());
    router.push(`/playlist-detail/${id}`);
  });

  const completed = downloads.filter((d) => d.status === 'completed');
  const bytes = completed.reduce((sum, d) => sum + d.bytes, 0);
  const active = activeDownload(downloads, byId, collections);
  const empty =
    likedSongs.length === 0 &&
    history.length === 0 &&
    playlists.length === 0 &&
    downloads.length === 0;

  const isDownloaded = (playlist: Playlist) =>
    playlist.tracks.length > 0 && playlist.tracks.every((t) => byId[t.id]?.status === 'completed');

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="never"
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: top + spacing.sm, paddingBottom: spacing.xxl + miniPlayerInset },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Library
        </Text>
        <ThemedIconButton
          icon="add"
          label="New playlist"
          onPress={newPlaylist.start}
          variant="tonal"
        />
      </View>

      <View style={styles.tiles}>
        <Tile
          icon="heartFill"
          iconColor={colors.like}
          label="Liked"
          detail={likedSongs.length ? songCount(likedSongs.length) : 'Tap ♡ on a song'}
          background={colors.likeContainer}
          detailColor={colors.onLikeContainer}
          muted={likedSongs.length === 0}
          onPress={() => router.push('/liked-songs')}
        />
        <Tile
          icon="download"
          iconColor={colors.success}
          label="Downloads"
          detail={completed.length ? `${completed.length} · ${formatBytes(bytes)}` : 'Play offline'}
          background={colors.successContainer}
          detailColor={colors.onSuccessContainer}
          muted={downloads.length === 0}
          onPress={() => router.push('/downloads')}
        />
        <Tile
          icon="history"
          iconColor={colors.accent}
          label="History"
          detail={history.length ? `Last ${history.length} plays` : 'Fills as you play'}
          background={colors.warmContainer}
          detailColor={colors.onWarmContainer}
          muted={history.length === 0}
          onPress={() => router.push('/history')}
        />
      </View>

      {active && <DownloadStrip active={active} onPress={() => router.push('/downloads')} />}

      {empty ? (
        <View style={styles.emptyCard}>
          <StatePanel
            glyph="wave"
            title="Your library starts with one song"
            body="Like a song, save an album for offline, or make a playlist. It all lives here, on this phone. No account needed."
            primary={{ label: 'New playlist', onPress: newPlaylist.start }}
            secondary={{ label: 'Find music', onPress: () => router.push('/') }}
            style={styles.emptyPanel}
          />
        </View>
      ) : (
        <View>
          <SectionHeader
            title="Your playlists"
            actionLabel={playlists.length > 0 ? 'See all' : undefined}
            onAction={() => router.push('/playlists')}
          />
          {playlists.map((playlist) => (
            <PlaylistRow
              key={playlist.id}
              playlist={playlist}
              downloaded={isDownloaded(playlist)}
              onPress={() => router.push(`/playlist-detail/${playlist.id}`)}
            />
          ))}
          <Pressable
            onPress={newPlaylist.start}
            style={({ pressed }) => [styles.playlistRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="New playlist"
          >
            <View style={[styles.mosaic, styles.newTile]}>
              <AppIcon name="add" size={22} color={colors.accent} />
            </View>
            <Text style={styles.newLabel}>New playlist</Text>
          </Pressable>
        </View>
      )}

      {newPlaylist.sheet}
    </ScrollView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: screenPadding, gap: sectionGap },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.screenTitle, color: colors.text },
  pressed: { opacity: 0.8 },
  tiles: { flexDirection: 'row', gap: spacing.xs },
  tile: {
    flex: 1,
    height: 112,
    padding: spacing.sm + 2,
    borderRadius: radii.lg,
    justifyContent: 'space-between',
  },
  mutedIcon: { opacity: 0.5 },
  tileLabel: { ...typography.label, fontSize: 15, color: colors.text },
  tileDetail: { ...typography.caption, fontFamily: typography.metadata.fontFamily, marginTop: 2 },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xs + 2,
    paddingRight: spacing.sm + 2,
    borderRadius: radii.card,
    backgroundColor: colors.surfaceElevated,
  },
  stripText: { flex: 1, gap: spacing.xs - 2 },
  stripTitle: { ...typography.label, fontSize: 13, lineHeight: 18, color: colors.text },
  playlistRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, height: 72 },
  mosaic: {
    width: MOSAIC,
    height: MOSAIC,
    borderRadius: radii.md,
    overflow: 'hidden',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  mosaicEmpty: {
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
  },
  newTile: {
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  playlistText: { flex: 1, gap: 3 },
  playlistName: { ...typography.bodyStrong, color: colors.text },
  playlistDetail: { ...typography.metadata, color: colors.textSecondary },
  newLabel: { ...typography.bodyStrong, color: colors.accent },
  emptyCard: {
    borderRadius: radii.xxl,
    backgroundColor: colors.surface,
    paddingVertical: spacing.xl,
  },
  emptyPanel: { flex: 0, paddingBottom: 0, paddingHorizontal: spacing.ml },
});

export default profiled('Library tab', LibraryScreen);
