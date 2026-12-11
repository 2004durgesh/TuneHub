import { useReducedMotion } from 'react-native-reanimated';

import { useSettingsStore } from '@/store';

/** False when the system or the app's Reduced motion setting asks for stillness. */
export function useMotionAllowed(): boolean {
  const system = useReducedMotion();
  const setting = useSettingsStore((s) => s.reducedMotion);
  return !system && !setting;
}
