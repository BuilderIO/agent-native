import {
  expandHoldGroupRanges,
  holdGroupIsLive,
  removeHoldTimeRange,
  type CalendarHoldGroup,
  type CalendarHoldTimeRange,
} from "../../shared/calendar-holds";
import type { CalendarEvent, CalendarSource } from "../../shared/types";

/** Synthetic event ids for hold chips, so nothing mistakes them for a provider event. */
export const HOLD_EVENT_ID_PREFIX = "hold_group_";

/** The class `e then u` looks up to focus the selected hold's duration field in the rail. */
export const HOLD_DURATION_INPUT_CLASS = "calendar-hold-panel-duration-input";

export function isHoldEvent(
  event: Pick<CalendarEvent, "holdGroupId">,
): boolean {
  return Boolean(event.holdGroupId);
}

export function holdEventId(groupId: string, rangeId: string): string {
  return `${HOLD_EVENT_ID_PREFIX}${groupId}__${rangeId}`;
}

/**
 * What deleting selected hold chips does to their groups: each chip's range leaves its group, and a
 * group left with no ranges is deleted instead of saved empty. A recurring chip is one occurrence of
 * a stored range, so deleting it removes that range.
 */
export function holdDeletePlan(
  chips: readonly Pick<CalendarEvent, "id" | "holdGroupId">[],
  groups: readonly CalendarHoldGroup[],
): {
  updates: { id: string; timeRanges: CalendarHoldTimeRange[] }[];
  deletes: string[];
} {
  const remainingByGroup = new Map<string, CalendarHoldGroup>();
  for (const chip of chips) {
    const groupId = chip.holdGroupId;
    if (!groupId) continue;
    const group =
      remainingByGroup.get(groupId) ??
      groups.find((item) => item.id === groupId);
    if (!group) continue;
    const prefix = holdEventId(groupId, "");
    if (!chip.id.startsWith(prefix)) continue;
    const rangeId = chip.id.slice(prefix.length).split("@")[0] ?? "";
    const { remaining } = removeHoldTimeRange(group, rangeId);
    remainingByGroup.set(groupId, { ...group, timeRanges: remaining });
  }
  const updates: { id: string; timeRanges: CalendarHoldTimeRange[] }[] = [];
  const deletes: string[] = [];
  for (const group of remainingByGroup.values()) {
    if (group.timeRanges.length === 0) deletes.push(group.id);
    else updates.push({ id: group.id, timeRanges: group.timeRanges });
  }
  return { updates, deletes };
}

/**
 * Draw an availability's marked ranges as chips on the grid. A hold is not an event: it has no
 * provider, cannot be written back and carries its group's identity so its own menu can act on the
 * group rather than on a single event.
 *
 * Hidden and non-live groups produce nothing, so hiding an availability leaves the grid clear.
 */
export function holdGroupsToChips(
  groups: readonly CalendarHoldGroup[],
  options: {
    window: { from: string; to: string };
    calendars: readonly CalendarSource[];
    /** The zone the chips are laid out in; falls back to the group's own zone. */
    fallbackTimeZone?: string | undefined;
  },
): CalendarEvent[] {
  const chips: CalendarEvent[] = [];
  for (const group of groups) {
    if (!group.visible || !holdGroupIsLive(group.status)) continue;
    const calendar =
      options.calendars.find((source) => source.id === group.calendarId) ??
      options.calendars[0];
    for (const range of expandHoldGroupRanges(group, options.window)) {
      chips.push({
        id: holdEventId(group.id, range.id),
        calendarId: group.calendarId,
        title: group.title,
        startAt: range.startAt,
        endAt: range.endAt,
        allDay: false,
        location: "",
        description: "",
        calendarName: calendar?.name ?? "",
        calendarColor: calendar?.color ?? "blue",
        calendarVisible: true,
        readOnly: true,
        startTimeZone: group.timeZone,
        endTimeZone: group.timeZone,
        holdGroupId: group.id,
        holdGroupTitle: group.title,
      });
    }
  }
  return chips.sort(
    (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
  );
}
