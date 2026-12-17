import { useEffect, useState } from "react";

import { upcomingMeetingRange } from "./upcoming-meeting";

function localDay(now: Date) {
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
}

let dailyWindow:
  | { day: string; range: ReturnType<typeof upcomingMeetingRange> }
  | undefined;

function currentDayWindow(now: Date) {
  const day = localDay(now);
  if (dailyWindow?.day !== day) {
    dailyWindow = { day, range: upcomingMeetingRange(now) };
  }
  return dailyWindow;
}

export function useUpcomingMeetingClock() {
  const [clock, setClock] = useState(() => {
    const now = new Date();
    return { now, ...currentDayWindow(now) };
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const now = new Date();
      setClock({ now, ...currentDayWindow(now) });
      clearTimeout(timer);
      timer = setTimeout(refresh, 60_000 - (now.getTime() % 60_000));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    timer = setTimeout(refresh, 60_000 - (Date.now() % 60_000));
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", refresh);
    };
  }, []);

  return clock;
}
