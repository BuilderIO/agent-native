import { fail } from "@agent-native/core/action";

import type { CalendarEvent } from "../shared/types.js";
import { canonicalEventId } from "./calendar-store.js";
import { withCallerOrgContext } from "./caller-org-context.js";
import { restoreGoogleCalendarEvent } from "./google-calendar.js";

/**
 * Restore one cancelled event by its exact id.
 *
 * Only a provider record that still exists in the cancelled state can come back; local events have
 * no cancelled state (a local delete removes the row), so the id must be a Google event id. The
 * restore notifies nobody: the provider write is issued with sendUpdates=none.
 */
export async function restoreCalendarEvent(input: {
  ownerEmail: string;
  eventId: string;
}): Promise<CalendarEvent> {
  return withCallerOrgContext(input.ownerEmail, async () => {
    const eventId = await canonicalEventId(input.ownerEmail, input.eventId);
    if (!eventId.startsWith("gcal_event_")) {
      fail(
        "Only a cancelled Google Calendar event can be restored. This id is a local event (already removed) or no connected calendar has it.",
        { errorCode: "calendar_event_not_restorable", statusCode: 409 },
      );
    }
    return restoreGoogleCalendarEvent({ eventId });
  });
}
