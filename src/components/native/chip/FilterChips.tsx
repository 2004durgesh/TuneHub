import { FilterChip, Host, Row, Text } from '@expo/ui/jetpack-compose';
import { ScrollView } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, screenPadding, spacing } from '@/theme';

export type FilterChipOption<T extends string> = { value: T; label: string };

export type FilterChipsProps<T extends string> = {
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
};

/** A scrolling row of Material 3 filter chips (Compose). iOS: `FilterChips.ios.tsx`. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  style,
}: FilterChipsProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={{ paddingHorizontal: screenPadding }}
    >
      <Host matchContents colorScheme="dark">
        <Row horizontalArrangement={{ spacedBy: spacing.xs }}>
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
    </ScrollView>
  );
}
