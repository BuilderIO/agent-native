import { cachedDateTimeFormat } from "@/lib/cached-intl";

// Column widths (px) below which a day header drops to a shorter weekday label. A header is the
// weekday, a 2px gap and a one or two digit date (today's pill adds 6px of padding).
const THREE_CHARACTER_MIN_WIDTH = 46;
const TWO_CHARACTER_MIN_WIDTH = 36;

const SHARED_WEEKDAY_PREFIX = /^(?:\u0627\u0644|\u05d9\u05d5\u05dd\s+)(?=\S)/u;

export type CalendarWeekdayLabelLength = 1 | 2 | 3;

/** How many characters of the weekday name fit a column of this width. */
export function pickWeekdayLabelLength(
  columnWidth: number,
): CalendarWeekdayLabelLength {
  if (columnWidth >= THREE_CHARACTER_MIN_WIDTH) return 3;
  if (columnWidth >= TWO_CHARACTER_MIN_WIDTH) return 2;
  return 1;
}

export function calendarWeekdayLabelVariants(shortName: string): {
  full: string;
  two: string;
  one: string;
} {
  const Segmenter = (
    Intl as unknown as {
      Segmenter: new (
        locales?: string,
        options?: { granularity: "grapheme" },
      ) => { segment(input: string): Iterable<{ segment: string }> };
    }
  ).Segmenter;
  const stem = shortName.replace(SHARED_WEEKDAY_PREFIX, "");
  const letters = Array.from(
    new Segmenter(undefined, { granularity: "grapheme" }).segment(
      stem || shortName,
    ),
    ({ segment }) => segment,
  );
  return {
    full: shortName,
    two: letters.slice(0, 2).join(""),
    one: letters.slice(0, 1).join(""),
  };
}

export function calendarWeekdayShortName(
  dayKey: string,
  locale: string,
): string {
  const [year = 0, month = 1, day = 1] = dayKey.split("-").map(Number);
  return cachedDateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function calendarMiniWeekdayLabels(
  weekdayIndexes: readonly number[],
  locale: string,
): string[] {
  const dates = weekdayIndexes.map(
    (weekday) => new Date(Date.UTC(2000, 0, 2 + weekday, 12)),
  );
  const format = (weekday: "short" | "narrow") => {
    const formatter = cachedDateTimeFormat(locale, {
      weekday,
      timeZone: "UTC",
    });
    return dates.map((date) => formatter.format(date));
  };
  const short = format("short").map(
    (name) => calendarWeekdayLabelVariants(name).two,
  );
  return new Set(short).size === short.length ? short : format("narrow");
}
