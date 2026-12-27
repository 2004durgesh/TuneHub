import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { StateGlyph } from '@/components/states/StateGlyph';
import { canMakeHotspot } from '@/services/listen-together';
import { spacing } from '@/theme';

import { sessionStyles } from '../shared/sessionStyles';

type Props = { onHotspot: () => void };

// iOS has no link to its Wi-Fi settings: TuneHub's own page is as close as an app gets
function openWifiSettings() {
  if (Platform.OS === 'android') void Linking.sendIntent('android.settings.WIFI_SETTINGS');
  else void Linking.openSettings();
}

/** Not on any Wi-Fi: join one, or make one from this phone */
export function NoWifi({ onHotspot }: Props) {
  return (
    <View style={styles.center}>
      <StateGlyph variant="flat" width={140} />
      <Text style={[sessionStyles.title, styles.title]}>You&apos;re not on Wi‑Fi</Text>
      <Text style={[sessionStyles.subtitle, styles.text]}>
        {/* Non-breaking hyphens: "Wi-" and "Fi" split across lines read badly */}
        Listen Together needs every phone on the same Wi‑Fi. No Wi‑Fi around? Make one from this
        phone.
      </Text>
      <View style={[sessionStyles.actions, styles.stretch]}>
        <ThemedButton
          label={canMakeHotspot ? 'Create a hotspot' : 'Turn on Personal Hotspot'}
          icon="hotspot"
          fill
          onPress={onHotspot}
        />
        <ThemedButton
          label={Platform.OS === 'android' ? 'Open Wi-Fi settings' : 'Open Settings'}
          icon="wifi"
          variant="tonal"
          fill
          onPress={openWifiSettings}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  title: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  text: {
    textAlign: 'center',
  },
  stretch: {
    alignSelf: 'stretch',
  },
});
