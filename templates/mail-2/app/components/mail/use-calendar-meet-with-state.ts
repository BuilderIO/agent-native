import {
  callAction,
  readClientAppState,
  useChangeVersion,
} from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  CALENDAR_MEET_WITH_APP_STATE_KEY,
  EMPTY_CALENDAR_MEET_WITH_SNAPSHOT,
  sanitizeCalendarMeetWithSnapshot,
  type CalendarMeetWithAttendee,
  type CalendarMeetWithSnapshot,
} from "../../../shared/calendar-meet-with";

export type CalendarMeetWithHydration = "loading" | "ready" | "error";

const APP_STATE_CHANGE_SOURCE = `app-state:${CALENDAR_MEET_WITH_APP_STATE_KEY}`;

type PendingFieldEdits = { attendees: boolean; findTime: boolean };

const NO_PENDING_EDITS: PendingFieldEdits = {
  attendees: false,
  findTime: false,
};

function mergeSnapshots(
  local: CalendarMeetWithSnapshot,
  server: CalendarMeetWithSnapshot,
  edits: PendingFieldEdits,
): CalendarMeetWithSnapshot {
  return {
    attendees: edits.attendees ? local.attendees : server.attendees,
    findTime: edits.findTime ? local.findTime : server.findTime,
  };
}

/**
 * Owns the Calendar "Meet With" snapshot for the workspace and mirrors it to the shared
 * application-state surface, so the panel and the agent read and write the same
 * `calendar-meet-with` value. The state paths are `calendar/meetWith/attendees` and
 * `calendar/meetWith/findTime/meetingDuration`; Find Time opens it, Cancel clears it, and
 * adds/removes update the attendee list. Reads subscribe to the shared-state change version, so an
 * agent (or another tab) write repaints the panel without a remount. Writes go through the
 * `update-calendar-meet-with` action, which reads the current server snapshot and applies only the
 * field the panel changed, so a UI edit cannot overwrite a concurrent agent write to the other
 * field.
 */
export function useCalendarMeetWithState() {
  const [snapshot, setSnapshot] = useState<CalendarMeetWithSnapshot>(
    EMPTY_CALENDAR_MEET_WITH_SNAPSHOT,
  );
  const [hydration, setHydration] =
    useState<CalendarMeetWithHydration>("loading");
  const [syncError, setSyncError] = useState(false);
  const [focusInputSignal, setFocusInputSignal] = useState(0);
  const pendingEdits = useRef<PendingFieldEdits>(NO_PENDING_EDITS);
  const updateQueue = useRef<Promise<boolean>>(Promise.resolve(true));
  const changeVersion = useChangeVersion(APP_STATE_CHANGE_SOURCE);

  useEffect(() => {
    let active = true;
    readClientAppState<CalendarMeetWithSnapshot>(
      CALENDAR_MEET_WITH_APP_STATE_KEY,
    )
      .then((value) => {
        if (!active) return;
        const server =
          value === null
            ? EMPTY_CALENDAR_MEET_WITH_SNAPSHOT
            : sanitizeCalendarMeetWithSnapshot(value);
        const edits = pendingEdits.current;
        pendingEdits.current = NO_PENDING_EDITS;
        setSnapshot((local) => mergeSnapshots(local, server, edits));
        setHydration("ready");
        setSyncError(false);
      })
      .catch((error) => {
        if (!active) return;
        // A failed read is not an empty value: keep every local edit and never
        // persist a blank snapshot over saved state.
        setHydration("error");
        console.error("Failed to read Calendar Meet With state.", error);
      });
    return () => {
      active = false;
    };
  }, [changeVersion]);

  const runUpdate = useCallback(
    (partial: {
      attendees?: readonly CalendarMeetWithAttendee[];
      findTime?: { meetingDuration: number } | null;
    }) => {
      const update = updateQueue.current.then(async () => {
        try {
          const result = await callAction<CalendarMeetWithSnapshot>(
            "update-calendar-meet-with",
            partial,
          );
          const server = sanitizeCalendarMeetWithSnapshot(result);
          setSnapshot((current) => ({
            attendees:
              partial.attendees === undefined
                ? current.attendees
                : server.attendees,
            findTime:
              partial.findTime === undefined
                ? current.findTime
                : server.findTime,
          }));
          setSyncError(false);
          return true;
        } catch (error) {
          console.error("Failed to sync Calendar Meet With state.", error);
          setSyncError(true);
          try {
            const value = await readClientAppState<CalendarMeetWithSnapshot>(
              CALENDAR_MEET_WITH_APP_STATE_KEY,
            );
            if (value !== null) {
              setSnapshot(sanitizeCalendarMeetWithSnapshot(value));
            }
          } catch (readError) {
            console.error(
              "Failed to refresh Calendar Meet With state after update failure.",
              readError,
            );
          }
          return false;
        }
      });
      updateQueue.current = update;
      return update;
    },
    [],
  );

  const setAttendees = useCallback(
    (next: readonly CalendarMeetWithAttendee[]) => {
      if (hydration !== "ready") {
        pendingEdits.current = {
          attendees: true,
          findTime: pendingEdits.current.findTime || next.length === 0,
        };
      }
      setSnapshot((previous) => ({
        attendees: [...next],
        // Find time is cleared once the last attendee leaves.
        findTime: next.length === 0 ? null : previous.findTime,
      }));
      void runUpdate({ attendees: [...next] });
    },
    [hydration, runUpdate],
  );

  const setFindTime = useCallback(
    (duration: number | null) => {
      if (hydration !== "ready") {
        pendingEdits.current = { ...pendingEdits.current, findTime: true };
      }
      setSnapshot((previous) => ({
        ...previous,
        findTime: duration === null ? null : { meetingDuration: duration },
      }));
      void runUpdate({
        findTime: duration === null ? null : { meetingDuration: duration },
      });
    },
    [hydration, runUpdate],
  );

  const requestInputFocus = useCallback(() => {
    setFocusInputSignal((signal) => signal + 1);
  }, []);

  return {
    attendees: snapshot.attendees,
    findTimeDuration: snapshot.findTime?.meetingDuration ?? null,
    hydration,
    syncError,
    focusInputSignal,
    setAttendees,
    setFindTime,
    requestInputFocus,
  };
}
