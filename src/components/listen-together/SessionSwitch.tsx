import { Host, Switch } from '@expo/ui';

import { colors } from '@/theme';

type Props = { value: boolean; onValueChange: (value: boolean) => void; label: string };

/** The native switch at the end of a SessionRow, in the accent colour */
export function SessionSwitch({ value, onValueChange, label }: Props) {
  return (
    <Host matchContents colorScheme="dark" seedColor={colors.accent} accessibilityLabel={label}>
      <Switch value={value} onValueChange={onValueChange} />
    </Host>
  );
}
