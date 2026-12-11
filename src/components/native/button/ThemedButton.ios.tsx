import { Button, Host } from '@expo/ui/swift-ui';
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { APP_ICONS } from '@/components/app-icon';
import { colors, radii } from '@/theme';
import type { ThemedButtonProps } from './ThemedButton';

const SHRINK = { flex: 1 } as const;

const STYLE = {
  filled: 'borderedProminent',
  tonal: 'bordered',
  outlined: 'bordered',
  text: 'borderless',
  pill: 'bordered',
} as const;

/** SwiftUI button in the app's colours; sizes to its label (`fill` is Android-only). */
export function ThemedButton({
  label,
  icon,
  onPress,
  variant = 'filled',
  selected = false,
  size = 'regular',
  disabled = false,
  shrinkToEnd = false,
  color,
  style,
}: ThemedButtonProps) {
  const tone =
    variant === 'filled'
      ? colors.accent
      : variant === 'pill'
        ? selected
          ? colors.text
          : colors.textTertiary
        : (color ?? (variant === 'text' ? colors.accent : colors.text));
  return (
    <Host
      matchContents={shrinkToEnd ? { vertical: true } : true}
      style={[shrinkToEnd && SHRINK, style]}
      colorScheme="dark"
    >
      <Button
        label={label}
        systemImage={icon ? APP_ICONS[icon].ios : undefined}
        onPress={onPress}
        modifiers={[
          buttonStyle(STYLE[variant]),
          tint(tone),
          ...(variant === 'filled' ? [foregroundStyle(colors.onAccent)] : []),
          ...(variant === 'pill' ? [foregroundStyle(color ?? colors.text)] : []),
          controlSize(size === 'regular' ? 'large' : 'regular'),
          buttonBorderShape('roundedRectangle', size === 'regular' ? radii.card : radii.md),
          font({ size: size === 'regular' ? 16 : 14, weight: 'heavy' }),
          disabledModifier(disabled),
          ...(shrinkToEnd
            ? [lineLimit(1), frame({ maxWidth: Infinity, alignment: 'trailing' })]
            : []),
        ]}
      />
    </Host>
  );
}
