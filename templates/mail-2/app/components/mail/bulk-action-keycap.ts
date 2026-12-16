/**
 * The keycap a bulk-action palette row advertises.
 *
 * Bare `E` archives the selection, so the row that restores it must not print
 * `E`: restoring is `Shift+E`. Every other bulk action prints its key as it is
 * (CEN-mail-2-032).
 */
export function bulkActionKeycap(key: string, restore: boolean): string {
  if (restore && key.toLowerCase() === "e") return "⇧E";
  return key.toUpperCase();
}
