import { useSyncExternalStore } from "react";

export type CalendarEventEditorField =
  | "title"
  | "when"
  | "location"
  | "description";

export type CalendarEventEditorMode = "create" | "edit";

/** What the open event editor lets the command palette drive. */
export type CalendarEventEditorHandle = {
  mode: CalendarEventEditorMode;
  focusField: (field: CalendarEventEditorField) => void;
  save: () => void;
};

let current: CalendarEventEditorHandle | null = null;
const listeners = new Set<() => void>();

/** The open editor registers itself; the returned function unregisters it. */
export function registerCalendarEventEditor(handle: CalendarEventEditorHandle) {
  current = handle;
  for (const listener of listeners) listener();
  return () => {
    if (current !== handle) return;
    current = null;
    for (const listener of listeners) listener();
  };
}

export function getCalendarEventEditor() {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The open editor's mode, or null while no event editor is open. */
export function useCalendarEventEditorMode(): CalendarEventEditorMode | null {
  return useSyncExternalStore(
    subscribe,
    () => current?.mode ?? null,
    () => null,
  );
}
