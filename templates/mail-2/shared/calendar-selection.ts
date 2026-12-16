export const CALENDAR_SELECTION_APP_STATE_KEY = "calendar-selection";

export interface CalendarSelectionSnapshot {
  eventId: string;
  occurrenceIndex: number;
}

const EVENT_ID_MAX_LENGTH = 256;

export function sanitizeCalendarSelection(
  value: unknown,
): CalendarSelectionSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const eventId = record.eventId;
  if (
    typeof eventId !== "string" ||
    eventId.length === 0 ||
    eventId.length > EVENT_ID_MAX_LENGTH
  ) {
    return null;
  }
  const occurrenceIndex =
    typeof record.occurrenceIndex === "number" &&
    Number.isInteger(record.occurrenceIndex) &&
    record.occurrenceIndex >= 0
      ? record.occurrenceIndex
      : 0;
  return { eventId, occurrenceIndex };
}
