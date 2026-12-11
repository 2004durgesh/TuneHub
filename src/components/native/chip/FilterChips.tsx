import { FilterChip, Host, Row, Text } from '@expo/ui/jetpack-compose';
import { horizontalScroll, padding } from '@expo/ui/jetpack-compose/modifiers';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, screenPadding, spacing } from '@/theme';

// Material chips draw 32 dp tall inside a 48 dp minimum touch target. The Host gives the extra
// height back so the row's spacing matches the design. Forcing a height on the chip clips it, and
// so does an RN ScrollView with a negative margin: Compose scrolls the row instead.
const TOUCH_TARGET_BLEED = -(48 - 32) / 2;

export type FilterChipOption<T extends string> = { value: T; label: string };

export type FilterChipsProps<T extends string> = {
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
};

/** A horizontally scrolling row of Material 3 filter chips (Compose). iOS: `.ios.tsx`. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  style,
}: FilterChipsProps<T>) {
  return (
    <Host
      matchContents={{ vertical: true }}
      style={[{ alignSelf: 'stretch', marginVertical: TOUCH_TARGET_BLEED }, style]}
      colorScheme="dark"
    >
      <Row
        horizontalArrangement={{ spacedBy: spacing.xs }}
        modifiers={[horizontalScroll(), padding(screenPadding, 0, screenPadding, 0)]}
      >
        {options.map((option) => (
          <FilterChip
            key={option.value}
            selected={option.value === value}
            onClick={() => onChange(option.value)}
            colors={{
              containerColor: colors.transparent,
              labelColor: colors.text,
              selectedContainerColor: colors.accentContainer,
              selectedLabelColor: colors.onAccentContainer,
            }}
            border={{ width: 1, color: colors.border }}
          >
            <FilterChip.Label>
              <Text>{option.label}</Text>
            </FilterChip.Label>
          </FilterChip>
        ))}
      </Row>
    </Host>
  );
}
