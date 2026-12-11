import type { WithSpringConfig, WithTimingConfig } from 'react-native-reanimated';

export const springs: Record<'snappy' | 'smooth' | 'gentle', WithSpringConfig> = {
  snappy: { damping: 20, stiffness: 300, mass: 1 },
  smooth: { damping: 25, stiffness: 200, mass: 1 },
  gentle: { damping: 30, stiffness: 150, mass: 1 },
};

export const timings: Record<'fast' | 'base' | 'slow' | 'atmosphere', WithTimingConfig> = {
  fast: { duration: 150 },
  base: { duration: 250 },
  slow: { duration: 400 },
  atmosphere: { duration: 600 },
};

// Loops and transitions from the motion spec. Every loop checks useMotionAllowed().
export const motion = {
  shimmer: { period: 1600, fps: 24 },
  eq: { period: 900, phase: 300, min: 0.35 },
  wave: { amplitude: 3, wavelength: 24, period: 1200, stroke: 3.5 },
  drift: { periods: [14000, 18000], travel: 24, scaleMin: 0.94, scaleMax: 1.08, fps: 24 },
  spinner: { period: 1000, showAfter: 300 },
  pulse: { period: 1400, min: 0.35 },
  breathe: { period: 4000, scale: 1.06 },
  enter: { duration: 500, offsetY: 8, stagger: 40, easing: [0.2, 0.8, 0.2, 1] },
  press: { scale: 0.97, opacity: 0.85 },
} as const;
