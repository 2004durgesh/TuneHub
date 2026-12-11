import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  /** Second line, e.g. "Showing Home as of 3 h ago". */
  detail: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
};

export function OfflineBanner({ detail, action, style }: Props) {
  return (
    <View style={[styles.banner, style]} accessibilityRole="summary">
      <AppIcon name="offline" size={20} color={colors.textSecondary} />
      <View style={styles.text}>
        <Text style={styles.title}>{"You're offline"}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      {action != null && (
        <ThemedButton
          label={action.label}
          onPress={action.onPress}
          variant="tonal"
          size="compact"
          color={colors.onAccentContainer}
        />
      )}
    </View>
  );
}

/** "3 h", "12 min", "2 days" — how old the cached data is. */
export function formatAge(since: number, now = Date.now()): string {
  const minutes = Math.max(1, Math.round((now - since) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs - 2,
    paddingLeft: spacing.sm + 2,
    paddingRight: spacing.xs - 2,
    minHeight: 56,
    borderRadius: radii.card,
    backgroundColor: colors.surfaceHigh,
  },
  text: { flex: 1, gap: 2 },
  title: { ...typography.label, color: colors.text },
  detail: {
    ...typography.caption,
    fontFamily: typography.metadata.fontFamily,
    color: colors.textSecondary,
  },
});
