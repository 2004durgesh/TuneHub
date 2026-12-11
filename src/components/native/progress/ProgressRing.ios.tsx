import { Host, ProgressView } from '@expo/ui/swift-ui';
import { tint } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import { colors } from '@/theme';
import type { ProgressRingProps } from './ProgressRing';

// SwiftUI's determinate ProgressView is a bar, and @expo/ui exposes no circular style, so iOS keeps
// the native bar instead of a drawn ring.
export function ProgressRing({ progress, size = 20, accessibilityLabel }: ProgressRingProps) {
  return (
    <View
      style={{ width: size * 1.8, justifyContent: 'center', minHeight: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
    >
      <Host matchContents={{ vertical: true }} colorScheme="dark">
        <ProgressView value={progress} modifiers={[tint(colors.accent)]} />
      </Host>
    </View>
  );
}
