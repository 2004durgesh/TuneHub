import { unstable_getMaterialSymbolSourceAsync } from 'expo-symbols';
import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { APP_ICONS, type IconName } from '@/components/app-icon';

const cache = new Map<string, Promise<ImageSourcePropType | null>>();

function load(name: IconName, size: number, color: string) {
  const key = `${name}:${size}:${color}`;
  let source = cache.get(key);
  if (!source) {
    source = unstable_getMaterialSymbolSourceAsync(APP_ICONS[name].android, size, color).catch(
      () => null,
    );
    cache.set(key, source);
  }
  return source;
}

/**
 * AppIcon's Material Symbol as an image source, for Compose `Icon` (which takes an image, not a
 * name). Rendered once per name/size/color and shared.
 */
export function useMaterialIconSource(
  name: IconName | undefined,
  size: number,
  color: string,
): ImageSourcePropType | null {
  const [source, setSource] = useState<{ key: string; value: ImageSourcePropType | null }>();
  const key = `${name}:${size}:${color}`;

  useEffect(() => {
    if (name === undefined) return;
    let live = true;
    void load(name, size, color).then((value) => {
      if (live) setSource({ key, value });
    });
    return () => {
      live = false;
    };
  }, [name, size, color, key]);

  return source?.key === key ? source.value : null;
}
