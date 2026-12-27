import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

import { QrCode } from './QrCode';

const QR_SIZE = 160;

/** A QR code of `value` on a paper card, for a camera to scan off the screen */
export function QrCard({ value }: { value: string }) {
  return (
    <View style={styles.card}>
      <QrCode value={value} size={QR_SIZE} color={colors.onAccent} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    marginTop: spacing.md,
    padding: spacing.ml,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
});
