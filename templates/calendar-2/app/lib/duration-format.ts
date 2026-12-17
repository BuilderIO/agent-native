
export type DurationTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface DurationFormatOptions {
  /** Use the short hour unit ("2 h") instead of the long one ("2 hours"). */
  short?: boolean;
  /** Separate value and unit with a hair space, as the event card and time combo do. */
  typographic?: boolean;
}

const HAIR_SPACE = "\u200A";
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

function spaceFor(options: DurationFormatOptions): string {
  return options.typographic ? HAIR_SPACE : " ";
}

/**
 * Duration under one day. Whole hours use the long (or short) hour label;
 * otherwise hours+minutes; a sub-hour duration is minutes only.
 */
export function formatDurationUnderDay(
  durationMinutes: number,
  t: DurationTranslate,
  options: DurationFormatOptions = {},
): string {
  const hours = Math.floor(durationMinutes / MINUTES_PER_HOUR);
  const minutes = durationMinutes % MINUTES_PER_HOUR;
  const space = spaceFor(options);

  if (hours <= 0) {
    return t("calendarStudio.duration.countMinutes", { count: minutes, space });
  }
  if (minutes <= 0) {
    return options.short
      ? t("calendarStudio.duration.countHoursShort", { count: hours, space })
      : t("calendarStudio.duration.countHours", { count: hours, space });
  }
  return t("calendarStudio.duration.countHoursAndMinutes", {
    countHours: hours,
    countMinutes: minutes,
    space,
  });
}

/**
 * Duration of one day or more. Below a day it delegates to
 * {@link formatDurationUnderDay}. When minutes remain it always uses the
 * days+hours+minutes label, even if the hour part is zero.
 */
export function formatDuration(
  durationMinutes: number,
  t: DurationTranslate,
  options: DurationFormatOptions = {},
): string {
  const days = Math.floor(durationMinutes / MINUTES_PER_DAY);
  if (days <= 0) {
    return formatDurationUnderDay(durationMinutes, t, options);
  }

  const hours = Math.floor(
    (durationMinutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR,
  );
  const minutes = durationMinutes % MINUTES_PER_HOUR;
  const space = spaceFor(options);
  const daysString = t("calendarStudio.duration.countDays", {
    count: days,
    space,
  });

  if (hours <= 0 && minutes <= 0) {
    return daysString;
  }
  if (minutes <= 0) {
    return t("calendarStudio.duration.countDaysAndHours", {
      numDaysString: daysString,
      countHours: hours,
      space,
    });
  }
  return t("calendarStudio.duration.countDaysHoursAndMinutes", {
    numDaysString: daysString,
    countHours: hours,
    countMinutes: minutes,
    space,
  });
}
