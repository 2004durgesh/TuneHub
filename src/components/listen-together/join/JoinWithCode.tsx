import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedTextInput } from '@/components/native/text-input/ThemedTextInput';
import { normalizeCode, ownLanAddress, parseJoinCode } from '@/services/listen-together';
import type { SessionInvite } from '@/types';
import { colors, fonts, spacing, typography } from '@/theme';

import { sessionStyles } from '../shared/sessionStyles';

// The code as the design draws it in the field: large, bold, spaced out
const CODE_TEXT = { fontSize: 22, fontWeight: '800', letterSpacing: 3 } as const;

type Props = {
  onScanCode: () => void;
  /** A code that reads as an invite: the sheet joins it (`code` as typed, for an error later) */
  onJoin: (invite: SessionInvite, code: string) => void;
  /** Back here after a code found no session: the code again, and why */
  initialCode?: string;
  initialError?: string | null;
};

/** Joining with the code under a host's QR code */
export function JoinWithCode({ onScanCode, onJoin, initialCode = '', initialError = null }: Props) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(initialError);

  const join = async () => {
    const invite = parseJoinCode(code, await ownLanAddress());
    if (!invite) {
      setError(
        normalizeCode(code).length === 0
          ? 'Type the code first.'
          : `${code.trim().toUpperCase()} isn't a TuneHub code. Check it, and that you're on the host's Wi-Fi.`,
      );
      return;
    }
    setError(null);
    // The invite's name is the code as the host shows it (K7Q·2MX), however it was typed
    onJoin(invite, invite.hostName);
  };

  return (
    <View>
      <Text style={sessionStyles.title}>Join with code</Text>
      <Text style={sessionStyles.subtitle}>Type the code under the host&apos;s QR code.</Text>
      <Text style={styles.label}>Join code</Text>
      <View style={[styles.field, error != null && styles.fieldError]}>
        <ThemedTextInput
          defaultValue={initialCode}
          onChangeText={(text) => {
            setCode(text);
            setError(null);
          }}
          textStyle={CODE_TEXT}
          placeholder="K7Q·2MX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          returnKeyType="join"
          onSubmitEditing={() => void join()}
        />
      </View>
      <Text style={[styles.helper, error != null && styles.helperError]}>
        {error ?? '7 letters and numbers. You need to be on the same Wi-Fi as the host.'}
      </Text>
      <View style={sessionStyles.actions}>
        <ThemedButton label="Join" fill onPress={() => void join()} />
        <ThemedButton
          label="Scan code instead"
          icon="scanCode"
          variant="text"
          size="compact"
          onPress={onScanCode}
          style={styles.centered}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: spacing.ml,
    marginBottom: spacing.xs,
  },
  field: {
    height: 64,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  fieldError: {
    borderColor: colors.error,
  },
  helper: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  helperError: {
    color: colors.error,
  },
  centered: {
    alignSelf: 'center',
  },
});
