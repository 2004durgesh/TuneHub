import { Linking, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { colors, spacing } from '@/theme';

import { SessionProblem } from './SessionProblem';
import { SessionRow } from '../shared/SessionRow';
import { sessionStyles } from '../shared/sessionStyles';

/**
 * iOS: Local Network access is off for TuneHub, so nothing on the Wi-Fi can be found or joined (a
 * code needs it too). The sheet moves on by itself once it's allowed.
 */
export function LocalNetworkOff({ onDismiss }: { onDismiss: () => void }) {
  return (
    <SessionProblem
      title="TuneHub can’t see this Wi‑Fi"
      text="Listen Together finds and joins phones on your Wi‑Fi. Turn on Local Network for TuneHub in Settings, then come back."
      action="Open Settings"
      onAction={() => void Linking.openSettings()}
      onDismiss={onDismiss}
    >
      <View style={[sessionStyles.card, styles.path]}>
        <SessionRow
          leading={<AppIcon name="info" size={20} color={colors.accent} />}
          title="Settings › TuneHub › Local Network"
        />
      </View>
    </SessionProblem>
  );
}

const styles = StyleSheet.create({
  path: {
    marginTop: spacing.ml,
  },
});
