import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { StateGlyph } from '@/components/states/StateGlyph';
import { usePlayer } from '@/hooks/usePlayer';
import { colors, radii, spacing, typography } from '@/theme';

/**
 * "Couldn't play this song" over the dimmed artwork. NowPlaying renders it above the artwork
 * canvas, which sits over the whole player.
 */
export function FailedCard() {
  const { togglePlayPause, next } = usePlayer();
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.card}>
        <StateGlyph variant="broken" tone="error" width={120} />
        <Text style={styles.title} accessibilityRole="header">
          {"Couldn't play this song"}
        </Text>
        <Text style={styles.body}>The stream failed three times. You may be offline.</Text>
        <View style={styles.actions}>
          <ThemedButton
            label="Try again"
            onPress={togglePlayPause}
            size="compact"
            fill
            style={styles.action}
          />
          <ThemedButton
            label="Skip"
            onPress={() => void next()}
            variant="tonal"
            size="compact"
            fill
            style={styles.action}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.ml,
  },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: spacing.ml,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  title: {
    ...typography.sectionHeader,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  body: {
    ...typography.bodySmall,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xxs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
    alignSelf: 'stretch',
  },
  action: { flex: 1 },
});
