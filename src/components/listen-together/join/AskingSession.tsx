import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { useMotionAllowed } from '@/hooks/useMotionAllowed';
import { hostOwner, leaveSession } from '@/services/listen-together';
import { useSessionStore } from '@/store';
import { colors, spacing } from '@/theme';

import { Avatar } from '../shared/Avatar';
import { sessionStyles } from '../shared/sessionStyles';

const PULSE = {
  from: { transform: [{ scale: 0.92 }], opacity: 0.9 },
  to: { transform: [{ scale: 1.12 }], opacity: 0 },
};

/** Connecting to a host, or waiting for it to let this device in */
export function AskingSession() {
  const role = useSessionStore((s) => s.role);
  const host = hostOwner(useSessionStore((s) => s.hostName));
  const listeners = useSessionStore((s) => s.listeners);
  const motion = useMotionAllowed();
  const asking = role === 'pending';

  return (
    <View style={styles.center}>
      <View style={styles.avatar}>
        <Animated.View
          style={[
            styles.ring,
            motion && {
              animationName: PULSE,
              animationDuration: '1.6s',
              animationIterationCount: 'infinite',
              animationTimingFunction: 'ease-out',
            },
          ]}
        />
        <Avatar name={host} tone="accent" size={72} />
      </View>
      <Text style={[sessionStyles.title, styles.title]}>
        {asking ? `Asking ${host} to let you in` : `Joining ${host}…`}
      </Text>
      <Text style={[sessionStyles.subtitle, styles.text]}>
        {listeners > 0 ? `${host}'s session · ${listeners} listening. ` : ''}
        {asking ? 'They get a prompt on their phone.' : 'Connecting over this Wi-Fi.'}
      </Text>
      <View style={styles.waiting}>
        <BusyIndicator size={18} />
        <Text style={sessionStyles.subtitle}>
          {asking ? `Waiting for ${host}…` : 'Connecting…'}
        </Text>
      </View>
      <View style={styles.cancel}>
        <ThemedButton label="Cancel" variant="tonal" fill onPress={() => void leaveSession()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  avatar: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  title: {
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  text: {
    textAlign: 'center',
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.ml,
  },
  cancel: {
    alignSelf: 'stretch',
    marginTop: spacing.lg,
  },
});
