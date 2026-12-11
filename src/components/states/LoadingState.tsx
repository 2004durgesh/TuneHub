import { StyleSheet, View } from 'react-native';

import { BusyIndicator } from '@/components/native/progress/BusyIndicator';

type Props = {
  /** Read by screen readers. */
  label?: string;
};

/** Indeterminate wait, for places without a skeleton layout. */
export function LoadingState({ label = 'Loading' }: Props) {
  return (
    <View style={styles.root}>
      <BusyIndicator size={40} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
