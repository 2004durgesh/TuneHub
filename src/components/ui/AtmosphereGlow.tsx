import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Circle, RadialGradient, vec } from 'react-native-skia';

import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { useSettingsStore } from '@/store';
import { glowTones, motion } from '@/theme';
import type { ArtworkColors } from '@/types';

type Props = {
  /** Home: the playing song's palette. Album / Artist: their own artwork's. */
  palette: ArtworkColors | null;
  height?: number;
};

const clear = (hex: string) => hex.slice(0, 7) + '00';

/** Two soft blobs behind a page header, drifting slowly. Nothing without a palette or atmosphere. */
export function AtmosphereGlow({ palette, height = 520 }: Props) {
  const { width } = useWindowDimensions();
  const atmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const allowed = useMotionAllowed();
  // Off their resting values so the mount effect always changes them (see StateGlyph).
  const driftA = useSharedValue(0.001);
  const driftB = useSharedValue(0.001);

  useEffect(() => {
    if (!allowed) {
      driftA.set(0);
      driftB.set(0);
      return;
    }
    const loop = (period: number) =>
      withRepeat(
        withTiming(1, { duration: period / 2, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
    driftA.set(loop(motion.drift.periods[0]));
    driftB.set(loop(motion.drift.periods[1]));
  }, [allowed, driftA, driftB]);

  const travel = motion.drift.travel;
  const rA = width * 0.62;
  const rB = width * 0.5;
  const centerA = useDerivedValue(() =>
    vec(width * 0.12 + driftA.get() * travel, height * 0.08 + driftA.get() * travel * 0.75),
  );
  const centerB = useDerivedValue(() =>
    vec(width * 0.95 - driftB.get() * travel, height * 0.16 + driftB.get() * travel * 0.5),
  );

  const tones = glowTones(palette);
  if (!atmosphere || !tones) return null;

  return (
    <Canvas style={[styles.canvas, { width, height }]} pointerEvents="none">
      <Circle c={centerA} r={rA}>
        <RadialGradient c={centerA} r={rA} colors={[tones[0], clear(tones[0])]} />
      </Circle>
      <Circle c={centerB} r={rB}>
        <RadialGradient c={centerB} r={rB} colors={[tones[1], clear(tones[1])]} />
      </Circle>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', top: 0, left: 0 },
});
