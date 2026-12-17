import { createHash } from "node:crypto";

import { fail } from "@agent-native/core/action";

import { withCallerOrgContext } from "./caller-org-context.js";
import { decodeGoogleEventId } from "./google-calendar-contract.js";
import { makeGoogleEventId } from "./google-calendar-contract.js";
import { listGoogleCalendarEventRefs } from "./google-calendar.js";

function calendarHash(ref: {
  connectionId: string;
  accountId: string;
  calendarId: string;
}): string {
  return createHash("sha256")
    .update(`${ref.connectionId}\0${ref.accountId}\0${ref.calendarId}`)
    .digest("hex")
    .slice(0, 16);
}

export function shortEventRef(_ownerEmail: string, eventId: string): string {
  const ref = decodeGoogleEventId(eventId);
  if (!ref) return eventId;
  return `cev_${calendarHash(ref)}_${ref.eventId}`;
}

export async function resolveShortEventRef(
  ownerEmail: string,
  eventId: string,
): Promise<string> {
  if (!eventId.startsWith("cev_")) return eventId;
  const match = /^cev_([a-f0-9]{16})_(.+)$/.exec(eventId);
  if (match?.[1] && match[2]) {
    const calendars = await withCallerOrgContext(ownerEmail, () =>
      listGoogleCalendarEventRefs(ownerEmail),
    );
    const matches = calendars.filter(
      (calendar) => calendarHash(calendar) === match[1],
    );
    const [ref] = matches;
    if (matches.length === 1 && ref)
      return makeGoogleEventId({ ...ref, eventId: match[2] });
  }
  fail(
    "This short event reference is unknown or unavailable for the signed-in account. Read the event again to get a current reference.",
    {
      errorCode: "calendar_event_ref_unknown",
      statusCode: 400,
    },
  );
}

export function withShortEventRef<T extends { id: string }>(
  ownerEmail: string,
  event: T,
): T & { shortRef?: string } {
  if (!event.id.startsWith("gcal_event_") || event.id.length < 160)
    return event;
  const shortRef = shortEventRef(ownerEmail, event.id);
  return shortRef === event.id ? event : { ...event, shortRef };
}
