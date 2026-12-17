import type { CalendarEvent } from "@shared/types";

import type { RsvpResponseAnswer } from "./calendar-rsvp";

export function rsvpNoteEditAnswer(
  event: CalendarEvent,
): RsvpResponseAnswer | undefined {
  const self = event.attendees?.find((attendee) => attendee.self);
  if (!self) return undefined;
  return self.responseStatus === "declined" ||
    self.responseStatus === "tentative"
    ? self.responseStatus
    : "accepted";
}

export function shouldDeselectAfterRsvp(
  showDeclinedEvents: boolean,
  answer: RsvpResponseAnswer,
): boolean {
  return !showDeclinedEvents && answer === "declined";
}
