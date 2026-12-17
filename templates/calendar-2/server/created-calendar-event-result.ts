import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";

import type { createdCalendarEventReceipt } from "./created-calendar-event-receipt.js";
import { withShortEventRef } from "./event-short-ref.js";

const MAX_UNDO_PROMPT_LENGTH = 400;

export function withCreatedCalendarEventReceipt<T>(
  ownerEmail: string,
  event: T,
  receipt: ReturnType<typeof createdCalendarEventReceipt>,
) {
  if (
    !receipt ||
    !event ||
    typeof event !== "object" ||
    !("id" in event) ||
    typeof event.id !== "string"
  ) {
    return event;
  }
  const saved = withShortEventRef(ownerEmail, { ...event, id: event.id });
  if (!saved.shortRef || !receipt.undo) return { ...saved, receipt };

  const args = { ...receipt.undo.args, eventId: saved.shortRef };
  const prompt = `Undo this Calendar event creation. Call ${receipt.undo.action} with ${JSON.stringify(args)}.`;
  return {
    ...saved,
    receipt:
      prompt.length <= MAX_UNDO_PROMPT_LENGTH
        ? { label: receipt.label, undo: { prompt } }
        : actionReceipt(receipt.label, { action: receipt.undo.action, args }),
  };
}
