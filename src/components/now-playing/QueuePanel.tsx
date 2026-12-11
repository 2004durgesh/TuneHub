import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EdgeFadeItem, useEdgeFade } from '@/components/EdgeFade';
import { SONG_LIST_WINDOW, SongRow } from '@/components/SongRow';
import { StatePanel } from '@/components/states/StatePanel';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { useQueue } from '@/services/player';
import { usePlayerStore, useSettingsStore } from '@/store';
import { playerTones, spacing, typography } from '@/theme';
import type { Song } from '@/types';

type Item =
  | { kind: 'label'; key: string; text: string }
  | { kind: 'song'; key: string; song: Song; index: number }
  | { kind: 'empty'; key: string };

/** The live queue in place of the artwork: what's playing, then what plays next. */
export function QueuePanel() {
  const { queue, fromYou } = useQueue();
  const currentSongId = useCurrentSongId();
  const shuffle = usePlayerStore((s) => s.shuffle);
  const artworkColors = usePlayerStore((s) => s.artworkColors);
  const dynamicAtmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const { secondaryText } = playerTones(artworkColors, dynamicAtmosphere);
  const fade = useEdgeFade();

  const at = Math.max(
    0,
    queue.findIndex((s) => s.id === currentSongId),
  );
  const items: Item[] = [];
  if (queue.length > 0) {
    items.push({ kind: 'label', key: 'now', text: 'NOW PLAYING' });
    items.push({ kind: 'song', key: `${queue[at].id}-${at}`, song: queue[at], index: at });
    const yoursEnd = Math.min(queue.length, at + 1 + fromYou);
    if (yoursEnd > at + 1) items.push({ kind: 'label', key: 'yours', text: 'NEXT FROM YOU' });
    for (let i = at + 1; i < queue.length; i++) {
      if (i === yoursEnd) {
        items.push({
          kind: 'label',
          key: 'next',
          text: shuffle ? 'UP NEXT · SHUFFLED' : 'UP NEXT',
        });
      }
      items.push({ kind: 'song', key: `${queue[i].id}-${i}`, song: queue[i], index: i });
    }
    if (at + 1 >= queue.length) {
      items.push({ kind: 'label', key: 'next', text: 'UP NEXT' });
      items.push({ kind: 'empty', key: 'empty' });
    }
  } else {
    items.push({ kind: 'empty', key: 'empty' });
  }

  return (
    <Animated.FlatList
      {...fade.scrollProps}
      {...SONG_LIST_WINDOW}
      data={items}
      keyExtractor={(item) => item.key}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      renderItem={({ item, index }) => {
        if (item.kind === 'label') {
          return <Text style={[styles.label, { color: secondaryText }]}>{item.text}</Text>;
        }
        if (item.kind === 'empty') {
          return (
            <View style={styles.empty}>
              <StatePanel
                glyph="flat"
                layout="inline"
                title="Nothing queued after this"
                body="Add songs with Play next from any song's menu."
              />
            </View>
          );
        }
        return (
          <EdgeFadeItem frame={fade.frame} index={index}>
            <SongRow
              song={item.song}
              onPress={() => void playSongs(queue, item.index)}
              isPlaying={currentSongId === item.song.id}
              secondaryColor={secondaryText}
              dense
            />
          </EdgeFadeItem>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xl,
  },
  label: {
    ...typography.overline,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm - 2,
    paddingBottom: spacing.xxs,
  },
  empty: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
});
