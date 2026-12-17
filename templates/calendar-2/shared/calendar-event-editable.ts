import type { CalendarEvent } from "./types.js";

export function isCalendarEventEditable(
  event: Pick<
    CalendarEvent,
    | "provider"
    | "readOnly"
    | "attendees"
    | "organizerSelf"
    | "eventType"
    | "guestsCanModify"
  >,
): boolean {
  if (event.readOnly === true) return false;
  if (event.provider !== "google_calendar") return !isGuestInvitation(event);
  if (event.readOnly !== false || event.eventType === "fromGmail") return false;
  if (
    event.organizerSelf === true ||
    event.eventType === "focusTime" ||
    event.eventType === "outOfOffice"
  )
    return true;

  return (
    event.attendees?.some(
      (attendee) =>
        attendee.self === true &&
        (attendee.organizer === true || event.guestsCanModify === true),
    ) ?? false
  );
}

/**
 * An event someone else organized, with this user listed as a guest who cannot modify it. The
 * original shows that as read-only whichever calendar holds the copy; only explicit invitation
 * data counts, so a local event without it stays editable.
 */
function isGuestInvitation(
  event: Pick<CalendarEvent, "attendees" | "organizerSelf" | "guestsCanModify">,
): boolean {
  return (
    event.organizerSelf === false &&
    event.guestsCanModify !== true &&
    event.attendees?.some(
      (attendee) => attendee.self === true && attendee.organizer !== true,
    ) === true
  );
}
