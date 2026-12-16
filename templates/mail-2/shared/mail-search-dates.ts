import type { InboxThreadItem } from "./inbox-threads.js";
import { instantForWallClock } from "./local-calendar-recurrence.js";

export type MailSearchDateOperator =
  | "before"
  | "after"
  | "older"
  | "newer"
  | "older_than"
  | "newer_than";

type RelativeSearchAge = { amount: number; unit: "d" | "m" | "y" };

export const MAIL_SEARCH_DATE_OPERATORS = new Set<string>([
  "before",
  "after",
  "older",
  "newer",
  "older_than",
  "newer_than",
]);

const ABSOLUTE_DATE_OPERATORS = new Set(["before", "after", "older", "newer"]);

export function parseMailSearchDate(
  value: string,
  timeZone?: string,
): number | null {
  let year: number;
  let month: number;
  let day: number;
  if (/^\d{9,10}$/.test(value)) return Number(value) * 1000;
  const yearFirst = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value);
  const localized = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);

  if (yearFirst) {
    year = Number(yearFirst[1]);
    month = Number(yearFirst[2]);
    day = Number(yearFirst[3]);
  } else if (localized) {
    const first = Number(localized[1]);
    const second = Number(localized[2]);
    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else {
      return null;
    }
    year = Number(localized[3]);
  } else {
    return null;
  }

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1];
  if (!daysInMonth || day < 1 || day > daysInMonth) return null;

  if (timeZone) {
    return instantForWallClock(
      Date.UTC(year, month - 1, day),
      timeZone,
    ).getTime();
  }
  const boundary = new Date(0);
  boundary.setFullYear(year, month - 1, day);
  boundary.setHours(0, 0, 0, 0);
  return boundary.getTime();
}

function parseRelativeSearchAge(value: string): RelativeSearchAge | null {
  const match = /^([1-9]\d*)([dmy])$/i.exec(value);
  if (!match) return null;

  const amount = Number(match[1]);
  if (!Number.isSafeInteger(amount)) return null;
  return {
    amount,
    unit: match[2]!.toLocaleLowerCase() as RelativeSearchAge["unit"],
  };
}

export function isValidMailSearchDateValue(operator: string, value: string) {
  return ABSOLUTE_DATE_OPERATORS.has(operator)
    ? parseMailSearchDate(value) !== null
    : parseRelativeSearchAge(value) !== null;
}

function daysInMonth(year: number, month: number) {
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
    month - 1
  ]!;
}

function relativeSearchBoundary(referenceTime: number, age: RelativeSearchAge) {
  if (!Number.isFinite(referenceTime)) return null;

  const reference = new Date(referenceTime);
  const referenceYear = reference.getUTCFullYear();
  const referenceMonth = reference.getUTCMonth();
  let targetYear = referenceYear;
  let targetMonth = referenceMonth;

  if (age.unit === "d") {
    reference.setUTCDate(reference.getUTCDate() - age.amount);
    return Number.isFinite(reference.getTime()) ? reference.getTime() : null;
  }

  if (age.unit === "m") {
    const targetMonthIndex = referenceYear * 12 + referenceMonth - age.amount;
    targetYear = Math.floor(targetMonthIndex / 12);
    targetMonth = targetMonthIndex - targetYear * 12;
  } else {
    targetYear -= age.amount;
  }

  const targetDay = Math.min(
    reference.getUTCDate(),
    daysInMonth(targetYear, targetMonth + 1),
  );
  reference.setUTCDate(1);
  reference.setUTCFullYear(targetYear, targetMonth, targetDay);
  return Number.isFinite(reference.getTime()) ? reference.getTime() : null;
}

export function matchesMailSearchDate(
  date: string,
  operator: MailSearchDateOperator,
  value: string,
  referenceTime = Date.now(),
  timeZone?: string,
): boolean | null {
  let boundary: number | null;
  if (ABSOLUTE_DATE_OPERATORS.has(operator)) {
    boundary = parseMailSearchDate(value, timeZone);
  } else {
    const age = parseRelativeSearchAge(value);
    boundary = age ? relativeSearchBoundary(referenceTime, age) : null;
  }
  const timestamp = Date.parse(date);
  if (boundary === null || !Number.isFinite(timestamp)) return null;

  if (
    operator === "after" ||
    operator === "newer" ||
    operator === "newer_than"
  ) {
    return timestamp >= boundary;
  }
  return timestamp < boundary;
}

export function matchesMailSearchMessageDate(
  item: Pick<
    InboxThreadItem,
    "date" | "messageCount" | "messageDatesByMessage"
  >,
  operator: MailSearchDateOperator,
  value: string,
  referenceTime = Date.now(),
  excluded = false,
  timeZone?: string,
): boolean | null {
  const dates = Array.isArray(item.messageDatesByMessage)
    ? item.messageDatesByMessage.length > 0
      ? item.messageDatesByMessage
      : null
    : item.messageCount === 1
      ? [item.date]
      : null;
  if (dates === null) return null;

  let hasUnknownDate = false;
  for (const date of dates) {
    if (date === null) {
      hasUnknownDate = true;
      continue;
    }

    const matches = matchesMailSearchDate(
      date,
      operator,
      value,
      referenceTime,
      timeZone,
    );
    if (matches === null) {
      hasUnknownDate = true;
      continue;
    }
    if (matches !== excluded) return true;
  }

  return hasUnknownDate ? null : false;
}
