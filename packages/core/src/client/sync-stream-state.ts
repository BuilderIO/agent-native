import { useSyncExternalStore } from "react";

const connectedStreams = new Set<unknown>();
const listeners = new Set<() => void>();

// Reported by `useDbSync()` subscriptions, the only subscribers that turn sync
// events into change versions: a stream opened by another subscriber alone
// (the collab client) wakes nothing that follows a change version.
export function reportStreamConnected(
  subscription: unknown,
  connected: boolean,
): void {
  if (connected === connectedStreams.has(subscription)) return;
  if (connected) connectedStreams.add(subscription);
  else connectedStreams.delete(subscription);
  for (const listener of listeners) listener();
}

/**
 * Whether this tab's change versions are fed live, from its own stream or a
 * sibling tab's. A loop that only exists to notice a change can stop polling
 * while this is true and follow `useChangeVersion("<source>:<key>")` instead.
 */
export function isSyncStreamConnected(): boolean {
  return connectedStreams.size > 0;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSyncStreamConnected(): boolean {
  return useSyncExternalStore(subscribe, isSyncStreamConnected, () => false);
}

/** @internal */
export function resetStreamConnectedForTests(): void {
  connectedStreams.clear();
}
