import { Host, Row, SuggestionChip, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors } from '@/theme';

// Material chips draw 32 dp tall inside a 48 dp minimum touch target (see FilterChips)
const TOUCH_TARGET_BLEED = -(48 - 32) / 2;

export type ActionChipOption<T extends string> = { value: T; label: string };

export type ActionChipsProps<T extends string> = {
  options: readonly ActionChipOption<T>[];
  onPress: (value: T) => void;
  /** glass: over artwork (the player) · surface: on a sheet or card */
  tone?: 'surface' | 'glass';
  /** Label size, larger for emoji */
  labelSize?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A row of one-tap chips spread across the width (reactions): Material 3 suggestion chips
 * (Compose). iOS: `.ios.tsx`.
 */
export function ActionChips<T extends string>({
  options,
  onPress,
  tone = 'surface',
  labelSize = 14,
  style,
}: ActionChipsProps<T>) {
  return (
    <Host
      matchContents={{ vertical: true }}
      style={[{ alignSelf: 'stretch', marginVertical: TOUCH_TARGET_BLEED }, style]}
      colorScheme="dark"
    >
      <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        {options.map((option) => (
          <SuggestionChip
            key={option.value}
            onClick={() => onPress(option.value)}
            colors={{
              containerColor: tone === 'glass' ? colors.glass : colors.surfaceHigh,
              labelColor: colors.text,
            }}
            border={{ width: 0, color: colors.transparent }}
          >
            <SuggestionChip.Label>
              <Text style={{ fontSize: labelSize }}>{option.label}</Text>
            </SuggestionChip.Label>
          </SuggestionChip>
        ))}
      </Row>
    </Host>
  );
}
