import type { QueryClient } from "@tanstack/react-query";

import { refreshCalendarEventWindows } from "@/lib/calendar-event-window";

export const CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT =
  "agent-native:calendar-account-connection-complete";

export async function refreshAfterAccountConnect(queryClient: QueryClient) {
  // The start marks every connect, popup or redirect; a popup that finishes here must clear it,
  // or the next reload would cancel and repeat the week's event read.
  consumeAccountConnectPending();
  // A read already in flight was issued before the account existed; joining it would let its
  // answer (without the new calendars) stand as the refreshed one.
  await queryClient.cancelQueries({ queryKey: ["action", "list-events"] });
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: ["action", "get-google-calendar-connection"],
    }),
    queryClient.invalidateQueries({
      queryKey: ["action", "get-google-calendar-connect-offer-state"],
    }),
    refreshCalendarEventWindows(queryClient),
  ]);
}

// The framework completion page (`?complete=workspace-connection&resume=<id>`) records this
// same-origin marker as well as posting to `window.opener`. Google's consent page sends a COOP
// that severs the popup from its opener, so on a real round trip the message never arrives; the
// marker (heard through the `storage` event) is the signal that survives.
const COMPLETION_STORAGE_PREFIX = "agent-native:mcp-connection-completion:";

export function accountConnectionCompletionKey(completionId: string) {
  return COMPLETION_STORAGE_PREFIX + completionId;
}

type CompletionWindow = Pick<
  Window,
  "addEventListener" | "removeEventListener"
> & { localStorage: Pick<Storage, "getItem" | "removeItem"> };

/** Calls `onComplete` once when the popup's completion page records `completionId`. */
export function watchAccountConnectionCompletion(
  completionId: string,
  onComplete: () => void,
  target: CompletionWindow = window,
): () => void {
  const key = accountConnectionCompletionKey(completionId);
  const recorded = () => {
    try {
      return target.localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  };
  const finish = () => {
    stop();
    try {
      target.localStorage.removeItem(key);
    } catch {}
    onComplete();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === key && event.newValue !== null) finish();
  };
  // A storage event is not delivered to a tab the browser has frozen in the background; the
  // poll catches the marker when the tab wakes. Bounded so an abandoned popup stops it.
  let polls = 0;
  const poll = setInterval(() => {
    if (recorded()) finish();
    else if (++polls > 900) clearInterval(poll);
  }, 1000);
  const stop = () => {
    clearInterval(poll);
    target.removeEventListener("storage", onStorage as EventListener);
  };
  target.addEventListener("storage", onStorage as EventListener);
  return stop;
}

/** Whether the latest connection read holds an account the tab did not know before. */
export function connectionsGained<T extends { id: string }>(
  previousIds: readonly string[],
  connections: readonly T[] | undefined,
): boolean {
  const known = new Set(previousIds);
  return (connections ?? []).some((connection) => !known.has(connection.id));
}

// A same-window connect leaves the page for the provider and returns by redirect, so no listener
// survives to hear it finish. The start records this marker; the next load consumes it and runs
// the same refresh as the popup path, instead of trusting whatever the cold load restored.
const CONNECT_PENDING_KEY = "calendar-2:account-connect-pending";

type PendingStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function pendingStorage(): PendingStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function markAccountConnectPending(
  storage: PendingStorage | null = pendingStorage(),
): void {
  try {
    storage?.setItem(CONNECT_PENDING_KEY, "1");
  } catch {
    // Blocked storage leaves the cold load as the only refresh, which is the previous behaviour.
  }
}

/** True once after a connect redirect started in this tab has returned. */
export function consumeAccountConnectPending(
  storage: PendingStorage | null = pendingStorage(),
): boolean {
  try {
    if (!storage || storage.getItem(CONNECT_PENDING_KEY) === null) return false;
    storage.removeItem(CONNECT_PENDING_KEY);
    return true;
  } catch {
    return false;
  }
}
