import {
  dateKeyAtTimeZone,
  wallTimeAt,
  zonedDayBounds,
  zonedWallTimeToTimestamp,
} from "../components/calendar-grid-time-zone";

export type CalendarDateKey = string;
export type CalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface MultiDayInterval {
  id: string;
  startAt: string;
  endAt: string;
  visibleDateKeys?: readonly CalendarDateKey[];
}

export interface SharedIntervalLane extends MultiDayInterval {
  lane: number;
  visibleDateKeys: CalendarDateKey[];
  overflowCount?: number;
  hidden?: boolean;
}

export interface SharedLaneDayItem {
  id: string;
  lane: number;
  displayLane?: number;
  status: "visible" | "overflow" | "hidden";
  overflowCount?: number;
}

export interface SharedLaneDay {
  dateKey: CalendarDateKey;
  items: SharedLaneDayItem[];
}

export interface SharedIntervalLaneLayout {
  intervals: SharedIntervalLane[];
  days: SharedLaneDay[];
}

export type SharedCollisionUnit = "instant" | "day";

interface PreparedInterval extends SharedIntervalLane {
  startAtMs: number;
  endAtMs: number;
  sortStartAtMs: number;
  collisionStartAtMs: number;
  collisionEndAtMs: number;
  originalDurationMs: number;
  inputIndex: number;
}

function dateParts(dateKey: CalendarDateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) throw new Error("Invalid calendar date key: " + dateKey);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Invalid calendar date key: " + dateKey);
  }

  return { year, month, day, weekday: date.getUTCDay() };
}

function addCalendarDays(dateKey: CalendarDateKey, amount: number) {
  const { year, month, day } = dateParts(dateKey);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day + amount);
  return [
    String(date.getUTCFullYear()).padStart(4, "0"),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function instant(value: string, field: string, id: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new Error(`Interval ${id} has an invalid ${field} timestamp`);
  }
  return timestamp;
}

function adjustedStartAt(
  startAt: number,
  timeZone: string,
  hiddenWeekdays: readonly CalendarWeekday[],
): number {
  if (hiddenWeekdays.length >= 7) return startAt;

  const startWallTime = wallTimeAt(startAt, timeZone);
  let dayKey = dateKeyAtTimeZone(startAt, timeZone);
  const hidden = new Set<number>(hiddenWeekdays);
  while (hidden.has(dateParts(dayKey).weekday)) {
    dayKey = addCalendarDays(dayKey, 1);
  }
  if (dayKey === dateKeyAtTimeZone(startAt, timeZone)) return startAt;

  return zonedWallTimeToTimestamp(
    dayKey,
    startWallTime.hour * 60 + startWallTime.minute,
    timeZone,
    startWallTime.second,
    startWallTime.millisecond,
  );
}

function projectVisibleDates(
  startAt: number,
  endAt: number,
  visibleDateKeys: readonly CalendarDateKey[],
  timeZone: string,
  eventVisibleDateKeys?: readonly CalendarDateKey[],
): CalendarDateKey[] {
  if (eventVisibleDateKeys) {
    const projection = new Set(eventVisibleDateKeys);
    if (projection.size !== eventVisibleDateKeys.length) {
      throw new Error("Event visibleDateKeys must be unique");
    }
    for (const dateKey of eventVisibleDateKeys) {
      dateParts(dateKey);
      if (!visibleDateKeys.includes(dateKey)) {
        throw new Error(
          "Event visibleDateKeys must be inside the visible range",
        );
      }
    }
    return visibleDateKeys.filter((dateKey) => projection.has(dateKey));
  }

  return visibleDateKeys.filter((dateKey) => {
    const { dayStartAt, dayEndAt } = zonedDayBounds(dateKey, timeZone);
    return startAt < dayEndAt && dayStartAt < endAt;
  });
}

function overlaps(left: PreparedInterval, right: PreparedInterval): boolean {
  if (
    left.collisionStartAtMs > left.collisionEndAtMs ||
    right.collisionStartAtMs > right.collisionEndAtMs
  ) {
    return false;
  }

  return (
    left.collisionStartAtMs < right.collisionEndAtMs &&
    right.collisionStartAtMs < left.collisionEndAtMs
  );
}

function compareBySourceOrder(left: PreparedInterval, right: PreparedInterval) {
  if (left.sortStartAtMs === right.sortStartAtMs) {
    return (
      right.originalDurationMs - left.originalDurationMs ||
      left.inputIndex - right.inputIndex
    );
  }
  return left.sortStartAtMs - right.sortStartAtMs;
}

function civilDayCollisionBounds(
  adjustedStartAtMs: number,
  adjustedEndAtMs: number,
  timeZone: string,
): { startAtMs: number; endAtMs: number } {
  const startDayKey = dateKeyAtTimeZone(adjustedStartAtMs, timeZone);
  const startDay = zonedDayBounds(startDayKey, timeZone);
  if (adjustedEndAtMs < adjustedStartAtMs) {
    return { startAtMs: adjustedStartAtMs, endAtMs: adjustedEndAtMs };
  }
  const lastOccupiedDayKey = dateKeyAtTimeZone(adjustedEndAtMs - 1, timeZone);
  const lastOccupiedDay = zonedDayBounds(lastOccupiedDayKey, timeZone);
  return {
    startAtMs: startDay.dayStartAt,
    endAtMs: lastOccupiedDay.dayEndAt,
  };
}

function overlapNeighborhoods(intervals: readonly PreparedInterval[]) {
  const groups: PreparedInterval[][] = [];
  for (const interval of intervals) {
    const group = groups.find((candidate) =>
      candidate.some((other) => overlaps(other, interval)),
    );
    if (group) group.push(interval);
    else groups.push([interval]);
  }
  return groups;
}

export function assignSharedIntervalLanes(
  sourceIntervals: readonly MultiDayInterval[],
  visibleDateKeys: readonly CalendarDateKey[],
  timeZone: string,
  maxVisibleItemsPerDay?: number,
  hiddenWeekdays: readonly CalendarWeekday[] = [],
  collisionUnit: SharedCollisionUnit = "instant",
): SharedIntervalLaneLayout {
  if (collisionUnit !== "instant" && collisionUnit !== "day") {
    throw new Error('collisionUnit must be "instant" or "day"');
  }

  if (
    maxVisibleItemsPerDay !== undefined &&
    (!Number.isInteger(maxVisibleItemsPerDay) || maxVisibleItemsPerDay < 1)
  ) {
    throw new Error("maxVisibleItemsPerDay must be a positive integer");
  }

  const hiddenWeekdaySet = new Set<number>();
  for (const weekday of hiddenWeekdays) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new Error(
        "hiddenWeekdays must contain weekday numbers from 0 to 6",
      );
    }
    if (hiddenWeekdaySet.has(weekday)) {
      throw new Error("hiddenWeekdays must be unique");
    }
    hiddenWeekdaySet.add(weekday);
  }

  let previousVisibleDateKey: string | undefined;
  for (const dateKey of visibleDateKeys) {
    const visibleDay = dateParts(dateKey);
    if (
      previousVisibleDateKey !== undefined &&
      dateKey <= previousVisibleDateKey
    ) {
      throw new Error("visibleDateKeys must be unique and chronological");
    }
    if (hiddenWeekdaySet.has(visibleDay.weekday)) {
      throw new Error("visibleDateKeys cannot include a hidden weekday");
    }
    previousVisibleDateKey = dateKey;
  }

  const ids = new Set<string>();
  const prepared = sourceIntervals.flatMap((interval, inputIndex) => {
    if (!interval.id.trim()) {
      throw new Error("Every interval needs a non-empty id");
    }
    if (ids.has(interval.id)) {
      throw new Error("Duplicate interval id: " + interval.id);
    }
    ids.add(interval.id);

    const startAtMs = instant(interval.startAt, "startAt", interval.id);
    const endAtMs = instant(interval.endAt, "endAt", interval.id);
    if (endAtMs < startAtMs) {
      throw new Error(
        "Interval " + interval.id + " must have a non-negative duration",
      );
    }

    const sortStartAtMs = adjustedStartAt(startAtMs, timeZone, hiddenWeekdays);
    const instantCollisionEndAtMs =
      sortStartAtMs === endAtMs ? endAtMs + 1000 : endAtMs;
    const collisionStartAtMs =
      sortStartAtMs > endAtMs
        ? zonedDayBounds(dateKeyAtTimeZone(sortStartAtMs, timeZone), timeZone)
            .dayStartAt
        : sortStartAtMs;
    const collisionBounds =
      collisionUnit === "day"
        ? civilDayCollisionBounds(
            collisionStartAtMs,
            instantCollisionEndAtMs,
            timeZone,
          )
        : {
            startAtMs: collisionStartAtMs,
            endAtMs: instantCollisionEndAtMs,
          };
    const projectedDates = projectVisibleDates(
      startAtMs,
      endAtMs,
      visibleDateKeys,
      timeZone,
      interval.visibleDateKeys,
    );
    if (projectedDates.length === 0) return [];

    return [
      {
        ...interval,
        lane: -1,
        visibleDateKeys: projectedDates,
        startAtMs,
        endAtMs,
        sortStartAtMs,
        collisionStartAtMs: collisionBounds.startAtMs,
        collisionEndAtMs: collisionBounds.endAtMs,
        originalDurationMs: endAtMs - startAtMs,
        inputIndex,
      },
    ];
  });

  const groups = overlapNeighborhoods(prepared.sort(compareBySourceOrder));
  const assigned: PreparedInterval[] = [];
  for (const group of groups) {
    for (const interval of group) {
      let neighborCount = 0;
      const occupiedLanes = new Set<number>();
      for (const other of group) {
        if (!overlaps(other, interval)) continue;
        neighborCount += 1;
        if (other.lane >= 0) occupiedLanes.add(other.lane);
      }
      let lane = 0;
      while (occupiedLanes.has(lane)) lane += 1;

      interval.lane = lane;
      if (
        maxVisibleItemsPerDay !== undefined &&
        neighborCount > maxVisibleItemsPerDay &&
        lane >= maxVisibleItemsPerDay - 1
      ) {
        if (lane === maxVisibleItemsPerDay - 1) {
          interval.overflowCount = neighborCount - maxVisibleItemsPerDay + 1;
        } else {
          interval.hidden = true;
        }
      }

      assigned.push(interval);
    }
  }

  const days = visibleDateKeys.map((dateKey): SharedLaneDay => {
    const active = assigned
      .filter((interval) => interval.visibleDateKeys.includes(dateKey))
      .sort((left, right) => left.lane - right.lane);

    return {
      dateKey,
      items: active.map((interval): SharedLaneDayItem => {
        if (maxVisibleItemsPerDay === undefined) {
          return {
            id: interval.id,
            lane: interval.lane,
            displayLane: interval.lane,
            status: "visible",
          };
        }
        if (interval.hidden) {
          return { id: interval.id, lane: interval.lane, status: "hidden" };
        }
        if (interval.overflowCount !== undefined) {
          return {
            id: interval.id,
            lane: interval.lane,
            displayLane: interval.lane,
            status: "overflow",
            overflowCount: interval.overflowCount,
          };
        }
        return {
          id: interval.id,
          lane: interval.lane,
          displayLane: interval.lane,
          status: "visible",
        };
      }),
    };
  });

  return {
    intervals: assigned.map(
      ({
        id,
        startAt,
        endAt,
        lane,
        visibleDateKeys,
        overflowCount,
        hidden,
      }) => ({
        id,
        startAt,
        endAt,
        lane,
        visibleDateKeys,
        ...(overflowCount === undefined ? {} : { overflowCount }),
        ...(hidden ? { hidden: true } : {}),
      }),
    ),
    days,
  };
}
