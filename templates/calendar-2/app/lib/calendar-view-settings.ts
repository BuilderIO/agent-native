import type { CalendarEvent } from "../../shared/types";

export function isCalendarEventDeclinedByCurrentUser(
  event: Pick<CalendarEvent, "responseStatus" | "attendees">,
): boolean {
  return (
    event.responseStatus === "declined" ||
    event.attendees?.some(
      (attendee) => attendee.self && attendee.responseStatus === "declined",
    ) === true
  );
}

export function calendarIsoWeekNumber(date: Date): number {
  const thursday = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  thursday.setDate(thursday.getDate() + 4 - (thursday.getDay() || 7));
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  firstThursday.setDate(
    firstThursday.getDate() + 4 - (firstThursday.getDay() || 7),
  );
  return (
    1 + Math.round((thursday.getTime() - firstThursday.getTime()) / 604800000)
  );
}
