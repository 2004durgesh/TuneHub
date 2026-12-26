import { StyleSheet, Text, View } from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { colors, fonts } from '@/theme';

type Props = {
  /** Shows its first letter */
  name?: string;
  /** Shows an icon instead */
  icon?: IconName;
  /** accent: a host to join · neutral: a guest or a device */
  tone?: 'accent' | 'neutral';
  size?: number;
};

/** A person or device in Listen Together: their initial (or an icon) in a circle */
export function Avatar({ name, icon, tone = 'neutral', size = 40 }: Props) {
  const accent = tone === 'accent';
  const foreground = accent ? colors.onAccentContainer : colors.textSecondary;
  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: accent ? colors.accentContainer : colors.surfaceHighest,
        },
      ]}
    >
      {icon ? (
        <AppIcon name={icon} size={size / 2} color={foreground} />
      ) : (
        <Text style={[styles.initial, { color: foreground, fontSize: size * 0.4 }]}>
          {name?.trim().charAt(0).toUpperCase() || '?'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.extraBold,
  },
});
