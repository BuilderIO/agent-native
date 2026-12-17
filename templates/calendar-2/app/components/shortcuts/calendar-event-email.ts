import type { CalendarEvent } from "@shared/types";

export function canEmailSelectedEvent(events: (CalendarEvent | undefined)[]) {
  return (
    events.length === 1 &&
    Boolean(
      events[0]?.attendees?.some(
        (attendee) => !attendee.self && typeof attendee.email === "string",
      ),
    )
  );
}

export function emailSelectedEvent(event: CalendarEvent) {
  const recipients = (event.attendees ?? [])
    .filter(
      (attendee) =>
        !attendee.self &&
        !attendee.resource &&
        typeof attendee.email === "string",
    )
    .map((attendee) => attendee.email);
  const subject = event.title
    ? `subject=${encodeURIComponent(event.title)}`
    : "";
  window.open(
    `mailto:${recipients.join(",")}?${subject}`,
    "_blank",
    "noopener,noreferrer",
  );
}
