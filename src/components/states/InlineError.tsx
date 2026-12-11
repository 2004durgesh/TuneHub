import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { colors, radii, spacing, typography } from '@/theme';
import { StateGlyph } from './StateGlyph';

type Props = {
  title: string;
  body?: string;
  onRetry: () => void;
  style?: StyleProp<ViewStyle>;
};

/** One section failed while the rest of the screen is fine. */
export function InlineError({ title, body, onRetry, style }: Props) {
  return (
    <View style={[styles.card, style]}>
      <StateGlyph variant="broken" tone="error" width={40} />
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {body != null && <Text style={styles.body}>{body}</Text>}
      </View>
      <ThemedButton
        label="Retry"
        onPress={onRetry}
        variant="tonal"
        size="compact"
        color={colors.accent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radii.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
  },
  text: { flex: 1, gap: 2 },
  title: { ...typography.label, color: colors.text },
  body: {
    ...typography.caption,
    fontFamily: typography.metadata.fontFamily,
    color: colors.textSecondary,
  },
});
