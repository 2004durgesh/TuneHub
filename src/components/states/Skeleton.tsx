import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, LinearGradient, Path, Skia, vec } from 'react-native-skia';

import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { colors, motion, radii, spacing } from '@/theme';

export type SkeletonShape = { x: number; y: number; w: number; h: number; r: number };

const BAND = 240;
const HIGHLIGHT = ['rgba(255,246,230,0)', colors.shimmer, 'rgba(255,246,230,0)'];

type Props = {
  shapes: readonly SkeletonShape[];
  width: number;
  height: number;
  /** Read by screen readers in place of the shapes, e.g. "Loading Home". */
  label: string;
  style?: StyleProp<ViewStyle>;
};

/** Placeholder blocks in one canvas, swept by a single highlight band (static under reduced motion). */
export function Skeleton({ shapes, width, height, label, style }: Props) {
  const allowed = useMotionAllowed();
  // Off its resting value so the mount effect always changes it (see StateGlyph).
  const sweep = useSharedValue(-BAND - 1);

  useEffect(() => {
    if (!allowed) {
      sweep.set(-BAND);
      return;
    }
    sweep.set(-BAND);
    sweep.set(
      withRepeat(
        withTiming(width + BAND, {
          duration: motion.shimmer.period,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
      ),
    );
  }, [allowed, width, sweep]);

  const builder = Skia.PathBuilder.Make();
  for (const s of shapes) {
    builder.addRRect(Skia.RRectXY(Skia.XYWHRect(s.x, s.y, s.w, s.h), s.r, s.r));
  }
  const blocks = builder.build();
  const start = useDerivedValue(() => vec(sweep.get(), 0));
  const end = useDerivedValue(() => vec(sweep.get() + BAND, BAND * 0.18));

  return (
    <View
      style={[{ width, height }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <Canvas style={{ width, height }}>
        <Path path={blocks} color={colors.surfaceElevated} />
        <Path path={blocks}>
          <LinearGradient start={start} end={end} colors={HIGHLIGHT} />
        </Path>
      </Canvas>
    </View>
  );
}

// ── Layout helpers: shapes in the sizes the screen boards use ──────────────────────────────────

export const SONG_ROW_SKELETON_HEIGHT = 64;

/** Song rows: 48 art (or a short index bar) + two text bars. */
export function songRowShapes(
  count: number,
  width: number,
  top = 0,
  leading: 'art' | 'index' = 'art',
): SkeletonShape[] {
  const shapes: SkeletonShape[] = [];
  for (let i = 0; i < count; i++) {
    const y = top + i * SONG_ROW_SKELETON_HEIGHT;
    const textX = leading === 'art' ? 48 + spacing.sm : 24 + spacing.sm;
    if (leading === 'art') shapes.push({ x: 0, y: y + 8, w: 48, h: 48, r: radii.sm });
    else shapes.push({ x: 2, y: y + 26, w: 20, h: 12, r: 4 });
    shapes.push({ x: textX, y: y + 16, w: (width - textX) * 0.62, h: 14, r: 4 });
    shapes.push({ x: textX, y: y + 38, w: (width - textX) * 0.36, h: 12, r: 4 });
  }
  return shapes;
}

/** A row of square cards with two caption bars, clipped by the width. */
export function cardRowShapes(width: number, size: number, top = 0): SkeletonShape[] {
  const shapes: SkeletonShape[] = [];
  for (let x = 0; x < width; x += size + spacing.sm) {
    shapes.push({ x, y: top, w: size, h: size, r: radii.lg });
    shapes.push({ x, y: top + size + 10, w: size * 0.78, h: 12, r: 4 });
    shapes.push({ x, y: top + size + 30, w: size * 0.52, h: 12, r: 4 });
  }
  return shapes;
}
