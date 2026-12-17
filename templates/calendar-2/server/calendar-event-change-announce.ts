import { getDbExec } from "@agent-native/core/db";
import {
  prepareTransactionalChange,
  recordChange,
} from "@agent-native/core/server";

import {
  calendarEventChangeDetail,
  calendarEventChangeSyncEvent,
} from "../shared/calendar-event-change.js";

/**
 * Publish the detail of a create-event / manage-event call next to the framework's own change
 * event, so every open calendar can tell whether the write touches the week it shows
 * (shared/calendar-event-change.ts). Called once per call, after the write is accepted and before
 * the action returns, which is before the framework publishes its own event.
 *
 * Best effort by design: if the detail never reaches a tab, that tab still gets the framework's
 * generic event and, finding no detail paired with it, refreshes every read as it always did.
 */
export async function announceCalendarEventChange(input: {
  action: string;
  ownerEmail: string;
  args: Parameters<typeof calendarEventChangeDetail>[1];
  requestSource?: string | null | undefined;
  result?: unknown;
}): Promise<void> {
  try {
    const event = calendarEventChangeSyncEvent({
      ownerEmail: input.ownerEmail,
      action: input.action,
      detail: calendarEventChangeDetail(input.action, input.args),
      requestSource: input.requestSource,
      writtenCalendarIds: writtenCalendarIds(input.args, input.result),
    });
    try {
      // Persist before the action answers: a serverless function may freeze right after.
      const change = await prepareTransactionalChange(event);
      await change.persist(getDbExec());
      change.publish();
    } catch {
      // No durable sync events on this host (local, memory only): the in-process path still reaches tabs.
      recordChange(event);
    }
  } catch (error) {
    console.error(
      "[calendar-2] event change detail not published; open calendars refresh every read for this write",
      error instanceof Error ? error.message : String(error),
    );
  }
}

function writtenCalendarIds(
  args: { calendarId?: string | undefined },
  result: unknown,
): string[] {
  const ids = new Set<string>();
  if (args.calendarId) ids.add(args.calendarId);
  const resultCalendarId =
    result && typeof result === "object"
      ? (result as { calendarId?: unknown }).calendarId
      : undefined;
  if (typeof resultCalendarId === "string" && resultCalendarId)
    ids.add(resultCalendarId);
  return [...ids];
}
