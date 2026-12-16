import { useSyncExternalStore } from "react";

const connectedStreams = new Set<object>();
const listeners = new Set<() => void>();

export function reportStreamConnected(
  transport: object,
  connected: boolean,
): void {
  if (connected === connectedStreams.has(transport)) return;
  if (connected) connectedStreams.add(transport);
  else connectedStreams.delete(transport);
  for (const listener of listeners) listener();
}

/**
 * Whether this tab is receiving sync events live, from its own stream or a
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
