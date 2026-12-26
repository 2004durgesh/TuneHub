import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { useDeviceName } from '@/hooks/useListenTogether';
import { joinSession, startHosting, type RecentSession } from '@/services/listen-together';
import { usePlayerStore, useSettingsStore } from '@/store';

import { Avatar } from '../shared/Avatar';
import { NearbySection } from './NearbySection';
import { SessionRow } from '../shared/SessionRow';
import { SessionSwitch } from '../shared/SessionSwitch';
import { sessionStyles } from '../shared/sessionStyles';

type Props = {
  recent: RecentSession | null;
  onJoinWithCode: () => void;
  onScanCode: () => void;
  /** Playback moved to another device: the sheet closes */
  onMoved: () => void;
};

function startSession() {
  void startHosting(usePlayerStore.getState().currentSong);
}

function leftAgo(leftAt: number | null): string {
  if (leftAt === null) return 'Your last session';
  const minutes = Math.round((Date.now() - leftAt) / 60000);
  return minutes < 1 ? 'You left just now' : `You left ${minutes} min ago`;
}

/** Not in a session: start one, join with a code, rejoin the last one or join one nearby */
export function IdleSession({ recent, onJoinWithCode, onScanCode, onMoved }: Props) {
  const visible = useSettingsStore((s) => s.visibleNearby);
  const setVisible = useSettingsStore((s) => s.setVisibleNearby);
  const deviceName = useDeviceName();

  return (
    <View>
      <Text style={sessionStyles.title}>Listen Together</Text>
      <Text style={sessionStyles.subtitle}>Play the same song on every phone on this Wi-Fi.</Text>
      <View style={sessionStyles.actions}>
        <ThemedButton label="Start a session" icon="listenTogether" fill onPress={startSession} />
        <View style={sessionStyles.row}>
          <View style={styles.half}>
            <ThemedButton
              label="Join with code"
              icon="hash"
              variant="tonal"
              size="compact"
              fill
              onPress={onJoinWithCode}
            />
          </View>
          <View style={styles.half}>
            <ThemedButton
              label="Scan code"
              icon="scanCode"
              variant="tonal"
              size="compact"
              fill
              onPress={onScanCode}
            />
          </View>
        </View>
      </View>

      {recent && (
        <>
          <Text style={sessionStyles.sectionLabel}>Recent</Text>
          <View style={sessionStyles.card}>
            <SessionRow
              leading={<Avatar icon="rejoin" tone="accent" />}
              title={`${recent.hostName}'s session`}
              subtitle={leftAgo(recent.leftAt)}
              trailing={
                <ThemedButton
                  label="Rejoin"
                  variant="tonal"
                  size="compact"
                  onPress={() => void joinSession(recent)}
                />
              }
            />
          </View>
        </>
      )}

      <NearbySection onMoved={onMoved} />

      <View style={[sessionStyles.card, { marginTop: 16 }]}>
        <SessionRow
          title="Visible to nearby TuneHub devices"
          subtitle={`Shown as ${deviceName}`}
          wrap
          trailing={
            <SessionSwitch
              label="Visible to nearby TuneHub devices"
              value={visible}
              onValueChange={setVisible}
            />
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  half: {
    flex: 1,
  },
});
