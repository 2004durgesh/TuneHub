import { Button, HStack, Host, Spacer } from '@expo/ui/swift-ui';
import { buttonBorderShape, buttonStyle, font, tint } from '@expo/ui/swift-ui/modifiers';
import { Fragment } from 'react';

import { colors } from '@/theme';
import type { ActionChipsProps } from './ActionChips';

/** SwiftUI capsule buttons spread across the width. */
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
      style={[{ alignSelf: 'stretch' }, style]}
      colorScheme="dark"
    >
      <HStack>
        {options.map((option, index) => (
          <Fragment key={option.value}>
            {index > 0 && <Spacer />}
            <Button
              label={option.label}
              onPress={() => onPress(option.value)}
              modifiers={[
                buttonStyle('bordered'),
                buttonBorderShape('capsule'),
                font({ size: labelSize }),
                tint(tone === 'glass' ? colors.text : colors.textSecondary),
              ]}
            />
          </Fragment>
        ))}
      </HStack>
    </Host>
  );
}
