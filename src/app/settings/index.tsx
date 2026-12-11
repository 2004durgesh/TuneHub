import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Host, Switch } from '@expo/ui';
import { AppIcon } from '@/components/app-icon';
import { ThemedList, ThemedListItem } from '@/components/native/list/ThemedList';
import { useSettingsStore } from '@/store/settingsStore';
import { appVersion } from '@/services/ota';
import { clearHistory } from '@/services/storage/history';
import { colors, spacing, typography } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();

  const dynamicAtmosphere = useSettingsStore((s) => s.dynamicAtmosphere);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const toggleAtmosphere = useSettingsStore((s) => s.toggleAtmosphere);
  const toggleReducedMotion = useSettingsStore((s) => s.toggleReducedMotion);
  const audioQuality = useSettingsStore((s) => s.audioQuality);
  const equalizerEnabled = useSettingsStore((s) => s.equalizerEnabled);
  const equalizerPreset = useSettingsStore((s) => s.equalizerPreset);

  function handleClearHistory() {
    Alert.alert(
      'Clear Play History',
      'This will remove all songs from your play history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => clearHistory() },
      ],
    );
  }

  const chevron = <AppIcon name="chevronRight" size={16} color={colors.textTertiary} />;

  return (
    <View style={styles.screen}>
      <Text style={styles.header}>Settings</Text>
      <Host style={styles.listHost} colorScheme="dark">
        <ThemedList>
          <ThemedListItem
            onPress={() => router.push('/settings/playback')}
            leading={<AppIcon name="play" size={20} color={colors.accent} />}
            trailing={chevron}
            supportingText={`${audioQuality.replace('kbps', ' kbps')} · Equalizer ${
              equalizerEnabled ? equalizerPreset : 'off'
            }`}
          >
            Playback
          </ThemedListItem>
          <ThemedListItem
            leading={<AppIcon name="album" size={20} color={colors.accent} />}
            trailing={<Switch value={dynamicAtmosphere} onValueChange={toggleAtmosphere} />}
            supportingText="Tint the player from artwork"
          >
            Dynamic Atmosphere
          </ThemedListItem>
          <ThemedListItem
            leading={<AppIcon name="more" size={20} color={colors.accent} />}
            trailing={<Switch value={reducedMotion} onValueChange={toggleReducedMotion} />}
            supportingText="Minimize animations"
          >
            Reduced Motion
          </ThemedListItem>
          <ThemedListItem
            onPress={() => router.push('/settings/about')}
            leading={<AppIcon name="info" size={20} color={colors.accent} />}
            trailing={chevron}
            supportingText={`Version ${appVersion}`}
          >
            About
          </ThemedListItem>
          <ThemedListItem
            onPress={handleClearHistory}
            leading={<AppIcon name="trash" size={20} color={colors.error} />}
          >
            Clear Play History
          </ThemedListItem>
        </ThemedList>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    ...typography.screenTitle,
    color: colors.text,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  listHost: {
    flex: 1,
  },
});
