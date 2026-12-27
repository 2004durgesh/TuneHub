import { useHeaderHeight } from 'expo-router/react-navigation';
import { Platform } from 'react-native';

import { colors } from '@/theme';

// iOS floats its native bar over the content, as its own apps do; Android's stays solid above it
const FLOATS = Platform.OS === 'ios';

/**
 * A pushed screen's native header: on iOS clear over the content, which blurs softly as it scrolls
 * under the bar (iOS 26's scroll edge effect; titled bars default to a hard edge and a line); solid
 * on Android
 */
export const BAR_HEADER = FLOATS
  ? ({
      headerShown: true,
      headerTransparent: true,
      scrollEdgeEffects: { top: 'soft' },
    } as const)
  : ({ headerShown: true, headerStyle: { backgroundColor: colors.background } } as const);

/** Hero screens (album, artist, playlist): the bar floats clear over their artwork */
export const TRANSPARENT_HEADER = { headerShown: true, headerTransparent: true } as const;

/**
 * Where a BAR_HEADER screen's content starts: below the floating bar on iOS (it scrolls up under it),
 * 0 on Android. Lists that draw under the top edge (LazyList, RN lists) pad their content by it;
 * the native grouped List keeps clear of the bar by itself.
 */
export function useHeaderInset(): number {
  const height = useHeaderHeight();
  return FLOATS ? height : 0;
}
