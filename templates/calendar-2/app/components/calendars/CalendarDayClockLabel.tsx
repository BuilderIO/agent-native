import type { CalendarHourCycle } from "@shared/calendar-view-settings";

import { cachedDateTimeFormat } from "../../lib/cached-intl";
import { calendarPreferredLocale } from "../../lib/calendar-dates";

export function CalendarDayClockLabel({
  date,
  timeZone,
  hourCycle,
}: {
  date: Date;
  timeZone: string;
  hourCycle?: CalendarHourCycle | undefined;
}) {
  const locale = calendarPreferredLocale();
  const options: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    ...(hourCycle ? { hourCycle } : {}),
  };
  const probe = cachedDateTimeFormat(locale, options);
  const formatter =
    probe.resolvedOptions().hour12 === false
      ? cachedDateTimeFormat(locale, { ...options, hour: "2-digit" })
      : probe;
  const parts = formatter.formatToParts(date);

  return (
    <span className="calendar-current-time-label-text">
      {parts.map((part, index) => {
        const previous = parts[index - 1];
        const next = parts[index + 1];
        if (part.type === "literal" && previous?.type === "hour") return null;
        if (
          part.type === "literal" &&
          next?.type === "dayPeriod" &&
          !part.value.trim()
        )
          return null;
        const value =
          part.type === "hour" && next?.type === "literal"
            ? part.value + next.value
            : part.type === "dayPeriod" &&
                previous?.type === "literal" &&
                !previous.value.trim()
              ? "\u2009" + part.value
              : part.value;
        return (
          <span key={index} data-clock-part={part.type}>
            {value}
          </span>
        );
      })}
    </span>
  );
}
