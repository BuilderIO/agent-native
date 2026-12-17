import type { CalendarMeetingThreshold } from "@shared/calendar-view-settings";
import type { CalendarEvent } from "@shared/types";

const ALWAYS_RANGE_MS = 7 * 24 * 60 * 60_000;
const AGENDA_LOOKBACK_MS = 25 * 60 * 60_000;

function alwaysCutoff(now: Date): number {
  const endOfDay = new Date(now);
  endOfDay.setDate(endOfDay.getDate() + 6);
  endOfDay.setHours(23, 59, 59, 999);
  return Math.max(now.getTime() + 4 * 60 * 60_000, endOfDay.getTime());
}

export function upcomingMeetingRange(now: Date) {
  return {
    from: new Date(now.getTime() - AGENDA_LOOKBACK_MS).toISOString(),
    to: new Date(
      Math.max(now.getTime() + ALWAYS_RANGE_MS, alwaysCutoff(now)),
    ).toISOString(),
  };
}

export function selectUpcomingMeeting(
  events: readonly CalendarEvent[],
  threshold: CalendarMeetingThreshold,
  now: Date,
): CalendarEvent | undefined {
  const nowMs = now.getTime();
  const cutoff =
    threshold === "always" ? alwaysCutoff(now) : nowMs + threshold * 60_000;

  return events
    .filter((event) => {
      const attendees = event.attendees ?? [];
      const people = attendees.filter((attendee) => !attendee.resource);
      const selfOnly = people.length === 1 && people[0]?.self === true;
      const hasParticipants = selfOnly
        ? attendees.length === 1 && event.guestsCanSeeOtherGuests === false
        : people.length > 0;
      if (
        event.allDay ||
        !event.calendarVisible ||
        event.status === "cancelled" ||
        !hasParticipants
      ) {
        return false;
      }

      const startMs = Date.parse(event.startAt);
      const endMs = Date.parse(event.endAt);
      if (
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        endMs < nowMs ||
        startMs < nowMs - 15 * 60_000
      ) {
        return false;
      }

      const self = attendees.find((attendee) => attendee.self);
      const responseStatus =
        event.responseStatus ?? (self ? self.responseStatus : "accepted");
      if (
        responseStatus !== "needsAction" &&
        responseStatus !== "accepted" &&
        responseStatus !== "tentative"
      )
        return false;

      return startMs <= nowMs || startMs <= cutoff;
    })
    .sort((a, b) => {
      const bucket = (event: CalendarEvent) => {
        const minutes = Math.trunc(
          (Date.parse(event.startAt) - nowMs) / 60_000,
        );
        return minutes >= -4 && minutes <= 10
          ? 0
          : minutes <= -5 && minutes > -15
            ? 1
            : minutes <= -15
              ? 2
              : 3;
      };
      return (
        bucket(a) - bucket(b) || Date.parse(a.startAt) - Date.parse(b.startAt)
      );
    })[0];
}
