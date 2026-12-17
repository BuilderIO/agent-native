import type { CalendarEvent } from "@shared/types";

export type CalendarDayAttentionEvent = Pick<
  CalendarEvent,
  "attendees" | "organizerSelf" | "organizerPresent" | "eventType"
>;
export type CalendarDayEventAttentionReason =
  | { kind: "person-declined"; name: string }
  | { kind: "everyone-declined" }
  | { kind: "room-declined" };

export function calendarDayEventAttention(
  event: CalendarDayAttentionEvent,
): CalendarDayEventAttentionReason | null {
  const attendees = event.attendees;
  if (!attendees || attendees.length === 0) return null;
  const guests = attendees.filter(
    (attendee) => !attendee.self && !attendee.resource,
  );
  if (
    guests.length > 0 &&
    guests.every((attendee) => attendee.responseStatus === "declined")
  ) {
    const only = guests.length === 1 ? guests[0] : undefined;
    const name = only ? only.displayName || only.email : null;
    return name
      ? { kind: "person-declined", name }
      : { kind: "everyone-declined" };
  }
  const organizer = attendees.find((attendee) => attendee.organizer);
  const owned =
    event.organizerSelf === true ||
    (!event.organizerPresent && organizer?.self === true) ||
    event.eventType === "outOfOffice" ||
    event.eventType === "focusTime";
  return owned &&
    attendees.some(
      (attendee) => attendee.resource && attendee.responseStatus === "declined",
    )
    ? { kind: "room-declined" }
    : null;
}
