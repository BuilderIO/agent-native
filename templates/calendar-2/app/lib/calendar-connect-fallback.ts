/**
 * Which way a Connect click has to go.
 *
 * A browser can open the permissions page as its own popup and listen for the completion message that
 * the framework posts before closing it. The desktop shell instead allows exactly ONE popup per embedded
 * app - the framework's own OAuth popup - and refuses any other, so `window.open` hands back null. The
 * handler used to return silently in that case, which looked like "Connect does nothing".
 *
 * So the decision lives here, headless and testable: try the popup, and when the shell refuses it, do the
 * same-window connect instead. Never return without starting a connect.
 */
export type ConnectRoute = "popup" | "same-window";

export function chooseConnectRoute(input: {
  openPopup: () => unknown | null | undefined;
  connectInWindow: () => void;
}): ConnectRoute {
  let popup: unknown = null;
  try {
    popup = input.openPopup();
  } catch {
    popup = null;
  }
  if (popup) return "popup";
  input.connectInWindow();
  return "same-window";
}

export function reuseOpenConnectPopup(
  popup: { closed?: boolean; focus?: () => void } | null | undefined,
): boolean {
  if (!popup || popup.closed) return false;
  try {
    popup.focus?.();
  } catch {}
  return true;
}

export function once(fn: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    fn();
  };
}

export function createConnectCleanupSlot() {
  let current: (() => void) | null = null;
  const run = () => {
    const previous = current;
    current = null;
    previous?.();
  };
  return {
    replace(next: () => void) {
      run();
      current = next;
    },
    clear() {
      current = null;
    },
    run,
  };
}

export function createConnectCompletionId(
  source: {
    randomUUID?: () => string;
    getRandomValues?: (array: Uint8Array<ArrayBuffer>) => unknown;
  } | null = typeof crypto === "undefined" ? null : crypto,
): string {
  if (source?.randomUUID) return source.randomUUID();
  const bytes = new Uint8Array(16);
  if (source?.getRandomValues) source.getRandomValues(bytes);
  else
    for (let i = 0; i < bytes.length; i++)
      bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
