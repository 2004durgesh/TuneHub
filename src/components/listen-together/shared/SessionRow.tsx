import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing, typography } from '@/theme';

type Props = {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** Buttons, a switch or a status at the row's end */
  trailing?: ReactNode;
  /** A line under it, between rows of one card */
  divider?: boolean;
  /** Lets a long title wrap (setting rows) instead of truncating (names) */
  wrap?: boolean;
  onPress?: () => void;
};

/** A row in a Listen Together card: leading, a title over a subtitle, then `trailing` */
export function SessionRow({ leading, title, subtitle, trailing, divider, wrap, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: colors.surfaceHigh } : undefined}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}
    >
      {leading}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={wrap ? undefined : 1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={wrap ? undefined : 1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 64,
    paddingVertical: 10,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceHighest,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
