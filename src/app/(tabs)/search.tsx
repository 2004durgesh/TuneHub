import type { TextInputRef } from '@expo/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { AppIcon } from '@/components/app-icon';
import ArtworkCard from '@/components/ArtworkCard';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { FilterChips, type FilterChipOption } from '@/components/native/chip/FilterChips';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { ThemedTextInput } from '@/components/native/text-input/ThemedTextInput';
import {
  RecentChips,
  RecentSearches,
  SearchSkeleton,
  TopResultCard,
  TrendingCharts,
  pickTopResult,
  useCachedCharts,
} from '@/components/search/SearchParts';
import { SongActionSheet } from '@/components/SongActionSheet';
import { SongRow } from '@/components/SongRow';
import { StatePanel } from '@/components/states/StatePanel';
import { showToast } from '@/components/Toast';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useSearch } from '@/hooks/queries';
import { useDownloads } from '@/hooks/useDownloads';
import { useHistory } from '@/hooks/useHistory';
import { useLikedSongs } from '@/hooks/useLikedSongs';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { useOnline } from '@/hooks/useOnline';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { profiled } from '@/perf/perfHarness';
import { getArtist, getSongById } from '@/services/music';
import { useMusicStore, useSettingsStore } from '@/store';
import { colors, radii, screenPadding, sectionGap, spacing, typography } from '@/theme';
import type { AlbumSummary, ArtistSummary, DiscoveryItem, SearchResults, Song } from '@/types';

type Filter = 'all' | 'songs' | 'albums' | 'artists' | 'playlists';

const TOP_SONGS = 4;
const LIBRARY_MATCHES = 5;

function filterOptions(results: SearchResults): FilterChipOption<Filter>[] {
  const options: FilterChipOption<Filter>[] = [{ value: 'all', label: 'All' }];
  if (results.songs.length > 0) options.push({ value: 'songs', label: 'Songs' });
  if (results.albums.length > 0) options.push({ value: 'albums', label: 'Albums' });
  if (results.artists.length > 0) options.push({ value: 'artists', label: 'Artists' });
  if (results.playlists.length > 0) options.push({ value: 'playlists', label: 'Playlists' });
  return options;
}

type LibraryMatch = { song: Song; source: 'Downloaded' | 'Liked' | 'Played recently' };

/** Songs on this phone matching the query: works with no connection, downloaded first. */
function matchLibrary(
  query: string,
  downloaded: Song[],
  liked: Song[],
  history: Song[],
): LibraryMatch[] {
  const q = query.trim().toLowerCase();
  const matches = (song: Song) =>
    song.title.toLowerCase().includes(q) ||
    song.artistName.toLowerCase().includes(q) ||
    (song.albumName ?? '').toLowerCase().includes(q);
  const seen = new Set<string>();
  const out: LibraryMatch[] = [];
  const add = (songs: Song[], source: LibraryMatch['source']) => {
    for (const song of songs) {
      if (out.length >= LIBRARY_MATCHES || seen.has(song.id) || !matches(song)) continue;
      seen.add(song.id);
      out.push({ song, source });
    }
  };
  add(downloaded, 'Downloaded');
  add(liked, 'Liked');
  add(history, 'Played recently');
  return out;
}

function SearchScreen() {
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const miniPlayerInset = useMiniPlayerInset(true);
  const router = useRouter();
  const inputRef = useRef<TextInputRef>(null);
  // Bumped to remount the field when its text is set from outside (history chips).
  const [inputKey, setInputKey] = useState(0);
  // Opened from Home's search bar: ready to type, once per tap (not on every visit to the tab). The
  // field mounts again focusing itself: `focus()` right after the tab switch comes before it's
  // drawn, where Compose has no handler for it yet and SwiftUI drops it.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [focusRequest, setFocusRequest] = useState<{ for: string; key: number } | null>(null);
  if (focus && focus !== focusRequest?.for) {
    setFocusRequest({ for: focus, key: inputKey + 1 });
    setInputKey(inputKey + 1);
  }
  const audioQuality = useSettingsStore((s) => s.audioQuality);
  const online = useOnline();
  const currentSongId = useCurrentSongId();

  const [query, setQuery] = useState('');
  // The last query sent with the search key; results stay up while the field is edited.
  const [submitted, setSubmitted] = useState('');
  // A chip choice belongs to the query it was made for; a new search starts at All.
  const [chosen, setChosen] = useState<{ query: string; filter: Filter }>({
    query: '',
    filter: 'all',
  });
  const [sheetSong, setSheetSong] = useState<Song | null>(null);
  const [addToPlaylistSong, setAddToPlaylistSong] = useState<Song | null>(null);

  const search = useSearch(submitted);
  const results = search.data;
  // Read only without data, so a background refetch doesn't re-render the results.
  const searching =
    results === undefined && (search.isLoading || (search.isError && search.isFetching));
  // Offline, TanStack pauses the query instead of failing it: no data + paused is a failure too.
  const failed =
    results === undefined && ((search.isError && !search.isFetching) || search.isPaused);

  const searchHistory = useMusicStore((s) => s.searchHistory);
  const addSearchHistory = useMusicStore((s) => s.addSearchHistory);
  const clearSearchHistory = useMusicStore((s) => s.clearSearchHistory);
  const removeSearchHistory = useMusicStore((s) => s.removeSearchHistory);
  const charts = useCachedCharts();
  const { likedSongs } = useLikedSongs();
  const { history } = useHistory();
  const { downloads } = useDownloads();

  const filter = chosen.query === submitted ? chosen.filter : 'all';

  function runSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    addSearchHistory(trimmed);
    setSubmitted(trimmed);
  }

  function handleChangeText(text: string) {
    setQuery(text);
    if (!text.trim()) setSubmitted('');
  }

  function handleHistorySelect(q: string) {
    setQuery(q);
    setInputKey((k) => k + 1);
    runSearch(q);
  }

  // Android keeps the field focused after its back button puts the keyboard away, and focusing a
  // focused field doesn't bring it back: it lets go first
  function openKeyboard() {
    const field = inputRef.current;
    if (!field || Keyboard.isVisible()) return;
    if (field.isFocused()) field.blur();
    field.focus();
  }

  function clearField() {
    inputRef.current?.clear();
    setQuery('');
    setSubmitted('');
    inputRef.current?.focus();
  }

  async function handleSongPress(song: Song) {
    const full = await getSongById(song.id, audioQuality).catch(() => null);
    if (full == null) {
      showToast(`Couldn't load ${song.title}. Try again.`);
      return;
    }
    await playSongs([full], 0);
  }

  async function handleArtistPlay(artist: ArtistSummary) {
    const full = await getArtist(artist.id, audioQuality).catch(() => null);
    if (!full || full.topSongs.length === 0) {
      showToast(`Couldn't load ${artist.name}. Try again.`);
      return;
    }
    await playSongs(full.topSongs, 0);
  }

  const openAlbum = (album: AlbumSummary) => router.push(`/album/${album.id}`);
  const openArtist = (artist: ArtistSummary) => router.push(`/artist/${artist.id}`);
  const openItem = (item: DiscoveryItem) =>
    router.push(item.kind === 'album' ? `/album/${item.id}` : `/playlist/${item.id}`);

  const gridWidth = (width - screenPadding * 2 - spacing.sm) / 2;

  function renderSongs(songs: Song[]) {
    return songs.map((song) => (
      <SongRow
        key={song.id}
        song={song}
        onPress={(s) => void handleSongPress(s)}
        onLongPress={setSheetSong}
        isPlaying={currentSongId === song.id}
      />
    ));
  }

  function renderGrid<T extends AlbumSummary | ArtistSummary | DiscoveryItem>(
    items: T[],
    onPress: (item: T) => void,
    circle = false,
  ) {
    return (
      <View style={styles.grid}>
        {items.map((item) => (
          <ArtworkCard
            key={item.id}
            imageUrl={item.artworkUrl}
            title={'name' in item ? item.name : item.title}
            subtitle={'artistName' in item ? item.artistName : undefined}
            width={gridWidth}
            shape={circle ? 'circle' : 'square'}
            onPress={() => onPress(item)}
          />
        ))}
      </View>
    );
  }

  function renderRow<T extends AlbumSummary | ArtistSummary | DiscoveryItem>(
    title: string,
    items: T[],
    onPress: (item: T) => void,
    circle = false,
  ) {
    if (items.length === 0) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title={title} style={styles.padded} />
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardList}
          renderItem={({ item }) => (
            <ArtworkCard
              imageUrl={item.artworkUrl}
              title={'name' in item ? item.name : item.title}
              subtitle={'artistName' in item ? item.artistName : undefined}
              width={circle ? 104 : 140}
              shape={circle ? 'circle' : 'square'}
              onPress={() => onPress(item)}
            />
          )}
        />
      </View>
    );
  }

  function renderResults(data: SearchResults) {
    const empty =
      data.songs.length === 0 &&
      data.albums.length === 0 &&
      data.artists.length === 0 &&
      data.playlists.length === 0;
    if (empty) {
      return (
        <StatePanel
          glyph="flat"
          title={`Nothing for "${submitted}"`}
          body="Check the spelling, or search by artist, album or a line from the song's name."
          style={styles.noResults}
        >
          <RecentChips
            history={searchHistory.filter((q) => q !== submitted)}
            onSelect={handleHistorySelect}
          />
        </StatePanel>
      );
    }

    const topResult = pickTopResult(submitted, data.artists, data.songs);
    return (
      <View style={styles.results}>
        <FilterChips
          options={filterOptions(data)}
          value={filter}
          onChange={(next) => setChosen({ query: submitted, filter: next })}
        />
        {filter === 'all' && (
          <>
            {topResult && (
              <TopResultCard
                result={topResult}
                onOpen={() =>
                  topResult.kind === 'artist'
                    ? openArtist(topResult.artist)
                    : void handleSongPress(topResult.song)
                }
                onPlay={() =>
                  topResult.kind === 'artist'
                    ? void handleArtistPlay(topResult.artist)
                    : void handleSongPress(topResult.song)
                }
              />
            )}
            {data.songs.length > 0 && (
              <View>
                <SectionHeader
                  title="Songs"
                  actionLabel={data.songs.length > TOP_SONGS ? 'See all' : undefined}
                  onAction={() => setChosen({ query: submitted, filter: 'songs' })}
                  style={styles.padded}
                />
                {renderSongs(data.songs.slice(0, TOP_SONGS))}
              </View>
            )}
            {renderRow('Albums', data.albums, openAlbum)}
            {renderRow('Artists', data.artists, openArtist, true)}
            {renderRow('Playlists', data.playlists, openItem)}
          </>
        )}
        {filter === 'songs' && <View>{renderSongs(data.songs)}</View>}
        {filter === 'albums' && renderGrid(data.albums, openAlbum)}
        {filter === 'artists' && renderGrid(data.artists, openArtist, true)}
        {filter === 'playlists' && renderGrid(data.playlists, openItem)}
      </View>
    );
  }

  function renderFailed() {
    const downloaded = downloads.filter((d) => d.status === 'completed').map((d) => d.song);
    const matches = matchLibrary(submitted, downloaded, likedSongs, history);
    return (
      <View style={styles.results}>
        <StatePanel
          layout="inline"
          glyph="broken"
          title="Search didn't go through"
          body={
            online
              ? "JioSaavn didn't answer. Try again in a moment."
              : `You're offline. We'll keep "${submitted}" here, so search again when you're back.`
          }
          primary={{ label: 'Try again', onPress: () => void search.refetch() }}
          style={styles.padded}
        />
        {matches.length > 0 && (
          <View>
            <SectionHeader
              title="In your library"
              right={<Text style={styles.note}>Works offline</Text>}
              style={styles.padded}
            />
            {matches.map(({ song, source }) => (
              <SongRow
                key={song.id}
                song={song}
                subtitle={`${song.artistName} · ${source}`}
                onPress={(s) =>
                  !online && source !== 'Downloaded'
                    ? showToast('Not downloaded · connect to play')
                    : void playSongs([s], 0)
                }
                onLongPress={setSheetSong}
                isPlaying={currentSongId === song.id}
                dimmed={!online && source !== 'Downloaded'}
              />
            ))}
          </View>
        )}
      </View>
    );
  }

  const idle = submitted === '';
  const blankSlate = idle && searchHistory.length === 0 && charts.length === 0;

  return (
    <View style={[styles.container, { paddingTop: top + spacing.sm }]}>
      <Text style={styles.title} accessibilityRole="header">
        Search
      </Text>

      {/* The whole bar focuses the field: the native field itself is only as tall as its text */}
      <Pressable
        style={[styles.searchBar, !idle && styles.searchBarActive]}
        onPress={openKeyboard}
        accessible={false}
      >
        <AppIcon name="search" size={20} color={colors.textSecondary} />
        <ThemedTextInput
          key={inputKey}
          ref={inputRef}
          autoFocus={focusRequest?.key === inputKey}
          containerStyle={styles.input}
          defaultValue={query}
          onChangeText={handleChangeText}
          onSubmitEditing={runSearch}
          placeholder="Songs, artists, albums…"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {searching ? (
          <BusyIndicator size={22} accessibilityLabel="Searching" style={styles.busy} />
        ) : (
          query.length > 0 && (
            <ThemedIconButton
              icon="close"
              label="Clear search"
              size={40}
              color={colors.textSecondary}
              onPress={clearField}
            />
          )
        )}
      </Pressable>

      {/* Any touch here (tap or scroll) dismisses the keyboard. RN's Keyboard.dismiss only tracks
          RN TextInputs, so blur the native field directly. */}
      <ScrollView
        style={styles.body}
        onTouchStart={() => inputRef.current?.blur()}
        contentContainerStyle={[
          styles.bodyContent,
          { paddingBottom: spacing.xxl + miniPlayerInset },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {idle && (
          <>
            <RecentSearches
              history={searchHistory}
              onSelect={handleHistorySelect}
              onRemove={removeSearchHistory}
              onClear={clearSearchHistory}
            />
            <TrendingCharts charts={charts} onPress={openItem} />
            {blankSlate && (
              <Text style={styles.hint}>Search songs, artists, albums and playlists.</Text>
            )}
          </>
        )}
        {!idle && searching && <SearchSkeleton />}
        {!idle && failed && renderFailed()}
        {!idle && results !== undefined && renderResults(results)}
      </ScrollView>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  title: {
    ...typography.screenTitle,
    color: colors.text,
    paddingHorizontal: screenPadding,
    marginBottom: spacing.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    marginHorizontal: screenPadding,
    marginBottom: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xxs,
    borderRadius: radii.card,
    borderWidth: 2,
    borderColor: colors.surfaceHigh,
    backgroundColor: colors.surfaceHigh,
  },
  searchBarActive: { borderColor: colors.accent },
  input: { flex: 1 },
  busy: { marginRight: spacing.sm },
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, gap: sectionGap },
  padded: { marginHorizontal: screenPadding },
  results: { gap: sectionGap },
  section: { gap: spacing.xs + 2 },
  cardList: { paddingHorizontal: screenPadding, gap: spacing.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
  },
  note: { ...typography.caption, color: colors.textSecondary },
  noResults: { paddingTop: spacing.xxl },
  hint: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
});

export default profiled('Search tab', SearchScreen);
