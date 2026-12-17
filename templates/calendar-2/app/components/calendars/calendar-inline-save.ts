import type { CalendarEvent } from "@shared/types";

import { calendarTitleUpdateAsksForConfirmation } from "@/lib/calendar-title-update";

import type { CalendarEventFieldUpdate } from "../CalendarEventInlineFields";
export type CalendarInlineUpdate = CalendarEventFieldUpdate & {
  title?: string;
};
export type CalendarInlineDecision = {
  sendUpdates: "all" | "externalOnly" | "none";
  scope: "single" | "all" | "following";
};
export type CalendarInlineResult = boolean | "pending" | "discarded";
export async function saveCalendarInlineUpdate(
  event: CalendarEvent,
  fields: CalendarInlineUpdate,
  controls: {
    confirm: (
      event: CalendarEvent,
      fields: CalendarInlineUpdate,
    ) => Promise<CalendarInlineDecision | "pending" | "discarded">;
    write: (
      event: CalendarEvent,
      fields: CalendarInlineUpdate,
      decision?: CalendarInlineDecision,
    ) => Promise<boolean>;
  },
): Promise<CalendarInlineResult> {
  if (!calendarTitleUpdateAsksForConfirmation(event))
    return controls.write(event, fields);
  const decision = await controls.confirm(event, fields);
  if (decision === "pending" || decision === "discarded") return decision;
  return controls.write(event, fields, decision);
}
