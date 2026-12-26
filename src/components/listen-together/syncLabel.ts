/** How a device's sync reads in the sheet: in sync, buffering, or how far off */
export function syncLabel(driftMs: number | null, buffering = false): string {
  if (buffering) return 'Buffering…';
  if (driftMs === null) return 'Syncing…';
  if (Math.abs(driftMs) < 30) return 'In sync';
  const rounded = Math.round(driftMs);
  return `${rounded > 0 ? '+' : ''}${rounded} ms`;
}
