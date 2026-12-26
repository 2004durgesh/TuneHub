import { Gauge, Host } from '@expo/ui/swift-ui';
import { frame, gaugeStyle, scaleEffect, tint } from '@expo/ui/swift-ui/modifiers';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { colors } from '@/theme';
import type { ProgressRingProps } from './ProgressRing';

// SwiftUI's capacity gauge: a determinate ring at a fixed size, scaled to `size`
const GAUGE_SIZE = 58;
// No spinning ring in SwiftUI: a quarter of the gauge, turning
const SPIN_ARC = 0.25;
const SPIN = {
  from: { transform: [{ rotate: '0deg' }] },
  to: { transform: [{ rotate: '360deg' }] },
};

export function ProgressRing({
  progress,
  size = 20,
  accessibilityLabel,
  children,
}: ProgressRingProps) {
  const motion = useMotionAllowed();
  const spinning = progress === null;
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={
        spinning ? undefined : { min: 0, max: 100, now: Math.round(progress * 100) }
      }
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          spinning &&
            motion && {
              animationName: SPIN,
              animationDuration: '1s',
              animationIterationCount: 'infinite',
              animationTimingFunction: 'linear',
            },
        ]}
      >
        <Host style={StyleSheet.absoluteFill} colorScheme="dark">
          <Gauge
            value={progress ?? SPIN_ARC}
            modifiers={[
              gaugeStyle('circularCapacity'),
              tint(colors.accent),
              scaleEffect(size / GAUGE_SIZE),
              // Centred: the host lays the gauge out from its corner at its own size
              frame({ width: size, height: size }),
            ]}
          />
        </Host>
      </Animated.View>
      {children != null && <View style={styles.center}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
