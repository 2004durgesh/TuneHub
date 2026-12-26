import {
  CircularProgressIndicator,
  CircularWavyProgressIndicator,
  Host,
} from '@expo/ui/jetpack-compose';
import { size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

export type ProgressRingProps = {
  /** 0–1; null spins, for a wait of unknown length (buffering). */
  progress: number | null;
  size?: number;
  /** M3 Expressive wavy ring (Android); a plain bar on iOS either way. */
  wavy?: boolean;
  accessibilityLabel?: string;
  /** Centred over the ring (e.g. the stop square on Download all). Android only. */
  children?: ReactNode;
};

/** Progress ring: Compose's. iOS: a SwiftUI capacity gauge (`.ios.tsx`). */
export function ProgressRing({
  progress,
  size = 20,
  wavy = false,
  accessibilityLabel,
  children,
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
      {children != null && <View style={styles.center}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
