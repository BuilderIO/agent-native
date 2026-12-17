/**
 * The event colour rows a menu offers, decided once.
 *
 * The grid's right-click menu rendered the palette while the event popover's "More event actions" menu
 * rendered none of it (S-MENU-2: a person could recolour an event from the grid but not from the event they
 * had open). The two menus use different item primitives, so the rows cannot be one component - but the
 * RULES can and now are: which rows appear, in which order, and which one reads as checked.
 *
 * The reset keeps CEN-calendar-2-041's rule through `canOfferCalendarColorReset`: reachability decides it,
 * not whether the event already differs from its calendar colour.
 */
import type { GoogleEventColorId } from "@shared/event-colors";
import { GOOGLE_EVENT_COLORS } from "@shared/event-colors";
import type { CalendarEvent } from "@shared/types";

import { canOfferCalendarColorReset } from "@/lib/calendar-color-reset-offer";

export type CalendarEventColorMenuStatus = "selected" | "mixed" | "unset";

export interface CalendarEventColorMenuEntry {
  id: GoogleEventColorId;
  /** The row's own label, e.g. "Set color Tomato". */
  label: string;
  /** The theme token that paints the swatch. */
  swatchToken: string;
  foreground?: string;
  status: CalendarEventColorMenuStatus;
}

export interface CalendarEventColorMenuModel {
  /** Whether the menu shows a colour section at all. */
  show: boolean;
  /** Whether the "use the calendar colour" reset is reachable. */
  showDefault: boolean;
  defaultStatus: CalendarEventColorMenuStatus;
  colors: CalendarEventColorMenuEntry[];
}

function capitalize(value: string): string {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

export function buildCalendarEventColorMenu(input: {
  event: Pick<CalendarEvent, "provider" | "readOnly" | "colorId">;
  /** A single-event colour handler is wired on this surface. */
  hasSetHandler: boolean;
  /** A single-event "use the calendar colour" handler is wired on this surface. */
  hasUseCalendarColorHandler: boolean;
  /** The translated "use the calendar colour" label; absent means the reset cannot render. */
  defaultLabel: string | null;
  t: (key: string, options?: { colorName: string }) => string;
}): CalendarEventColorMenuModel {
  const editable =
    input.event.provider === "google_calendar" && input.event.readOnly !== true;
  const showDefault = canOfferCalendarColorReset({
    hasDefaultLabel: Boolean(input.defaultLabel),
    hasSelectionHandler: false,
    hasSingleHandler: input.hasUseCalendarColorHandler,
    isMultiSelection: false,
  });
  const show = editable && (input.hasSetHandler || showDefault);
  const selectedId = input.event.colorId ?? null;
  const colors: CalendarEventColorMenuEntry[] =
    show && input.hasSetHandler
      ? GOOGLE_EVENT_COLORS.map((color) => ({
          id: color.id,
          label: input.t("calendarStudio.setEventColor", {
            colorName: input.t(
              `calendarStudio.eventColor${capitalize(color.name)}`,
            ),
          }),
          swatchToken: color.displayToken,
          foreground: color.foreground,
          status: selectedId === color.id ? "selected" : "unset",
        }))
      : [];
  return {
    show,
    showDefault: show && showDefault,
    defaultStatus: selectedId === null ? "selected" : "unset",
    colors,
  };
}
