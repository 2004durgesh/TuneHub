import { Linking, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { useSettingsStore } from '@/store';
import { spacing } from '@/theme';

import { Avatar } from '../shared/Avatar';
import { SessionRow } from '../shared/SessionRow';
import { sessionStyles } from '../shared/sessionStyles';

type Props = { onStart: () => void };

/** iOS: an app can't make a hotspot, so it shows the way to Personal Hotspot */
export function PersonalHotspot({ onStart }: Props) {
  // iOS doesn't tell apps the phone's name, which the hotspot is called after, unless it was set here
  const deviceName = useSettingsStore((s) => s.deviceName);
  const steps = [
    {
      title: 'Open Settings, then Personal Hotspot',
      subtitle: 'The button below opens TuneHub’s page. Tap ‹ Settings at the top first',
    },
    {
      title: 'Turn on Allow Others to Join',
      subtitle: deviceName
        ? `Your Wi-Fi is called “${deviceName}”`
        : 'Your Wi-Fi is named after this iPhone',
    },
    { title: 'Friends join that Wi-Fi', subtitle: 'With the password shown on that screen' },
    { title: 'Come back and start a session', subtitle: 'They find it under Nearby' },
  ];

  return (
    <View>
      <Text style={sessionStyles.title}>Turn on Personal Hotspot</Text>
      <Text style={sessionStyles.subtitle}>
        iPhone can&apos;t make a hotspot from an app, so this takes a quick trip to Settings.
      </Text>
      <View style={[sessionStyles.card, { marginTop: spacing.md }]}>
        {steps.map((step, index) => (
          <SessionRow
            key={step.title}
            leading={<Avatar name={String(index + 1)} tone="accent" size={32} />}
            title={step.title}
            subtitle={step.subtitle}
            wrap
            divider={index < steps.length - 1}
          />
        ))}
      </View>
      <View style={sessionStyles.actions}>
        <ThemedButton label="Open Settings" fill onPress={() => void Linking.openSettings()} />
        <ThemedButton
          label="Hotspot's on, start a session"
          icon="listenTogether"
          variant="tonal"
          fill
          onPress={onStart}
        />
      </View>
    </View>
  );
}
