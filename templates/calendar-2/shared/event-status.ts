import type { CalendarEvent } from "./types.js";

type EventLike = { status?: CalendarEvent["status"] | undefined };

/**
 * Whether an event record is a cancellation rather than a live event.
 *
 * A deleted event does not simply disappear from the provider's read path: the record stays
 * readable and comes back with `status: "cancelled"`, keeping its title, times and attendees.
 * Reading it by id therefore looks exactly like reading a live event, which is how a deleted
 * event can still be opened and rendered.
 */
export function isCancelledEvent(event: EventLike | null | undefined): boolean {
  return event?.status === "cancelled";
}

/**
 * The record to hand to the UI for a single-event read: the event itself when it is live, and
 * nothing when it is a cancelled one. Views that list events already skip cancelled entries, so
 * a by-id read uses the same rule and the two paths cannot disagree.
 */
export function visibleEventOrNull<T extends EventLike>(
  event: T | null | undefined,
): T | null {
  return event && !isCancelledEvent(event) ? event : null;
}
