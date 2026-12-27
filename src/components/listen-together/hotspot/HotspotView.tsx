import { StyleSheet, Text, View } from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { copyText, wifiCode } from '@/services/listen-together';
import { colors, spacing, typography } from '@/theme';
import type { Hotspot } from '@/types';

import { QrCard } from '../shared/QrCard';
import { sessionStyles } from '../shared/sessionStyles';

type Props = { hotspot: Hotspot; onStart: () => void; onTurnOff: () => void };

function CredentialRow({
  icon,
  label,
  value,
  divider,
}: {
  icon: IconName;
  label: string;
  value: string;
  divider?: boolean;
}) {
  return (
    <View style={[sessionStyles.cardRow, divider && sessionStyles.divider]}>
      <AppIcon name={icon} size={22} color={colors.accent} />
      <View style={styles.rowText}>
        <Text style={sessionStyles.secondaryText}>{label}</Text>
        <Text style={styles.rowValue} selectable numberOfLines={1}>
          {value}
        </Text>
      </View>
      <ThemedIconButton
        icon="copy"
        label={`Copy ${label.toLowerCase()}`}
        size={40}
        color={colors.textSecondary}
        onPress={() => void copyText(value)}
      />
    </View>
  );
}

/** Android: the hotspot this phone made, for friends to join before they find the session */
export function HotspotView({ hotspot, onStart, onTurnOff }: Props) {
  return (
    <View>
      <Text style={sessionStyles.title}>Hotspot is on</Text>
      <Text style={sessionStyles.subtitle}>
        Friends scan this with their camera to join the Wi-Fi. Then they find your session under
        Nearby.
      </Text>
      <QrCard value={wifiCode(hotspot)} />
      <View style={[sessionStyles.card, styles.gapTop]}>
        <CredentialRow icon="wifi" label="Network" value={hotspot.ssid} divider />
        <CredentialRow icon="lock" label="Password" value={hotspot.password} />
      </View>
      <View style={sessionStyles.actions}>
        <ThemedButton label="Start a session" icon="listenTogether" fill onPress={onStart} />
        <ThemedButton
          label="Turn off hotspot"
          variant="text"
          color={colors.text}
          onPress={onTurnOff}
          style={styles.centered}
        />
      </View>
      <Text style={sessionStyles.caption}>The hotspot stays on while TuneHub is open.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gapTop: {
    marginTop: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowValue: {
    ...typography.body,
    color: colors.text,
  },
  centered: {
    alignSelf: 'center',
  },
});
