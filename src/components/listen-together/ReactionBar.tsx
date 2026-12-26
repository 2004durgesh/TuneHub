import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/native/button/ThemedButton';
import { sendReaction } from '@/services/listen-together';
import { spacing } from '@/theme';

const REACTIONS = ['🔥', '❤️', '🙌', '😂', '🕺'];
// One a second per device, so a held finger doesn't flood everyone's screen
const COOLDOWN_MS = 1000;

let lastSentAt = 0;

function react(emoji: string) {
  const now = Date.now();
  if (now - lastSentAt < COOLDOWN_MS) return;
  lastSentAt = now;
  sendReaction(emoji);
}

/** Emoji reactions, shown as a toast on every device in the session */
export function ReactionBar() {
  return (
    <View style={styles.bar}>
      {REACTIONS.map((emoji) => (
        <ThemedButton
          key={emoji}
          label={emoji}
          variant="pill"
          size="compact"
          onPress={() => react(emoji)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
