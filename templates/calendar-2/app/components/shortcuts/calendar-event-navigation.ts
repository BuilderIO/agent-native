import type { CalendarEvent } from "@shared/types";

import { calendarEventOverlapsDay } from "../../lib/calendar-event-day-overlap";
import { isCalendarEventMultiDay } from "../../lib/calendar-event-multiday";

function shiftMonth(timestamp: number, direction: 1 | -1): number {
  const date = new Date(timestamp);
  const day = date.getDate();
  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + direction + 1,
    0,
  ).getDate();
  date.setFullYear(
    date.getFullYear(),
    date.getMonth() + direction,
    Math.min(day, lastDay),
  );
  return date.getTime();
}

function shiftVisibleDays(
  timestamp: number,
  count: number,
  showWeekends: boolean,
): number {
  const date = new Date(timestamp);
  const direction = count < 0 ? -1 : 1;
  let remaining = Math.abs(count);
  while (remaining > 0) {
    date.setDate(date.getDate() + direction);
    if (showWeekends || (date.getDay() !== 0 && date.getDay() !== 6))
      remaining -= 1;
  }
  return date.getTime();
}

export function adjacentVisibleEvent({
  events,
  selectedIds,
  direction,
  referenceTime,
  layoutOrder = {},
  showWeekends = true,
  periodLength = 7,
  displayedDays = [],
  timeZone,
}: {
  events: CalendarEvent[];
  selectedIds: string[];
  direction: 1 | -1;
  referenceTime: Date;
  layoutOrder?: Record<string, number>;
  showWeekends?: boolean;
  periodLength?: number;
  /** The days actually on screen. Events off every one of them are not drawn,
 * so navigation must not land on them. Multi-day events that cross a
 * visible day still match. */
  displayedDays?: readonly Date[];
  timeZone?: string;
}): CalendarEvent | undefined {
  const ordered = events
    .filter(
      (event) =>
        event.calendarVisible !== false && event.status !== "cancelled",
    )
    .filter((event) => Number.isFinite(Date.parse(event.startAt)))
    .filter((event) =>
      displayedDays.length === 0 || timeZone === undefined
        ? true
        : displayedDays.some((day) =>
            calendarEventOverlapsDay(event, day, timeZone),
          ),
    )
    .sort((a, b) => {
      if (isCalendarEventMultiDay(a) && isCalendarEventMultiDay(b)) {
        const duration =
          Date.parse(b.endAt) -
          Date.parse(b.startAt) -
          (Date.parse(a.endAt) - Date.parse(a.startAt));
        return duration;
      }
      const time = Date.parse(a.startAt) - Date.parse(b.startAt);
      if (time !== 0) return time;
      const left = layoutOrder[a.id];
      const right = layoutOrder[b.id];
      return left !== undefined && right !== undefined ? left - right : 0;
    });
  const selected = ordered.filter((event) => selectedIds.includes(event.id));
  if (selected.length > 1) {
    if (direction === -1) return selected[0];
    selected.sort((a, b) => Date.parse(a.endAt) - Date.parse(b.endAt));
    return selected[selected.length - 1];
  }
  if (selected.length === 1) {
    const selectedStart = Date.parse(selected[0]!.startAt);
    const from =
      direction === 1 ? selectedStart : shiftMonth(selectedStart, -1);
    const to =
      direction === 1 ? shiftMonth(selectedStart, 1) : selectedStart + 60_000;
    const candidates = ordered.filter(
      (event) =>
        event.id === selected[0]!.id ||
        (Date.parse(event.endAt) > from && Date.parse(event.startAt) < to),
    );
    const index = candidates.findIndex((event) => event.id === selected[0]!.id);
    return index < 0 ? undefined : candidates[index + direction];
  }
  const reference = referenceTime.getTime();
  const distance = Math.max(periodLength, 7);
  const from =
    direction === 1
      ? reference
      : shiftVisibleDays(reference, -distance, showWeekends);
  const to =
    direction === 1
      ? shiftVisibleDays(reference, distance, showWeekends)
      : reference - 1_000;
  const candidates = ordered.filter(
    (event) =>
      !isCalendarEventMultiDay(event) &&
      Date.parse(event.endAt) > from &&
      Date.parse(event.startAt) < to,
  );
  return direction === 1 ? candidates[0] : candidates[candidates.length - 1];
}
