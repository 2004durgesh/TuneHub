import { StyleSheet, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';

import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { colors, motion } from '@/theme';

const HEIGHT = 14;
const BARS = [0, 1, 2] as const;
// Where the bars sit when they can't move: paused, or reduced motion while playing.
const STILL_PLAYING = [1, 0.6, 0.8];

const BOUNCE: CSSAnimationKeyframes = {
  from: { transform: [{ scaleY: motion.eq.min }] },
  to: { transform: [{ scaleY: 1 }] },
};

function barMotion(index: number, playing: boolean, allowed: boolean) {
  if (playing && allowed) {
    // A fire-and-forget loop: Reanimated CSS animation, entirely on the UI thread.
    return {
      animationName: BOUNCE,
      animationDuration: motion.eq.period / 2,
      animationDelay: index * motion.eq.phase,
      animationIterationCount: 'infinite',
      animationDirection: 'alternate',
      animationTimingFunction: 'ease-in-out',
    } as const;
  }
  return {
    transform: [{ scaleY: playing ? STILL_PLAYING[index] : motion.eq.min }],
    transitionProperty: 'transform',
    transitionDuration: 200,
  } as const;
}

/** Three bars that bounce while the song plays and rest when it pauses. */
export function EqBars({ playing, color = colors.accent }: { playing: boolean; color?: string }) {
  const allowed = useMotionAllowed();
  return (
    <View style={styles.row} accessible accessibilityLabel={playing ? 'Playing' : 'Paused'}>
      {BARS.map((index) => (
        <Animated.View
          key={index}
          style={[styles.bar, { backgroundColor: color }, barMotion(index, playing, allowed)]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: HEIGHT },
  bar: { width: 3, height: HEIGHT, borderRadius: 2, transformOrigin: 'bottom' },
});
