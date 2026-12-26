import { colors } from '@/theme';

// Shared by ThemedIconButton.tsx and .ios.tsx: an .ios.tsx file importing a value from its own base
// name resolves to itself on iOS (Metro prefers the platform file), so values live here.

/**
 * plain · tonal · outlined · glass (over a hero) · accent (page play) · paper (player play) ·
 * pill (on, over artwork: the player's Listen Together in a session).
 */
export type IconButtonVariant =
  'plain' | 'tonal' | 'outlined' | 'glass' | 'accent' | 'paper' | 'pill';

export function iconButtonTones(variant: IconButtonVariant, color: string | undefined) {
  switch (variant) {
    case 'accent':
      return { container: colors.accent, content: colors.onAccent };
    case 'paper':
      return { container: colors.paper, content: color ?? colors.background };
    case 'tonal':
      return { container: colors.surfaceHighest, content: color ?? colors.text };
    case 'glass':
      return { container: colors.glass, content: color ?? colors.text };
    case 'pill':
      return { container: colors.pillSelected, content: color ?? colors.accent };
    case 'outlined':
    case 'plain':
      return { container: colors.transparent, content: color ?? colors.text };
  }
}
