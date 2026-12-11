import { Host, LoadingIndicator } from '@expo/ui/jetpack-compose';
import { size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors } from '@/theme';

export type BusyIndicatorProps = {
  size?: number;
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Indeterminate: Compose's M3 Expressive LoadingIndicator. iOS: SwiftUI ProgressView spinner. */
export function BusyIndicator({
  size = 24,
  color = colors.accent,
  accessibilityLabel,
  style,
}: BusyIndicatorProps) {
  return (
    <View accessible accessibilityLabel={accessibilityLabel} accessibilityRole="progressbar">
      <Host style={[{ width: size, height: size }, style]} colorScheme="dark">
        <LoadingIndicator color={color} modifiers={[sizeModifier(size, size)]} />
      </Host>
    </View>
  );
}
