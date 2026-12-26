import { Host, Switch } from '@expo/ui';

type Props = { value: boolean; onValueChange: (value: boolean) => void; label: string };

/** The native switch at the end of a SessionRow */
export function SessionSwitch({ value, onValueChange, label }: Props) {
  return (
    <Host matchContents colorScheme="dark" accessibilityLabel={label}>
      <Switch value={value} onValueChange={onValueChange} />
    </Host>
  );
}
