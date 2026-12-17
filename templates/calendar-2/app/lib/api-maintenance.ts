import { isCalendarPausedError } from "./calendar-event-read-retry.js";
const MAINTENANCE_SERVICE_STATUS = 503;

/**
 * Provider maintenance surfaces as an action error whose status is the HTTP status, so a 503
 * triggers maintenance mode: writes pause behind a blocking notice while retrying. Retrying an
 * existing read is the status probe; no new provider call is introduced.
 */
export const CALENDAR_MAINTENANCE_RETRY_MS = 30_000;

export function isCalendarMaintenanceError(error: unknown): boolean {
  if (isCalendarPausedError(error)) return false;
  const status = (error as Record<string, unknown> | null | undefined)?.status;
  return typeof status === "number" && status === MAINTENANCE_SERVICE_STATUS;
}

/**
 * Thrown by the write guard when a calendar action is attempted while the API
 * is in maintenance. The optional `message` is the localized copy the caller
 * wants shown; `actionErrorMessage` surfaces it like any other action failure.
 */
export function createCalendarMaintenanceWriteError(message?: string): Error {
  const error = new Error(message ?? "Calendar API maintenance");
  Object.assign(error, { calendarMaintenanceWriteRefused: true });
  if (message !== undefined) {
    Object.assign(error, { actionMessage: message });
  }
  return error;
}

export function isCalendarMaintenanceWriteError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error as { calendarMaintenanceWriteRefused?: unknown })
      .calendarMaintenanceWriteRefused === true
  );
}

/**
 * Live read of the maintenance flag. Used at write boundaries so a delayed
 * commit still sees the current mode rather than a stale render snapshot.
 */
export function isCalendarMaintenanceActive(
  store: CalendarMaintenanceStore = calendarMaintenanceStore,
): boolean {
  return store.isMaintenance();
}

export interface CalendarMaintenanceStore {
  isMaintenance(): boolean;
  enterMaintenance(): void;
  exitMaintenance(): void;
  /**
 * Allow the next guarded write through even while maintenance is active. Set
 * only for a write the person explicitly asked for, such as a failed save's
 * Try again, so the retry can probe the API instead of being refused without
 * a request. The permit is one-shot and clears on any maintenance change.
 */
  allowNextWrite(): void;
  /** Reads and clears the permit; true when the next write may bypass the block. */
  consumeWritePermit(): boolean;
  subscribe(listener: () => void): () => void;
}

/**
 * A tiny external store so the detection hook and the notice component do not
 * need to share React context, matching how the offline pill already
 * subscribes. Kept as a factory so tests get an isolated instance.
 */
export function createCalendarMaintenanceStore(): CalendarMaintenanceStore {
  let maintenance = false;
  let writePermit = false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    isMaintenance: () => maintenance,
    enterMaintenance: () => {
      if (maintenance) return;
      maintenance = true;
      writePermit = false;
      notify();
    },
    exitMaintenance: () => {
      if (!maintenance) return;
      maintenance = false;
      writePermit = false;
      notify();
    },
    allowNextWrite: () => {
      writePermit = true;
    },
    consumeWritePermit: () => {
      const permitted = writePermit;
      writePermit = false;
      return permitted;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const calendarMaintenanceStore = createCalendarMaintenanceStore();
