import { StyleSheet, Text, View } from 'react-native';

import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { colors, radii, spacing, tabularNums, typography } from '@/theme';

import { signedMs } from './signedMs';

// Closer than this, no one hears two phones apart
const IN_SYNC_MS = 30;

type Props = { driftMs: number | null; buffering?: boolean };

/** How in sync a device is: in sync, buffering, syncing, or how far off */
export function SyncChip({ driftMs, buffering = false }: Props) {
  if (buffering || driftMs === null) {
    return (
      <View style={styles.inline}>
        <BusyIndicator size={14} color={colors.textSecondary} />
        <Text style={styles.text}>{buffering ? 'Buffering' : 'Syncing'}</Text>
      </View>
    );
  }
  if (Math.abs(driftMs) < IN_SYNC_MS) {
    return (
      <View style={styles.inline}>
        <View style={styles.dot} />
        <Text style={styles.text}>In sync</Text>
      </View>
    );
  }
  return (
    <View style={styles.chip}>
      <Text style={[styles.chipText, tabularNums]}>{signedMs(driftMs)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  text: {
    ...typography.metadata,
    color: colors.textSecondary,
  },
  chip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radii.xs,
    backgroundColor: colors.warmContainer,
    marginRight: spacing.xs,
  },
  chipText: {
    ...typography.caption,
    color: colors.onWarmContainer,
  },
});
