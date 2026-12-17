import type { OpenEditorState } from "@shared/calendar-open-editor";
import { createContext, useContext, useSyncExternalStore } from "react";

import type { EditTarget } from "@/components/calendar-event-helpers";
import { CREATE_PLACEHOLDER_EVENT_ID } from "@/lib/create-placeholder-event";

export function createCalendarEditorSnapshot() {
  const listeners = new Set<() => void>();
  let draftTitle: { target: EditTarget; title: string } | undefined;
  let openValues: OpenEditorState | null = null;
  const notify = () => listeners.forEach((listener) => listener());

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getDraftTitle: (target: EditTarget) =>
      draftTitle?.target === target ? draftTitle.title : undefined,
    setDraftTitle(target: EditTarget, title: string) {
      if (draftTitle?.target === target && draftTitle.title === title) return;
      draftTitle = { target, title };
      notify();
    },
    getOpenValues: () => openValues,
    setOpenValues(values: OpenEditorState | null) {
      if (JSON.stringify(openValues) === JSON.stringify(values)) return;
      openValues = values;
      notify();
    },
  };
}

export type CalendarEditorSnapshot = ReturnType<
  typeof createCalendarEditorSnapshot
>;

export const CalendarDraftTitleContext = createContext<{
  snapshot: CalendarEditorSnapshot;
  target: EditTarget;
} | null>(null);

const emptySubscribe = () => () => {};
const emptyDraftTitle = () => undefined;

export function useCalendarDraftTitle(eventId: string) {
  const draft = useContext(CalendarDraftTitleContext);
  const source = eventId === CREATE_PLACEHOLDER_EVENT_ID ? draft : null;
  return useSyncExternalStore(
    source?.snapshot.subscribe ?? emptySubscribe,
    source
      ? () => source.snapshot.getDraftTitle(source.target)
      : emptyDraftTitle,
    emptyDraftTitle,
  );
}
