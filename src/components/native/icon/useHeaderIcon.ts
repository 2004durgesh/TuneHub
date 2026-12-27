import type { ImageSourcePropType } from 'react-native';

import type { IconName } from '@/components/app-icon';
import { colors } from '@/theme';

import { useMaterialIconSource } from './useMaterialIconSource';

// Android's header buttons take an image, not a symbol name: the Material Symbol, rendered once
const HEADER_ICON_SIZE = 24;

/** AppIcon's icon for a native header button (`Stack.Toolbar.Button`'s `icon`); undefined while it loads */
export function useHeaderIcon(name: IconName): ImageSourcePropType | undefined {
  return useMaterialIconSource(name, HEADER_ICON_SIZE, colors.text) ?? undefined;
}
