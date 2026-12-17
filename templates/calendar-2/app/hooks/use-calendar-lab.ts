import {
  subscribeCalendarLabs,
  type CalendarLabId,
} from "@shared/calendar-labs";
import { useSyncExternalStore } from "react";

import { calendarLabs } from "@/lib/calendar-labs";

/** Whether a calendar lab is on; re-renders the caller when it changes. */
export function useCalendarLab(id: CalendarLabId): boolean {
  return useSyncExternalStore(
    subscribeCalendarLabs,
    () => calendarLabs[id],
    () => calendarLabs[id],
  );
}
