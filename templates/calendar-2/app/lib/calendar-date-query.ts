import {
  normalizeNativeDigits,
  parseTypedDate,
} from "@/components/calendar-date-parse";

import { cachedDateTimeFormat } from "./cached-intl";
import { addDays, dateKey, parseDateKey } from "./calendar-dates";

const relativeDayWords: Record<string, Record<string, number>> = {
  de: { heute: 0, morgen: 1, gestern: -1 },
  en: { today: 0, tomorrow: 1, yesterday: -1 },
  es: { hoy: 0, mañana: 1, ayer: -1 },
  fr: { "aujourd'hui": 0, demain: 1, hier: -1 },
  ja: { 今日: 0, 昨日: -1, 明日: 1 },
  zh: { 今天: 0, 昨天: -1, 明天: 1 },
  nl: { vandaag: 0, morgen: 1, gisteren: -1 },
  pt: { hoje: 0, amanhã: 1, ontem: -1 },
};

function normalizeDateText(value: string, locale: string) {
  return normalizeNativeDigits(
    value
      .trim()
      .normalize("NFKC")
      .replace(/[’‘]/g, "'"),
  ).toLocaleLowerCase(locale);
}

function validCalendarDate(year: number, month: number, day: number) {
  const candidate = new Date(year, month, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return candidate;
}

function dateInForwardYear(
  year: number | null,
  month: number,
  day: number,
  referenceDate: Date,
) {
  if (year !== null) {
    return validCalendarDate(year, month, day);
  }
  const referenceYear = referenceDate.getFullYear();
  const referenceKey = dateKey(referenceDate);
  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = validCalendarDate(referenceYear + offset, month, day);
    if (candidate && dateKey(candidate) >= referenceKey) {
      return candidate;
    }
  }
  return null;
}

function escapePattern(value: string) {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

function parseMonthName(value: string, locale: string, referenceDate: Date) {
  const months = new Map<string, number>();
  for (let month = 0; month < 12; month += 1) {
    const sample = new Date(Date.UTC(2024, month, 1, 12));
    const daySample = new Date(Date.UTC(2024, month, 5, 12));
    for (const width of ["long", "short"] as const) {
      const label = cachedDateTimeFormat(locale, {
        month: width,
        timeZone: "UTC",
      }).format(sample);
      months.set(normalizeDateText(label.replace(/\.$/, ""), locale), month);
      const inflected = cachedDateTimeFormat(locale, {
        day: "numeric",
        month: width,
        timeZone: "UTC",
      })
        .formatToParts(daySample)
        .find((part) => part.type === "month")?.value;
      if (inflected) {
        months.set(
          normalizeDateText(inflected.replace(/\.$/, ""), locale),
          month,
        );
      }
    }
  }
  const monthPattern = [...months.keys()]
    .sort((left, right) => right.length - left.length)
    .map(escapePattern)
    .join("|");
  const monthFirst = new RegExp(
    "^(" + monthPattern + ")\\.?\\s+(\\d{1,2})(?:\\s*,?\\s*(\\d{4}))?$",
    "iu",
  ).exec(value);
  const dayFirst = new RegExp(
    "^(\\d{1,2})\\s+(" + monthPattern + ")\\.?(?:\\s*,?\\s*(\\d{4}))?$",
    "iu",
  ).exec(value);
  const match = monthFirst ?? dayFirst;
  if (!match) return null;
  const monthText = normalizeDateText(
    monthFirst ? match[1]! : match[2]!,
    locale,
  ).replace(/\.$/, "");
  const month = months.get(monthText);
  if (month === undefined) return null;
  const day = Number(monthFirst ? match[2] : match[1]);
  const yearText = match[3];
  return dateInForwardYear(
    yearText ? Number(yearText) : null,
    month,
    day,
    referenceDate,
  );
}

function parseNumericDate(value: string, locale: string, referenceDate: Date) {
  const parts = value.split(/[\s./-]+/);
  if (
    parts.length < 2 ||
    parts.length > 3 ||
    parts.some((part) => !/^\d+$/.test(part))
  ) {
    return null;
  }
  const sample = new Date(Date.UTC(2006, 10, 22, 12));
  const order = cachedDateTimeFormat(locale, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  })
    .formatToParts(sample)
    .filter(
      (part) =>
        part.type === "year" || part.type === "month" || part.type === "day",
    )
    .map((part) => part.type);
  const yearDigits = parts[order.indexOf("year")]?.length;
  if (parts.length === 3 && yearDigits !== 2 && yearDigits !== 4) return null;
  const values = new Map<string, number>();
  if (parts.length === 2) {
    values.set(order[0]!, Number(parts[0]));
    values.set(order[1]!, Number(parts[1]));
  } else {
    order.forEach((field, index) => values.set(field, Number(parts[index])));
  }
  if ((values.get("month") ?? 0) > 12 && (values.get("day") ?? 0) <= 12) {
    const month = values.get("month")!;
    values.set("month", values.get("day")!);
    values.set("day", month);
  }
  let year = values.get("year") ?? referenceDate.getFullYear();
  if (year < 100) year += year < 50 ? 2000 : 1900;
  const month = (values.get("month") ?? 0) - 1;
  const day = values.get("day") ?? 0;
  return dateInForwardYear(
    parts.length === 2 ? null : year,
    month,
    day,
    referenceDate,
  );
}

function writtenDatePattern(
  locale: string,
  options: Intl.DateTimeFormatOptions,
  sampleDay: number,
) {
  const format = cachedDateTimeFormat(locale, {
    ...options,
    calendar: "gregory",
    numberingSystem: "latn",
    timeZone: "UTC",
  });
  const partsFor = (month: number) =>
    format.formatToParts(new Date(Date.UTC(2024, month, sampleDay, 12)));
  const normalizePart = (part: string) =>
    part.normalize("NFKC").toLocaleLowerCase(locale);
  const months = new Map<string, number>();
  for (let month = 0; month < 12; month += 1) {
    const label = partsFor(month).find((part) => part.type === "month")?.value;
    if (label) {
      months.set(normalizePart(label).replace(/\.$/, ""), month);
    }
  }
  const monthPattern = [...months.keys()]
    .sort((left, right) => right.length - left.length)
    .map(escapePattern)
    .join("|");
  const parts = partsFor(10);
  const source = parts.map((part, index) => {
    if (part.type === "day") return "(?<day>\\d{1,2})";
    if (part.type === "year") return "(?<year>\\d{4})";
    if (part.type === "month") return `(?<month>${monthPattern})\\.?`;
    const literal = normalizePart(part.value).trim();
    if (!literal) return "\\s+";
    const spaced = `\\s*${escapePattern(literal)}\\s*`;
    return index === parts.length - 1 ? `(?:${spaced})?` : spaced;
  });
  return { months, pattern: new RegExp(`^${source.join("")}$`, "u") };
}

function parseLocaleWrittenDate(
  value: string,
  locale: string,
  referenceDate: Date,
) {
  for (const month of ["long", "short", "numeric"] as const) {
    for (const year of [undefined, "numeric"] as const) {
      for (const sampleDay of [22, 1]) {
        const { months, pattern } = writtenDatePattern(
          locale,
          { day: "numeric", month, ...(year ? { year } : {}) },
          sampleDay,
        );
        const groups = pattern.exec(value)?.groups;
        const monthIndex = groups
          ? months.get(String(groups.month))
          : undefined;
        if (!groups || monthIndex === undefined) continue;
        const date = dateInForwardYear(
          groups.year ? Number(groups.year) : null,
          monthIndex,
          Number(groups.day),
          referenceDate,
        );
        if (date) return date;
      }
    }
  }
  return null;
}

function parseWeekday(value: string, locale: string, referenceDate: Date) {
  const forceNext = value.startsWith("next ");
  const weekdayName = (forceNext ? value.slice(5) : value).replace(/\.$/, "");
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const sample = new Date(Date.UTC(2024, 0, 7 + weekday, 12));
    const matches = (["long", "short"] as const).some((width) => {
      const label = cachedDateTimeFormat(locale, {
        weekday: width,
        timeZone: "UTC",
      })
        .format(sample)
        .replace(/\.$/, "");
      return normalizeDateText(label, locale) === weekdayName;
    });
    if (!matches) continue;
    let offset = (weekday - referenceDate.getDay() + 7) % 7;
    if (forceNext && offset === 0) offset = 7;
    return addDays(referenceDate, offset);
  }
  return null;
}

function parseWeekdayPrefixedDate(
  value: string,
  locale: string,
  referenceDate: Date,
) {
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const sample = new Date(Date.UTC(2024, 0, 7 + weekday, 12));
    for (const width of ["long", "short"] as const) {
      const label = normalizeDateText(
        cachedDateTimeFormat(locale, { weekday: width, timeZone: "UTC" })
          .format(sample)
          .replace(/\.$/, ""),
        locale,
      );
      if (!label || !value.startsWith(label)) continue;
      const remainder = value.slice(label.length).replace(/^[,\s]+/, "");
      if (!remainder) continue;
      const parsed =
        parseMonthName(remainder, locale, referenceDate) ??
        parseNumericDate(remainder, locale, referenceDate) ??
        parseLocaleWrittenDate(remainder, locale, referenceDate);
      if (parsed) return parsed;
    }
  }
  return null;
}

function inSupportedRange(date: Date | null): Date | null {
  return date && parseDateKey(dateKey(date)) ? date : null;
}

function parseCalendarDateQueryUnbounded(
  query: string,
  referenceDateKey: string,
  locale = "en-US",
  referenceHour = 0,
): Date | null {
  const referenceDate = parseDateKey(referenceDateKey);
  if (!referenceDate) return null;
  const value = normalizeDateText(query, locale);
  const language = locale.split("-")[0]!.toLowerCase();
  const relativeOffset = relativeDayWords[language]?.[value];
  if (relativeOffset !== undefined) {
    return addDays(referenceDate, relativeOffset);
  }
  if (value === "next week") return addDays(referenceDate, 7);
  const japaneseWeeksFromNow =
    language === "ja" ? /^(\d{1,3})\s*週間後$/u.exec(value) : null;
  if (japaneseWeeksFromNow) {
    return addDays(referenceDate, Number(japaneseWeeksFromNow[1]) * 7);
  }
  const frenchWeeksFromNow =
    language === "fr" ? /^dans (\d{1,3}) semaines?$/u.exec(value) : null;
  if (frenchWeeksFromNow) {
    return addDays(referenceDate, Number(frenchWeeksFromNow[1]) * 7);
  }
  const daysFromNow = /^in (\d{1,3}) days?$/.exec(value);
  if (daysFromNow) return addDays(referenceDate, Number(daysFromNow[1]));
  const isoDate = parseDateKey(value);
  if (isoDate) return isoDate;
  const parsed =
    parseMonthName(value, locale, referenceDate) ??
    parseNumericDate(value, locale, referenceDate) ??
    parseLocaleWrittenDate(value, locale, referenceDate) ??
    parseWeekdayPrefixedDate(value, locale, referenceDate) ??
    parseWeekday(value, locale, referenceDate);
  if (parsed) return parsed;
  const fallbackKey = parseTypedDate(value, referenceDateKey, referenceHour);
  if (fallbackKey) return parseDateKey(fallbackKey);
  const dated = stripLeadingWeekday(value, locale, referenceDate);
  return dated
    ? parseCalendarDateQueryUnbounded(
        dated,
        referenceDateKey,
        locale,
        referenceHour,
      )
    : null;
}

function stripLeadingWeekday(
  value: string,
  locale: string,
  referenceDate: Date,
) {
  const [, weekday, rest] = /^(\S+?)[.,]?\s+(\S.*)$/.exec(value) ?? [];
  return weekday && rest && parseWeekday(weekday, locale, referenceDate)
    ? rest
    : null;
}

export function formatCalendarDateQuerySuggestion(
  date: Date,
  locale: string,
  referenceDateKey: string,
) {
  const [year, month, day] = dateKey(date).split("-").map(Number);
  const stableDate = new Date(Date.UTC(year!, month! - 1, day!, 12));
  const referenceYear = parseDateKey(referenceDateKey)?.getFullYear();
  if (locale === "en-US" && referenceYear !== undefined) {
    const monthName = cachedDateTimeFormat(locale, {
      month: "long",
      timeZone: "UTC",
    }).format(stableDate);
    if (year !== referenceYear) return `${monthName} ${day}, ${year}`;
    const ordinal = new Intl.PluralRules(locale, { type: "ordinal" }).select(
      day!,
    );
    const suffix =
      (
        { one: "st", two: "nd", few: "rd", other: "th" } as Partial<
          Record<Intl.LDMLPluralRule, string>
        >
      )[ordinal] ?? "th";
    return `${monthName} ${day}${suffix}`;
  }
  return cachedDateTimeFormat(locale, {
    calendar: "gregory",
    month: "short",
    day: "numeric",
    ...(year === referenceYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(stableDate);
}

export function parseCalendarDateQuery(
  query: string,
  referenceDateKey: string,
  locale = "en-US",
  referenceHour = 0,
): Date | null {
  return inSupportedRange(
    parseCalendarDateQueryUnbounded(
      query,
      referenceDateKey,
      locale,
      referenceHour,
    ),
  );
}
