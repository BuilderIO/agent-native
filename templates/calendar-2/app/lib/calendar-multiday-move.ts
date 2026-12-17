import {
  wallTimeAt,
  zonedWallTimeToTimestamp,
} from "../components/calendar-grid-time-zone";
import { parseDateKey } from "./calendar-dates";

export interface CalendarTimedEventRange {
  startAt: string;
  endAt: string;
}

export interface MoveCalendarTimedEventInput extends CalendarTimedEventRange {
  gridTimeZone: string;
  originDay: string;
  targetDay: string;
  visibleDays: readonly string[];
}

export function moveCalendarTimedEvent(
  input: MoveCalendarTimedEventInput,
): CalendarTimedEventRange | null {
  const startAt = Date.parse(input.startAt);
  const endAt = Date.parse(input.endAt);
  if (
    !Number.isFinite(startAt) ||
    !Number.isFinite(endAt) ||
    endAt <= startAt
  ) {
    return null;
  }

  if (
    !input.visibleDays.includes(input.originDay) ||
    !input.visibleDays.includes(input.targetDay)
  ) {
    return null;
  }

  const originDate = parseDateKey(input.originDay);
  const targetDate = parseDateKey(input.targetDay);
  if (!originDate || !targetDate) return null;
  const calendarDayDelta =
    calendarDayNumber(targetDate) - calendarDayNumber(originDate);
  if (calendarDayDelta === 0) {
    return { startAt: input.startAt, endAt: input.endAt };
  }

  try {
    const startWallTime = wallTimeAt(startAt, input.gridTimeZone);
    const movedDate = new Date(0);
    movedDate.setUTCFullYear(
      startWallTime.year,
      startWallTime.month - 1,
      startWallTime.day + calendarDayDelta,
    );
    const targetDay = [
      movedDate.getUTCFullYear(),
      String(movedDate.getUTCMonth() + 1).padStart(2, "0"),
      String(movedDate.getUTCDate()).padStart(2, "0"),
    ].join("-");
    const movedStartAt = zonedWallTimeToTimestamp(
      targetDay,
      startWallTime.hour * 60 + startWallTime.minute,
      input.gridTimeZone,
      startWallTime.second,
      startWallTime.millisecond,
    );
    const shift = movedStartAt - startAt;
    const movedEndAt = endAt + shift;
    if (!Number.isFinite(movedStartAt) || !Number.isFinite(movedEndAt)) {
      return null;
    }

    return {
      startAt: new Date(movedStartAt).toISOString(),
      endAt: new Date(movedEndAt).toISOString(),
    };
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

function calendarDayNumber(date: Date) {
  const day = new Date(0);
  day.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  return day.getTime() / 86_400_000;
}
