const KEY = "docs-refreshed-after-error";
const AGAIN_AFTER_MS = 5 * 60_000;

/**
 * Refreshes a page that failed after a click, once. A tab opened before a
 * publish runs the old code against the new pages, and a refresh fixes that.
 * Returns false when this page was refreshed already, so it can't loop.
 */
export function refreshAfterError(win: Window, now = Date.now()): boolean {
  if (win.navigator.onLine === false) return false;
  const page = win.location.pathname;
  try {
    const last = JSON.parse(win.sessionStorage.getItem(KEY) ?? "null") as {
      page: string;
      at: number;
    } | null;
    if (last?.page === page && now - last.at < AGAIN_AFTER_MS) return false;
    win.sessionStorage.setItem(KEY, JSON.stringify({ page, at: now }));
    // coercion-ok: false means not refreshed, and the caller shows the error.
  } catch {
    // Without a record of the refresh it could repeat forever.
    return false;
  }
  win.location.reload();
  return true;
}
