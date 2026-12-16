import {
  monthBeforeDayFor,
  suggestTimes,
  type TimeSuggestion,
} from "./time-suggest";

const WORD_GAP = /[\\/_+.#"@[({&]/;
const WORD_GAPS = /[\\/_+.#"@[({&]/g;
const SPACE_GAP = /[\s-]/;
const SPACE_GAPS = /[\s-]/g;

function normalizeForScore(value: string) {
  return value.toLowerCase().replace(SPACE_GAPS, " ");
}

function boundaryPenalty(text: string, from: number, matchPos: number): number {
  if (matchPos === from) return 1;
  const prevChar = text.charAt(matchPos - 1);
  const gapSlice = from > 0 ? text.slice(from, matchPos - 1) : "";
  if (WORD_GAP.test(prevChar)) {
    const count = gapSlice ? (gapSlice.match(WORD_GAPS)?.length ?? 0) : 0;
    return 0.8 * 0.999 ** count;
  }
  if (SPACE_GAP.test(prevChar)) {
    const count = gapSlice ? (gapSlice.match(SPACE_GAPS)?.length ?? 0) : 0;
    return 0.9 * 0.999 ** count;
  }
  const distance = from > 0 ? matchPos - from : 0;
  return 0.3 * 0.999 ** distance;
}

function rankSubsequence(
  rawText: string,
  rawQuery: string,
  normText: string,
  normQuery: string,
  tPos: number,
  qPos: number,
  cache: Map<number, number>,
): number {
  if (qPos === rawQuery.length) return tPos === rawText.length ? 1 : 0.99;
  const cacheKey = tPos * (rawQuery.length + 1) + qPos;
  const hit = cache.get(cacheKey);
  if (hit !== undefined) return hit;

  const targetChar = normQuery.charAt(qPos);
  const nextQueryChar = normQuery.charAt(qPos + 1);
  let highest = 0;

  for (
    let pos = normText.indexOf(targetChar, tPos);
    pos >= 0;
    pos = normText.indexOf(targetChar, pos + 1)
  ) {
    let candidate = rankSubsequence(
      rawText,
      rawQuery,
      normText,
      normQuery,
      pos + 1,
      qPos + 1,
      cache,
    );
    if (candidate > highest) {
      candidate *= boundaryPenalty(rawText, tPos, pos);
      if (rawText.charAt(pos) !== rawQuery.charAt(qPos)) {
        candidate *= 0.9999;
      }
    }
    const prevNorm = normText.charAt(pos - 1);
    const allowTranspose =
      (candidate < 0.1 && prevNorm === nextQueryChar) ||
      (nextQueryChar === targetChar && prevNorm !== targetChar);
    if (allowTranspose) {
      const swapScore =
        rankSubsequence(
          rawText,
          rawQuery,
          normText,
          normQuery,
          pos + 1,
          qPos + 2,
          cache,
        ) * 0.1;
      if (swapScore > candidate) candidate = swapScore;
    }
    if (candidate > highest) highest = candidate;
  }

  cache.set(cacheKey, highest);
  return highest;
}

export function commandScore(text: string, query: string) {
  return rankSubsequence(
    text,
    query,
    normalizeForScore(text),
    normalizeForScore(query),
    0,
    0,
    new Map<number, number>(),
  );
}

function uniqueByKey<T>(items: readonly T[], key: (item: T) => string) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

export function mergeTimeChoices<T>({
  query,
  defaults,
  hidden = [],
  parsed = [],
  title,
  key,
}: {
  query: string;
  defaults: readonly T[];
  hidden?: readonly T[];
  parsed?: readonly T[];
  title: (choice: T) => string;
  key: (choice: T) => string;
}): T[] {
  if (!query) return [...defaults];
  const typed = uniqueByKey(parsed, key);
  const typedKeys = new Set(typed.map(key));
  const listed = [
    ...defaults.filter((choice) => commandScore(title(choice), query) > 0),
    ...uniqueByKey(
      hidden.filter((choice) => commandScore(title(choice), query) > 0),
      key,
    ),
  ].filter((choice) => !typedKeys.has(key(choice)));
  return [...typed, ...listed];
}

export interface TypedTimeOptions {
  now: Date;
  locale: string;
  defaultTime?: string | undefined;
  weekdaysOnly?: boolean | undefined;
}

export function suggestTypedTimes(
  query: string,
  { now, locale, defaultTime, weekdaysOnly }: TypedTimeOptions,
): TimeSuggestion[] {
  if (!query) return [];
  const clock = defaultTime?.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return suggestTimes(query, {
    now,
    locale,
    defaultTime: clock
      ? { hours: Number(clock[1]), minutes: Number(clock[2]) }
      : { hours: 8, minutes: 0 },
    monthBeforeDay: monthBeforeDayFor(locale),
    businessDaysOnly: weekdaysOnly ?? false,
  });
}

const ZONED_TIME_FORMATTER_CACHE_LIMIT = 64;
const zonedTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedTimeFormatterFor(locale: string): Intl.DateTimeFormat {
  const cached = zonedTimeFormatters.get(locale);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  if (zonedTimeFormatters.size >= ZONED_TIME_FORMATTER_CACHE_LIMIT) {
    const oldest = zonedTimeFormatters.keys().next().value;
    if (oldest !== undefined) zonedTimeFormatters.delete(oldest);
  }
  zonedTimeFormatters.set(locale, formatter);
  return formatter;
}

export function formatZonedTimeLabel(date: Date, locale: string) {
  return zonedTimeFormatterFor(locale)
    .format(date)
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleUpperCase(locale);
}
