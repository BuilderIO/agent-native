import type { CalendarEvent } from "@shared/types";

import {
  wallTimeAt,
  zonedWallTimeToTimestamp,
} from "../components/calendar-grid-time-zone";

type MultiDayEventFields = Pick<
  CalendarEvent,
  "allDay" | "endAt" | "endTimeZone" | "startAt" | "startTimeZone"
>;

const minuteInMilliseconds = 60_000;
const hourInMilliseconds = 60 * minuteInMilliseconds;

export function isCalendarEventMultiDay(event: MultiDayEventFields): boolean {
  if (event.allDay) return true;

  const startAt = Date.parse(event.startAt);
  const endAt = Date.parse(event.endAt);
  if (
    !Number.isFinite(startAt) ||
    !Number.isFinite(endAt) ||
    endAt <= startAt
  ) {
    return false;
  }

  const duration = endAt - startAt;
  const timeZone = event.startTimeZone ?? event.endTimeZone ?? "UTC";
  if (timeZone === "UTC") {
    return duration >= 24 * hourInMilliseconds - minuteInMilliseconds;
  }
  if (duration < 23 * hourInMilliseconds - minuteInMilliseconds) return false;
  if (duration >= 25 * hourInMilliseconds - minuteInMilliseconds) return true;

  try {
    const startWallTime = wallTimeAt(startAt, timeZone);
    const nextLocalDate = new Date(
      Date.UTC(
        startWallTime.year,
        startWallTime.month - 1,
        startWallTime.day + 1,
      ),
    );
    const nextLocalDateKey = [
      nextLocalDate.getUTCFullYear(),
      String(nextLocalDate.getUTCMonth() + 1).padStart(2, "0"),
      String(nextLocalDate.getUTCDate()).padStart(2, "0"),
    ].join("-");
    const sameLocalTimeNextDay = zonedWallTimeToTimestamp(
      nextLocalDateKey,
      startWallTime.hour * 60 + startWallTime.minute,
      timeZone,
      startWallTime.second,
      startWallTime.millisecond,
    );
    return endAt + minuteInMilliseconds >= sameLocalTimeNextDay;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}
