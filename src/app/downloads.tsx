import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { showAlert } from '@/components/native/alert/Alert';
import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { AppIcon } from '@/components/app-icon';
import { Artwork } from '@/components/Artwork';
import { DownloadStatus } from '@/components/DownloadStatus';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { ProgressRing } from '@/components/native/progress/ProgressRing';
import { useHeaderInset } from '@/components/navigation/headers';
import { SongActionSheet } from '@/components/SongActionSheet';
import { LazyList } from '@/components/native/lazy-list/LazyList';
import { SONG_ROW_HEIGHT, SongRow } from '@/components/SongRow';
import { StatePanel } from '@/components/states/StatePanel';
import {
  cancelCollectionDownloads,
  removeCollectionDownloads,
  useDownloadCollections,
  useDownloads,
} from '@/hooks/useDownloads';
import { useMiniPlayerInset } from '@/hooks/useMiniPlayerPlacement';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { colors, radii, screenPadding, spacing, typography } from '@/theme';
import type { Download, DownloadCollection, Song } from '@/types';

const formatSize = (bytes: number) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : `${(bytes / 1024 ** 2).toFixed(bytes >= 100 * 1024 ** 2 ? 0 : 1)} MB`;
const songCount = (count: number) => `${count} ${count === 1 ? 'song' : 'songs'}`;
const isActive = (d: Download) => d.status === 'queued' || d.status === 'downloading';
const kindLabel = (c: DownloadCollection) => (c.kind === 'album' ? 'Album' : 'Playlist');

type Header =
  | { type: 'group'; label: string }
  | { type: 'active'; collection: DownloadCollection; items: Download[] }
  | { type: 'saved'; collection: DownloadCollection; items: Download[]; expanded: boolean }
  | { type: 'none' };

type Section = { key: string; header: Header; failed?: boolean; queue: Song[]; data: Download[] };

// The sections as one native list: each one's header (when it has one), then its rows
type Entry =
  | { kind: 'header'; key: string; header: Exclude<Header, { type: 'none' }> }
  | { kind: 'row'; key: string; download: Download; section: Section };

function toEntries(sections: Section[]): Entry[] {
  return sections.flatMap((section): Entry[] => {
    const { header } = section;
    const rows = section.data.map((download): Entry => ({
      kind: 'row',
      key: `${section.key}:${download.song.id}`,
      download,
      section,
    }));
    return header.type === 'none'
      ? rows
      : [{ kind: 'header', key: `header:${section.key}`, header }, ...rows];
  });
}

// ── Collection headers ────────────────────────────────────────────────────────

function ActiveHeader({
  collection,
  items,
}: {
  collection: DownloadCollection;
  items: Download[];
}) {
  const done = items.filter((d) => d.status === 'completed').length;
  const progress =
    items.reduce((sum, d) => sum + (d.status === 'completed' ? 1 : d.progress), 0) /
    Math.max(items.length, 1);

  function stop() {
    showAlert('Stop Downloading?', 'Songs that already finished stay on this device.', [
      { text: 'Keep Downloading', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: () => cancelCollectionDownloads(collection.id),
      },
    ]);
  }

  return (
    <View style={[styles.collection, styles.activeCard]}>
      <Artwork uri={collection.artworkUrl} size={44} borderRadius={radii.xs} />
      <View style={styles.collectionText}>
        <Text style={styles.collectionTitle} numberOfLines={1}>
          {collection.title}
        </Text>
        <Text style={styles.collectionDetail} numberOfLines={1}>
          {`${kindLabel(collection)} · ${done} of ${items.length} · 2 at a time`}
        </Text>
      </View>
      <ProgressRing
        progress={progress}
        size={32}
        wavy
        accessibilityLabel={`${collection.title}, ${done} of ${items.length} downloaded`}
      />
      <ThemedIconButton
        icon="stop"
        label={`Stop downloading ${collection.title}`}
        onPress={stop}
        color={colors.accent}
        size={44}
      />
    </View>
  );
}

type SavedHeaderProps = {
  collection: DownloadCollection;
  items: Download[];
  expanded: boolean;
  onToggle: () => void;
};

function SavedHeader({ collection, items, expanded, onToggle }: SavedHeaderProps) {
  const completed = items.filter((d) => d.status === 'completed');
  const bytes = completed.reduce((sum, d) => sum + d.bytes, 0);
  const count =
    completed.length === items.length
      ? songCount(items.length)
      : `${completed.length}/${songCount(items.length)}`;

  function handleRemove() {
    showAlert(
      'Remove Downloads?',
      `${collection.title} will be removed from this device. Songs you downloaded on their own stay.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeCollectionDownloads(collection.id),
        },
      ],
    );
  }

  return (
    <Pressable
      onPress={onToggle}
      onLongPress={handleRemove}
      android_ripple={{ color: colors.surfaceHigh }}
      style={styles.collection}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint="Long-press to remove"
    >
      <Artwork uri={collection.artworkUrl} size={48} borderRadius={radii.sm} />
      <View style={styles.collectionText}>
        <Text style={styles.collectionTitle} numberOfLines={1}>
          {collection.title}
        </Text>
        <Text style={styles.collectionDetail} numberOfLines={1}>
          {`${kindLabel(collection)} · ${count} · ${formatSize(bytes)}`}
        </Text>
      </View>
      <AppIcon
        name={expanded ? 'chevronDown' : 'chevronRight'}
        size={20}
        color={colors.textTertiary}
      />
    </Pressable>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function DownloadsScreen() {
  const miniPlayerInset = useMiniPlayerInset();
  const headerInset = useHeaderInset();
  const router = useRouter();
  const { downloads, byId, downloadSong, removeAllDownloads } = useDownloads();
  const collections = useDownloadCollections();
  const currentSongId = useCurrentSongId();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [addToPlaylistSong, setAddToPlaylistSong] = useState<Song | null>(null);

  const completed = downloads.filter((d) => d.status === 'completed');
  const totalBytes = completed.reduce((sum, d) => sum + d.bytes, 0);

  // Groups: in progress (per collection, then single songs), failed, saved collections, songs.
  const grouped = new Set<string>();
  const activeSections: Section[] = [];
  const savedSections: Section[] = [];
  for (const collection of collections) {
    const items = collection.songIds.map((id) => byId[id]).filter((d): d is Download => d != null);
    items.forEach((d) => grouped.add(d.song.id));
    const queue = items.map((d) => d.song);
    if (items.some(isActive)) {
      activeSections.push({
        key: `active:${collection.id}`,
        header: { type: 'active', collection, items },
        queue,
        data: items.filter(isActive),
      });
    } else {
      const open = expanded.has(collection.id);
      savedSections.push({
        key: collection.id,
        header: { type: 'saved', collection, items, expanded: open },
        queue,
        data: open ? items.filter((d) => d.status === 'completed') : [],
      });
    }
  }
  const loose = downloads.filter((d) => d.single || !grouped.has(d.song.id));
  const looseActive = loose.filter(isActive);
  const failed = downloads.filter((d) => d.status === 'failed');
  const looseDone = loose.filter((d) => d.status === 'completed');

  const sections: Section[] = [];
  if (activeSections.length > 0 || looseActive.length > 0) {
    sections.push({
      key: 'h-active',
      header: { type: 'group', label: 'In progress' },
      queue: [],
      data: [],
    });
    sections.push(...activeSections);
    if (looseActive.length > 0) {
      sections.push({
        key: 'active-songs',
        header: { type: 'none' },
        queue: looseActive.map((d) => d.song),
        data: looseActive,
      });
    }
  }
  if (failed.length > 0) {
    sections.push({
      key: 'failed',
      header: { type: 'group', label: 'Needs attention' },
      failed: true,
      queue: failed.map((d) => d.song),
      data: failed,
    });
  }
  if (savedSections.length > 0) {
    sections.push({
      key: 'h-saved',
      header: { type: 'group', label: 'Albums & playlists' },
      queue: [],
      data: [],
    });
    sections.push(...savedSections);
  }
  if (looseDone.length > 0) {
    sections.push({
      key: 'songs',
      header: { type: 'group', label: 'Songs' },
      queue: looseDone.map((d) => d.song),
      data: looseDone,
    });
  }

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleRemoveAll() {
    showAlert('Remove All Downloads', 'Downloaded songs will be deleted from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: removeAllDownloads },
    ]);
  }

  const entries = toEntries(sections);

  function renderRow(download: Download, section: Section) {
    const row = (
      <SongRow
        song={download.song}
        subtitle={section.failed ? 'Failed · try again' : undefined}
        onPress={(song) => {
          const queue = section.queue;
          void playSongs(
            queue,
            Math.max(
              0,
              queue.findIndex((s) => s.id === song.id),
            ),
          );
        }}
        onLongPress={setSelectedSong}
        isPlaying={currentSongId === download.song.id}
        rightElement={
          <DownloadStatus download={download} onRetry={() => downloadSong(download.song)} />
        }
      />
    );
    return section.failed ? <View style={styles.failedRow}>{row}</View> : row;
  }

  const header =
    completed.length > 0 ? (
      <Text style={styles.summary}>
        {`${songCount(completed.length)} · ${formatSize(totalBytes)} on this phone`}
      </Text>
    ) : undefined;

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerRight:
            downloads.length > 0
              ? () => (
                  <ThemedIconButton
                    icon="trash"
                    label="Remove all downloads"
                    onPress={handleRemoveAll}
                    size={44}
                  />
                )
              : undefined,
        }}
      />

      {downloads.length === 0 ? (
        <>
          {header}
          <StatePanel
            glyph="download"
            title="Nothing saved for offline"
            body="Download a song from its menu, or a whole album or playlist from its page. It plays with no connection and stays until you remove it."
            primary={{ label: 'Find something to save', onPress: () => router.navigate('/') }}
            style={{ paddingBottom: spacing.xxl + miniPlayerInset }}
          />
        </>
      ) : (
        <LazyList
          data={entries}
          keyExtractor={(entry) => entry.key}
          estimatedItemSize={SONG_ROW_HEIGHT}
          header={<View style={{ paddingTop: headerInset + spacing.sm }}>{header}</View>}
          bottomInset={spacing.xxl + miniPlayerInset}
          renderItem={({ item: entry }) => {
            if (entry.kind === 'row') return renderRow(entry.download, entry.section);
            const h = entry.header;
            switch (h.type) {
              case 'group':
                return <Text style={styles.groupLabel}>{h.label}</Text>;
              case 'active':
                return <ActiveHeader collection={h.collection} items={h.items} />;
              case 'saved':
                return (
                  <SavedHeader
                    collection={h.collection}
                    items={h.items}
                    expanded={h.expanded}
                    onToggle={() => toggle(h.collection.id)}
                  />
                );
            }
          }}
        />
      )}

      <SongActionSheet
        song={selectedSong}
        onClose={() => setSelectedSong(null)}
        onAddToPlaylist={() => setAddToPlaylistSong(selectedSong)}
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
  summary: {
    ...typography.metadata,
    fontSize: 14,
    color: colors.textSecondary,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.xs,
  },
  groupLabel: {
    ...typography.overline,
    color: colors.textSecondary,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.lg - 2,
    paddingBottom: spacing.xs,
  },
  collection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
    minHeight: 64,
  },
  activeCard: {
    marginHorizontal: spacing.xs,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xxs,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  collectionText: { flex: 1, gap: 2 },
  collectionTitle: { ...typography.bodyStrong, color: colors.text },
  collectionDetail: { ...typography.metadata, color: colors.textSecondary },
  failedRow: {
    marginHorizontal: spacing.xs,
    marginBottom: spacing.xxs,
    borderRadius: radii.lg,
    backgroundColor: colors.errorSurface,
    overflow: 'hidden',
  },
});
