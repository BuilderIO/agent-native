import type { CalendarEvent } from "@shared/types";

import type { WindowSnapshot } from "./calendar-write-rollback";

function field(error: unknown, key: string): unknown {
  return error && typeof error === "object"
    ? (error as Record<string, unknown>)[key]
    : undefined;
}

export function isGuestEditRefusal(
  event: Pick<
    CalendarEvent,
    "provider" | "organizerSelf" | "guestsCanModify" | "attendees"
  > | null,
  error: unknown,
): boolean {
  if (!event || event.provider !== "google_calendar") return false;
  if (event.organizerSelf === true || event.guestsCanModify !== true)
    return false;
  const guest = event.attendees?.some(
    (attendee) => attendee.self === true && attendee.organizer !== true,
  );
  if (!guest) return false;
  const status = field(error, "status") ?? field(error, "statusCode");
  return status === 403;
}

/** The event as the windows showed it before the write, so the dialog can open it elsewhere. */
export function snapshotEvent(
  snapshots: readonly WindowSnapshot[] | undefined,
  eventId: string | undefined,
): CalendarEvent | null {
  if (!snapshots || !eventId) return null;
  for (const snapshot of snapshots) {
    const events = (snapshot.data as { events?: unknown } | undefined)?.events;
    if (!Array.isArray(events)) continue;
    const match = (events as CalendarEvent[]).find(
      (event) => event.id === eventId,
    );
    if (match) return match;
  }
  return null;
}
