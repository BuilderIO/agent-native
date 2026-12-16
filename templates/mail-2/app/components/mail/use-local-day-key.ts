import { useEffect, useState } from "react";

import { zoneDateParts } from "./inbox-date-groups";

export function localDayKey(now: Date = new Date(), timeZone?: string): string {
  const { year, month, day } = zoneDateParts(now, timeZone);
  return `${year}-${month - 1}-${day}`;
}

function nextDayChangeDelay(now: Date, timeZone?: string): number {
  const nowMs = now.getTime();
  const dayKey = localDayKey(now, timeZone);
  let low = nowMs;
  let high = nowMs + 36 * 60 * 60 * 1000;
  while (localDayKey(new Date(high), timeZone) === dayKey) {
    high += 12 * 60 * 60 * 1000;
  }
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (localDayKey(new Date(middle), timeZone) === dayKey) low = middle;
    else high = middle;
  }
  return Math.max(1_000, high - nowMs + 1_000);
}

export function useLocalDayKey(timeZone?: string): string {
  const [dayKey, setDayKey] = useState(() => localDayKey(new Date(), timeZone));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => setDayKey(localDayKey(new Date(), timeZone));
    const schedule = () => {
      const now = new Date();
      timer = setTimeout(
        () => {
          refresh();
          schedule();
        },
        nextDayChangeDelay(now, timeZone),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refresh();
    schedule();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [timeZone]);
  return dayKey;
}
