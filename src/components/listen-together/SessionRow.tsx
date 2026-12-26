import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { colors, spacing, typography } from '@/theme';

import { sessionStyles } from './sessionStyles';

type Props = {
  icon: IconName;
  title: string;
  subtitle?: string;
  /** Buttons or a switch at the row's end */
  trailing?: ReactNode;
  onPress?: () => void;
  iconColor?: string;
};

/** A row in the Listen Together sheet: an icon box, a title over a subtitle, then `trailing` */
export function SessionRow({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  iconColor = colors.accent,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: colors.surfaceHigh } : undefined}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={sessionStyles.iconBox}>
        <AppIcon name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.text,
  },
  subtitle: {
    ...typography.metadata,
    color: colors.textSecondary,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
