import type { CalendarHoldGroup } from "@shared/calendar-holds";
import type { CalendarEvent } from "@shared/types";

import { isHoldEvent } from "@/lib/calendar-hold-events";

import {
  eventCopyInputs,
  eventCopyInputsAtSlot,
} from "./calendar-event-clipboard";

export type HoldPasteTarget =
  | { day: string; minute: number }
  | { day: string | null };

export type HoldRangeUpdate = {
  id: string;
  timeRanges: Array<{ id?: string; startAt: string; endAt: string }>;
};

/** A copied hold is a marked time range, so pasting it adds a range, not an event. */
export function splitCopiedHolds(events: CalendarEvent[]): {
  holds: CalendarEvent[];
  others: CalendarEvent[];
} {
  return {
    holds: events.filter(isHoldEvent),
    others: events.filter((event) => !isHoldEvent(event)),
  };
}

export function holdPasteUpdates(
  holds: CalendarEvent[],
  groups: readonly CalendarHoldGroup[],
  target: HoldPasteTarget,
  timeZone: string,
): HoldRangeUpdate[] | null {
  if (holds.length === 0) return null;
  const inputs =
    "minute" in target
      ? eventCopyInputsAtSlot(holds, target, timeZone)
      : eventCopyInputs(holds, target.day, timeZone);
  if (!inputs) return null;
  const added = new Map<string, Array<{ startAt: string; endAt: string }>>();
  for (const [index, input] of inputs.entries()) {
    const groupId = holds[index]?.holdGroupId;
    if (!groupId) return null;
    const ranges = added.get(groupId) ?? [];
    ranges.push({ startAt: input.startAt, endAt: input.endAt });
    added.set(groupId, ranges);
  }
  const updates: HoldRangeUpdate[] = [];
  for (const [groupId, ranges] of added) {
    const group = groups.find((candidate) => candidate.id === groupId);
    if (!group) return null;
    const fresh = ranges.filter(
      (range) =>
        !group.timeRanges.some(
          (existing) =>
            existing.startAt === range.startAt &&
            existing.endAt === range.endAt,
        ),
    );
    if (fresh.length === 0) continue;
    updates.push({
      id: group.id,
      timeRanges: [
        ...group.timeRanges.map(({ id, startAt, endAt }) => ({
          id,
          startAt,
          endAt,
        })),
        ...fresh,
      ],
    });
  }
  return updates;
}
