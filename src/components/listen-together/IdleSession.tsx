import { Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { BusyIndicator } from '@/components/native/progress/BusyIndicator';
import { useDeviceName } from '@/hooks/useListenTogether';
import { joinNearby, startHosting } from '@/services/listen-together';
import { usePlayerStore, useSessionStore, useSettingsStore } from '@/store';
import type { NearbyDevice } from '@/types';

import { SessionRow } from './SessionRow';
import { SessionSwitch } from './SessionSwitch';
import { sessionStyles } from './sessionStyles';

const hostSubtitle = (device: NearbyDevice) =>
  !device.compatible
    ? 'Update TuneHub to join'
    : device.listeners === 0
      ? 'Hosting'
      : `Hosting · ${device.listeners} listening`;

function startSession() {
  void startHosting(usePlayerStore.getState().currentSong);
}

/** Not in a session: start one, or join a host found on the Wi-Fi */
export function IdleSession() {
  const hosts = useSessionStore((s) => s.nearby).filter((device) => device.role === 'host');
  const visible = useSettingsStore((s) => s.visibleNearby);
  const setVisible = useSettingsStore((s) => s.setVisibleNearby);
  const deviceName = useDeviceName();

  return (
    <View>
      <View style={sessionStyles.header}>
        <Text style={sessionStyles.title}>Listen together</Text>
        <Text style={sessionStyles.subtitle}>Play in sync with phones on this Wi-Fi</Text>
      </View>
      <View style={sessionStyles.actions}>
        <ThemedButton label="Start a session" icon="listenTogether" fill onPress={startSession} />
      </View>

      <View style={[sessionStyles.header, { flexDirection: 'row', alignItems: 'center' }]}>
        <Text style={[sessionStyles.section, { flex: 1, paddingHorizontal: 0 }]}>Nearby</Text>
        <BusyIndicator size={16} accessibilityLabel="Looking for nearby sessions" />
      </View>
      {hosts.length === 0 ? (
        <Text style={sessionStyles.hint}>No sessions on this Wi-Fi yet</Text>
      ) : (
        hosts.map((device) => (
          <SessionRow
            key={device.id}
            icon="listenTogether"
            title={device.name}
            subtitle={hostSubtitle(device)}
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
        ))
      )}

      <View style={sessionStyles.divider} />
      <SessionRow
        icon="wifi"
        title="Visible to nearby devices"
        subtitle={`Shown as ${deviceName}`}
        trailing={
          <SessionSwitch
            label="Visible to nearby devices"
            value={visible}
            onValueChange={setVisible}
          />
        }
      />
    </View>
  );
}
