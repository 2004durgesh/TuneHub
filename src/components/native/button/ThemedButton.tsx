import {
  Button,
  FilledTonalButton,
  Host,
  Icon,
  OutlinedButton,
  Row,
  Shape,
  Spacer,
  Text,
  TextButton,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, height, width } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import type { IconName } from '@/components/app-icon';
import { useMaterialIconSource } from '@/components/native/icon/useMaterialIconSource';
import { colors, radii } from '@/theme';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'pill' | 'destructive';

export type ThemedButtonProps = {
  label: string;
  /** Leading icon (AppIcon name). */
  icon?: IconName;
  onPress: () => void;
  /**
   * filled = the screen's one accent action · tonal = secondary · text = links like See all ·
   * pill = translucent toggle over artwork (the player's Lyrics / Up next) · destructive = ends
   * something (End session, Leave).
   */
  variant?: ButtonVariant;
  /** pill: its panel is open. */
  selected?: boolean;
  /** regular 52 h (radius 16) · compact 44 h (radius 12). */
  size?: 'regular' | 'compact';
  disabled?: boolean;
  /** Stretch to the container's width on Android; SwiftUI buttons size to their label. */
  fill?: boolean;
  /** Take the row's leftover width, stay label-sized at its end and truncate the label to fit. */
  shrinkToEnd?: boolean;
  /** Label colour for tonal / outlined / text buttons. */
  color?: string;
  style?: StyleProp<ViewStyle>;
};

const ICON_SIZE = 20;
const FILL = { alignSelf: 'stretch' } as const;
const SHRINK = { flex: 1 } as const;
const TEXT_BLEED = { marginHorizontal: -12 } as const;

const COMPACT_PADDING = { start: 16, end: 16 };

const COMPONENTS = {
  filled: Button,
  tonal: FilledTonalButton,
  outlined: OutlinedButton,
  text: TextButton,
  pill: FilledTonalButton,
  destructive: FilledTonalButton,
} as const;

function tones(variant: ButtonVariant, color: string | undefined, selected: boolean) {
  switch (variant) {
    case 'pill':
      return {
        containerColor: selected ? colors.pillSelected : colors.pill,
        contentColor: color ?? colors.text,
      };
    case 'filled':
      return { containerColor: colors.accent, contentColor: colors.onAccent };
    case 'tonal':
      return { containerColor: colors.surfaceHighest, contentColor: color ?? colors.text };
    case 'destructive':
      return { containerColor: colors.errorSurface, contentColor: colors.error };
    case 'outlined':
      return { containerColor: colors.transparent, contentColor: color ?? colors.text };
    case 'text':
      return { containerColor: colors.transparent, contentColor: color ?? colors.accent };
  }
}

/** Material 3 button (Compose) in the app's colours. iOS: `ThemedButton.ios.tsx`. */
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
  const Component = COMPONENTS[variant];
  const radius = size === 'regular' ? radii.card : radii.md;
  const tone = tones(variant, color, selected);
  const iconSource = useMaterialIconSource(icon, ICON_SIZE, tone.contentColor);
  const button = (
    <Component
      onClick={onPress}
      enabled={!disabled}
      colors={{
        ...tone,
        disabledContainerColor: variant === 'filled' ? colors.surfaceHigh : colors.transparent,
        disabledContentColor: colors.textTertiary,
      }}
      shape={Shape.RoundedCorner({
        cornerRadii: { topStart: radius, topEnd: radius, bottomStart: radius, bottomEnd: radius },
      })}
      // Compact buttons share a row (Join with code · Scan code): M3's 24 dp sides left no room for the label
      contentPadding={size === 'compact' ? COMPACT_PADDING : undefined}
      modifiers={[height(size === 'regular' ? 52 : 44), ...(fill ? [fillMaxWidth()] : [])]}
    >
      {iconSource ? (
        <Icon
          source={iconSource}
          size={ICON_SIZE}
          tint={disabled ? colors.textTertiary : tone.contentColor}
        />
      ) : null}
      {iconSource ? <Spacer modifiers={[width(8)]} /> : null}
      <Text
        style={{ fontSize: size === 'regular' ? 16 : 14, fontWeight: '800' }}
        maxLines={1}
        overflow="ellipsis"
      >
        {label}
      </Text>
    </Component>
  );
  return (
    <Host
      matchContents={fill || shrinkToEnd ? { vertical: true } : true}
      // Height comes from the content; a full-width button takes its width from the container.
      style={[fill && FILL, shrinkToEnd && SHRINK, variant === 'text' && TEXT_BLEED, style]}
      colorScheme="dark"
    >
      {shrinkToEnd ? (
        <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
          {button}
        </Row>
      ) : (
        button
      )}
    </Host>
  );
}
