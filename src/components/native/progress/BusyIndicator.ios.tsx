import { Host, ProgressView } from '@expo/ui/swift-ui';
import { controlSize, tint } from '@expo/ui/swift-ui/modifiers';

import { View } from 'react-native';

import { colors } from '@/theme';
import type { BusyIndicatorProps } from './BusyIndicator';

export function BusyIndicator({
  size = 24,
  color = colors.accent,
  accessibilityLabel,
  style,
}: BusyIndicatorProps) {
  return (
    <View accessible accessibilityLabel={accessibilityLabel} accessibilityRole="progressbar">
      <Host matchContents style={style} colorScheme="dark">
        <ProgressView modifiers={[tint(color), controlSize(size >= 32 ? 'large' : 'regular')]} />
      </Host>
    </View>
  );
}
