import {
  isLabStateEnabled,
  useLabStates,
} from "@agent-native/core/client/labs";
import {
  CALENDAR_LAB_DEFINITIONS,
  CALENDAR_LAB_IDS,
  setCalendarLabStates,
} from "@shared/calendar-labs";
import { useEffect } from "react";

/** Mounted once at the root: copies the user's lab states into the store. */
export function CalendarLabsSync() {
  const states = useLabStates();
  useEffect(() => {
    setCalendarLabStates(
      Object.fromEntries(
        CALENDAR_LAB_IDS.map((id) => [
          id,
          states[CALENDAR_LAB_DEFINITIONS[id].key] === undefined
            ? CALENDAR_LAB_DEFINITIONS[id].defaultEnabled === true
            : isLabStateEnabled(states, CALENDAR_LAB_DEFINITIONS[id].key),
        ]),
      ),
    );
  }, [states]);
  return null;
}
