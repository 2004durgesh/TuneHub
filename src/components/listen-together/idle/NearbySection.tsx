import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { afterSheetCloses } from '@/components/native/sheet/afterSheetCloses';
import { StateGlyph } from '@/components/states/StateGlyph';
import { showAlert } from '@/components/native/alert/Alert';
import { showToast } from '@/components/Toast';
import { hostOwner, joinNearby, movePlayback } from '@/services/listen-together';
import { usePlayerStore, useSessionStore } from '@/store';
import { colors, fonts, radii, spacing } from '@/theme';
import type { NearbyDevice } from '@/types';

import { Avatar } from '../shared/Avatar';
import { SessionRow } from '../shared/SessionRow';
import { sessionStyles } from '../shared/sessionStyles';

// How long it looks before saying nobody's there
const EMPTY_AFTER_MS = 8000;
// Where found devices will show: title and subtitle widths of two rows
const PLACEHOLDERS = [
  ['55%', '35%'],
  ['45%', '28%'],
] as const;

// Another Listen Together version: no Join or Move playback, it couldn't stay in sync
const NEEDS_UPDATE = 'Needs an update';

const hostSubtitle = (device: NearbyDevice) => {
  if (!device.compatible) return NEEDS_UPDATE;
  const listening = `${device.listeners} listening`;
  return device.song ? `${listening} · ${device.song}` : listening;
};

function moveTo(device: NearbyDevice, onMoved: () => void) {
  void movePlayback(device).then((moved) => {
    if (!moved) {
      showAlert(
        `Couldn't reach ${device.name}`,
        'Check that it has TuneHub open on the same Wi-Fi, then try again.',
      );
      return;
    }
    onMoved();
    afterSheetCloses(() => showToast(`Playing on ${device.name}`));
  });
}

type Props = { onMoved: () => void };

/** TuneHub devices on this Wi-Fi: sessions to join, then idle devices to move playback to */
export function NearbySection({ onMoved }: Props) {
  const nearby = useSessionStore((s) => s.nearby);
  const hasSong = usePlayerStore((s) => s.currentSong != null);
  const hosts = nearby.filter((device) => device.role === 'host');
  const idle = nearby.filter((device) => device.role === 'idle');
  const found = [...hosts, ...idle];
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
      {found.length > 0 ? (
        <View style={sessionStyles.card}>
          {found.map((device, index) =>
            device.role === 'host' ? (
              <SessionRow
                key={device.id}
                leading={<Avatar name={device.name} tone={index === 0 ? 'accent' : 'neutral'} />}
                title={`${hostOwner(device.name)}'s session`}
                subtitle={hostSubtitle(device)}
                divider={index < found.length - 1}
                trailing={
                  device.compatible && (
                    <ThemedButton
                      label="Join"
                      variant="tonal"
                      size="compact"
                      onPress={() => void joinNearby(device)}
                    />
                  )
                }
              />
            ) : (
              <SessionRow
                key={device.id}
                leading={<Avatar icon="phone" />}
                title={device.name}
                subtitle={device.compatible ? 'Not in a session' : NEEDS_UPDATE}
                divider={index < found.length - 1}
                trailing={
                  device.compatible && (
                    <ThemedButton
                      label="Move playback"
                      variant="tonal"
                      size="compact"
                      disabled={!hasSong}
                      onPress={() => moveTo(device, onMoved)}
                    />
                  )
                }
              />
            ),
          )}
        </View>
      ) : lookedLong ? (
        <View style={[sessionStyles.card, styles.empty]}>
          <StateGlyph variant="flat" width={140} />
          <Text style={styles.emptyTitle}>No one nearby yet</Text>
          <Text style={[sessionStyles.subtitle, styles.center]}>
            Ask a friend to open Listen Together on the same Wi-Fi, or join with their code.
          </Text>
        </View>
      ) : (
        <View style={sessionStyles.card} accessibilityState={{ busy: true }}>
          <SessionRow
            leading={
              <View style={styles.placeholderAvatar}>
                <BusyIndicator size={20} accessibilityLabel="Looking" />
              </View>
            }
            title="Looking on this Wi-Fi…"
            subtitle="Phones show up as they open TuneHub"
            divider
          />
          {PLACEHOLDERS.map((widths, index) => (
            <View
              key={widths[0]}
              style={[
                sessionStyles.cardRow,
                index < PLACEHOLDERS.length - 1 && sessionStyles.divider,
              ]}
            >
              <View style={styles.placeholderAvatar} />
              <View style={styles.placeholderLines}>
                <View style={[styles.placeholderLine, { width: widths[0] }]} />
                <View
                  style={[styles.placeholderLine, styles.placeholderShort, { width: widths[1] }]}
                />
              </View>
            </View>
          ))}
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
    gap: spacing.sm,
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
  placeholderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceHighest,
    alignItems: 'center',
    justifyContent: 'center',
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
    height: 10,
  },
});
