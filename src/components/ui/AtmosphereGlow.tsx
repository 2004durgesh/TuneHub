import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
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

// Drawn at 1/SCALE resolution and scaled up, and moved only motion.drift.fps times a second, like
// PlayerBackdrop: the blobs are soft and the drift slow, so it looks the same. At full resolution
// and 60 fps it cost Home ~60% of a core on the emulator, playing or paused.
const SCALE = 4;
const FRAME_MS = 1000 / motion.drift.fps;

const clear = (hex: string) => hex.slice(0, 7) + '00';

// 0 → 1 → 0 over `period`, easing in and out at both ends
function pingPong(time: number, period: number) {
  'worklet';
  return (1 - Math.cos((2 * Math.PI * (time % period)) / period)) / 2;
}

/** Two soft blobs behind a page header, drifting slowly. Nothing without a palette or atmosphere. */
export function AtmosphereGlow({ palette, height = 520 }: Props) {
  const window = useWindowDimensions();
  const width = window.width / SCALE;
  const canvasHeight = height / SCALE;
  const atmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const allowed = useMotionAllowed();
  // Off their resting values so a still canvas still changes once (see StateGlyph).
  const driftA = useSharedValue(0.001);
  const driftB = useSharedValue(0.001);
  const lastTick = useSharedValue(-FRAME_MS);

  const frames = useFrameCallback(({ timeSinceFirstFrame }) => {
    if (timeSinceFirstFrame - lastTick.get() < FRAME_MS) return;
    lastTick.set(timeSinceFirstFrame);
    driftA.set(pingPong(timeSinceFirstFrame, motion.drift.periods[0]));
    driftB.set(pingPong(timeSinceFirstFrame, motion.drift.periods[1]));
  }, false);

  // Reduced motion can change while the page stays mounted (Settings pushes over it)
  useEffect(() => {
    frames.setActive(allowed);
    if (!allowed) {
      driftA.set(0);
      driftB.set(0);
    }
  }, [allowed, frames, driftA, driftB]);

  const travel = motion.drift.travel / SCALE;
  const rA = width * 0.62;
  const rB = width * 0.5;
  const centerA = useDerivedValue(() =>
    vec(width * 0.12 + driftA.get() * travel, canvasHeight * 0.08 + driftA.get() * travel * 0.75),
  );
  const centerB = useDerivedValue(() =>
    vec(width * 0.95 - driftB.get() * travel, canvasHeight * 0.16 + driftB.get() * travel * 0.5),
  );

  const tones = glowTones(palette);
  if (!atmosphere || !tones) return null;

  return (
    <Canvas style={[styles.canvas, { width, height: canvasHeight }]} pointerEvents="none">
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
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    transformOrigin: 'top left',
    transform: [{ scale: SCALE }],
  },
});
