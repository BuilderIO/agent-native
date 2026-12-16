import { writeClientAppState } from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/use-session";
import { useEffect } from "react";

import { CALENDAR_SELECTION_APP_STATE_KEY } from "../../../shared/calendar-selection";
import { TAB_ID } from "../../lib/tab-id";

export function useCalendarSelectionSync(
  selection: { eventId: string; occurrenceIndex: number } | null,
) {
  const sessionReady = useSession().status === "authenticated";
  const eventId = selection?.eventId ?? null;
  const occurrenceIndex = selection?.occurrenceIndex ?? 0;
  useEffect(() => {
    if (!sessionReady) return;
    void writeClientAppState(
      `${CALENDAR_SELECTION_APP_STATE_KEY}:${TAB_ID}`,
      eventId ? { eventId, occurrenceIndex } : null,
      { requestSource: TAB_ID },
    ).catch((error) => {
      console.error("Failed to sync Calendar selection state.", error);
    });
  }, [eventId, occurrenceIndex, sessionReady]);
}
