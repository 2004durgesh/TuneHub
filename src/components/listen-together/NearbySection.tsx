import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { joinNearby } from '@/services/listen-together';
import { useSessionStore } from '@/store';
import { colors, fonts, radii, spacing } from '@/theme';
import type { NearbyDevice } from '@/types';

import { Avatar } from './Avatar';
import { SessionRow } from './SessionRow';
import { sessionStyles } from './sessionStyles';

// How long it looks before saying nobody's there
const EMPTY_AFTER_MS = 8000;

const hostSubtitle = (device: NearbyDevice) => {
  if (!device.compatible) return 'Update TuneHub to join';
  const listening = device.listeners === 1 ? '1 listening' : `${device.listeners} listening`;
  return device.song ? `${listening} · ${device.song}` : listening;
};

/** TuneHub sessions on this Wi-Fi: looking, nobody yet, or the hosts found */
export function NearbySection() {
  const hosts = useSessionStore((s) => s.nearby).filter((device) => device.role === 'host');
  const [lookedLong, setLookedLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLookedLong(true), EMPTY_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <View style={styles.label}>
        <Text style={sessionStyles.label}>Nearby</Text>
        <BusyIndicator size={14} accessibilityLabel="Looking for devices" />
      </View>
      {hosts.length > 0 ? (
        <View style={sessionStyles.card}>
          {hosts.map((device, index) => (
            <SessionRow
              key={device.id}
              leading={<Avatar name={device.name} tone={index === 0 ? 'accent' : 'neutral'} />}
              title={`${device.name}'s session`}
              subtitle={hostSubtitle(device)}
              divider={index < hosts.length - 1}
              trailing={
                <ThemedButton
                  label="Join"
                  variant="tonal"
                  size="compact"
                  disabled={!device.compatible}
                  onPress={() => void joinNearby(device)}
                />
              }
            />
          ))}
        </View>
      ) : lookedLong ? (
        <View style={[sessionStyles.card, styles.empty]}>
          <Text style={styles.emptyTitle}>No one nearby yet</Text>
          <Text style={[sessionStyles.subtitle, styles.center]}>
            Ask a friend to open Listen Together on the same Wi-Fi, or join with their code.
          </Text>
        </View>
      ) : (
        <View style={sessionStyles.card} accessibilityState={{ busy: true }}>
          <SessionRow
            leading={<Avatar icon="wifi" />}
            title="Looking on this Wi-Fi…"
            subtitle="Phones show up as they open TuneHub"
            divider
          />
          <View style={styles.placeholder}>
            <View style={styles.placeholderAvatar} />
            <View style={styles.placeholderLines}>
              <View style={[styles.placeholderLine, { width: '55%' }]} />
              <View style={[styles.placeholderLine, styles.placeholderShort]} />
            </View>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.ml,
    marginBottom: spacing.xs,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.ml,
    paddingHorizontal: spacing.ml,
  },
  emptyTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: colors.text,
  },
  center: {
    textAlign: 'center',
  },
  placeholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 64,
    paddingLeft: spacing.md,
  },
  placeholderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceHighest,
  },
  placeholderLines: {
    flex: 1,
    gap: spacing.xs,
  },
  placeholderLine: {
    height: 12,
    borderRadius: radii.xs,
    backgroundColor: colors.surfaceHighest,
  },
  placeholderShort: {
    width: '35%',
    height: 10,
  },
});
