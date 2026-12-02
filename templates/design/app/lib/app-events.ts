import type { AppEventName, AppEventProperties } from "../../shared/app-events";
import { trackDesignRelay } from "./design-relay-tracking";

export function trackAppEventRelay<N extends AppEventName>(
  name: N,
  properties: AppEventProperties[N],
): void {
  trackDesignRelay(name, properties);
}

export type UserAction =
  | { kind: "edit"; frameId: string }
  | { kind: "select"; frameId: string; nodeId: string };

const userActionListeners = new Set<(action: UserAction) => void>();

export function noteUserAction(action: UserAction): void {
  userActionListeners.forEach((listener) => listener(action));
}

export function onUserAction(listener: (action: UserAction) => void) {
  userActionListeners.add(listener);
  return () => {
    userActionListeners.delete(listener);
  };
}
