import {
  callAction,
  readClientAppState,
  useChangeVersion,
} from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useState } from "react";

import {
  CALENDAR_VISIBILITY_APP_STATE_KEY,
  sanitizeCalendarVisibility,
} from "../../../shared/calendar-visibility";

const APP_STATE_CHANGE_SOURCE = `app-state:${CALENDAR_VISIBILITY_APP_STATE_KEY}`;

export function useCalendarVisibility() {
  const [hiddenCalendarIds, setHiddenCalendarIds] = useState<
    ReadonlySet<string>
  >(new Set());
  const changeVersion = useChangeVersion(APP_STATE_CHANGE_SOURCE);

  const refresh = useCallback(async () => {
    try {
      const value = await readClientAppState(CALENDAR_VISIBILITY_APP_STATE_KEY);
      setHiddenCalendarIds(
        new Set(sanitizeCalendarVisibility(value).hiddenCalendarIds),
      );
    } catch (error) {
      console.error("Failed to read calendar visibility.", error);
    }
  }, []);

  useEffect(() => {
    let active = true;
    readClientAppState(CALENDAR_VISIBILITY_APP_STATE_KEY)
      .then((value) => {
        if (!active) return;
        setHiddenCalendarIds(
          new Set(sanitizeCalendarVisibility(value).hiddenCalendarIds),
        );
      })
      .catch((error) => {
        console.error("Failed to read calendar visibility.", error);
      });
    return () => {
      active = false;
    };
  }, [changeVersion]);

  const toggleCalendarVisibility = useCallback(
    (calendarId: string) => {
      setHiddenCalendarIds((previous) => {
        const next = new Set(previous);
        if (next.has(calendarId)) next.delete(calendarId);
        else next.add(calendarId);
        return next;
      });
      callAction<{ hiddenCalendarIds: string[] }>("set-calendar-visibility", {
        calendarId,
      })
        .then((result) => {
          setHiddenCalendarIds(new Set(result.hiddenCalendarIds));
        })
        .catch((error) => {
          console.error("Failed to sync calendar visibility.", error);
          void refresh();
        });
    },
    [refresh],
  );

  return { hiddenCalendarIds, toggleCalendarVisibility };
}
