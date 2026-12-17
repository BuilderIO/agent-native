import type { CalendarSource } from "@shared/types";

export const CALENDAR_VISIBILITY_ERROR_TOAST_ID =
  "calendar-visibility-change-failed";

export function sameCalendarVisibilityGroup(
  left: Pick<CalendarSource, "visibilityGroup">,
  right: Pick<CalendarSource, "visibilityGroup">,
) {
  return (
    (left.visibilityGroup ?? "regular") === (right.visibilityGroup ?? "regular")
  );
}
