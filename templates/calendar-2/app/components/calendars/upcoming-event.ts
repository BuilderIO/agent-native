import type { CalendarMeetingThreshold } from "@shared/calendar-view-settings";
import type { CalendarEvent } from "@shared/types";

import { selectUpcomingMeeting } from "./upcoming-meeting";

export function selectUpcomingCalendarEvent(
  events: readonly CalendarEvent[],
  threshold: CalendarMeetingThreshold,
  now: Date,
): CalendarEvent | undefined {
  return selectUpcomingMeeting(events, threshold, now);
}
