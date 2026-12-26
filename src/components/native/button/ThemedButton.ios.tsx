import { Button, Host, Label, Text } from '@expo/ui/swift-ui';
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
const FILL = { alignSelf: 'stretch' } as const;
// A full-width SwiftUI button needs the width on its label: on the button, the style still draws
// a label-sized background. One line, like Android's.
const FILL_LABEL = [frame({ maxWidth: Infinity }), lineLimit(1)];

const STYLE = {
  filled: 'borderedProminent',
  // A solid surfaceHighest fill, as the design draws it; `bordered` tints a pale glass of the label colour
  tonal: 'borderedProminent',
  outlined: 'bordered',
  text: 'borderless',
  pill: 'bordered',
  destructive: 'bordered',
} as const;

/** SwiftUI button in the app's colours; sizes to its label unless `fill`. */
export function ThemedButton({
  label,
  icon,
  onPress,
  variant = 'filled',
  selected = false,
  size = 'regular',
  disabled = false,
  fill = false,
  shrinkToEnd = false,
  color,
  style,
}: ThemedButtonProps) {
  const tone =
    variant === 'filled'
      ? colors.accent
      : variant === 'tonal'
        ? colors.surfaceHighest
        : variant === 'pill'
          ? selected
            ? colors.text
            : colors.textTertiary
          : variant === 'destructive'
            ? colors.error
            : (color ?? (variant === 'text' ? colors.accent : colors.text));
  return (
    <Host
      matchContents={fill || shrinkToEnd ? { vertical: true } : true}
      style={[fill && FILL, shrinkToEnd && SHRINK, style]}
      colorScheme="dark"
    >
      <Button
        label={fill ? undefined : label}
        systemImage={!fill && icon ? APP_ICONS[icon].ios : undefined}
        onPress={onPress}
        modifiers={[
          buttonStyle(STYLE[variant]),
          tint(tone),
          ...(variant === 'filled' ? [foregroundStyle(colors.onAccent)] : []),
          ...(variant === 'tonal' ? [foregroundStyle(color ?? colors.text)] : []),
          ...(variant === 'pill' ? [foregroundStyle(color ?? colors.text)] : []),
          controlSize(size === 'regular' ? 'large' : 'regular'),
          buttonBorderShape('roundedRectangle', size === 'regular' ? radii.card : radii.md),
          font({ size: size === 'regular' ? 16 : 14, weight: 'heavy' }),
          disabledModifier(disabled),
          ...(shrinkToEnd
            ? [lineLimit(1), frame({ maxWidth: Infinity, alignment: 'trailing' })]
            : []),
        ]}
      >
        {fill ? (
          icon ? (
            <Label title={label} systemImage={APP_ICONS[icon].ios} modifiers={FILL_LABEL} />
          ) : (
            <Text modifiers={FILL_LABEL}>{label}</Text>
          )
        ) : undefined}
      </Button>
    </Host>
  );
}
