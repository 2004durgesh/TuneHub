import type { StateAction } from './StatePanel';
import { StatePanel } from './StatePanel';

type Props = {
  title: string;
  subtitle?: string;
  action?: StateAction;
  /** Breathing wave (start something) instead of the flat line (nothing here). */
  invite?: boolean;
};

/** "Nothing here": flat wave glyph, neutral tone. */
export function EmptyState({ title, subtitle, action, invite = false }: Props) {
  return (
    <StatePanel glyph={invite ? 'wave' : 'flat'} title={title} body={subtitle} primary={action} />
  );
}
