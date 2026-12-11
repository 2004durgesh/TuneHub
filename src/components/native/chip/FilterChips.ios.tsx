import { Button, HStack, Host } from '@expo/ui/swift-ui';
import {
  buttonBorderShape,
  buttonStyle,
  font,
  foregroundStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { ScrollView } from 'react-native';

import { colors, screenPadding, spacing } from '@/theme';
import type { FilterChipsProps } from './FilterChips';

/** SwiftUI capsule buttons: prominent when selected. */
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
        <HStack spacing={spacing.xs}>
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Button
                key={option.value}
                label={option.label}
                onPress={() => onChange(option.value)}
                modifiers={[
                  buttonStyle(selected ? 'borderedProminent' : 'bordered'),
                  buttonBorderShape('capsule'),
                  font({ size: 14, weight: 'semibold' }),
                  tint(selected ? colors.accentContainer : colors.text),
                  ...(selected ? [foregroundStyle(colors.onAccentContainer)] : []),
                ]}
              />
            );
          })}
        </HStack>
      </Host>
    </ScrollView>
  );
}
