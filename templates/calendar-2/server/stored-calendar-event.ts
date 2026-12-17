import { getQueuedCreatedCalendarEvent } from "./calendar-provider-writes.js";
import { canonicalEventId, getCalendarEvent } from "./calendar-store.js";
import { withCallerOrgContext } from "./caller-org-context.js";
import { resolveShortEventRef } from "./event-short-ref.js";
import { getGoogleCalendarEventOrNull } from "./google-calendar.js";

export async function readStoredCalendarEvent(
  ownerEmail: string,
  eventRef: string,
) {
  const eventId = await canonicalEventId(
    ownerEmail,
    await resolveShortEventRef(ownerEmail, eventRef),
  );
  if (!eventId.startsWith("gcal_event_")) {
    return getCalendarEvent({ ownerEmail, eventId });
  }
  return withCallerOrgContext(
    ownerEmail,
    async () =>
      (await getGoogleCalendarEventOrNull({ eventId })) ??
      (await getQueuedCreatedCalendarEvent(ownerEmail, eventId)),
  );
}
