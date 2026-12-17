// Parses what a person types into a date field ("tomorrow", "fri", "oct 30",
// "10/30", "in 3 days") into a `YYYY-MM-DD` key. Dates without a year resolve
// to the next time they occur on or after today.

const FULL_MONTHS =
  "january february march april may june july august september october november december".split(
    " ",
  );

function monthNumber(name: string): number {
  if (name.length < 3) return 0;
  if (name === "sept") return 9;
  return FULL_MONTHS.findIndex((full) => full.startsWith(name)) + 1;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

interface Ymd {
  year: number;
  month: number;
  day: number;
}

function keyFromYmd({ year, month, day }: Ymd): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function ymdFromKey(key: string): Ymd {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number);
  return { year, month, day };
}

export function shiftDateKey(key: string, days: number): string {
  const { year, month, day } = ymdFromKey(key);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function weekdayOfKey(key: string): number {
  const { year, month, day } = ymdFromKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function forwardYear(
  month: number,
  day: number,
  todayKey: string,
): string | null {
  const today = ymdFromKey(todayKey);
  // Check up to 8 years ahead so Feb 29 resolves to the next leap year even
  // across non-leap years or century gaps (e.g. 2096 -> 2104).
  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = keyFromYmd({ year: today.year + offset, month, day });
    if (candidate && candidate >= todayKey) return candidate;
  }
  return null;
}

function fullYear(value: string): number {
  const year = Number(value);
  return value.length <= 2 ? 2000 + year : year;
}

const FULL_WEEKDAYS =
  "sunday monday tuesday wednesday thursday friday saturday";

function weekdayIndex(name: string): number {
  return WEEKDAYS.findIndex(
    (shortName) =>
      name.startsWith(shortName) &&
      (FULL_WEEKDAYS.includes(name) || name === shortName),
  );
}

/** Adds whole months, clamping a day that the target month does not have
 * (Jan 31 + 1 month is the last day of February, not March). */
function addMonthsClamped(key: string, months: number): string {
  const { year, month, day } = ymdFromKey(key);
  const target = month - 1 + months;
  const targetYear = year + Math.floor(target / 12);
  const targetMonth = ((target % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  return keyFromYmd({
    year: targetYear,
    month: targetMonth + 1,
    day: Math.min(day, lastDay),
  })!;
}

function addYearsClamped(key: string, years: number): string {
  return addMonthsClamped(key, years * 12);
}

function startOfMonthKey(key: string): string {
  const { year, month } = ymdFromKey(key);
  return keyFromYmd({ year, month, day: 1 })!;
}

function endOfMonthKey(key: string): string {
  const { year, month } = ymdFromKey(key);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return keyFromYmd({ year, month, day: lastDay })!;
}

function startOfWeekKey(key: string): string {
  return shiftDateKey(key, -weekdayOfKey(key));
}

/** The next time this day-of-month occurs on or after `key`, skipping months
 * that are too short for it (the 31st in February waits for March). */
function upcomingDayOfMonthKey(key: string, day: number): string | null {
  const today = ymdFromKey(key);
  for (let offset = 0; offset < 24; offset += 1) {
    // Carry the year as the month index rolls past December, and normalize the
    // month back into 1-12 before validating, so the search crosses a year
    // boundary instead of failing every candidate after December.
    const monthIndex = today.month - 1 + offset;
    const candidate = keyFromYmd({
      year: today.year + Math.floor(monthIndex / 12),
      month: (monthIndex % 12) + 1,
      day,
    });
    if (candidate && candidate >= key) return candidate;
  }
  return null;
}

export function parseTypedDate(
  input: string,
  todayKey: string,
  referenceHour = 0,
): string | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!text) return null;

  if (text === "today" || text === "tod") return todayKey;
  if (text === "tomorrow" || text === "tmr" || text === "tmrw") {
    return shiftDateKey(todayKey, 1);
  }
  if (text === "yesterday") return shiftDateKey(todayKey, -1);
  if (text === "now" || text === "tonight") return todayKey;
  if (text === "last night") {
    return referenceHour > 6 ? shiftDateKey(todayKey, -1) : todayKey;
  }

  const stripped = text.replace(/^the /, "");
  if (stripped === "day after tomorrow") return shiftDateKey(todayKey, 2);
  if (stripped === "day before yesterday") return shiftDateKey(todayKey, -2);
  if (stripped === "next week") return shiftDateKey(todayKey, 7);
  if (stripped === "last week") return shiftDateKey(todayKey, -7);
  if (stripped === "next month") return addMonthsClamped(todayKey, 1);
  if (stripped === "last month") return addMonthsClamped(todayKey, -1);
  if (stripped === "next year") return addYearsClamped(todayKey, 1);
  if (stripped === "last year") return addYearsClamped(todayKey, -1);
  if (
    stripped === "end of month" ||
    stripped === "end of the month" ||
    stripped === "eom"
  ) {
    return endOfMonthKey(todayKey);
  }
  if (
    stripped === "start of month" ||
    stripped === "start of the month" ||
    stripped === "beginning of month" ||
    stripped === "beginning of the month"
  ) {
    return startOfMonthKey(todayKey);
  }
  if (stripped === "this weekend") {
    const weekday = weekdayOfKey(todayKey);
    if (weekday === 0 || weekday === 6) return todayKey;
    return shiftDateKey(todayKey, 6 - weekday);
  }
  const singleFromNow =
    /^(?:a|an|one) (day|week|month|year) from (?:now|today)$/.exec(stripped);
  const singleIn = /^in (?:a|an|one) (day|week|month|year)$/.exec(stripped);
  const single = singleFromNow ?? singleIn;
  if (single) {
    const unit = single[1];
    if (unit === "day") return shiftDateKey(todayKey, 1);
    if (unit === "week") return shiftDateKey(todayKey, 7);
    if (unit === "month") return addMonthsClamped(todayKey, 1);
    return addYearsClamped(todayKey, 1);
  }

  const relative = /^in (\d{1,3}) (day|week|month|year)s?$/.exec(text);
  if (relative) {
    const amount = Number(relative[1]);
    if (relative[2] === "day") return shiftDateKey(todayKey, amount);
    if (relative[2] === "week") return shiftDateKey(todayKey, amount * 7);
    if (relative[2] === "year") return addYearsClamped(todayKey, amount);
    return addMonthsClamped(todayKey, amount);
  }

  const weekdayNextWeek = /^([a-z]{3,9})(?: of)? next week$/.exec(text);
  if (weekdayNextWeek) {
    const index = weekdayIndex(weekdayNextWeek[1] ?? "");
    if (index >= 0) return shiftDateKey(startOfWeekKey(todayKey), 7 + index);
  }

  const weekday = /^(?:(next|this coming|this) )?([a-z]{3,9})$/.exec(text);
  if (weekday) {
    const index = weekdayIndex(weekday[2] ?? "");
    if (index >= 0) {
      let ahead = (index - weekdayOfKey(todayKey) + 7) % 7;
      if (weekday[1] === "next" && ahead === 0) ahead = 7;
      return shiftDateKey(todayKey, ahead);
    }
  }

  const iso = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/.exec(text);
  if (iso) {
    return keyFromYmd({
      year: Number(iso[1]),
      month: Number(iso[3]),
      day: Number(iso[4]),
    });
  }

  const numeric = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(text);
  if (numeric) {
    const month = Number(numeric[1]);
    const day = Number(numeric[2]);
    return numeric[3]
      ? keyFromYmd({ year: fullYear(numeric[3]), month, day })
      : forwardYear(month, day, todayKey);
  }

  const monthFirst =
    /^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/.exec(text);
  const dayFirst =
    /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,9})\.?(?:,? (\d{4}))?$/.exec(text);
  const named = monthFirst
    ? { name: monthFirst[1], day: monthFirst[2], year: monthFirst[3] }
    : dayFirst
      ? { name: dayFirst[2], day: dayFirst[1], year: dayFirst[3] }
      : null;
  if (named?.name && named.day) {
    const month = monthNumber(named.name);
    if (month > 0) {
      return named.year
        ? keyFromYmd({
            year: Number(named.year),
            month,
            day: Number(named.day),
          })
        : forwardYear(month, Number(named.day), todayKey);
    }
  }
  const monthOnly =
    /^([a-z]{3,9})\.?(?:,? (\d{4}))?$/.exec(text) ??
    /^(\d{4}) ([a-z]{3,9})\.?$/.exec(text);
  if (monthOnly) {
    const yearFirst = /^\d/.test(monthOnly[1] ?? "");
    const name = (yearFirst ? monthOnly[2] : monthOnly[1]) ?? "";
    const year = yearFirst ? monthOnly[1] : monthOnly[2];
    const month = monthNumber(name);
    if (month > 0) {
      if (year) return keyFromYmd({ year: Number(year), month, day: 1 });
      const today = ymdFromKey(todayKey);
      if (month === today.month) return todayKey;
      return keyFromYmd({
        year: month > today.month ? today.year : today.year + 1,
        month,
        day: 1,
      });
    }
  }
  const ordinalDay = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(stripped);
  if (ordinalDay) {
    const day = Number(ordinalDay[1]);
    if (day >= 1 && day <= 31) return upcomingDayOfMonthKey(todayKey, day);
  }

  return null;
}

const DIGIT_ZEROS = [
  0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6,
  0xd66, 0xe50, 0xed0, 0xf20, 0x1040, 0x17e0, 0x1810, 0xff10,
];

export function normalizeNativeDigits(value: string): string {
  return value.replace(/\p{Nd}/gu, (char) => {
    const code = char.codePointAt(0);
    if (code === undefined) return char;
    const zero = DIGIT_ZEROS.find(
      (start) => code >= start && code < start + 10,
    );
    return zero === undefined ? char : String(code - zero);
  });
}
