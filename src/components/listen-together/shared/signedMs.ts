/** Milliseconds with their sign, as offsets and drift read: `+40 ms`, `−300 ms`, `0 ms` */
export function signedMs(ms: number): string {
  const rounded = Math.round(ms);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded)} ms`;
}
