/**
 * Availability holds: a user blocks time on their calendar so it can be offered as bookable
 * availability, and each hold group owns the individual time ranges they marked.
 *
 * A hold is not an event and not a calendar-provider record. It is a group of time ranges with a
 * duration, a time zone and a visibility flag, and it is only live while it is active or actively
 * bookable. Converting a range to an event removes the range from the group; when the last range
 * leaves, the group itself goes away.
 *
 * This module is the model and the rules; the store and the surface that draws them come next.
 */

import { wallTimeToIso } from "./zoned-wall-time";

export type CalendarHoldGroupStatus =
  /** Marked, not offered yet. */
  | "active"
  /** Offered through a scheduling link. */
  | "activeBookable"
  /** Withdrawn by the user. */
  | "inactive"
  /** Expired or fully booked. */
  | "unavailable";

/** Statuses the calendar still draws and the scheduler still offers. */
export const LIVE_HOLD_GROUP_STATUSES: readonly CalendarHoldGroupStatus[] = [
  "active",
  "activeBookable",
];

export type CalendarHoldTimeRange = {
  id: string;
  /** ISO instant the marked time starts. */
  startAt: string;
  /** ISO instant the marked time ends. */
  endAt: string;
};

export type CalendarHoldGroup = {
  id: string;
  /** What the chip reads on the grid. */
  title: string;
  /** Length of a meeting the holder wants from this block, in minutes. */
  durationMinutes: number;
  /** True when the ranges repeat weekly instead of happening once. */
  isRecurringAvailability: boolean;
  /**
 * Weekdays the ranges repeat on (Sunday 0 … Saturday 6), used only when
 * `isRecurringAvailability` is true. Empty means "repeat on the weekday each stored range already
 * falls on", which is what a repeat set up from one marked day does.
 */
  weekdays: number[];
  /** IANA zone the times were marked in, and the zone the group is read and offered in. */
  timeZone: string;
  timeRanges: CalendarHoldTimeRange[];
  status: CalendarHoldGroupStatus;
  /** Calendar the holds sit on. */
  calendarId: string;
  /** Whether the grid and the calendar list draw this group. */
  visible: boolean;
};

export function holdGroupIsLive(status: CalendarHoldGroupStatus): boolean {
  // Withdrawn and exhausted groups keep their record but must not be drawn as bookable time.
  return LIVE_HOLD_GROUP_STATUSES.includes(status);
}

/**
 * Title a converted hold defaults to, when the user has not named the meeting. A recurring
 * availability reads as "{duration} Meeting"; a one-off reads as "Meeting with {name}", and falls
 * back to "Meeting" when the guest is unknown yet.
 */
export function holdGroupMeetingTitle(input: {
  isRecurringAvailability: boolean;
  durationText?: string | undefined;
  participantName?: string | undefined;
}): string {
  const name = input.participantName?.trim();
  if (input.isRecurringAvailability) {
    const duration = input.durationText?.trim();
    return duration ? `${duration} Meeting` : "Meeting";
  }
  return name ? `Meeting with ${name}` : "Meeting";
}

export type HoldTimeRangePayload = {
  /** Event fields a converted hold carries: the range's own start and end, in the group zone. */
  startAt: string;
  endAt: string;
  timeZone: string;
};

/**
 * The time an event created from a hold range occupies. A hold range is already a concrete
 * instant pair, so conversion is a straight carry: the event keeps the hold's own start and end
 * and its zone, and nothing is snapped or re-rounded on the way.
 */
export function holdTimeRangePayload(
  range: CalendarHoldTimeRange,
  timeZone: string,
): HoldTimeRangePayload {
  return { startAt: range.startAt, endAt: range.endAt, timeZone };
}

export type HoldTimeRangeRemoval = {
  /** Ranges still in the group, in their original order. */
  remaining: CalendarHoldTimeRange[];
  /** True when the last range left, so the group and its link must be removed with it. */
  groupEmptied: boolean;
};

/** Take one range out of a group, as converting it to an event or deleting it does. */
export function removeHoldTimeRange(
  group: CalendarHoldGroup,
  timeRangeId: string,
): HoldTimeRangeRemoval {
  const remaining = group.timeRanges.filter(
    (range) => range.id !== timeRangeId,
  );
  return {
    remaining,
    groupEmptied: group.timeRanges.length > 0 && remaining.length === 0,
  };
}

/**
 * Delete the whole availability: every range leaves at once, so the group always empties. Kept
 * separate from a single-range removal so a caller cannot accidentally delete a group by passing
 * the wrong id.
 */
export function deleteHoldGroup(
  group: CalendarHoldGroup,
): HoldTimeRangeRemoval {
  return { remaining: [], groupEmptied: group.timeRanges.length > 0 };
}

/** Flip whether the grid and the calendar list draw this group. */
export function toggleHoldGroupVisibility(
  group: CalendarHoldGroup,
): CalendarHoldGroup {
  return { ...group, visible: !group.visible };
}

/** Ranges of a live, visible group that fall inside a window, earliest first. */
export function visibleHoldRangesInWindow(
  group: CalendarHoldGroup,
  window: { from: string; to: string },
): CalendarHoldTimeRange[] {
  if (!holdGroupIsLive(group.status) || !group.visible) return [];
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  return group.timeRanges
    .filter((range) => {
      const start = Date.parse(range.startAt);
      const end = Date.parse(range.endAt);
      // A range counts when any part of it lands in the window.
      return end > from && start < to;
    })
    .sort(
      (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
    );
}

export function expandHoldGroupRanges(
  group: CalendarHoldGroup,
  window: { from: string; to: string },
): CalendarHoldTimeRange[] {
  if (!group.isRecurringAvailability || group.weekdays.length === 0) {
    return visibleHoldRangesInWindow(group, window);
  }
  if (!holdGroupIsLive(group.status) || !group.visible) return [];
  const expanded: CalendarHoldTimeRange[] = [];
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return [];
  const allowed = new Set(group.weekdays);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: group.timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const dateTimeParts = (instant: number) => {
    const parts = formatter.formatToParts(new Date(instant));
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    return {
      year: value("year"),
      month: value("month"),
      day: value("day"),
      hour: value("hour"),
      minute: value("minute"),
      second: value("second"),
    };
  };
  for (const range of group.timeRanges) {
    const start = Date.parse(range.startAt);
    const end = Date.parse(range.endAt);
    const duration = end - start;
    if (!Number.isFinite(start) || !Number.isFinite(end) || duration <= 0)
      continue;
    const source = dateTimeParts(start);
    const first = dateTimeParts(from - duration);
    const last = dateTimeParts(to);
    const day = new Date(0);
    day.setUTCFullYear(first.year, first.month - 1, first.day);
    day.setUTCHours(0, 0, 0, 0);
    const lastDay = new Date(0);
    lastDay.setUTCFullYear(last.year, last.month - 1, last.day);
    lastDay.setUTCHours(0, 0, 0, 0);
    while (day.getTime() <= lastDay.getTime()) {
      const weekday = day.getUTCDay();
      const date = `${day.getUTCFullYear().toString().padStart(4, "0")}-${(day.getUTCMonth() + 1).toString().padStart(2, "0")}-${day.getUTCDate().toString().padStart(2, "0")}`;
      const candidateStart = Date.parse(
        wallTimeToIso(
          `${date}T${source.hour.toString().padStart(2, "0")}:${source.minute.toString().padStart(2, "0")}:${source.second.toString().padStart(2, "0")}`,
          group.timeZone,
        ),
      );
      const candidateEnd = candidateStart + duration;
      if (allowed.has(weekday) && candidateEnd > from && candidateStart < to) {
        expanded.push({
          id: `${range.id}@${new Date(candidateStart).toISOString()}`,
          startAt: new Date(candidateStart).toISOString(),
          endAt: new Date(candidateEnd).toISOString(),
        });
      }
      day.setUTCDate(day.getUTCDate() + 1);
    }
  }
  return expanded.sort(
    (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
  );
}
