import { Host, LinearProgressIndicator } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors } from '@/theme';

export type LinearProgressProps = {
  /** 0–1. */
  progress: number;
  style?: StyleProp<ViewStyle>;
};

/** Determinate bar: Compose LinearProgressIndicator. iOS: SwiftUI ProgressView. */
export function LinearProgress({ progress, style }: LinearProgressProps) {
  return (
    <Host matchContents={{ vertical: true }} style={style} colorScheme="dark">
      <LinearProgressIndicator
        progress={progress}
        color={colors.accent}
        trackColor={colors.surfaceHighest}
        modifiers={[fillMaxWidth()]}
      />
    </Host>
  );
}
