import type { CalendarSource } from "@shared/types";

/**
 * A calendar removed from the list is never the default destination: its events
 * are not listed, so the new event would be written somewhere the user cannot
 * see it. Measured against the same calendars the list shows.
 */
export function getNewEventCalendarId(
  calendars: readonly CalendarSource[],
  ownerEmail?: string | null,
): string {
  const listed = calendars.filter(
    (calendar) => calendar.removedFromList !== true,
  );
  const writableGoogle = (calendar: CalendarSource) =>
    calendar.provider === "google_calendar" &&
    calendar.readOnly !== true &&
    (calendar.accessRole === "owner" || calendar.accessRole === "writer");
  // Each account has a primary. Connection order can change after consent.
  const owner = ownerEmail?.trim().toLowerCase();
  const visiblePrimary = (calendar: CalendarSource) =>
    calendar.primary === true && calendar.visible && writableGoogle(calendar);
  const found =
    listed.find(
      (calendar) =>
        owner &&
        visiblePrimary(calendar) &&
        (calendar.providerCalendarId?.toLowerCase() === owner ||
          calendar.email?.toLowerCase() === owner),
    ) ??
    listed.find(visiblePrimary) ??
    listed.find((calendar) => calendar.visible && writableGoogle(calendar)) ??
    listed.find(
      (calendar) => calendar.primary === true && writableGoogle(calendar),
    ) ??
    listed.find(writableGoogle);
  if (found) return found.id;

  return (
    listed.find(
      (calendar) =>
        (calendar.provider === "local" || calendar.provider === undefined) &&
        calendar.visible &&
        calendar.readOnly !== true,
    )?.id ?? ""
  );
}

export function resolveSavedDefaultCalendarId(
  calendars: readonly CalendarSource[],
  savedId: string | null | undefined,
): string | undefined {
  return calendars.find(
    (calendar) =>
      calendar.id === savedId &&
      calendar.removedFromList !== true &&
      calendar.readOnly !== true &&
      (calendar.provider !== "google_calendar" ||
        calendar.accessRole === "owner" ||
        calendar.accessRole === "writer"),
  )?.id;
}

export function resolveNewEventCalendarId(
  calendars: readonly CalendarSource[],
  savedId: string | null | undefined,
  ownerEmail?: string | null,
): string {
  return (
    resolveSavedDefaultCalendarId(calendars, savedId) ??
    getNewEventCalendarId(calendars, ownerEmail)
  );
}
