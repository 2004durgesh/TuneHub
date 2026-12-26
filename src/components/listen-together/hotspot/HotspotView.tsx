import { StyleSheet, Text, View } from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedIconButton } from '@/components/native/button/ThemedIconButton';
import { copyText, wifiCode, type Hotspot } from '@/services/listen-together';
import { colors, fonts, radii, spacing, typography } from '@/theme';

import { QrCode } from '../shared/QrCode';
import { sessionStyles } from '../shared/sessionStyles';

type Props = { hotspot: Hotspot; onStart: () => void; onTurnOff: () => void };

const QR_SIZE = 160;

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
    <View style={[styles.row, divider && styles.divider]}>
      <AppIcon name={icon} size={22} color={colors.accent} />
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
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
      <View style={styles.qrCard}>
        <QrCode value={wifiCode(hotspot)} size={QR_SIZE} color={colors.onAccent} />
      </View>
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
  qrCard: {
    alignSelf: 'center',
    marginTop: spacing.md,
    padding: spacing.ml,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
  gapTop: {
    marginTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: 10,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceHighest,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  rowValue: {
    ...typography.body,
    color: colors.text,
  },
  centered: {
    alignSelf: 'center',
  },
});
