import {
  getCalendarEventEditor,
  type CalendarEventEditorField,
} from "../calendar-event-editor-bridge";

/**
 * Palette rows offered only while the calendar event editor is open. The
 * editor has no guests or calendar-account field, so those rows are absent.
 */
export const CALENDAR_EVENT_COMMAND_INPUTS = [
  {
    id: "calendar-event.edit-title",
    label: "Edit Title",
    aliases: ["Edit Name"],
    shortcutHints: [],
  },
  {
    id: "calendar-event.edit-when",
    label: "Edit Date & Time",
    aliases: ["Edit Date", "Edit Time", "Edit When"],
    shortcutHints: [],
  },
  {
    id: "calendar-event.edit-location",
    label: "Edit Location",
    aliases: ["Edit Place", "Edit Where"],
    shortcutHints: [],
  },
  {
    id: "calendar-event.edit-description",
    label: "Edit Description",
    aliases: ["Edit About", "Edit Agenda"],
    shortcutHints: [],
  },
  {
    id: "calendar-event.save",
    label: "Save Event",
    aliases: ["Create Event"],
    shortcutHints: ["⌘↵"],
  },
] as const;

const FIELD_BY_ID: Record<string, CalendarEventEditorField> = {
  "calendar-event.edit-title": "title",
  "calendar-event.edit-when": "when",
  "calendar-event.edit-location": "location",
  "calendar-event.edit-description": "description",
};

/** Palette actions for the rows above; each reads the open editor on use. */
export function calendarEventPaletteActions(
  run: (action: () => void) => () => void,
): Record<string, () => void> {
  const actions: Record<string, () => void> = {};
  for (const [id, field] of Object.entries(FIELD_BY_ID))
    actions[id] = run(() => getCalendarEventEditor()?.focusField(field));
  actions["calendar-event.save"] = run(() => getCalendarEventEditor()?.save());
  return actions;
}
