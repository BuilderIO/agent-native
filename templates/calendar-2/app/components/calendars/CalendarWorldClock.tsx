import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useId, useState } from "react";

import { zoneCityLabel } from "@/components/calendar-time-zones";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

const MINUTE_MS = 60_000;

export function CalendarWorldClock({
  zones,
  format24HourTime,
}: {
  zones: readonly string[];
  format24HourTime: boolean;
}) {
  const t = useT();
  const titleId = useId();
  const [now, setNow] = useState(() => new Date());
  const locale = calendarPreferredLocale();
  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, MINUTE_MS - (Date.now() % MINUTE_MS));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section aria-labelledby={titleId} className="grid gap-2 px-3 py-3">
      <h2 id={titleId} className="text-xs font-semibold">
        {t("calendarStudio.settings.worldClock")}
      </h2>
      <ul className="grid gap-1.5">
        {zones.map((zone) => (
          <li
            key={zone}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <span title={zone} className="truncate">
              {zoneCityLabel(zone)}
            </span>
            <time
              dateTime={now.toISOString()}
              className="shrink-0 tabular-nums"
            >
              {cachedDateTimeFormat(locale, {
                timeZone: zone,
                hour: "numeric",
                minute: "2-digit",
                hour12: !format24HourTime,
              }).format(now)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
