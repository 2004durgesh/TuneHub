import { Host, ProgressView } from '@expo/ui/swift-ui';
import { tint } from '@expo/ui/swift-ui/modifiers';

import { colors } from '@/theme';
import type { LinearProgressProps } from './LinearProgress';

export function LinearProgress({ progress, style }: LinearProgressProps) {
  return (
    <Host matchContents={{ vertical: true }} style={style} colorScheme="dark">
      <ProgressView value={progress} modifiers={[tint(colors.accent)]} />
    </Host>
  );
}
