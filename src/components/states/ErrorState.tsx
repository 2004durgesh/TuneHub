import { StatePanel } from './StatePanel';

type Props = {
  title: string;
  message?: string;
  onRetry?: () => void;
  /** e.g. Go back, or Play your downloads. */
  secondary?: { label: string; onPress: () => void };
  footnote?: string;
};

/** A failure: broken wave glyph, what happened, Try again. */
export function ErrorState({ title, message, onRetry, secondary, footnote }: Props) {
  return (
    <StatePanel
      glyph="broken"
      title={title}
      body={message}
      primary={onRetry ? { label: 'Try again', onPress: onRetry } : undefined}
      secondary={secondary}
      footnote={footnote}
    />
  );
}
