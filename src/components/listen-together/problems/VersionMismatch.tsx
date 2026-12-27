import { SessionProblem } from './SessionProblem';

type Props = { host: string; onCheckUpdates: () => void; onDismiss: () => void };

/** The host speaks another Listen Together version: update the older phone */
export function VersionMismatch({ host, onCheckUpdates, onDismiss }: Props) {
  return (
    <SessionProblem
      title="Update TuneHub on both devices"
      text={`This phone and ${host}’s run different versions of Listen Together, so the two can’t stay in sync. Update the older one, then join again.`}
      action="Check for updates"
      onAction={onCheckUpdates}
      onDismiss={onDismiss}
    />
  );
}
