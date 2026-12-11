import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { AppIcon } from '@/components/app-icon';
import { LinearProgress } from '@/components/native/progress/LinearProgress';
import { useOnline } from '@/hooks/useOnline';
import { useDownloadStore } from '@/store';
import { colors, radii, spacing, tabularNums, typography } from '@/theme';

const MB = 1024 * 1024;

type Props = { songIds: readonly string[] };

/** Under the header actions: download progress while a download runs, the offline note offline. */
export function CollectionStatusStrip({ songIds }: Props) {
  const online = useOnline();
  const stats = useDownloadStore(
    useShallow((s) => {
      let done = 0;
      let active = 0;
      let partial = 0;
      let bytes = 0;
      for (const id of songIds) {
        const d = s.downloads[id];
        if (!d) continue;
        if (d.status === 'completed') {
          done++;
          bytes += d.bytes;
        } else if (d.status === 'downloading') {
          active++;
          partial += d.progress;
        } else if (d.status === 'queued') {
          active++;
        }
      }
      return { done, active, partial, bytes };
    }),
  );
  const total = songIds.length;

  if (!online) {
    return (
      <View style={styles.strip}>
        <AppIcon name="offline" size={20} color={colors.textSecondary} />
        <Text style={styles.note}>
          <Text style={styles.strong}>Offline. </Text>
          {stats.done === 0
            ? "None of these songs are downloaded, so they play once you're back online."
            : `${stats.done} of ${total} songs ${stats.done === 1 ? 'is' : 'are'} downloaded, and Play sticks to those.`}
        </Text>
      </View>
    );
  }

  if (stats.active === 0 || total === 0) return null;

  return (
    <View style={[styles.strip, styles.column]}>
      <View style={styles.row}>
        <Text style={styles.strong}>{`Downloading ${stats.done} of ${total}`}</Text>
        <Text style={styles.note}>{`${Math.round(stats.bytes / MB)} MB so far`}</Text>
      </View>
      <LinearProgress progress={(stats.done + stats.partial) / total} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.card,
    backgroundColor: colors.surfaceElevated,
  },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  strong: { ...typography.label, fontSize: 13, color: colors.text, ...tabularNums },
  note: {
    ...typography.metadata,
    flexShrink: 1,
    color: colors.textSecondary,
    ...tabularNums,
  },
});
