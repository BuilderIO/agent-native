import { useSyncExternalStore } from "react";

import type { CalendarEditorSnapshot } from "@/components/calendars/calendar-editor-snapshot";
import { useCalendarAgentNavigation } from "@/components/calendars/useCalendarAgentNavigation";

const emptyOpenEditor = () => null;

export function CalendarAgentNavigation({
  snapshot,
  editorOpen,
  ...props
}: Omit<Parameters<typeof useCalendarAgentNavigation>[0], "openEditor"> & {
  snapshot: CalendarEditorSnapshot;
  editorOpen: boolean;
}) {
  const values = useSyncExternalStore(
    snapshot.subscribe,
    snapshot.getOpenValues,
    emptyOpenEditor,
  );
  useCalendarAgentNavigation({
    ...props,
    openEditor: editorOpen ? values : null,
  });
  return null;
}
