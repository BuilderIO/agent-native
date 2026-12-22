// Browsers refuse a keepalive request once the keepalive bodies in flight from
// the page pass 64 KiB, counted in encoded bytes. Action calls, application
// state writes and analytics share that allowance here. A page's last document
// save is an action call, so actions come first: application state only takes
// what is left after keeping room for one more action body of the largest size
// and for the analytics events a hiding page flushes (a pageview goes with
// keepalive or it dies with the page), and a write that doesn't fit goes
// without keepalive instead.

export const KEEPALIVE_PAGE_LIMIT_BYTES = 64 * 1024;

/** The most body bytes keepalive action calls may have in flight at once. */
export const ACTION_KEEPALIVE_BODY_BUDGET_BYTES = 48_000;

/**
 * Body bytes application state cannot take, so analytics keeps keepalive room
 * even when application state writes fill theirs: several small events flush
 * together as a page hides, and each one sent without keepalive is aborted by
 * the navigation that follows.
 */
export const ANALYTICS_KEEPALIVE_RESERVE_BYTES = 8_192;

/** Senders other than `action` share what is left after the action reserve. */
export type KeepaliveSender = "action" | "app-state" | "analytics";

const bytesInFlight: Record<KeepaliveSender, number> = {
  action: 0,
  "app-state": 0,
  analytics: 0,
};

/** The body bytes a keepalive request from this sender can take right now. */
export function availableKeepaliveBytes(sender: KeepaliveSender): number {
  const free =
    KEEPALIVE_PAGE_LIMIT_BYTES -
    bytesInFlight.action -
    bytesInFlight["app-state"] -
    bytesInFlight.analytics;
  const actionRoom = ACTION_KEEPALIVE_BODY_BUDGET_BYTES - bytesInFlight.action;
  if (sender === "action") return Math.min(free, actionRoom);
  const sharedRoom = free - Math.max(0, actionRoom);
  return sender === "app-state"
    ? sharedRoom - ANALYTICS_KEEPALIVE_RESERVE_BYTES
    : sharedRoom;
}

/**
 * Holds `bytes` of the page's keepalive allowance until the returned release
 * runs, or returns undefined when they don't fit.
 */
export function reserveKeepaliveBytes(
  sender: KeepaliveSender,
  bytes: number,
): (() => void) | undefined {
  if (bytes > availableKeepaliveBytes(sender)) return undefined;
  bytesInFlight[sender] += bytes;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bytesInFlight[sender] -= bytes;
  };
}
