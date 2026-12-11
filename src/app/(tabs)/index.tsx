import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import {
  CardSection,
  HeroChart,
  HomeHeader,
  HomeSkeleton,
  RecentTiles,
  SearchEntry,
} from '@/components/home/HomeParts';
import { SongActionSheet } from '@/components/SongActionSheet';
import { OfflineBanner, formatAge } from '@/components/states/OfflineBanner';
import { StatePanel } from '@/components/states/StatePanel';
import { showToast } from '@/components/Toast';
import { AtmosphereGlow } from '@/components/ui/AtmosphereGlow';
import { useDownloads } from '@/hooks/useDownloads';
import { useHistory } from '@/hooks/useHistory';
import { getHomeUpdatedAt, useHomeData } from '@/hooks/useHomeData';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { profiled } from '@/perf/perfHarness';
import { getSongById } from '@/services/music';
import { usePlayerStore, useSettingsStore } from '@/store';
import { colors, sectionGap, spacing } from '@/theme';
import type { ArtistSummary, DiscoveryItem, Song } from '@/types';

function HomeScreen() {
  const { top } = useSafeAreaInsets();
  const miniPlayerInset = useMiniPlayerInset(true);
  const router = useRouter();
  const home = useHomeData();
  const { history } = useHistory();
  const { downloads, byId } = useDownloads();
  const online = useOnline();
  const currentSongId = useCurrentSongId();
  const palette = usePlayerStore((s) => s.artworkColors);
  const audioQuality = useSettingsStore((s) => s.audioQuality);
  const [sheetSong, setSheetSong] = useState<Song | null>(null);
  const [addToPlaylistSong, setAddToPlaylistSong] = useState<Song | null>(null);

  const isDownloaded = (id: string) => byId[id]?.status === 'completed';
  const offline = !online;

  const handleDiscoveryPress = async (item: DiscoveryItem) => {
    if (item.kind === 'song') {
      const song = await getSongById(item.id, audioQuality).catch(() => null);
      if (song) await playSongs([song], 0);
      else showToast(`Couldn't load ${item.title}. Try again.`);
    } else if (item.kind === 'album') {
      router.push(`/album/${item.id}`);
    } else {
      router.push(`/playlist/${item.id}`);
    }
  };

  const handleArtistPress = (artist: ArtistSummary) => {
    router.push(`/artist/${artist.id}`);
  };

  const handleRecentPress = (song: Song) => {
    if (offline && !isDownloaded(song.id)) {
      showToast('Not downloaded · connect to play');
      return;
    }
    // Queue the whole history so next/previous move through it (a one-song queue just stops).
    void playSongs(
      history,
      Math.max(
        0,
        history.findIndex((s) => s.id === song.id),
      ),
    );
  };

  const savedSongs = downloads.filter((d) => d.status === 'completed').map((d) => d.song);
  const firstRun = history.length === 0;
  const [heroChart, ...otherCharts] = home.charts.items;
  const charts = firstRun && heroChart ? { ...home.charts, items: otherCharts } : home.charts;

  let body;
  if (!home.hasData && home.loading) {
    body = <HomeSkeleton />;
  } else if (!home.hasData) {
    body = (
      <StatePanel
        glyph="broken"
        title="Can't reach the music"
        body="You're offline, or JioSaavn isn't answering. Your downloads, likes and playlists still work."
        primary={{ label: 'Try again', onPress: home.refresh }}
        secondary={
          savedSongs.length > 0
            ? { label: 'Play your downloads', onPress: () => void playSongs(savedSongs, 0) }
            : undefined
        }
        footnote="Home reloads on its own when you're back online."
      />
    );
  } else {
    body = (
      <>
        {firstRun && heroChart && (
          <HeroChart chart={heroChart} onOpen={() => void handleDiscoveryPress(heroChart)} />
        )}
        {!firstRun && (
          <RecentTiles
            songs={history}
            currentSongId={currentSongId}
            offline={offline}
            isDownloaded={isDownloaded}
            onPress={handleRecentPress}
            onLongPress={setSheetSong}
            onSeeAll={() => router.push('/history')}
          />
        )}
        <CardSection
          title="Charts"
          section={charts}
          cardWidth={160}
          offline={offline}
          onPress={handleDiscoveryPress}
        />
        <CardSection
          title="New releases"
          section={home.newReleases}
          cardWidth={140}
          offline={offline}
          onPress={handleDiscoveryPress}
        />
        <CardSection
          title="Featured playlists"
          section={home.featuredPlaylists}
          cardWidth={140}
          offline={offline}
          onPress={handleDiscoveryPress}
        />
        <CardSection
          title="Top artists"
          section={home.topArtists}
          cardWidth={104}
          offline={offline}
          onPress={handleArtistPress}
          circle
        />
      </>
    );
  }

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
      <AtmosphereGlow palette={home.hasData && !offline ? palette : null} />
      <HomeHeader />
      {offline && home.hasData && (
        <View style={styles.banner}>
          <OfflineBanner
            detail={`Showing Home as of ${formatAge(getHomeUpdatedAt(online))} ago`}
            action={{ label: 'Downloads', onPress: () => router.push('/downloads') }}
          />
        </View>
      )}
      <SearchEntry />
      {body}

      <SongActionSheet
        song={sheetSong}
        onClose={() => setSheetSong(null)}
        onAddToPlaylist={() => {
          const s = sheetSong;
          setSheetSong(null);
          setAddToPlaylistSong(s);
        }}
      />
      <AddToPlaylistSheet
        songs={addToPlaylistSong && [addToPlaylistSong]}
        onClose={() => setAddToPlaylistSong(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, gap: sectionGap },
  banner: { paddingHorizontal: spacing.md },
});

export default profiled('Home tab', HomeScreen);
