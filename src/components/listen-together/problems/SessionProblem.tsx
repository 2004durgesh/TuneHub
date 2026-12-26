import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { StateGlyph } from '@/components/states/StateGlyph';
import { colors, spacing } from '@/theme';

import { sessionStyles } from '../shared/sessionStyles';

type Props = {
  title: string;
  text: string;
  /** The way out, the sheet's one filled action */
  action: string;
  onAction: () => void;
  onDismiss: () => void;
  /** Between the text and the buttons (a Settings path) */
  children?: ReactNode;
};

/** Something keeps Listen Together from working here: why, and what fixes it (the error boards) */
export function SessionProblem({ title, text, action, onAction, onDismiss, children }: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.center}>
        <StateGlyph variant="broken" tone="error" width={120} />
        <Text style={[sessionStyles.title, styles.title]}>{title}</Text>
        <Text style={[sessionStyles.subtitle, styles.text]}>{text}</Text>
      </View>
      {children}
      <View style={styles.actions}>
        <ThemedButton label={action} fill onPress={onAction} />
        <ThemedButton
          label="Not now"
          variant="text"
          color={colors.textSecondary}
          onPress={onDismiss}
          style={styles.notNow}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingTop: spacing.sm,
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  // A notch under the sheet's titles, as the error boards set it: the sentence fits one line
  title: {
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.4,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  text: {
    textAlign: 'center',
  },
  actions: {
    gap: spacing.xxs,
    marginTop: spacing.ml,
  },
  notNow: {
    alignSelf: 'center',
  },
});
