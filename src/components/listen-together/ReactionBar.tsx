import { ActionChips } from '@/components/native/chip/ActionChips';
import { sendReaction } from '@/services/listen-together';

const REACTIONS = ['🔥', '❤️', '🙌', '😂', '🕺', '🎶'].map((emoji) => ({
  value: emoji,
  label: emoji,
}));
const EMOJI_SIZE = 20;
/** The row's height: a Material chip's (iOS's capsules match) */
export const REACTION_BAR_HEIGHT = 32;
// One a second per device, so a held finger doesn't flood everyone's screen
const COOLDOWN_MS = 1000;

let lastSentAt = 0;

function react(emoji: string) {
  const now = Date.now();
  if (now - lastSentAt < COOLDOWN_MS) return;
  lastSentAt = now;
  sendReaction(emoji);
}

/** Emoji reactions, shown as a toast on every device in the session; glass over the player's artwork */
export function ReactionBar({ glass = false }: { glass?: boolean }) {
  return (
    <ActionChips
      options={REACTIONS}
      onPress={react}
      tone={glass ? 'glass' : 'surface'}
      labelSize={EMOJI_SIZE}
    />
  );
}
