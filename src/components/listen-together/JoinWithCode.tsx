import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { ThemedTextInput } from '@/components/native/text-input/ThemedTextInput';
import {
  joinSession,
  normalizeCode,
  ownLanAddress,
  parseJoinCode,
} from '@/services/listen-together';
import { colors, fonts, spacing, typography } from '@/theme';

import { sessionStyles } from './sessionStyles';

type Props = { onBack: () => void; onJoined: () => void };

/** Joining with the code under a host's QR code */
export function JoinWithCode({ onBack, onJoined }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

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
    onJoined();
    await joinSession(invite);
  };

  return (
    <View>
      <Text style={sessionStyles.title}>Join with code</Text>
      <Text style={sessionStyles.subtitle}>Type the code under the host&apos;s QR code.</Text>
      <Text style={styles.label}>Join code</Text>
      <View style={[styles.field, error != null && styles.fieldError]}>
        <ThemedTextInput
          onChangeText={(text) => {
            setCode(text);
            setError(null);
          }}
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
        <ThemedButton label="Back" variant="text" color={colors.textSecondary} onPress={onBack} />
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
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.accent,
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
});
