import type { SFSymbol } from 'expo-symbols';

import { APP_ICONS, type IconName } from '@/components/app-icon';

/** AppIcon's SF Symbol for a native header button (`Stack.Toolbar.Button`'s `icon`) */
export function useHeaderIcon(name: IconName): SFSymbol {
  return APP_ICONS[name].ios as SFSymbol;
}
