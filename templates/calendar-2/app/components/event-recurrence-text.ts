import { cachedDateTimeFormat, cachedNumberFormat } from "../lib/cached-intl";

const WEEKDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const THIN_SPACE = " ";

export type RecurrenceDescription = { title: string; detail: string };
export type RecurrenceTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

function message(
  translate: RecurrenceTranslate | undefined,
  key: string,
  fallback: string,
  values: Record<string, unknown> = {},
): string {
  if (translate) {
    return translate(key, { ...values, defaultValue: fallback });
  }
  return fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    String(values[name] ?? ""),
  );
}

function formattedWeekday(day: number, locale: string): string {
  return cachedDateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(Date.UTC(2023, 0, 1 + day)));
}

function formattedDate(
  year: number,
  month: number,
  day: number,
  locale: string,
  includeYear = false,
): string {
  return cachedDateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "2-digit" as const } : {}),
  }).format(new Date(Date.UTC(year, month, day)));
}

function formattedMonth(month: number, locale: string): string {
  return cachedDateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    month: "short",
  }).format(new Date(Date.UTC(2023, month, 1)));
}

function formattedList(items: string[], locale: string): string {
  const normalizedLocale = locale.toLowerCase();
  const separator = normalizedLocale.startsWith("ar")
    ? "، "
    : normalizedLocale.startsWith("ja") || normalizedLocale.startsWith("zh")
      ? "、"
      : ", ";
  return items.join(separator);
}

/**
 * The weekday an event starts on, for a recurrence rule that names no BYDAY. Returns an empty list
 * when the start cannot be read, so a caller never guesses a day from a malformed value.
 */
function weekdayOfStart(startValue: string): number[] {
  if (!/^\d{4}-\d{2}-\d{2}/.test(startValue)) return [];
  const parsed = new Date(startValue);
  if (Number.isNaN(parsed.getTime())) return [];
  return [
    /^\d{4}-\d{2}-\d{2}$/.test(startValue)
      ? parsed.getUTCDay()
      : parsed.getDay(),
  ];
}

function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[value % 10] ?? "th";
  return `${value}${suffix}`;
}

function localizedOrdinal(
  value: number,
  locale: string,
  translate: RecurrenceTranslate | undefined,
): string {
  const category = new Intl.PluralRules(locale, { type: "ordinal" }).select(
    value,
  );
  const categoryKey = ["one", "two", "few"].includes(category)
    ? category.charAt(0).toUpperCase() + category.slice(1)
    : "Other";
  return message(
    translate,
    `calendarStudio.recurrenceOrdinal${categoryKey}`,
    ordinal(value),
    { count: cachedNumberFormat(locale).format(value) },
  );
}

function parseFields(rule: string): Map<string, string> | undefined {
  const fields = new Map<string, string>();
  const body = rule
    .trim()
    .replace(/^RRULE[:;]/i, "")
    .replace(/;+$/, "");
  if (!body) return undefined;
  for (const part of body.split(";")) {
    if (!part) continue;
    if (/^X-[A-Z0-9-]+=/i.test(part)) continue;
    const match = /^([A-Z]+)=(.+)$/i.exec(part);
    if (!match) return undefined;
    fields.set(match[1]!.toUpperCase(), match[2]!);
  }
  return fields.size > 0 ? fields : undefined;
}

function parseWeekdays(value: string | undefined) {
  if (!value) return [];
  const days: { day: number; nth?: number }[] = [];
  for (const part of value.toUpperCase().split(",")) {
    const match = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(part);
    if (!match) return undefined;
    days.push({
      day: WEEKDAY_CODES.indexOf(match[2] as (typeof WEEKDAY_CODES)[number]),
      ...(match[1] ? { nth: Number(match[1]) } : {}),
    });
  }
  return days;
}

function untilDate(value: string, timeZone?: string): Date | undefined {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z$)?/.exec(
    value,
  );
  if (!match) return undefined;
  const [, year, month, day, hour, minute, second] = match;
  if (hour === undefined || timeZone === undefined)
    return new Date(Number(year), Number(month) - 1, Number(day));
  const instant = new Date(
    `${year}-${month}-${day}T${hour}:${minute}:${second}Z`,
  );
  if (Number.isNaN(instant.getTime())) return undefined;
  const parts = cachedDateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value);
  return new Date(part("year"), part("month") - 1, part("day"));
}

function endDetail(
  fields: Map<string, string>,
  now: Date,
  timeZone?: string,
  locale = "en-US",
  translate?: RecurrenceTranslate,
): string {
  const count = Number(fields.get("COUNT"));
  if (fields.has("COUNT") && Number.isInteger(count)) {
    const countLabel = cachedNumberFormat(locale).format(count);
    return message(
      translate,
      `calendarStudio.recurrenceForCount${count === 1 ? "Single" : "Plural"}`,
      `for {{count}} ${count === 1 ? "time" : "times"}`,
      { count: countLabel },
    );
  }
  const untilValue = fields.get("UNTIL");
  const until =
    untilValue !== undefined ? untilDate(untilValue, timeZone) : null;
  if (!until) return "";
  const includeYear = until.getFullYear() !== now.getFullYear();
  if (!translate) {
    const base = `until ${formattedMonth(until.getMonth(), "en-US")} ${until.getDate()}`;
    return includeYear
      ? `${base} ’${String(until.getFullYear() % 100).padStart(2, "0")}`
      : base;
  }
  return message(
    translate,
    "calendarStudio.recurrenceUntilDate",
    "until {{date}}",
    {
      date: formattedDate(
        until.getFullYear(),
        until.getMonth(),
        until.getDate(),
        locale,
        includeYear,
      ),
    },
  );
}

// Splits a rule into the bold cadence and the quiet qualifier the repeat menu
// and the row show. `startValue` is the editor's "YYYY-MM-DDTHH:mm" start.
export function describeRecurrence(
  rule: string,
  startValue: string,
  now = new Date(),
  timeZone?: string,
  locale = "en-US",
  translate?: RecurrenceTranslate,
): RecurrenceDescription | undefined {
  const fields = parseFields(rule);
  const freq = fields?.get("FREQ")?.toUpperCase();
  if (!fields || !freq) return undefined;
  const interval = Number(fields.get("INTERVAL") ?? 1);
  if (!Number.isInteger(interval) || interval < 1) return undefined;
  const weekdays = parseWeekdays(fields.get("BYDAY"));
  if (!weekdays) return undefined;
  const UNPHRASABLE_KEYS = [
    "BYSETPOS",
    "BYHOUR",
    "BYMINUTE",
    "BYSECOND",
    "BYYEARDAY",
    "BYWEEKNO",
  ];
  if (
    UNPHRASABLE_KEYS.some((key) => fields.has(key)) ||
    weekdays.some(
      ({ nth }) => nth !== undefined && nth !== -1 && !(nth >= 1 && nth <= 5),
    )
  )
    return undefined;
  if (freq !== "YEARLY" && fields.has("BYMONTH")) return undefined;
  if ((freq === "DAILY" || freq === "WEEKLY") && fields.has("BYMONTHDAY"))
    return undefined;
  if (freq === "DAILY" && weekdays.length > 0) return undefined;
  const days = weekdays.map(({ day }) => day);
  const sameDays = (set: number[]) =>
    days.length === set.length && set.every((day) => days.includes(day));
  const isWeekdays =
    freq === "WEEKLY" && interval === 1 && sameDays([1, 2, 3, 4, 5]);
  const isWeekend = freq === "WEEKLY" && interval === 1 && sameDays([6, 0]);

  const unit = {
    DAILY: "day",
    WEEKLY: "week",
    MONTHLY: "month",
    YEARLY: "year",
  }[freq];
  if (!unit) return undefined;
  const unitKey = unit.charAt(0).toUpperCase() + unit.slice(1);
  const title = isWeekdays
    ? message(
        translate,
        "calendarStudio.recurrenceCadenceWeekdays",
        "Every weekday",
      )
    : isWeekend
      ? message(
          translate,
          "calendarStudio.recurrenceCadenceWeekendDay",
          "Every weekend day",
        )
      : message(
          translate,
          `calendarStudio.recurrenceCadence${unitKey}${interval === 1 ? "" : "Plural"}`,
          interval === 1 ? `Every ${unit}` : `Every {{count}} ${unit}s`,
          { count: cachedNumberFormat(locale).format(interval) },
        );

  let detail = "";
  if (isWeekdays) {
    detail = message(
      translate,
      "calendarStudio.recurrenceWeekdaysRange",
      `Mon${THIN_SPACE}–${THIN_SPACE}Fri`,
    );
  } else if (!isWeekend && freq === "WEEKLY") {
    const weeklyDays = days.length ? days : weekdayOfStart(startValue);
    if (weeklyDays.length) {
      const names = weeklyDays.map((day) => formattedWeekday(day, locale));
      detail = message(
        translate,
        "calendarStudio.recurrenceOnDays",
        "on {{days}}",
        { days: translate ? formattedList(names, locale) : names.join(", ") },
      );
    }
  } else if (freq === "MONTHLY") {
    const monthDayParts = fields.get("BYMONTHDAY")?.split(",");
    if (monthDayParts?.length) {
      const monthDays = monthDayParts.map(Number);
      // A day list the parser cannot read in full must not be narrowed: bail
      // out so the caller shows the lossless single-formatter label instead of
      // a description that silently drops days.
      if (
        monthDays.some(
          (day) => !Number.isInteger(day) || day === 0 || day < -1 || day > 31,
        )
      ) {
        return undefined;
      }
      detail =
        monthDays.length === 1
          ? monthDays[0] === -1
            ? message(
                translate,
                "calendarStudio.recurrenceOnLastDay",
                "on the last day",
              )
            : message(
                translate,
                "calendarStudio.recurrenceOnDayOfMonth",
                "on the {{day}}",
                {
                  day: localizedOrdinal(monthDays[0] ?? 0, locale, translate),
                },
              )
          : message(
              translate,
              "calendarStudio.recurrenceOnDaysOfMonth",
              "on {{days}}",
              {
                days: translate
                  ? formattedList(
                      monthDays.map((day) =>
                        day === -1
                          ? message(
                              translate,
                              "calendarStudio.recurrenceLastDayValue",
                              "the last day",
                            )
                          : localizedOrdinal(day, locale, translate),
                      ),
                      locale,
                    )
                  : monthDays
                      .map((day) =>
                        day === -1 ? "the last day" : ordinal(day),
                      )
                      .join(", "),
              },
            );
    } else if (days.length) {
      // A bare BYDAY (no ordinal) is valid RFC 5545 ("monthly on every
      // Monday") and keeps its weekday, exactly as the older formatter
      // rendered it; ordinals read "the <nth> <day>" / "the last <day>".
      const values = weekdays.map(({ day, nth }) => {
        const weekday = formattedWeekday(day, locale);
        return nth === undefined
          ? weekday
          : nth === -1
            ? message(
                translate,
                "calendarStudio.recurrenceLastWeekdayValue",
                "the last {{weekday}}",
                { weekday },
              )
            : message(
                translate,
                "calendarStudio.recurrenceNthWeekdayValue",
                "the {{ordinal}} {{weekday}}",
                {
                  ordinal: localizedOrdinal(nth, locale, translate),
                  weekday,
                },
              );
      });
      detail = message(
        translate,
        "calendarStudio.recurrenceOnDays",
        "on {{days}}",
        { days: translate ? formattedList(values, locale) : values.join(", ") },
      );
    } else {
      const start = /^(\d{4})-(\d{2})-(\d{2})/.exec(startValue);
      const startDay = start ? Number(start[3]) : Number.NaN;
      if (Number.isInteger(startDay) && startDay >= 1 && startDay <= 31) {
        detail = message(
          translate,
          "calendarStudio.recurrenceOnDayOfMonth",
          "on the {{day}}",
          { day: localizedOrdinal(startDay, locale, translate) },
        );
      }
    }
  } else if (freq === "YEARLY") {
    const start = /^(\d{4})-(\d{2})-(\d{2})/.exec(startValue);
    const byMonthRaw = fields.get("BYMONTH");
    let month: number;
    if (byMonthRaw !== undefined) {
      if (!/^\d+$/.test(byMonthRaw)) return undefined;
      const parsedMonth = Number(byMonthRaw);
      if (parsedMonth < 1 || parsedMonth > 12) return undefined;
      month = parsedMonth - 1;
    } else {
      month = start ? Number(start[2]) - 1 : Number.NaN;
    }
    const byMonthDayRaw = fields.get("BYMONTHDAY");
    let monthDay: number;
    if (byMonthDayRaw !== undefined) {
      if (!/^\d+$/.test(byMonthDayRaw)) return undefined;
      const parsedDay = Number(byMonthDayRaw);
      if (parsedDay < 1 || parsedDay > 31) return undefined;
      monthDay = parsedDay;
    } else {
      monthDay = start ? Number(start[3]) : Number.NaN;
    }
    if (weekdays.length > 1) return undefined;
    const nth = weekdays[0];
    if (nth && nth.nth === undefined) return undefined;
    const monthName =
      Number.isInteger(month) && month >= 0 && month < 12
        ? formattedMonth(month, locale)
        : "";
    const weekday = nth ? formattedWeekday(nth.day, locale) : "";
    if (monthName && nth?.nth !== undefined) {
      detail =
        nth.nth === -1
          ? message(
              translate,
              "calendarStudio.recurrenceOnLastWeekdayOfMonth",
              "on the last {{weekday}} of {{month}}",
              { weekday, month: monthName },
            )
          : message(
              translate,
              "calendarStudio.recurrenceOnWeekdayOfMonth",
              "on the {{ordinal}} {{weekday}} of {{month}}",
              {
                ordinal: localizedOrdinal(nth.nth, locale, translate),
                weekday,
                month: monthName,
              },
            );
    } else if (monthName && Number.isInteger(monthDay)) {
      detail = message(
        translate,
        "calendarStudio.recurrenceOnDate",
        "on {{date}}",
        { date: formattedDate(2024, month, monthDay, locale) },
      );
    }
  }
  const end = endDetail(fields, now, timeZone, locale, translate);
  return { title, detail: [detail, end].filter(Boolean).join(" ") };
}
