import * as rrule from "rrule";

import {
  calendarWallTimeAt,
  formatWallDateKey,
} from "../shared/zoned-wall-time.js";
import { parseGoogleDateTime } from "./google-calendar-contract.js";

type SplitContext = {
  parentStart: string;
  timeZone: string;
  followingStart?: string;
  allDay?: boolean;
};

function unsafeSplit(): never {
  throw new Error("This recurrence rule cannot be split safely.");
}

function ruleTimestamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function ruleDate(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

function isoDatePart(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (!match?.[1]) throw new Error("Invalid event date.");
  return match[1];
}

function floatingTime(value: string, timeZone: string, allDay = false): Date {
  if (allDay) return new Date(`${isoDatePart(value)}T00:00:00.000Z`);
  const parts = wallParts(value, timeZone);
  return new Date(`${parts.date}T${parts.time}Z`);
}

function readUntil(value: string, allDay = false): Date {
  if (allDay && /^\d{8}$/.test(value)) {
    const date = new Date(
      `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00Z`,
    );
    if (!Number.isFinite(date.getTime()) || ruleDate(date) !== value)
      throw new Error("This recurrence end cannot be split safely.");
    return date;
  }
  if (!/^\d{8}T\d{6}Z$/i.test(value))
    throw new Error("This recurrence end cannot be split safely.");
  const date = new Date(
    `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(9, 11)}:${value.slice(11, 13)}:${value.slice(13, 15)}Z`,
  );
  if (
    !Number.isFinite(date.getTime()) ||
    ruleTimestamp(date) !== value.toUpperCase()
  )
    throw new Error("This recurrence end cannot be split safely.");
  return date;
}

function validateSimpleRule(
  values: Map<string, string>,
  { weekdayList = false }: { weekdayList?: boolean } = {},
): void {
  const frequency = values.get("FREQ")?.toUpperCase();
  const interval = values.get("INTERVAL");
  const weekStart = values.get("WKST");
  const weekday = values.get("BYDAY");
  if (
    (frequency !== "DAILY" && frequency !== "WEEKLY") ||
    [...values.keys()].some(
      (name) =>
        !["FREQ", "INTERVAL", "COUNT", "UNTIL", "WKST", "BYDAY"].includes(name),
    ) ||
    (interval !== undefined && !/^[1-9]\d*$/.test(interval)) ||
    (weekStart !== undefined && !/^(MO|TU|WE|TH|FR|SA|SU)$/i.test(weekStart)) ||
    (weekday !== undefined &&
      (frequency !== "WEEKLY" ||
        !(
          weekdayList
            ? /^(MO|TU|WE|TH|FR|SA|SU)(,(MO|TU|WE|TH|FR|SA|SU))*$/i
            : /^(MO|TU|WE|TH|FR|SA|SU)$/i
        ).test(weekday)))
  )
    unsafeSplit();
}

function validateTruncatableRule(values: Map<string, string>): void {
  const frequency = values.get("FREQ")?.toUpperCase();
  if (frequency !== "MONTHLY" && frequency !== "YEARLY")
    return validateSimpleRule(values, { weekdayList: true });
  if (
    [...values.keys()].some(
      (name) =>
        ![
          "FREQ",
          "INTERVAL",
          "COUNT",
          "UNTIL",
          "WKST",
          "BYDAY",
          "BYMONTHDAY",
          "BYMONTH",
          "BYSETPOS",
        ].includes(name),
    ) ||
    !/^[1-9]\d*$/.test(values.get("INTERVAL") ?? "1")
  )
    unsafeSplit();
}

function dateMoveFields(
  fields: string[],
  values: Map<string, string>,
  following: Date,
): string[] {
  validateSimpleRule(values);
  const shiftedWeekday = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][
    following.getUTCDay()
  ];
  return fields.map((field) =>
    /^BYDAY=/i.test(field) ? `BYDAY=${shiftedWeekday}` : field,
  );
}

function shiftUntilField(
  fields: string[],
  until: Date,
  shiftMs: number,
  options: { allDay: boolean; dayMoveTimeZone: string | null },
): string[] {
  if (options.allDay) {
    if (shiftMs % 86_400_000 !== 0)
      throw new Error("This recurrence end cannot be split safely.");
    const nextUntil = new Date(until.getTime() + shiftMs);
    return fields.map((field) =>
      /^UNTIL=/i.test(field) ? `UNTIL=${ruleDate(nextUntil)}` : field,
    );
  }
  if (shiftMs % 1000 !== 0)
    throw new Error("This recurrence end cannot be split safely.");
  let nextUntil = new Date(until.getTime() + shiftMs);
  if (options.dayMoveTimeZone) {
    const zone = options.dayMoveTimeZone;
    const shifted = new Date(
      floatingTime(until.toISOString(), zone).getTime() + shiftMs,
    )
      .toISOString()
      .slice(0, -1);
    nextUntil = parseGoogleDateTime(shifted, zone);
    seriesWallTimeShift(until.toISOString(), nextUntil.toISOString(), zone);
  }
  return fields.map((field) =>
    /^UNTIL=/i.test(field) ? `UNTIL=${ruleTimestamp(nextUntil)}` : field,
  );
}

function parseRuleLine(
  recurrence: string[],
  allDay: boolean,
  hasContext: boolean,
) {
  const line = recurrence[0];
  if (recurrence.length !== 1 || line === undefined || !/^RRULE:/i.test(line))
    unsafeSplit();
  const fields = line.slice(6).split(";");
  if (fields.some((field) => !/^[A-Z]+=[^;=]+$/i.test(field))) unsafeSplit();
  const values = new Map(
    fields.map((field) => [
      field.slice(0, field.indexOf("=")).toUpperCase(),
      field.slice(field.indexOf("=") + 1),
    ]),
  );
  if (
    values.size !== fields.length ||
    !values.has("FREQ") ||
    ["BYHOUR", "BYMINUTE", "BYSECOND"].some((name) => values.has(name))
  )
    unsafeSplit();
  const countText = values.get("COUNT");
  const count = countText === undefined ? null : Number(countText);
  if (
    countText !== undefined &&
    (!hasContext ||
      !/^[1-9]\d*$/.test(countText) ||
      Number(countText) > 10_000 ||
      values.has("UNTIL"))
  )
    unsafeSplit();
  const untilText = values.get("UNTIL");
  const until = untilText === undefined ? null : readUntil(untilText, allDay);
  return { fields, values, count, until };
}

function validatedSplit(
  recurrence: string[],
  originalStart: string,
  context?: SplitContext,
) {
  const allDay = context?.allDay === true;
  const { fields, values, count, until } = parseRuleLine(
    recurrence,
    allDay,
    context !== undefined,
  );
  const timestamp = Date.parse(originalStart);
  if (!Number.isFinite(timestamp))
    throw new Error("The original occurrence time could not be verified.");
  if (
    context &&
    timestamp <=
      (allDay
        ? Date.parse(`${isoDatePart(context.parentStart)}T00:00:00.000Z`)
        : parseGoogleDateTime(context.parentStart, context.timeZone).getTime())
  )
    unsafeSplit();
  if (context && until && timestamp > until.getTime()) unsafeSplit();
  const followingStart = context?.followingStart;
  const dayMove =
    context &&
    followingStart &&
    (allDay
      ? isoDatePart(originalStart) !== isoDatePart(followingStart)
      : wallParts(originalStart, context.timeZone).date !==
        wallParts(followingStart, context.timeZone).date)
      ? {
          timeZone: context.timeZone,
          following: floatingTime(followingStart, context.timeZone, allDay),
        }
      : null;
  const following = dayMove
    ? dateMoveFields(fields, values, dayMove.following)
    : [...fields];
  let counts: { prior: number; following: number } | null = null;
  if (count !== null || dayMove || context) {
    if (!context) unsafeSplit();
    const start = floatingTime(context.parentStart, context.timeZone, allDay);
    const cut = floatingTime(originalStart, context.timeZone, allDay);
    try {
      const parseRule =
        (rrule as unknown as { default?: typeof rrule }).default?.rrulestr ??
        rrule.rrulestr;
      // UTC UNTIL is checked against the real instant below; membership uses wall time.
      const membership = `RRULE:${fields.filter((field) => !/^UNTIL=/i.test(field)).join(";")}`;
      const rule = parseRule(membership, { dtstart: start });
      const dates = rule.between(
        new Date(start.getTime() - 1),
        cut,
        true,
        (_date, index) => index < 10_000,
      );
      if (
        dates.length < 2 ||
        dates[0]?.getTime() !== start.getTime() ||
        dates[dates.length - 1]?.getTime() !== cut.getTime()
      )
        unsafeSplit();
      if (count !== null) {
        const prior = dates.length - 1;
        if (prior <= 0 || prior >= count) unsafeSplit();
        counts = { prior, following: count - prior };
      }
      if (dayMove) {
        const previous = dates[dates.length - 2];
        if (!previous || dayMove.following.getTime() <= previous.getTime())
          unsafeSplit();
      }
    } catch {
      unsafeSplit();
    }
  }
  return {
    fields,
    values,
    following,
    timestamp,
    until,
    dayMove,
    counts,
    allDay,
  };
}

export function isDayChangingSeriesMove(input: {
  currentStart: string;
  currentEnd: string;
  newStart: string;
  newEnd: string;
  timeZone: string;
  allDay?: boolean;
}): boolean {
  if (input.allDay) {
    return isoDatePart(input.currentStart) !== isoDatePart(input.newStart);
  }
  return (
    wallParts(input.currentStart, input.timeZone).date !==
      wallParts(input.newStart, input.timeZone).date ||
    wallParts(input.currentEnd, input.timeZone).date !==
      wallParts(input.newEnd, input.timeZone).date
  );
}

export function shiftFirstOccurrenceRecurrenceRule(
  recurrence: string[],
  originalStart: string,
  shiftMs: number,
  context: SplitContext & { followingStart: string },
): string[] {
  const allDay = context.allDay === true;
  const { fields, values, until } = parseRuleLine(recurrence, allDay, true);
  const timestamp = Date.parse(originalStart);
  if (!Number.isFinite(timestamp))
    throw new Error("The original occurrence time could not be verified.");
  const parentTimestamp = allDay
    ? Date.parse(`${isoDatePart(context.parentStart)}T00:00:00.000Z`)
    : parseGoogleDateTime(context.parentStart, context.timeZone).getTime();
  if (!Number.isFinite(parentTimestamp) || timestamp !== parentTimestamp)
    unsafeSplit();
  if (until && timestamp > until.getTime()) unsafeSplit();
  const following = floatingTime(
    context.followingStart,
    context.timeZone,
    allDay,
  );
  const start = floatingTime(context.parentStart, context.timeZone, allDay);
  try {
    const parseRule =
      (rrule as unknown as { default?: typeof rrule }).default?.rrulestr ??
      rrule.rrulestr;
    const membership = `RRULE:${fields.filter((field) => !/^UNTIL=/i.test(field)).join(";")}`;
    const rule = parseRule(membership, { dtstart: start });
    const dates = rule.between(
      new Date(start.getTime() - 1),
      start,
      true,
      (_date, index) => index < 10,
    );
    if (dates.length < 1 || dates[0]?.getTime() !== start.getTime())
      unsafeSplit();
  } catch {
    unsafeSplit();
  }
  const shiftedFields = dateMoveFields(fields, values, following);
  const nextFields = until
    ? shiftUntilField(shiftedFields, until, shiftMs, {
        allDay,
        dayMoveTimeZone: allDay ? null : context.timeZone,
      })
    : shiftedFields;
  return [`RRULE:${nextFields.join(";")}`];
}

function priorRecurrence(split: ReturnType<typeof validatedSplit>): string[] {
  const counts = split.counts;
  if (counts)
    return [
      `RRULE:${split.fields.map((field) => (/^COUNT=/i.test(field) ? `COUNT=${counts.prior}` : field)).join(";")}`,
    ];
  const cutoff = split.allDay
    ? ruleDate(new Date(split.timestamp - 86_400_000))
    : ruleTimestamp(new Date(Math.floor(split.timestamp / 1000) * 1000 - 1000));
  return [
    `RRULE:${[...split.fields.filter((field) => !/^UNTIL=/i.test(field)), `UNTIL=${cutoff}`].join(";")}`,
  ];
}

export function truncateSimpleRecurrenceRule(
  recurrence: string[],
  originalStart: string,
  context: Omit<SplitContext, "followingStart">,
): string[] {
  const cut = validatedSplit(recurrence, originalStart, context);
  validateTruncatableRule(cut.values);
  return priorRecurrence(cut);
}

export function splitSimpleRecurrenceRule(
  recurrence: string[],
  originalStart: string,
  shiftMs = 0,
  countContext?: SplitContext,
): { prior: string[]; following: string[] } {
  const split = validatedSplit(recurrence, originalStart, countContext);
  if (split.counts) {
    const counts = split.counts;
    return {
      prior: priorRecurrence(split),
      following: [
        `RRULE:${split.following.map((field) => (/^COUNT=/i.test(field) ? `COUNT=${counts.following}` : field)).join(";")}`,
      ],
    };
  }
  let following = split.following;
  if (split.until) {
    following = shiftUntilField(following, split.until, shiftMs, {
      allDay: split.allDay,
      dayMoveTimeZone: split.dayMove ? split.dayMove.timeZone : null,
    });
  }
  return {
    prior: priorRecurrence(split),
    following: [`RRULE:${following.join(";")}`],
  };
}

function wallParts(value: string, timeZone: string) {
  const parsed = parseGoogleDateTime(value, timeZone);
  if (!Number.isFinite(parsed.getTime()))
    throw new Error("Invalid event time.");
  const wall = calendarWallTimeAt(parsed, timeZone);
  const time = [wall.hour, wall.minute, wall.second]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return {
    date: formatWallDateKey(wall),
    time: time + "." + String(wall.millisecond).padStart(3, "0"),
  };
}

export function seriesWallTimeShift(
  before: string,
  after: string,
  timeZone: string,
): number {
  const old = wallParts(before, timeZone);
  const next = wallParts(after, timeZone);
  const shift =
    Date.parse(`${next.date}T${next.time}Z`) -
    Date.parse(`${old.date}T${old.time}Z`);
  if (
    parseGoogleDateTime(after, timeZone).getTime() -
      parseGoogleDateTime(before, timeZone).getTime() !==
    shift
  )
    throw new Error(
      "This move crosses a time-zone transition and cannot be split safely.",
    );
  return shift;
}

function shiftSeriesMoveRule(
  recurrence: string[],
  shiftMs: number,
  timeZone: string,
): string[] | null {
  const line = recurrence[0];
  if (shiftMs === 0 || line === undefined) return null;
  const fields = line.slice(6).split(";");
  const untilText = fields
    .find((field) => /^UNTIL=\d{8}T\d{6}Z$/i.test(field))
    ?.slice(6);
  if (untilText === undefined) return null;
  const shifted = shiftUntilField(fields, readUntil(untilText), shiftMs, {
    allDay: false,
    dayMoveTimeZone: timeZone,
  });
  return [`RRULE:${shifted.join(";")}`, ...recurrence.slice(1)];
}

export function recurringSeriesMoveTimes(input: {
  parentStart: string;
  parentEnd: string;
  instanceStart: string;
  instanceEnd: string;
  newStart: string;
  newEnd: string;
  timeZone: string;
  allDay?: boolean;
  recurrence?: string[];
}): { startAt: string; endAt: string; recurrence?: string[] } {
  if (input.allDay) {
    const oldStart = Date.parse(
      `${isoDatePart(input.instanceStart)}T00:00:00.000Z`,
    );
    const newStart = Date.parse(`${isoDatePart(input.newStart)}T00:00:00.000Z`);
    const newEnd = Date.parse(`${isoDatePart(input.newEnd)}T00:00:00.000Z`);
    const parentStart = Date.parse(
      `${isoDatePart(input.parentStart)}T00:00:00.000Z`,
    );
    if (oldStart !== newStart) {
      throw new Error(
        "Moving an entire series to a different day is not supported.",
      );
    }
    const duration = newEnd - newStart;
    if (!Number.isFinite(duration) || duration < 86_400_000) {
      throw new Error("The updated series has an invalid time range.");
    }
    return {
      startAt: new Date(parentStart).toISOString(),
      endAt: new Date(parentStart + duration).toISOString(),
    };
  }
  const parentStart = wallParts(input.parentStart, input.timeZone);
  const parentEnd = wallParts(input.parentEnd, input.timeZone);
  const oldStart = wallParts(input.instanceStart, input.timeZone);
  const oldEnd = wallParts(input.instanceEnd, input.timeZone);
  const newStart = wallParts(input.newStart, input.timeZone);
  const newEnd = wallParts(input.newEnd, input.timeZone);
  if (oldStart.date !== newStart.date || oldEnd.date !== newEnd.date) {
    throw new Error(
      "Moving an entire series to a different day is not supported.",
    );
  }
  const startAt = parseGoogleDateTime(
    `${parentStart.date}T${newStart.time}`,
    input.timeZone,
  ).toISOString();
  const endAt = parseGoogleDateTime(
    `${parentEnd.date}T${newEnd.time}`,
    input.timeZone,
  ).toISOString();
  validateRecurringMoveRange(startAt, endAt, input.timeZone);
  const recurrence = input.recurrence
    ? shiftSeriesMoveRule(
        input.recurrence,
        Date.parse(`${parentStart.date}T${newStart.time}Z`) -
          Date.parse(`${parentStart.date}T${parentStart.time}Z`),
        input.timeZone,
      )
    : null;
  return { startAt, endAt, ...(recurrence ? { recurrence } : {}) };
}

export function validateRecurringMoveRange(
  startAt: string,
  endAt: string,
  timeZone: string,
): void {
  const start = parseGoogleDateTime(startAt, timeZone).getTime();
  const end = parseGoogleDateTime(endAt, timeZone).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    throw new Error("The updated series has an invalid time range.");
  for (const timestamp of [start, end]) {
    const value = new Date(timestamp).toISOString();
    const expected = wallParts(value, timeZone);
    for (let minutes = -180; minutes <= 180; minutes += 15) {
      if (minutes === 0) continue;
      const candidate = new Date(timestamp + minutes * 60_000).toISOString();
      const other = wallParts(candidate, timeZone);
      if (other.date === expected.date && other.time === expected.time) {
        throw new Error(
          "The updated series time is ambiguous in its time zone.",
        );
      }
    }
  }
}
