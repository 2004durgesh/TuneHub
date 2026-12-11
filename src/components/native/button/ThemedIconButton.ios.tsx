import { Button, Host } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  labelStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { APP_ICONS } from '@/components/app-icon';
import type { ThemedIconButtonProps } from './ThemedIconButton';
import { iconButtonTones } from './iconButtonTones';

const STYLE = {
  plain: 'borderless',
  tonal: 'bordered',
  glass: 'bordered',
  outlined: 'bordered',
  accent: 'borderedProminent',
  paper: 'borderedProminent',
} as const;

function controlFor(size: number) {
  if (size >= 72) return 'extraLarge' as const;
  if (size >= 56) return 'large' as const;
  if (size >= 48) return 'regular' as const;
  return 'small' as const;
}

/** SwiftUI icon-only button with AppIcon's SF Symbol, circular. */
export function ThemedIconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  size = 48,
  iconSize,
  color,
  disabled = false,
  style,
}: ThemedIconButtonProps) {
  const { container, content } = iconButtonTones(variant, color);
  const filled = variant === 'accent' || variant === 'paper';
  return (
    <Host matchContents style={style} colorScheme="dark">
      <Button
        label={label}
        systemImage={APP_ICONS[icon].ios}
        onPress={onPress}
        modifiers={[
          labelStyle('iconOnly'),
          buttonStyle(STYLE[variant]),
          buttonBorderShape('circle'),
          tint(filled ? container : content),
          ...(filled ? [foregroundStyle(content)] : []),
          controlSize(controlFor(size)),
          font({ size: iconSize ?? Math.round(size * 0.4), weight: 'semibold' }),
          accessibilityLabel(label),
          disabledModifier(disabled),
        ]}
      />
    </Host>
  );
}
