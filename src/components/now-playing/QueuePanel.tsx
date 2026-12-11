import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EdgeFadeItem, useEdgeFade } from '@/components/EdgeFade';
import { SONG_LIST_WINDOW, SongRow } from '@/components/SongRow';
import { StatePanel } from '@/components/states/StatePanel';
import { playSongs, useCurrentSongId } from '@/hooks/usePlayer';
import { useQueue } from '@/services/player';
import { usePlayerStore } from '@/store';
import { colors, spacing, typography } from '@/theme';
import type { Song } from '@/types';

type Item =
  | { kind: 'label'; key: string; text: string }
  | { kind: 'song'; key: string; song: Song; index: number }
  | { kind: 'empty'; key: string };

/** The live queue in place of the artwork: what's playing, then what plays next. */
export function QueuePanel() {
  const { queue } = useQueue();
  const currentSongId = useCurrentSongId();
  const shuffle = usePlayerStore((s) => s.shuffle);
  const fade = useEdgeFade();

  const at = Math.max(
    0,
    queue.findIndex((s) => s.id === currentSongId),
  );
  const items: Item[] = [];
  if (queue.length > 0) {
    items.push({ kind: 'label', key: 'now', text: 'NOW PLAYING' });
    items.push({ kind: 'song', key: `${queue[at].id}-${at}`, song: queue[at], index: at });
    items.push({ kind: 'label', key: 'next', text: shuffle ? 'UP NEXT · SHUFFLED' : 'UP NEXT' });
    if (at + 1 >= queue.length) items.push({ kind: 'empty', key: 'empty' });
    for (let i = at + 1; i < queue.length; i++) {
      items.push({ kind: 'song', key: `${queue[i].id}-${i}`, song: queue[i], index: i });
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
          return <Text style={styles.label}>{item.text}</Text>;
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
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxs,
  },
  empty: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
});
