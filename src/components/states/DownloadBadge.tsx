import { StyleSheet } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { colors, motion } from '@/theme';

const BREATHE: CSSAnimationKeyframes = {
  from: { transform: [{ scale: 1 }] },
  to: { transform: [{ scale: motion.breathe.scale }] },
};

const BREATHING = {
  animationName: BREATHE,
  animationDuration: motion.breathe.period / 2,
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
  animationTimingFunction: 'ease-in-out',
} as const;

/** The Downloads empty state's mark: the download arrow on a mint disc, breathing. */
export function DownloadBadge() {
  const allowed = useMotionAllowed();
  return (
    <Animated.View
      style={[styles.badge, allowed && BREATHING]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <AppIcon name="download" size={48} color={colors.success} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successContainer,
  },
});
