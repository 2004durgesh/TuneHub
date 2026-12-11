import {
  Button,
  FilledTonalButton,
  Host,
  OutlinedButton,
  Shape,
  Text,
  TextButton,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, height } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, radii } from '@/theme';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text';

export type ThemedButtonProps = {
  label: string;
  onPress: () => void;
  /** filled = the screen's one accent action · tonal = secondary · text = links like See all. */
  variant?: ButtonVariant;
  /** regular 52 h (radius 16) · compact 44 h (radius 12). */
  size?: 'regular' | 'compact';
  disabled?: boolean;
  /** Stretch to the container's width on Android; SwiftUI buttons size to their label. */
  fill?: boolean;
  /** Label colour for tonal / outlined / text buttons. */
  color?: string;
  style?: StyleProp<ViewStyle>;
};

const FILL = { alignSelf: 'stretch' } as const;

const COMPONENTS = {
  filled: Button,
  tonal: FilledTonalButton,
  outlined: OutlinedButton,
  text: TextButton,
} as const;

function tones(variant: ButtonVariant, color: string | undefined) {
  switch (variant) {
    case 'filled':
      return { containerColor: colors.accent, contentColor: colors.onAccent };
    case 'tonal':
      return { containerColor: colors.surfaceHighest, contentColor: color ?? colors.text };
    case 'outlined':
      return { containerColor: colors.transparent, contentColor: color ?? colors.text };
    case 'text':
      return { containerColor: colors.transparent, contentColor: color ?? colors.accent };
  }
}

/** Material 3 button (Compose) in the app's colours. iOS: `ThemedButton.ios.tsx`. */
export function ThemedButton({
  label,
  onPress,
  variant = 'filled',
  size = 'regular',
  disabled = false,
  fill = false,
  color,
  style,
}: ThemedButtonProps) {
  const Component = COMPONENTS[variant];
  const radius = size === 'regular' ? radii.card : radii.md;
  return (
    <Host
      matchContents={fill ? { vertical: true } : true}
      // Height comes from the content; a full-width button takes its width from the container.
      style={[fill && FILL, style]}
      colorScheme="dark"
    >
      <Component
        onClick={onPress}
        enabled={!disabled}
        colors={{
          ...tones(variant, color),
          disabledContainerColor: variant === 'filled' ? colors.surfaceHigh : colors.transparent,
          disabledContentColor: colors.textTertiary,
        }}
        shape={Shape.RoundedCorner({
          cornerRadii: { topStart: radius, topEnd: radius, bottomStart: radius, bottomEnd: radius },
        })}
        modifiers={[height(size === 'regular' ? 52 : 44), ...(fill ? [fillMaxWidth()] : [])]}
      >
        <Text style={{ fontSize: size === 'regular' ? 16 : 14, fontWeight: '800' }}>{label}</Text>
      </Component>
    </Host>
  );
}
