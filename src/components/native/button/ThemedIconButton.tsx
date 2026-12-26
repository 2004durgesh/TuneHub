import {
  FilledIconButton,
  FilledTonalIconButton,
  Host,
  Icon,
  IconButton,
  OutlinedIconButton,
} from '@expo/ui/jetpack-compose';
import { size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import type { IconName } from '@/components/app-icon';
import { useMaterialIconSource } from '@/components/native/icon/useMaterialIconSource';
import { colors } from '@/theme';
import { type IconButtonVariant, iconButtonTones } from './iconButtonTones';

export type { IconButtonVariant } from './iconButtonTones';

export type ThemedIconButtonProps = {
  icon: IconName;
  /** Accessibility label (the button has no visible text). */
  label: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  /** Diameter: 44 in rows, 48 in headers, 52 / 60 / 80 for play buttons. */
  size?: number;
  iconSize?: number;
  /** Icon colour for plain / tonal / outlined / glass; the ink on paper. */
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const COMPONENTS = {
  plain: IconButton,
  tonal: FilledTonalIconButton,
  glass: FilledTonalIconButton,
  pill: FilledTonalIconButton,
  outlined: OutlinedIconButton,
  accent: FilledIconButton,
  paper: FilledIconButton,
} as const;

/**
 * Material 3 icon button (Compose; circular by default) with AppIcon's Material Symbol.
 * iOS: `.ios.tsx`.
 */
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
  const Component = COMPONENTS[variant];
  const { container, content } = iconButtonTones(variant, color);
  const glyph = iconSize ?? Math.round(size * 0.46);
  const source = useMaterialIconSource(icon, glyph, content);
  const filled = container !== colors.transparent;
  return (
    <Host matchContents style={style} colorScheme="dark">
      <Component
        onClick={onPress}
        enabled={!disabled}
        colors={{
          containerColor: container,
          contentColor: content,
          disabledContainerColor: filled ? colors.surfaceHigh : colors.transparent,
          disabledContentColor: colors.textTertiary,
        }}
        modifiers={[sizeModifier(size, size)]}
      >
        {source ? (
          <Icon
            source={source}
            size={glyph}
            tint={disabled ? colors.textTertiary : content}
            contentDescription={label}
          />
        ) : null}
      </Component>
    </Host>
  );
}
