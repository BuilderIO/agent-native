export const CALENDAR_VISIBILITY_APP_STATE_KEY = "calendar-visibility";

export interface CalendarVisibilitySnapshot {
  hiddenCalendarIds: string[];
}

export const EMPTY_CALENDAR_VISIBILITY: CalendarVisibilitySnapshot = {
  hiddenCalendarIds: [],
};

export function sanitizeCalendarVisibility(
  value: unknown,
): CalendarVisibilitySnapshot {
  if (!value || typeof value !== "object") {
    return EMPTY_CALENDAR_VISIBILITY;
  }
  const record = value as Record<string, unknown>;
  const hidden = Array.isArray(record.hiddenCalendarIds)
    ? record.hiddenCalendarIds.filter(
        (id): id is string => typeof id === "string" && id.trim() !== "",
      )
    : [];
  return { hiddenCalendarIds: [...new Set(hidden)] };
}

export function toggleHiddenCalendar(
  snapshot: CalendarVisibilitySnapshot,
  calendarId: string,
): CalendarVisibilitySnapshot {
  const hidden = new Set(snapshot.hiddenCalendarIds);
  if (hidden.has(calendarId)) hidden.delete(calendarId);
  else hidden.add(calendarId);
  return { hiddenCalendarIds: [...hidden] };
}
