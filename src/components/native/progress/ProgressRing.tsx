import {
  CircularProgressIndicator,
  CircularWavyProgressIndicator,
  Host,
} from '@expo/ui/jetpack-compose';
import { size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

export type ProgressRingProps = {
  /** 0–1; null spins, for a wait of unknown length (buffering). */
  progress: number | null;
  size?: number;
  /** M3 Expressive wavy ring (Android); iOS's gauge has no wavy kind. */
  wavy?: boolean;
  accessibilityLabel?: string;
};

/** Progress ring: Compose's. iOS: a SwiftUI capacity gauge (`.ios.tsx`). */
export function ProgressRing({
  progress,
  size = 20,
  wavy = false,
  accessibilityLabel,
}: ProgressRingProps) {
  const Indicator = wavy ? CircularWavyProgressIndicator : CircularProgressIndicator;
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={
        progress === null ? undefined : { min: 0, max: 100, now: Math.round(progress * 100) }
      }
    >
      <Host style={StyleSheet.absoluteFill} colorScheme="dark">
        <Indicator
          progress={progress}
          color={colors.accent}
          trackColor={colors.border}
          modifiers={[sizeModifier(size, size)]}
        />
      </Host>
    </View>
  );
}
