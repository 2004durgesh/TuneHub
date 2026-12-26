import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { leaveSession } from '@/services/listen-together';
import { useSessionStore } from '@/store';
import { colors, spacing } from '@/theme';

import { sessionStyles } from './sessionStyles';

/** Connecting to a host, or waiting for it to let this device in */
export function JoiningSession() {
  const role = useSessionStore((s) => s.role);
  const host = useSessionStore((s) => s.hostName) ?? 'the host';

  return (
    <View>
      <View style={styles.status}>
        <BusyIndicator size={32} accessibilityLabel="Joining" />
        <Text style={sessionStyles.title}>
          {role === 'pending' ? `Waiting for ${host} to let you in` : `Joining ${host}…`}
        </Text>
      </View>
      <View style={sessionStyles.actions}>
        <ThemedButton
          label="Cancel"
          variant="text"
          color={colors.textSecondary}
          onPress={() => void leaveSession()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  status: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
});
