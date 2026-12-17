import type { CalendarEvent, CalendarSource } from "@shared/types";

/**
 * The event types whose calendar picker rows carry an explanatory reason when
 * the event cannot be moved onto that calendar.
 *
 * A secondary reason for calendars missing a required date property is not
 * represented, because this app has no such calendars. The availability and
 * default reasons are unreachable from the getter and are therefore not modelled
 * here either (see the module GAPS).
 */
export type EventTypeCalendarDisabledReason =
  | "fromGmail"
  | "outOfOffice"
  | "focusTime"
  | "birthday";

/**
 * Returns the reason a calendar cannot hold this event type, or `null` when the
 * calendar is acceptable for the type.
 *
 * - `fromGmail`: every calendar is unusable.
 * - `outOfOffice` / `focusTime`: only a primary Google Workspace calendar can
 * hold it; any other calendar is disabled. The calendar model exposes `provider` +
 * `primary` but no workspace/account distinction, so a primary Google calendar is
 * treated as the acceptable case, matching the existing `selectEventType` gate.
 * - `birthday`: only a primary Google account calendar can hold it.
 * - every other type: no reason (the availability and default reasons are
 * unreachable from the getter).
 */
export function eventTypeCalendarDisabledReason(
  eventType: CalendarEvent["eventType"] | "event" | undefined,
  calendar: Pick<CalendarSource, "provider" | "primary">,
): EventTypeCalendarDisabledReason | null {
  if (eventType === "fromGmail") return "fromGmail";
  if (
    eventType === "outOfOffice" ||
    eventType === "focusTime" ||
    eventType === "birthday"
  ) {
    const isPrimaryGoogleCalendar =
      calendar.provider === "google_calendar" && calendar.primary === true;
    if (!isPrimaryGoogleCalendar) return eventType;
  }
  return null;
}

/**
 * The calendar a special event type (focus time, out of office, birthday) lands on: the current one
 * when it can hold the type, else the first writable primary Google calendar, else `undefined`.
 */
export function specialEventCalendarFor<
  T extends Pick<CalendarSource, "provider" | "primary" | "readOnly">,
>(calendars: readonly T[], current: T | undefined): T | undefined {
  const holds = (calendar: T) =>
    calendar.provider === "google_calendar" &&
    calendar.primary === true &&
    calendar.readOnly !== true;
  if (current && holds(current)) return current;
  return calendars.find(holds);
}
