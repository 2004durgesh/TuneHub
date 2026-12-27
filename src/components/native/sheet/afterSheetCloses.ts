// A sheet takes this long to animate away. A modal can't present while another dismisses (Android
// can't show two at once), and a toast draws under an open sheet: what follows a sheet waits for it.
const SHEET_DISMISS_MS = 350;

/** Runs `action` once a sheet closing now has animated away; the returned function cancels it */
export function afterSheetCloses(action: () => void): () => void {
  const timer = setTimeout(action, SHEET_DISMISS_MS);
  return () => clearTimeout(timer);
}
