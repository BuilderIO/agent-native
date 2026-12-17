import { fail } from "@agent-native/core/action";

import type { CalendarAgentDraft } from "../shared/calendar-agent-draft.js";
import type { CalendarEvent } from "../shared/types.js";

export function calendarEventDraftPreview(
  event: CalendarEvent | null,
  patch: {
    title?: string | undefined;
    startAt?: string | undefined;
    endAt?: string | undefined;
    allDay?: boolean | undefined;
    calendarId?: string | undefined;
    location?: string | undefined;
    description?: string | undefined;
    attendees?: readonly { email: string }[] | undefined;
  },
): CalendarAgentDraft {
  if (!event) {
    fail("Calendar could not read the event to draft this change.", {
      errorCode: "calendar_draft_event_unavailable",
      statusCode: 404,
    });
  }
  const allDay = patch.allDay ?? event.allDay;
  const startAt =
    patch.startAt ?? (allDay ? event.startDate : undefined) ?? event.startAt;
  const endAt =
    patch.endAt ?? (allDay ? event.endDate : undefined) ?? event.endAt;
  return {
    title: patch.title ?? event.title,
    startAt,
    endAt,
    allDay,
    calendarId: patch.calendarId ?? event.calendarId,
    location: patch.location ?? event.location,
    description: patch.description ?? event.description,
    attendees: [
      ...new Set(
        (patch.attendees ?? event.attendees ?? []).map(({ email }) => email),
      ),
    ],
  };
}

export function calendarRsvpReview(
  response: "accepted" | "declined" | "tentative",
  title: string,
  time?: string | null,
): string {
  const verb = {
    accepted: "Accept",
    declined: "Decline",
    tentative: "Respond Maybe to",
  }[response];
  return `${verb} ${title}${time ? ` (${time})` : ""}.`;
}

export function calendarDraftReviewSummary(
  change: string,
  fields: {
    sendUpdates?: string | undefined;
    autoDeclineMode?: string | undefined;
    selfResponseStatus?: string | undefined;
    selfResponse?: string | undefined;
    selfResponseComment?: string | undefined;
    responseScope?: string | undefined;
    recurrenceScope?: string | undefined;
  },
): string {
  const response = fields.selfResponseStatus ?? fields.selfResponse;
  const lines = [change];
  if (response) {
    if (fields.selfResponseComment)
      lines.push(`Response note: ${fields.selfResponseComment}`);
  } else if (fields.sendUpdates === "all") {
    lines.push("Email all guests.");
  } else if (fields.sendUpdates === "externalOnly") {
    lines.push("Email guests who use a calendar other than Google Calendar.");
  } else {
    lines.push("Save without emailing guests.");
  }
  if (fields.responseScope === "all" || fields.recurrenceScope === "all") {
    lines.push("Applies to the entire series.");
  } else if (fields.recurrenceScope === "following") {
    lines.push("Applies to this and following events.");
  }
  if (fields.autoDeclineMode === "declineAllConflictingInvitations") {
    lines.push("Decline all conflicting invitations.");
  } else if (
    fields.autoDeclineMode === "declineOnlyNewConflictingInvitations"
  ) {
    lines.push("Decline new conflicting invitations.");
  }
  return lines.join("\n");
}
