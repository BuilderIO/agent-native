import { parseScopedAppStateSessionId } from "./session-id.js";

export interface AppStateEvent {
  [key: string]: unknown;
  source: "app-state";
  type: "change" | "delete";
  key: string;
  owner?: string;
  requestSource?: string;
}

export type AppStateEventListener = (event: AppStateEvent) => void;

export interface AppStateEmitter {
  on(event: "app-state", listener: AppStateEventListener): this;
  off(event: "app-state", listener: AppStateEventListener): this;
  removeListener(event: "app-state", listener: AppStateEventListener): this;
  emit(event: "app-state", payload: AppStateEvent): boolean;
}

class SimpleAppStateEmitter implements AppStateEmitter {
  private readonly listeners = new Set<AppStateEventListener>();

  on(event: "app-state", listener: AppStateEventListener): this {
    if (event === "app-state") this.listeners.add(listener);
    return this;
  }

  off(event: "app-state", listener: AppStateEventListener): this {
    if (event === "app-state") this.listeners.delete(listener);
    return this;
  }

  removeListener(event: "app-state", listener: AppStateEventListener): this {
    return this.off(event, listener);
  }

  emit(event: "app-state", payload: AppStateEvent): boolean {
    if (event !== "app-state") return false;
    for (const listener of this.listeners) listener(payload);
    return this.listeners.size > 0;
  }
}

const _emitter = new SimpleAppStateEmitter();

// Event owners are the user a change is visible to, not the storage session.
function eventOwner(sessionId: string | undefined): string | undefined {
  return sessionId
    ? (parseScopedAppStateSessionId(sessionId)?.identity ?? sessionId)
    : undefined;
}

export function getAppStateEmitter(): AppStateEmitter {
  return _emitter;
}

export function emitAppStateChange(
  key: string,
  requestSource?: string,
  owner?: string,
): void {
  const eventOwnerId = eventOwner(owner);
  const event: AppStateEvent = {
    source: "app-state",
    type: "change",
    key,
    ...(eventOwnerId && { owner: eventOwnerId }),
    ...(requestSource && { requestSource }),
  };
  _emitter.emit("app-state", event);
}

export function emitAppStateDelete(
  key: string,
  requestSource?: string,
  owner?: string,
): void {
  const eventOwnerId = eventOwner(owner);
  const event: AppStateEvent = {
    source: "app-state",
    type: "delete",
    key,
    ...(eventOwnerId && { owner: eventOwnerId }),
    ...(requestSource && { requestSource }),
  };
  _emitter.emit("app-state", event);
}
