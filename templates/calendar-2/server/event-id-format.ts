import {
  decodeGoogleEventId,
  makeGoogleEventId,
} from "./google-calendar-contract.js";

export function withAppEncodedRecurringParent<
  T extends { id: string; recurringEventId?: string | undefined },
>(event: T): T {
  const parent = event.recurringEventId;
  if (typeof parent !== "string" || parent.startsWith("gcal_event_"))
    return event;
  const ref = decodeGoogleEventId(event.id);
  if (!ref) return event;
  return {
    ...event,
    recurringEventId: makeGoogleEventId({ ...ref, eventId: parent }),
  };
}
