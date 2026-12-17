import type { CalendarEvent } from "../../shared/types";

export type CalendarChipStatus = "declined" | "unconfirmed";

type ChipStatusEvent = Pick<CalendarEvent, "responseStatus" | "attendees">;

/**
 * The viewer's own answer strikes a declined chip and dashes an unanswered
 * one. When the viewer has no pending answer, every other guest declining
 * dashes it too. Other guests answering "tentative" stays solid; tentative
 * is drawn as a ribbon instead.
 */
export function calendarEventChipStatus(
  event: ChipStatusEvent,
): CalendarChipStatus | undefined {
  const own = event.attendees?.find((attendee) => attendee.self);
  const status = own?.responseStatus ?? event.responseStatus;
  if (status === "declined") return "declined";
  if (status === "needsAction") return "unconfirmed";
  if (status === "tentative") return undefined;
  const otherGuests = event.attendees?.filter(
    (attendee) => !attendee.self && !attendee.resource,
  );
  return otherGuests?.length &&
    otherGuests.every((attendee) => attendee.responseStatus === "declined")
    ? "unconfirmed"
    : undefined;
}
