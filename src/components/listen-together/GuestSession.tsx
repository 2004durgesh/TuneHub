import { Host, Slider } from '@expo/ui';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { leaveSession } from '@/services/listen-together';
import { useSessionStore, useSettingsStore } from '@/store';
import { colors, spacing, typography } from '@/theme';

import { ReactionBar } from './ReactionBar';
import { sessionStyles } from './sessionStyles';
import { syncLabel } from './syncLabel';

const MAX_OFFSET_MS = 300;

const offsetLabel = (offset: number) =>
  offset === 0 ? '0 ms' : `${offset > 0 ? '+' : ''}${offset} ms`;

/** Following a host: how in sync this device is, its delay offset, reactions, leave */
export function GuestSession() {
  const host = useSessionStore((s) => s.hostName) ?? 'the host';
  const drift = useSessionStore((s) => s.driftMs);
  const offset = useSettingsStore((s) => s.syncOffsetMs);
  const setOffset = useSettingsStore((s) => s.setSyncOffsetMs);

  return (
    <View>
      <View style={sessionStyles.header}>
        <Text style={sessionStyles.title}>Listening with {host}</Text>
        <Text style={sessionStyles.subtitle}>{syncLabel(drift)}</Text>
      </View>

      <ReactionBar />
      <View style={sessionStyles.divider} />

      <View style={styles.offset}>
        <View style={styles.offsetHeader}>
          <Text style={styles.offsetTitle}>Sync offset</Text>
          <Text style={styles.offsetValue}>{offsetLabel(offset)}</Text>
        </View>
        <Text style={sessionStyles.subtitle}>
          Turn it up if this phone sounds late, as with Bluetooth speakers or headphones
        </Text>
        <Host matchContents={{ vertical: true }} style={styles.slider} colorScheme="dark">
          <Slider
            value={offset}
            onValueChange={(value) => setOffset(Math.round(value / 10) * 10)}
            min={-MAX_OFFSET_MS}
            max={MAX_OFFSET_MS}
            step={10}
          />
        </Host>
      </View>

      <View style={sessionStyles.actions}>
        <ThemedButton
          label="Leave"
          variant="text"
          color={colors.error}
          onPress={() => void leaveSession()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  offset: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xxs,
  },
  offsetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  offsetTitle: {
    ...typography.body,
    color: colors.text,
  },
  offsetValue: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  slider: {
    marginTop: spacing.xs,
  },
});
