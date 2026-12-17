import type { CalendarEvent, CalendarEventAttendee } from "@shared/types";

export function withOrganizerRow(
  attendees: readonly CalendarEventAttendee[],
  event:
    | Pick<
        CalendarEvent,
        "organizerEmail" | "organizerDisplayName" | "organizerSelf"
      >
    | undefined,
): CalendarEventAttendee[] {
  if (
    !event?.organizerEmail ||
    event.organizerSelf === true ||
    attendees.length === 0 ||
    attendees.some(
      (attendee) =>
        attendee.organizer ||
        attendee.email.toLowerCase() === event.organizerEmail!.toLowerCase(),
    )
  )
    return [...attendees];
  return [
    {
      email: event.organizerEmail,
      ...(event.organizerDisplayName
        ? { displayName: event.organizerDisplayName }
        : {}),
      organizer: true,
      responseStatus: "accepted",
    },
    ...attendees,
  ];
}
