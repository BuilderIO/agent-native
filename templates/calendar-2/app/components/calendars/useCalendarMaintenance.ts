import { useEffect, useRef, useSyncExternalStore } from "react";

import { useCalendarRemoteConfig } from "@/components/calendars/CalendarRemoteConfig";
import {
  calendarMaintenanceStore,
  isCalendarMaintenanceError,
  type CalendarMaintenanceStore,
} from "@/lib/api-maintenance";

export function useCalendarMaintenance({
  error,
  ready,
  updatedAt,
  refetch,
  automaticRetry = true,
  store = calendarMaintenanceStore,
}: {
  error: unknown;
  /** True when the read the error belongs to last succeeded. */
  ready: boolean;
  /** Timestamp (ms) of the tracked read's last successful data. */
  updatedAt: number;
  refetch: () => void;
  automaticRetry?: boolean;
  store?: CalendarMaintenanceStore;
}): boolean {
  const maintenance = useSyncExternalStore(
    store.subscribe,
    store.isMaintenance,
    () => false,
  );
  const { maintenanceRetryInterval } = useCalendarRemoteConfig().config;
  const retryMs = Math.max(1, maintenanceRetryInterval * 60_000);
  // When the mode began; only data updated at or after this can prove recovery.
  const enteredAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (isCalendarMaintenanceError(error)) store.enterMaintenance();
  }, [error, store]);

  useEffect(() => {
    if (!maintenance) {
      enteredAtRef.current = null;
      return;
    }
    if (enteredAtRef.current === null) enteredAtRef.current = Date.now();
  }, [maintenance]);

  useEffect(() => {
    const enteredAt = enteredAtRef.current;
    if (!maintenance || enteredAt === null) return;
    if (isCalendarMaintenanceError(error)) return;
    if (!ready) return;
    if (updatedAt < enteredAt) return;
    store.exitMaintenance();
  }, [maintenance, ready, updatedAt, error, store]);

  useEffect(() => {
    if (!maintenance || !automaticRetry) return;
    const retry = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      refetch();
    };
    const timer = window.setInterval(retry, retryMs);
    return () => window.clearInterval(timer);
  }, [maintenance, refetch, retryMs, automaticRetry]);

  return maintenance;
}
