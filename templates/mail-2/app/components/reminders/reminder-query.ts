import { isAllowedMailRecipient } from "../../../shared/mail-recipient-policy.js";

export interface ParsedReminderQuery {
  scheduledAt: string | null;
  keepUntilRemoved: boolean;
  dateLabel: string;
}

export interface ReminderQueryDefaults {
  days: number;
  time: string;
  weekdaysOnly?: boolean | undefined;
}

function suggestionClock(date: Date) {
  const hour = date.getHours();
  const minute = date.getMinutes();
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
}

export function reminderSuggestionLabel(
  query: string,
  scheduledAt: string | null,
  now: Date,
  locale: string,
  weekdaysOnly = false,
): string {
  const original = query.trim();
  const text = original.toLowerCase();
  const relative = text.match(
    /^(?:in\s+)?([1-9]\d*)\s*(days?|weeks?|hours?|hrs?|h|minutes?|mins?|m)$/,
  );
  if (!locale.toLowerCase().startsWith("en")) {
    if (relative?.[2] !== undefined) {
      const unit = relative[2].startsWith("day")
        ? "day"
        : relative[2].startsWith("week")
          ? "week"
          : /^(?:h|hr|hrs|hour|hours)$/.test(relative[2])
            ? "hour"
            : "minute";
      return new Intl.RelativeTimeFormat(locale, {
        numeric: "always",
        style: "long",
      }).format(Number(relative[1]), unit);
    }
    return original;
  }
  if (text === "tmrw" || text === "tomorow") return "tomorrow";
  const fractionalClock = text.match(
    /^(?:in\s+)?([1-9]\.\d)\s+(hours?|minutes?)$/,
  );
  if (fractionalClock?.[2] !== undefined) {
    const count = Number(fractionalClock[1]);
    const unit = fractionalClock[2].startsWith("hour") ? "hour" : "minute";
    return `in ${count} ${unit}${count === 1 ? "" : "s"}`;
  }
  const combined = text.match(
    /^(?:in\s+)?([1-9]\d*)\s+hours?\s+(?:and\s+)?([1-9]\d*)\s+minutes?$/,
  );
  if (combined) {
    const hours = Number(combined[1]);
    const minutes = Number(combined[2]);
    return `in ${hours} hour${hours === 1 ? "" : "s"} and ${minutes} minute${minutes === 1 ? "" : "s"}`;
  }
  if (relative?.[2] !== undefined) {
    const count = Number(relative[1]);
    const unit = relative[2].startsWith("day")
      ? weekdaysOnly
        ? "weekday"
        : "day"
      : relative[2].startsWith("week")
        ? "week"
        : /^(?:h|hr|hrs|hour|hours)$/.test(relative[2])
          ? "hour"
          : "minute";
    return `in ${count} ${unit}${count === 1 ? "" : "s"}`;
  }
  if (/^[1-9]\d{0,2}$/.test(text) && !extractCompactTime(text))
    return `in ${Number(text)} minutes`;
  if (
    scheduledAt &&
    /^(?:tonight|tn|nig|nigh|night|(?:tomorrow\s+)?(?:noon|lunch|breakfast|dinner|dawn|midday|teatime|dusk))$/.test(
      text,
    )
  ) {
    const date = new Date(scheduledAt);
    const day = /^(?:tonight|tn|nig|nigh|night)$/.test(text)
      ? "tonight"
      : calendarDayDistance(now, date) === 0
        ? "today"
        : "tomorrow";
    return `${day} at ${suggestionClock(date)}`;
  }
  if (
    scheduledAt &&
    /^(?:tomorrow\s+(?:at\s+)?)?\d{3,4}$/.test(text) &&
    extractCompactTime(text)
  ) {
    const date = new Date(scheduledAt);
    const day = calendarDayDistance(now, date) === 0 ? "today" : "tomorrow";
    const digits = text.match(/\d{3,4}$/)?.[0];
    if (digits && (/^0{3,4}$/.test(digits) || digits === "2400"))
      return `${day} at midnight`;
    return `${day} at ${suggestionClock(date)}`;
  }
  return original;
}

export interface AutomaticReminderSettings {
  enabled: boolean;
  alreadyReminded: boolean;
  hasExternalRecipient: boolean;
  days: number;
  time: string;
  weekdaysOnly: boolean;
}

export interface SampleAutomaticReminderSettings extends Omit<
  AutomaticReminderSettings,
  "hasExternalRecipient"
> {
  draftKind?: "new" | "reply" | "forward";
  // Accept the previous caller shape while reminders cover all draft kinds.
  isReply?: boolean;
  recipients: readonly string[];
}

export function getAutomaticReminderAt(
  settings: AutomaticReminderSettings,
  now = new Date(),
) {
  if (
    !settings.enabled ||
    settings.alreadyReminded ||
    !settings.hasExternalRecipient
  ) {
    return null;
  }

  return getReminderAt(settings, now);
}

export function getSampleAutomaticReminderAt(
  settings: SampleAutomaticReminderSettings,
  now = new Date(),
) {
  if (!settings.recipients.some(isAllowedMailRecipient)) {
    return null;
  }

  return getAutomaticReminderAt(
    { ...settings, hasExternalRecipient: true },
    now,
  );
}

function getReminderAt(settings: AutomaticReminderSettings, now = new Date()) {
  return (
    parseReminderQuery("remind me", now, "en-US", "", {
      days: settings.days,
      time: settings.time,
      weekdaysOnly: settings.weekdaysOnly,
    })?.scheduledAt ?? null
  );
}

export function parseReminderQuery(
  query: string,
  now = new Date(),
  locale = "en-US",
  somedayDateLabel = "",
  defaults?: ReminderQueryDefaults,
): ParsedReminderQuery | null {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError("Reminder time must be a valid date");
  }

  const source =
    locale.toLowerCase().split("-")[0] === "fr"
      ? query.trim().replace(/^([01]?\d|2[0-3])\s+h$/i, "$1:00")
      : query.trim();
  if (!source) return null;
  if (/^someday$/i.test(source)) {
    return {
      scheduledAt: null,
      keepUntilRemoved: true,
      dateLabel: somedayDateLabel,
    };
  }

  const defaultTime = defaults ? parseDefaultTime(defaults.time) : null;
  if (
    defaults &&
    (!Number.isInteger(defaults.days) ||
      defaults.days < 1 ||
      defaults.days > 30)
  ) {
    throw new RangeError(
      "Default reminder days must be an integer from 1 to 30",
    );
  }

  const timeSource = source
    .replace(/^remind\s+me\b\s*/i, "")
    .replace(/^on\s+/i, "");
  const time =
    extractTime(source) ??
    extractFutureHour(timeSource) ??
    extractCompactTime(timeSource);
  let dateText = source
    .replace(/\b(remind\s+me|at|on|in|after|from\s+now|of)\b/gi, " ")
    .replace(time?.matched ?? /$^/, " ")
    .replace(/,|\.(?!\d)|(?<!\d)\./g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase(locale)
    .replace(/^(?:tod|toda)$/, "today")
    .replace(/^(?:tn|nig|nigh|night)$/, "tonight")
    .replace(/\b(?:tmrw|tomorow)\b/g, "tomorrow")
    .replace(/\bweds\b/g, "wed")
    .replace(/\b(\d+)\s*h\b/g, "$1 hours")
    .replace(/\b(\d+)\s*m\b/g, "$1 minutes")
    .replace(/\bhrs\b/g, "hours")
    .replace(/\bmins\b/g, "minutes")
    .replace(
      /\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty) (?=(?:day|week|fortnight|month|year|hour|minute)s?\b)/g,
      (word) => {
        const value = word.trim();
        if (value === "a" || value === "an") return "1 ";
        const words =
          "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
            " ",
          );
        return `${words.indexOf(value) + 1} `;
      },
    );
  // An ordinal day ("15th", "the 3rd") is a day of the month, not a
  // minute count. Normalise the suffix to "the N" so the minutes fallback
  // below does not capture it and the date resolver sees a day marker.
  dateText = dateText.replace(
    /\b(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/gi,
    "the $1",
  );
  if (!time && /^[1-9]\d{0,2}$/.test(dateText)) dateText += " minutes";
  const clockRelative =
    /^[1-9]\.\d\s+(?:hours?|minutes?)$/i.test(dateText) ||
    /^\d+\s+(?:hours?|minutes?)(?:\s+(?:and\s+)?\d+\s+minutes?)?$/i.test(
      dateText,
    ) ||
    /^\d+\s+(?:days?|hours?|minutes?)\s+(?:and\s+)?\d+\s+(?:days?|hours?|minutes?)$/i.test(
      dateText,
    );
  const timePeriod = resolveTimePeriod(dateText);

  const date = dateText
    ? resolveDate(
        timePeriod?.dateText ?? dateText,
        now,
        defaults?.weekdaysOnly === true,
        locale,
      )
    : defaults && !time
      ? addReminderDays(now, defaults.days, defaults.weekdaysOnly === true)
      : new Date(now);
  if (!date || !Number.isFinite(date.getTime())) return null;

  const scheduledAt = new Date(date);
  if (time) {
    scheduledAt.setHours(time.hour, time.minute, 0, 0);
  } else if (timePeriod) {
    scheduledAt.setHours(timePeriod.hour, 0, 0, 0);
  } else if (clockRelative) {
    scheduledAt.setTime(
      scheduledAt.getTime() - (scheduledAt.getTime() % 60_000),
    );
  } else if (defaultTime) {
    scheduledAt.setHours(defaultTime.hour, defaultTime.minute, 0, 0);
  } else {
    scheduledAt.setHours(8, 0, 0, 0);
  }

  if (scheduledAt.getTime() <= now.getTime()) {
    if (
      (dateText === "tonight" && !time) ||
      (time && dateText) ||
      dateText === "today" ||
      /^(?:\d{4}[/-]\d|\d{1,2}\/|(?:the\s+)?[a-z]+\s+(?:the\s+)?\d|(?:the\s+)?\d{1,2}\s+(?:of\s+)?(?:the\s+)?[a-z]+)/.test(
        dateText,
      )
    )
      return null;
    scheduledAt.setDate(scheduledAt.getDate() + 1);
  }

  return {
    scheduledAt: scheduledAt.toISOString(),
    keepUntilRemoved: false,
    dateLabel: formatReminderDateLabel(scheduledAt, locale, now),
  };
}

function resolveTimePeriod(dateText: string) {
  if (dateText === "tonight") return { dateText: "today", hour: 20 };
  const bare = dateText.match(/^(morning|afternoon|evening)$/);
  if (bare?.[1] !== undefined) {
    return {
      dateText: "today",
      hour: bare[1] === "morning" ? 8 : bare[1] === "afternoon" ? 13 : 20,
    };
  }
  const match = dateText.match(
    /^(this|today|tomorrow) (morning|afternoon|evening)$/,
  );
  if (!match) return null;
  if (match[1] === "today" && match[2] === "evening") return null;

  return {
    dateText: match[1] === "this" ? "today" : match[1],
    hour: match[2] === "morning" ? 8 : match[2] === "afternoon" ? 13 : 20,
  };
}

const MAX_REMINDER_QUERY_FORMATTER_CACHE_SIZE = 64;
const reminderQueryFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getReminderQueryFormatter(
  key: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const existing = reminderQueryFormatterCache.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (
    reminderQueryFormatterCache.size >= MAX_REMINDER_QUERY_FORMATTER_CACHE_SIZE
  ) {
    reminderQueryFormatterCache.clear();
  }
  reminderQueryFormatterCache.set(key, formatter);
  return formatter;
}

export function formatReminderDateLabel(
  date: Date,
  locale: string,
  referenceDate?: Date,
) {
  if (referenceDate && calendarDayDistance(referenceDate, date) >= 7) {
    return getReminderQueryFormatter(`far\u0000${locale}`, locale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
      .format(date)
      .toLocaleUpperCase(locale);
  }

  if (referenceDate && calendarDayDistance(referenceDate, date) === 0) {
    return getReminderQueryFormatter(`today\u0000${locale}`, locale, {
      hour: "numeric",
      minute: "2-digit",
    })
      .format(date)
      .toLocaleUpperCase(locale);
  }

  const formatter = getReminderQueryFormatter(`week\u0000${locale}`, locale, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const weekdayIndex = parts.findIndex((part) => part.type === "weekday");

  if (locale.toLowerCase() === "en-us" && weekdayIndex !== -1) {
    const weekday = parts[weekdayIndex]?.value;
    const time = parts
      .slice(weekdayIndex + 1)
      .map((part) => part.value)
      .join("")
      .trim()
      .replace(/[\u00a0\u202f]/g, " ");

    if (weekday && time) {
      return `${weekday}, ${time}`.toLocaleUpperCase(locale);
    }
  }

  return formatter.format(date).toLocaleUpperCase(locale);
}

function calendarDayDistance(from: Date, to: Date) {
  const fromDay = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toDay = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toDay - fromDay) / 86_400_000);
}

export function applyReminderTime(date: Date, value: string) {
  const result = new Date(date);
  const { hour, minute } = parseDefaultTime(value);
  result.setHours(hour, minute, 0, 0);
  return result;
}

function parseDefaultTime(value: string) {
  const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) {
    throw new RangeError("Default reminder time must use HH:mm format");
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

function extractTime(source: string) {
  const midnight = source.match(/\b(?:12\s+)?midnight\b/i);
  if (midnight) return { matched: midnight[0], hour: 23, minute: 59 };
  const noon = source.match(/\b(?:12\s+)?noon\b/i);
  if (noon) return { matched: noon[0], hour: 12, minute: 0 };
  const namedTime = source.match(/\b(dawn|midday|teatime|dusk)\b/i);
  if (namedTime?.[1] !== undefined) {
    const hours: Record<string, number> = {
      dawn: 6,
      midday: 12,
      teatime: 15,
      dusk: 21,
    };
    return {
      matched: namedTime[0],
      hour: hours[namedTime[1].toLowerCase()]!,
      minute: 0,
    };
  }
  const breakfast = source.match(/\bbreakfast\b/i);
  if (breakfast) return { matched: breakfast[0], hour: 8, minute: 0 };
  const lunch = source.match(/\blunch\b/i);
  if (lunch) return { matched: lunch[0], hour: 12, minute: 0 };
  const dinner = source.match(/\bdinner\b/i);
  if (dinner) return { matched: dinner[0], hour: 19, minute: 0 };
  const twelveHour = source.match(
    /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)\b/i,
  );
  if (twelveHour?.[3] !== undefined) {
    const suffix = twelveHour[3].toLowerCase().replace(/\./g, "");
    const hour = (Number(twelveHour[1]) % 12) + (suffix === "pm" ? 12 : 0);
    return {
      matched: twelveHour[0],
      hour,
      minute: Number(twelveHour[2] ?? 0),
    };
  }

  const twentyFourHour = source.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!twentyFourHour) return null;
  return {
    matched: twentyFourHour[0],
    hour: Number(twentyFourHour[1]),
    minute: Number(twentyFourHour[2]),
  };
}

function extractFutureHour(source: string) {
  const match = source.match(
    /^(?:(?:tomorrow|(?:(?:next|this)\s+)?(?:sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?))\s+)?at\s+(1\d|2[0-3]|[1-9])$/i,
  );
  if (!match?.[1]) return null;
  const hour = Number(match[1]);
  return { matched: match[1], hour: hour <= 7 ? hour + 12 : hour, minute: 0 };
}

function extractCompactTime(source: string) {
  const match = source.match(
    /^(?:(?:(?:tomorrow|(?:(?:next|this)\s+)?(?:sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?))\s+)?(?:at\s+)?)?(\d{3,4})$/i,
  );
  if (!match) return null;
  const digits = match[1];
  if (digits === undefined) return null;
  const hour = Number(digits.slice(0, -2));
  const minute = Number(digits.slice(-2));
  if ((hour === 0 || hour === 24) && minute === 0)
    return { matched: digits, hour: 23, minute: 59 };
  if (hour > 23 || minute > 59) return null;
  return {
    matched: digits,
    hour: hour > 0 && hour <= 7 ? hour + 12 : hour,
    minute,
  };
}

function resolveDate(
  dateText: string,
  now: Date,
  weekdaysOnly = false,
  locale = "en-US",
): Date | null {
  if (dateText === "today") return new Date(now);
  if (dateText === "tomorrow") return addDays(now, 1);
  if (dateText === "next week") return nextWeekday(now, 1);
  if (dateText === "next month")
    return new Date(now.getFullYear(), now.getMonth() + 1, 1);
  if (dateText === "next year") return new Date(now.getFullYear() + 1, 0, 1);
  const fractionalClock = dateText.match(/^([1-9]\.\d)\s+(hours?|minutes?)$/);
  if (fractionalClock?.[2] !== undefined) {
    const minutes =
      Number(fractionalClock[1]) *
      (fractionalClock[2].startsWith("hour") ? 60 : 1);
    return addMinutes(now, Math.trunc(minutes));
  }
  const calendarInterval = dateText.match(
    /^(\d+)\s+(years?|months?|weeks?|days?)\s+(?:and\s+)?(\d+)\s+(years?|months?|weeks?|days?)$/,
  );
  if (
    calendarInterval?.[2] !== undefined &&
    calendarInterval[4] !== undefined
  ) {
    const units = [
      calendarInterval[2].replace(/s$/, ""),
      calendarInterval[4].replace(/s$/, ""),
    ];
    if (
      units[0] !== units[1] &&
      units.some((unit) => unit === "year" || unit === "month")
    ) {
      const values = [Number(calendarInterval[1]), Number(calendarInterval[3])];
      const amount = (unit: string) => values[units.indexOf(unit)] ?? 0;
      const result = new Date(now);
      const day = result.getDate();
      result.setDate(1);
      result.setMonth(
        result.getMonth() + amount("year") * 12 + amount("month"),
      );
      result.setDate(
        Math.min(
          day,
          new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate(),
        ),
      );
      result.setDate(result.getDate() + amount("week") * 7);
      return weekdaysOnly
        ? addReminderDays(result, amount("day"), true)
        : addDays(result, amount("day"));
    }
  }
  const dayClock = dateText.match(
    /^(\d+)\s+(days?|hours?|minutes?)\s+(?:and\s+)?(\d+)\s+(days?|hours?|minutes?)$/,
  );
  if (dayClock?.[2] !== undefined && dayClock[4] !== undefined) {
    const firstUnit = dayClock[2];
    const secondUnit = dayClock[4];
    if (firstUnit.startsWith("day") !== secondUnit.startsWith("day")) {
      const dayFirst = firstUnit.startsWith("day");
      const days = Number(dayClock[dayFirst ? 1 : 3]);
      const clock = Number(dayClock[dayFirst ? 3 : 1]);
      const clockUnit = dayFirst ? secondUnit : firstUnit;
      const afterDays = weekdaysOnly
        ? addReminderDays(now, days, true)
        : addDays(now, days);
      return addMinutes(
        afterDays,
        clock * (clockUnit.startsWith("hour") ? 60 : 1),
      );
    }
  }
  const weekDays = dateText.match(
    /^(\d+)\s+(weeks?|days?)\s+(?:and\s+)?(\d+)\s+(weeks?|days?)$/,
  );
  if (weekDays?.[2] !== undefined && weekDays[4] !== undefined) {
    const firstUnit = weekDays[2];
    const secondUnit = weekDays[4];
    if (firstUnit.startsWith("week") !== secondUnit.startsWith("week")) {
      const weeks = Number(weekDays[firstUnit.startsWith("week") ? 1 : 3]);
      const days = Number(weekDays[firstUnit.startsWith("day") ? 1 : 3]);
      const afterWeeks = addDays(now, weeks * 7);
      return weekdaysOnly
        ? addReminderDays(afterWeeks, days, true)
        : addDays(afterWeeks, days);
    }
  }
  const clockInterval = dateText.match(
    /^(\d+)\s+hours?\s+(?:and\s+)?(\d+)\s+minutes?$/,
  );
  if (clockInterval) {
    return addMinutes(
      now,
      Number(clockInterval[1]) * 60 + Number(clockInterval[2]),
    );
  }
  if (
    dateText === "this weekend" ||
    dateText === "next weekend" ||
    dateText === "weekend"
  ) {
    return nextWeekday(now, 6);
  }

  const relative = dateText.match(
    /^(?:in\s+)?(\d+)\s+(day|week|fortnight|month|year|hour|minute)s?$/,
  );
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2];
    let result = new Date(now);
    if (unit === "day") {
      result = weekdaysOnly
        ? addReminderDays(now, amount, true)
        : addDays(now, amount);
    } else if (unit === "week" || unit === "fortnight") {
      result.setDate(result.getDate() + amount * (unit === "week" ? 7 : 14));
    } else if (unit === "month" || unit === "year") {
      const day = result.getDate();
      result.setDate(1);
      result.setMonth(result.getMonth() + amount * (unit === "year" ? 12 : 1));
      const lastDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0,
      ).getDate();
      result.setDate(Math.min(day, lastDay));
    } else if (unit === "hour") {
      result = addMinutes(now, amount * 60);
    } else {
      result = addMinutes(now, amount);
    }
    return result;
  }

  const weekdays = [
    ["sun", "sunday"],
    ["mon", "monday"],
    ["tue", "tuesday"],
    ["wed", "wednesday"],
    ["thu", "thursday"],
    ["fri", "friday"],
    ["sat", "saturday"],
  ];
  const weekdayIndex = weekdays.findIndex(([shortName, fullName]) =>
    new RegExp(
      `^(?:(?:next|this)\\s+)?(?:${shortName}|${fullName})$`,
      "i",
    ).test(dateText),
  );
  if (weekdayIndex !== -1) {
    const next = nextWeekday(now, weekdayIndex);
    const currentDay = now.getDay() || 7;
    const targetDay = weekdayIndex || 7;
    if (
      dateText.startsWith("next ") &&
      (targetDay > currentDay ||
        (currentDay === 7 && targetDay < 6) ||
        (currentDay !== 7 && currentDay - targetDay > 3))
    ) {
      next.setDate(next.getDate() + 7);
    }
    return next;
  }

  const yearFirst = dateText.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (yearFirst) {
    const year = Number(yearFirst[1]);
    const month = Number(yearFirst[2]) - 1;
    const day = Number(yearFirst[3]);
    const result = makeDate(year, month, day);
    if (!result) return null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (result.getTime() < today.getTime()) return null;
    return result;
  }

  const bareOrdinal = dateText.match(/^(?:the\s+)?(\d{1,2})$/);
  if (bareOrdinal?.[1] !== undefined) {
    const day = Number(bareOrdinal[1]);
    if (day >= 1 && day <= 31) {
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const thisMonth = makeDate(now.getFullYear(), now.getMonth(), day);
      if (thisMonth && thisMonth.getTime() >= today.getTime()) {
        return thisMonth;
      }
      const nextMonthIndex = now.getMonth() + 1;
      const nextMonth = makeDate(
        now.getFullYear() + Math.floor(nextMonthIndex / 12),
        nextMonthIndex % 12,
        day,
      );
      if (nextMonth) return nextMonth;
    }
    return null;
  }

  const numericDate = dateText.match(
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/,
  );
  if (numericDate && locale.toLowerCase() === "en-us") {
    const month = Number(numericDate[1]) - 1;
    const day = Number(numericDate[2]);
    const shortYear = numericDate[3]?.length === 2;
    let year = shortYear
      ? Math.floor(now.getFullYear() / 100) * 100 + Number(numericDate[3])
      : Number(numericDate[3] ?? now.getFullYear());
    if (shortYear && year < now.getFullYear()) year += 100;
    if (shortYear && (year < now.getFullYear() || year > now.getFullYear() + 2))
      return null;
    let result = makeDate(year, month, day);
    if (!result) return null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (numericDate[3] && result.getTime() < today.getTime()) return null;
    if (!numericDate[3] && result.getTime() < today.getTime()) {
      result = makeDate(year + 1, month, day);
    }
    return result;
  }

  const isoDate = dateText.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoDate) {
    return makeDate(
      Number(isoDate[1]),
      Number(isoDate[2]) - 1,
      Number(isoDate[3]),
    );
  }

  const monthNames = [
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
  const monthFirst = dateText.match(
    /^(?:the\s+)?([a-z]+)\s+(?:the\s+)?(\d{1,2})(?:\s+(\d{4}))?$/,
  );
  const dayFirst = dateText.match(
    /^(?:the\s+)?(\d{1,2})\s+(?:of\s+)?(?:the\s+)?([a-z]+)(?:\s+(\d{4}))?$/,
  );
  const monthToken = monthFirst?.[1] ?? dayFirst?.[2];
  const dayToken = monthFirst?.[2] ?? dayFirst?.[1];
  const yearToken = monthFirst?.[3] ?? dayFirst?.[3];
  if (monthToken === undefined || dayToken === undefined) return null;
  const monthIndex = monthNames.findIndex((month) =>
    month.startsWith(monthToken),
  );
  if (monthIndex === -1) return null;

  let year = Number(yearToken ?? now.getFullYear());
  let result = makeDate(year, monthIndex, Number(dayToken));
  if (!result) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (yearToken && result.getTime() < today.getTime()) return null;
  if (!yearToken && result.getTime() < today.getTime()) {
    year += 1;
    result = makeDate(year, monthIndex, Number(dayToken));
  }
  return result;
}

function makeDate(year: number, month: number, day: number) {
  const result = new Date(year, month, day);
  if (
    result.getFullYear() !== year ||
    result.getMonth() !== month ||
    result.getDate() !== day
  ) {
    return null;
  }
  return result;
}

function addMinutes(date: Date, amount: number) {
  return new Date(date.getTime() + amount * 60_000);
}

function addDays(date: Date, amount: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function addReminderDays(date: Date, amount: number, weekdaysOnly: boolean) {
  if (!weekdaysOnly) return addDays(date, amount);

  const result = new Date(date);
  let remaining = amount;
  while (remaining > 0 && (result.getDay() === 0 || result.getDay() === 6)) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0 && result.getDay() !== 6) remaining -= 1;
  }
  const weeks = Math.floor(remaining / 5);
  result.setDate(result.getDate() + weeks * 7);
  if (!Number.isFinite(result.getTime())) return result;
  remaining %= 5;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0 && result.getDay() !== 6) remaining -= 1;
  }
  return result;
}

function nextWeekday(date: Date, weekday: number) {
  const result = new Date(date);
  const daysUntil = (weekday - result.getDay() + 7) % 7 || 7;
  result.setDate(result.getDate() + daysUntil);
  return result;
}
