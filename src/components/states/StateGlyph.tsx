import { useEffect } from 'react';
import { View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, DashPathEffect, Group, Path, Skia, vec } from 'react-native-skia';

import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { colors, motion } from '@/theme';

export type GlyphVariant = 'broken' | 'flat' | 'wave';
export type GlyphTone = 'accent' | 'error' | 'muted';

const path = (d: string) => {
  const parsed = Skia.Path.MakeFromSVGString(d);
  if (!parsed) throw new Error(`StateGlyph: bad path ${d}`);
  return parsed;
};

// The app's wave motif: broken = something failed, flat = nothing here, wave = start something.
const GLYPHS = {
  broken: {
    width: 200,
    height: 64,
    lead: path('M4 32c10-22 20-22 30 0s20 22 30 0 18-20 26-10'),
    rest: [path('M112 42c6 12 14 12 24-10s20-22 30 0 20 22 30 0')],
    dotted: null,
  },
  flat: {
    width: 160,
    height: 40,
    lead: path('M4 20c8-14 14-14 20 0'),
    rest: [path('M136 20c6 12 12 12 20 0')],
    dotted: path('M24 20h112'),
  },
  wave: {
    width: 180,
    height: 48,
    lead: path('M44 24c6-16 12-16 18 0s12 16 18 0 12-16 18 0 12 16 18 0'),
    rest: [path('M4 24h40'), path('M134 24h42')],
    dotted: null,
  },
} as const;

const TONES = { accent: colors.accent, error: colors.error, muted: colors.textTertiary } as const;

type Props = {
  variant: GlyphVariant;
  tone?: GlyphTone;
  width?: number;
  /** Breathes slowly (empty states). Off under reduced motion. */
  breathe?: boolean;
};

export function StateGlyph({ variant, tone = 'accent', width, breathe = false }: Props) {
  const glyph = GLYPHS[variant];
  const w = width ?? glyph.width;
  const scale = w / glyph.width;
  const h = glyph.height * scale;
  const stroke = Math.max(2.5, 4 * Math.min(1, scale * 1.4));
  const allowed = useMotionAllowed();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (breathe && allowed) {
      pulse.set(
        withRepeat(
          withTiming(motion.breathe.scale, {
            duration: motion.breathe.period / 2,
            easing: Easing.inOut(Easing.ease),
          }),
          -1,
          true,
        ),
      );
    } else {
      pulse.set(1);
    }
  }, [breathe, allowed, pulse]);

  // Breathes inside the canvas (a transform on the canvas's own view stopped it painting on
  // Android); the glyph is drawn smaller than its box so the pulse never clips.
  const inset = breathe ? 1 / motion.breathe.scale : 1;
  const transform = useDerivedValue(() => [{ scale: scale * inset * pulse.get() }]);
  const origin = vec(w / 2, h / 2);

  return (
    <View
      style={{ width: w, height: h }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Canvas style={{ width: w, height: h }}>
        <Group transform={transform} origin={origin}>
          {glyph.rest.map((rest, i) => (
            <Path
              key={i}
              path={rest}
              style="stroke"
              strokeWidth={stroke / scale}
              strokeCap="round"
              color={colors.border}
            />
          ))}
          {glyph.dotted && (
            <Path
              path={glyph.dotted}
              style="stroke"
              strokeWidth={stroke / scale}
              strokeCap="round"
              color={colors.border}
            >
              <DashPathEffect intervals={[1, 12]} />
            </Path>
          )}
          <Path
            path={glyph.lead}
            style="stroke"
            strokeWidth={stroke / scale}
            strokeCap="round"
            color={TONES[tone]}
          />
        </Group>
      </Canvas>
    </View>
  );
}
