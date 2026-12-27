import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import { SessionSwitch } from './SessionSwitch';
import { sessionStyles } from './sessionStyles';

type Props = {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** Buttons or a status at the row's end */
  trailing?: ReactNode;
  /** A switch at the row's end, named by the title */
  toggle?: { value: boolean; onValueChange: (value: boolean) => void };
  /** A line under it, between rows of one card */
  divider?: boolean;
  /** Lets a long title wrap (setting rows) instead of truncating (names) */
  wrap?: boolean;
  onPress?: () => void;
};

/** A row in a Listen Together card: leading, a title over a subtitle, then `trailing` */
export function SessionRow({
  leading,
  title,
  subtitle,
  trailing,
  toggle,
  divider,
  wrap,
  onPress,
}: Props) {
  const end = toggle ? <SessionSwitch label={title} {...toggle} /> : trailing;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: colors.surfaceHigh } : undefined}
      style={({ pressed }) => [
        sessionStyles.cardRow,
        divider && sessionStyles.divider,
        pressed && styles.pressed,
      ]}
    >
      {leading}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={wrap ? undefined : 1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={sessionStyles.secondaryText} numberOfLines={wrap ? undefined : 1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {end ? <View style={styles.trailing}>{end}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
