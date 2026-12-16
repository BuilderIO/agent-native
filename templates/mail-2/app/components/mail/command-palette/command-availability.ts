/**
 * Availability for the one command the always-mounted chrome reads directly
 * (`calendarCreateEventAvailable` in the context pane). Keeping this out of
 * `command-registry.ts` lets the context pane avoid importing the full registry
 * (definitions, labels and ranking), which the palette loads on demand.
 */
import type { MailCommandAvailability } from "./command-registry";

/**
 * Typed as the registry's availability vocabulary rather than the literal
 * `"disabled"`, so the guard spec can still compare it against `"enabled"`
 * (TS2367 otherwise: the two literals have no overlap). The value is
 * unchanged.
 */
// Create Event from a draft opens the same local create-event composer as
// Create Empty Event, prefilled from the draft's subject and body. It writes a
// local event through manage-local-calendar-event, which never reaches a
// provider calendar and never invites anyone, so the calendar-write/attendee
// policy the old disabled reason named has nothing left to enforce here.
export const CALENDAR_CREATE_EVENT_FROM_DRAFT_AVAILABILITY: MailCommandAvailability =
  "enabled";
