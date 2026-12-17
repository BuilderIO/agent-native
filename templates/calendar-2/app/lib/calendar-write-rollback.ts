/**
 * Rollback for a failed event write.
 *
 * A write patches the confirmed event into the cached windows. When the write FAILS the server still holds the
 * old position, so the grid has to go back to exactly what it showed before the attempt - otherwise the chip
 * sits at a time the server never accepted until some later refresh happens to correct it (M5 R16: a rejected
 * save left the chip moved 49 px while the server was unchanged). The pre-write windows are captured in
 * onMutate and put back verbatim on error.
 */
import type { CalendarEvent } from "@shared/types";
import type { QueryClient } from "@tanstack/react-query";

import {
  reapplyOptimisticRsvpToPayload,
  stripOptimisticRsvpFromPayload,
  syncOptimisticRsvpReferences,
} from "@/components/calendars/calendar-rsvp";

const WINDOW_QUERY_KEY = ["action", "list-events"] as const;

export type WindowSnapshot = { key: readonly unknown[]; data: unknown };

function isWindowPayload(value: unknown): value is { events: CalendarEvent[] } {
  return Boolean(
    value &&
    typeof value === "object" &&
    Array.isArray((value as { events?: unknown }).events),
  );
}

/** Every window that is currently showing accepted data, captured before the write touches it. */
export function captureWindowSnapshots(
  queryClient: QueryClient,
): WindowSnapshot[] {
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: WINDOW_QUERY_KEY })
    .filter((query) => query.state.data !== undefined)
    .map((query) => ({
      key: query.queryKey,
      data: stripOptimisticRsvpFromPayload(
        queryClient,
        query.queryKey,
        query.state.data,
      ),
    }));
}

/** Put the captured windows back exactly as they were, and report how many were restored. */
export function restoreWindowSnapshots(
  queryClient: QueryClient,
  snapshots: readonly WindowSnapshot[],
): number {
  let restored = 0;
  for (const snapshot of snapshots) {
    const query = queryClient
      .getQueryCache()
      .find({ queryKey: snapshot.key, exact: true });
    if (!query || query.state.data === undefined) continue;
    const { payload, syncedEventIds } = reapplyOptimisticRsvpToPayload(
      queryClient,
      snapshot.key,
      snapshot.data,
    );
    queryClient.setQueryData(snapshot.key, payload);
    syncOptimisticRsvpReferences(queryClient, snapshot.key, syncedEventIds);
    restored += 1;
  }
  return restored;
}

export function restoreWindowEventSnapshots(
  queryClient: QueryClient,
  snapshots: readonly WindowSnapshot[],
  eventIds: readonly string[],
): number {
  const ids = new Set(eventIds.filter((id) => id.length > 0));
  if (ids.size === 0) return 0;
  let restored = 0;
  for (const snapshot of snapshots) {
    const current = queryClient.getQueryData(snapshot.key);
    if (current === undefined) continue;
    if (!isWindowPayload(current) || !isWindowPayload(snapshot.data)) continue;
    const before = new Map(
      snapshot.data.events.map((event) => [event.id, event]),
    );
    const seriesIds = new Set(
      [...ids].flatMap((id) => {
        const series = before.get(id)?.recurringEventId;
        return series ? [series] : [];
      }),
    );
    const present = new Set(current.events.map((event) => event.id));
    for (const event of snapshot.data.events) {
      if (
        event.recurringEventId &&
        seriesIds.has(event.recurringEventId) &&
        !present.has(event.id)
      )
        ids.add(event.id);
    }
    let changed = false;
    const events = current.events.flatMap((event) => {
      if (!ids.has(event.id)) return [event];
      changed = true;
      const captured = before.get(event.id);
      return captured ? [captured] : [];
    });
    for (const id of ids) {
      if (events.some((event) => event.id === id)) continue;
      const captured = before.get(id);
      if (captured) {
        events.push(captured);
        changed = true;
      }
    }
    if (!changed) continue;
    const { payload, syncedEventIds } = reapplyOptimisticRsvpToPayload(
      queryClient,
      snapshot.key,
      { ...current, events },
    );
    queryClient.setQueryData(snapshot.key, payload);
    syncOptimisticRsvpReferences(queryClient, snapshot.key, syncedEventIds);
    restored += 1;
  }
  return restored;
}
