import type { CalendarEvent } from "@shared/types";

import {
  calendarEventMeetingUrl,
  meetingProviderName,
} from "./calendars/shortcut-meeting";

export function calendarEventFields(
  event: CalendarEvent | undefined,
  canEdit: boolean,
  conferenceUrl = calendarEventMeetingUrl(event),
) {
  const provider = conferenceUrl
    ? meetingProviderName(conferenceUrl)
    : undefined;
  const joinKey =
    provider === "Zoom"
      ? "calendarStudio.publicScheduling.joinZoom"
      : provider === "Google Meet"
        ? "calendarStudio.publicScheduling.joinGoogleMeet"
        : provider === "Microsoft Teams"
          ? "calendarStudio.publicScheduling.joinTeams"
          : provider
            ? "calendarStudio.joinProvider"
            : "calendarStudio.joinMeeting";
  return {
    conferenceUrl,
    provider,
    joinKey,
    editable: Boolean(event && canEdit && !event.readOnly),
    recurring: Boolean(event?.recurringEventId || event?.recurrence?.length),
  };
}
