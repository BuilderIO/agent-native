import type { EditTarget } from "@/components/calendar-event-helpers";
import type { ManageEventInput } from "@/components/calendars/calendar-event-save-controller";

export type PendingEventWriteCounts = {
  events: ReadonlyMap<string, number>;
  creates: number;
};

export function isEditorWritePending(
  target: NonNullable<EditTarget>,
  counts: PendingEventWriteCounts,
): boolean {
  if (target.mode === "create") return counts.creates > 0;
  return (counts.events.get(target.event.id) ?? 0) > 0;
}

export function trackPendingEventWrite(
  previous: PendingEventWriteCounts,
  input: ManageEventInput,
  delta: 1 | -1,
): PendingEventWriteCounts {
  if (input.operation === "create") {
    const creates = Math.max(0, previous.creates + delta);
    return creates === previous.creates ? previous : { ...previous, creates };
  }
  const events = new Map(previous.events);
  const updated = (events.get(input.eventId) ?? 0) + delta;
  if (updated <= 0) events.delete(input.eventId);
  else events.set(input.eventId, updated);
  return { ...previous, events };
}
