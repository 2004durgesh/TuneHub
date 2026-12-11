import { Button, Host } from '@expo/ui/swift-ui';
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { colors, radii } from '@/theme';
import type { ThemedButtonProps } from './ThemedButton';

const STYLE = {
  filled: 'borderedProminent',
  tonal: 'bordered',
  outlined: 'bordered',
  text: 'borderless',
} as const;

/** SwiftUI button in the app's colours; sizes to its label (`fill` is Android-only). */
export function ThemedButton({
  label,
  onPress,
  variant = 'filled',
  size = 'regular',
  disabled = false,
  color,
  style,
}: ThemedButtonProps) {
  const tone =
    variant === 'filled'
      ? colors.accent
      : (color ?? (variant === 'text' ? colors.accent : colors.text));
  return (
    <Host matchContents style={style} colorScheme="dark">
      <Button
        label={label}
        onPress={onPress}
        modifiers={[
          buttonStyle(STYLE[variant]),
          tint(tone),
          ...(variant === 'filled' ? [foregroundStyle(colors.onAccent)] : []),
          controlSize(size === 'regular' ? 'large' : 'regular'),
          buttonBorderShape('roundedRectangle', size === 'regular' ? radii.card : radii.md),
          font({ size: size === 'regular' ? 16 : 14, weight: 'heavy' }),
          disabledModifier(disabled),
        ]}
      />
    </Host>
  );
}
