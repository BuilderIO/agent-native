import type { CalendarEvent } from "../../shared/types";

type Invitation = Pick<CalendarEvent, "responseStatus" | "attendees">;

export function calendarDayEventHasStripedRibbon(event: Invitation): boolean {
  const answer =
    event.attendees?.find((attendee) => attendee.self)?.responseStatus ??
    event.responseStatus;
  if (answer === "declined" || answer === "needsAction") return false;
  if (answer === "tentative") return true;
  if (answer) return false;
  const otherPeople =
    event.attendees?.filter(
      (attendee) => !attendee.self && !attendee.resource,
    ) ?? [];
  return (
    otherPeople.length > 0 &&
    otherPeople.every(
      (attendee) =>
        attendee.responseStatus === "tentative" ||
        attendee.responseStatus === "declined",
    )
  );
}
