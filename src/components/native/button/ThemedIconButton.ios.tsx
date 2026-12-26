import { Button, Host, Image } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { StyleSheet, View } from 'react-native';

import { APP_ICONS } from '@/components/app-icon';
import type { ThemedIconButtonProps } from './ThemedIconButton';
import { iconButtonTones } from './iconButtonTones';

const STYLE = {
  plain: 'borderless',
  tonal: 'bordered',
  glass: 'bordered',
  pill: 'bordered',
  outlined: 'bordered',
  accent: 'borderedProminent',
  paper: 'borderedProminent',
} as const;

const CIRCLE_INSET = { regular: 14, large: 30 } as const;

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
  const control = size >= 48 ? 'large' : 'regular';
  const glyph = iconSize ?? Math.round(size * 0.4);
  const inner = variant === 'plain' ? size : size - CIRCLE_INSET[control];
  return (
    <View style={[styles.slot, { width: size, height: size }, style]}>
      <Host matchContents colorScheme="dark">
        <Button
          onPress={onPress}
          modifiers={[
            buttonStyle(STYLE[variant]),
            buttonBorderShape('circle'),
            tint(filled ? container : content),
            ...(filled ? [foregroundStyle(content)] : []),
            controlSize(control),
            accessibilityLabel(label),
            disabledModifier(disabled),
          ]}
        >
          <Image
            systemName={APP_ICONS[icon].ios}
            modifiers={[
              font({ size: glyph, weight: 'semibold' }),
              frame({ width: inner, height: inner }),
            ]}
          />
        </Button>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignItems: 'center', justifyContent: 'center' },
});
