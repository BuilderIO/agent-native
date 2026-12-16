/**
 * Detects date and time phrases written in a received message's plain text.
 *
 * Walks a message body, finds the date phrases a reader would recognize, and resolves each to a
 * concrete calendar date so the reader surface can mark it up. Each hit is returned as a pure,
 * renderable segment, and the thread body renders a semantic `<time>` element.
 *
 * Resolution is anchored to the message's own timestamp, so "tomorrow" in a two-week-old message
 * resolves to that message's tomorrow, not today's. When no anchor is available only absolute
 * phrases (numeric and month-name dates) resolve; relative phrases are still highlighted but carry
 * no date.
 */

import {
  FALLBACK_READER_LOCALE,
  formatLocaleDate,
} from "@agent-native/toolkit/app/shared/reader-locale";

export interface MessageDateSegment {
  kind: "text" | "date";
  text: string;
  /** Resolved local date, or null when the phrase cannot be resolved. */
  date: Date | null;
  /** `YYYY-MM-DD` for the resolved day, or null. */
  isoDate: string | null;
}

const MONTH_PATTERN =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";

const WEEKDAY_PATTERN =
  "(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";

const ISO_DATE_RE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
const SLASH_DATE_RE =
  /(?<!\w)\(?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\)?(?!\w)(?!\s*(?:cup|cups|tsp|tbsp|oz|lb|lbs|kg|ml|inch|inches|cm|mm|%))/gi;
const MONTH_DAY_RE = new RegExp(
  `\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
  "gi",
);
const DAY_MONTH_RE = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_PATTERN})(?:,?\\s+(\\d{4}))?\\b`,
  "gi",
);
const BARE_ORDINAL_RE = /\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/gi;
const RELATIVE_DAY_RE = /\b(today|tonight|tomorrow)\b/gi;
const PART_OF_DAY_RE =
  /\b(this|tomorrow)\s+(morning|afternoon|evening|night)\b/gi;
const WEEKDAY_RE = new RegExp(
  `\\b(?:(this|next)\\s+)?(${WEEKDAY_PATTERN})\\b`,
  "gi",
);

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function monthIndex(token: string): number {
  const key = token.replace(/\.$/, "").toLowerCase().slice(0, 3);
  if (!key) return -1;
  return MONTHS.findIndex((month) => month.startsWith(key));
}

function weekdayIndex(token: string): number {
  const key = token.toLowerCase();
  const exact = WEEKDAYS.indexOf(key);
  if (exact !== -1) return exact;
  if (key.length < 3) return -1;
  return WEEKDAYS.findIndex((day) => day.startsWith(key.slice(0, 3)));
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

function atTime(date: Date, hours: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    0,
    0,
    0,
  );
}

/** A strict local calendar date; rejects overflowing values like Feb 31. */
function localDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function fullYear(value: string | undefined): number | null {
  if (!value) return null;
  const digits = value.replace(/[()]/g, "").replace(/^'/, "");
  const year = Number(digits);
  if (!Number.isFinite(year)) return null;
  return digits.length <= 2 ? 2000 + year : year;
}

/**
 * A year-less date stays in the anchor's year unless it is more than 14 days behind the anchor, in
 * which case it rolls forward to the same day next year. A yearless date inside the last fortnight
 * keeps the current year; anything older rolls. Without an anchor fall back to the current year.
 */
function yearlessDate(
  month: number,
  day: number,
  anchor: Date | null,
): Date | null {
  const baseYear = anchor ? anchor.getFullYear() : new Date().getFullYear();
  let date = localDate(baseYear, month, day);
  if (!date) return null;
  if (anchor) {
    const daysBehind = Math.round(
      (startOfDay(anchor).getTime() - date.getTime()) / 86_400_000,
    );
    if (daysBehind > 14) date = localDate(baseYear + 1, month, day);
  }
  return date;
}

function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

interface Candidate {
  index: number;
  length: number;
  raw: string;
  date: Date | null;
  /** Weekday and relative hits are skipped after a "last" prefix. */
  relative: boolean;
}

/**
 * Runs a global regex and keeps a candidate for each match. `build` returns
 * null to reject a syntactic match that is not actually a date (for example a
 * bare number from the day-before-month pattern).
 */
function scan(
  pattern: RegExp,
  text: string,
  build: (
    match: RegExpExecArray,
  ) => { date: Date | null; relative: boolean } | null,
): Candidate[] {
  pattern.lastIndex = 0;
  const out: Candidate[] = [];
  let match = pattern.exec(text);
  while (match) {
    const built = build(match);
    if (built) {
      out.push({
        index: match.index,
        length: match[0].length,
        raw: match[0],
        date: built.date,
        relative: built.relative,
      });
    }
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
    match = pattern.exec(text);
  }
  return out;
}

function isQuotedLine(text: string, index: number): boolean {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1;
  return /^\s*>/.test(text.slice(lineStart, index));
}

function precededByLast(text: string, index: number): boolean {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1;
  return /\blast\s+$/i.test(text.slice(lineStart, index));
}

/**
 * Every date phrase found in `text`, ordered by position and with overlaps
 * dropped (the longer, earlier phrase wins). The caller decides how to render
 * each one.
 */
export function findMessageDates(
  text: string,
  anchor: Date | null = null,
): Array<{ raw: string; index: number; length: number; date: Date | null }> {
  if (!text) return [];
  if (anchor && Number.isNaN(anchor.getTime())) anchor = null;
  const candidates: Candidate[] = [];

  // 2026-10-17
  candidates.push(
    ...scan(ISO_DATE_RE, text, (match) => {
      const date = localDate(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
      );
      return date ? { date, relative: false } : null;
    }),
  );

  // 10/17, 10/17/26, (10/17/2026)
  candidates.push(
    ...scan(SLASH_DATE_RE, text, (match) => {
      const month = Number(match[1]) - 1;
      const day = Number(match[2]);
      if (month < 0 || month > 11 || day < 1 || day > 31) return null;
      const explicitYear = fullYear(match[3]);
      return explicitYear === null
        ? { date: yearlessDate(month, day, anchor), relative: false }
        : { date: localDate(explicitYear, month, day), relative: false };
    }),
  );

  // Oct 17, October 17, 2026, October 17th
  candidates.push(
    ...scan(MONTH_DAY_RE, text, (match) => {
      const month = monthIndex(match[1] ?? "");
      const day = Number(match[2]);
      if (month === -1 || day < 1 || day > 31) return null;
      const explicitYear = fullYear(match[3]);
      return explicitYear === null
        ? { date: yearlessDate(month, day, anchor), relative: false }
        : { date: localDate(explicitYear, month, day), relative: false };
    }),
  );

  // 17 Oct, 17th of October, 17 October 2026
  candidates.push(
    ...scan(DAY_MONTH_RE, text, (match) => {
      const month = monthIndex(match[2] ?? "");
      const day = Number(match[1]);
      if (month === -1 || day < 1 || day > 31) return null;
      const explicitYear = fullYear(match[3]);
      return explicitYear === null
        ? { date: yearlessDate(month, day, anchor), relative: false }
        : { date: localDate(explicitYear, month, day), relative: false };
    }),
  );

  // the 15th, the 3rd
  candidates.push(
    ...scan(BARE_ORDINAL_RE, text, (match) => {
      const day = Number(match[1]);
      if (day < 1 || day > 31) return null;
      if (!anchor) return { date: null, relative: false };
      const anchorStart = startOfDay(anchor).getTime();
      // Normalize the target month before strict day validation, and walk
      // forward when the current month has no such day (the 31st in a 30-day
      // month) or the day has already passed.
      for (let offset = 0; offset <= 12; offset += 1) {
        const target = anchor.getMonth() + offset;
        const year = anchor.getFullYear() + Math.floor(target / 12);
        const month = ((target % 12) + 12) % 12;
        const candidate = localDate(year, month, day);
        if (candidate && candidate.getTime() >= anchorStart) {
          return { date: candidate, relative: false };
        }
      }
      return { date: null, relative: false };
    }),
  );

  // today, tonight, tomorrow
  candidates.push(
    ...scan(RELATIVE_DAY_RE, text, (match) => {
      if (!anchor) return { date: null, relative: true };
      const token = match[1]?.toLowerCase();
      return {
        date: startOfDay(token === "tomorrow" ? addDays(anchor, 1) : anchor),
        relative: true,
      };
    }),
  );

  // this morning, tomorrow evening
  candidates.push(
    ...scan(PART_OF_DAY_RE, text, (match) => {
      if (!anchor) return { date: null, relative: true };
      const base =
        match[1]?.toLowerCase() === "tomorrow" ? addDays(anchor, 1) : anchor;
      const token = match[2]?.toLowerCase();
      const hour =
        token === "morning"
          ? 8
          : token === "afternoon"
            ? 13
            : token === "evening"
              ? 20
              : 21;
      return { date: atTime(base, hour), relative: true };
    }),
  );

  // Monday, this Friday, next Tuesday
  candidates.push(
    ...scan(WEEKDAY_RE, text, (match) => {
      if (!anchor) return { date: null, relative: true };
      const target = weekdayIndex(match[2] ?? "");
      if (target === -1) return { date: null, relative: true };
      let delta = (target - anchor.getDay() + 7) % 7;
      // "next <weekday>" never resolves to the anchor's own day.
      if (match[1]?.toLowerCase() === "next" && delta === 0) delta = 7;
      return { date: startOfDay(addDays(anchor, delta)), relative: true };
    }),
  );

  candidates.sort((a, b) => a.index - b.index || b.length - a.length);
  const accepted: Candidate[] = [];
  for (const candidate of candidates) {
    if (isQuotedLine(text, candidate.index)) continue;
    if (candidate.relative && precededByLast(text, candidate.index)) continue;
    const overlaps = accepted.some(
      (existing) =>
        candidate.index < existing.index + existing.length &&
        candidate.index + candidate.length > existing.index,
    );
    if (overlaps) continue;
    accepted.push(candidate);
  }
  accepted.sort((a, b) => a.index - b.index);
  return accepted.map(({ raw, index, length, date }) => ({
    raw,
    index,
    length,
    date,
  }));
}

/**
 * Splits `text` into renderable segments, alternating between ordinary text
 * and detected date phrases.
 */
export function segmentMessageDates(
  text: string,
  anchor: Date | null = null,
): MessageDateSegment[] {
  if (!text) return [];
  const matches = findMessageDates(text, anchor);
  if (matches.length === 0)
    return [{ kind: "text", text, date: null, isoDate: null }];
  const segments: MessageDateSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.index > cursor) {
      segments.push({
        kind: "text",
        text: text.slice(cursor, match.index),
        date: null,
        isoDate: null,
      });
    }
    segments.push({
      kind: "date",
      text: match.raw,
      date: match.date,
      isoDate: match.date ? isoDay(match.date) : null,
    });
    cursor = match.index + match.length;
  }
  if (cursor < text.length) {
    segments.push({
      kind: "text",
      text: text.slice(cursor),
      date: null,
      isoDate: null,
    });
  }
  return segments;
}

/** The accessible title for a detected date, in the reader's locale. */
export function formatDetectedMessageDate(
  date: Date,
  locale: string = FALLBACK_READER_LOCALE,
): string {
  return Number.isNaN(date.getTime())
    ? ""
    : formatLocaleDate(date, locale, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
}

const SHORT_WEEKDAY = new RegExp("^" + WEEKDAY_PATTERN + "$", "i");

export function composeDateAtCaret(
  text: string,
  caret: number,
  anchor: Date,
): string | null {
  const start = text.lastIndexOf("\n", caret - 1) + 1;
  const nextLine = text.indexOf("\n", caret);
  const line = text.slice(start, nextLine === -1 ? undefined : nextLine);
  for (const hit of findMessageDates(line, anchor)) {
    const end = hit.index + hit.length;
    const offset = caret - start - end;
    if (caret - start <= hit.index || offset >= 4 || !hit.date) continue;
    if (
      end === line.length &&
      hit.raw.length <= 5 &&
      SHORT_WEEKDAY.test(hit.raw)
    )
      continue;
    if (offset > 0 && /:|\s[@;]/.test(line.slice(end, caret - start))) continue;
    return isoDay(hit.date);
  }
  return null;
}
