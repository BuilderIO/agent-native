import { formatWallDateKey } from "@shared/zoned-wall-time";

import {
  wallTimeAt,
  zonedWallTimeToTimestamp,
} from "../components/calendar-grid-time-zone";

export function defaultCreateSlot({
  now,
  timeZone,
  visibleDateKeys,
  flashedDateKey,
  anchorDateKey = null,
}: {
  now: Date;
  timeZone: string;
  visibleDateKeys: string[];
  flashedDateKey: string | null;
  anchorDateKey?: string | null;
}) {
  const wall = wallTimeAt(now, timeZone);
  const today = formatWallDateKey(wall);
  const chosenDate =
    flashedDateKey ??
    (visibleDateKeys.includes(today)
      ? today
      : anchorDateKey && visibleDateKeys.includes(anchorDateKey)
        ? anchorDateKey
        : visibleDateKeys[0]);
  if (!chosenDate) throw new Error("A visible calendar date is required");
  const minuteOfDay = wall.hour * 60 + wall.minute;
  const rounded = new Date(
    zonedWallTimeToTimestamp(
      chosenDate,
      Math.ceil(minuteOfDay / 30) * 30,
      timeZone,
    ),
  );
  const time = wallTimeAt(rounded, timeZone);
  const dateKey = formatWallDateKey(time);
  const carriesIntoVisibleDay =
    chosenDate === today && visibleDateKeys.includes(dateKey);
  if (dateKey !== chosenDate && !carriesIntoVisibleDay) {
    return { dateKey: chosenDate, hour: 23, minute: 30 };
  }
  return { dateKey, hour: time.hour, minute: time.minute };
}
