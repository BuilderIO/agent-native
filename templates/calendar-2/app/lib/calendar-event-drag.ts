import { calendarMountPrefix } from "@/lib/calendar-connect-return";
import { CREATE_PLACEHOLDER_EVENT_ID } from "@/lib/create-placeholder-event";

export const CALENDAR_EVENT_DRAG_MIME =
  "application/x-agent-native-calendar-event";

export interface CalendarDragLocation {
  readonly origin?: string | undefined;
  readonly pathname?: string | undefined;
}

export interface CalendarDraggableEvent {
  readonly id: string;
  readonly title: string;
}

export function isDraggableCalendarEventId(eventId: string): boolean {
  return eventId.trim().length > 0 && eventId !== CREATE_PLACEHOLDER_EVENT_ID;
}

export function calendarEventDragUrl(
  eventId: string,
  location?: CalendarDragLocation,
): string | null {
  if (!isDraggableCalendarEventId(eventId)) return null;
  const resolvedLocation =
    location ?? (typeof window !== "undefined" ? window.location : undefined);
  const rawOrigin = resolvedLocation?.origin;
  if (!resolvedLocation || !rawOrigin) return null;
  const parsed = URL.parse(rawOrigin);
  if (
    !parsed ||
    (parsed.protocol !== "http:" && parsed.protocol !== "https:")
  ) {
    return null;
  }
  const prefix = calendarMountPrefix(resolvedLocation.pathname ?? "/");
  return `${parsed.origin}${prefix}/event/${encodeURIComponent(eventId)}`;
}

export function writeCalendarEventDragData(
  dataTransfer: Pick<DataTransfer, "effectAllowed" | "setData"> | null,
  event: CalendarDraggableEvent,
  location?: CalendarDragLocation,
): boolean {
  if (!dataTransfer || !isDraggableCalendarEventId(event.id)) return false;
  const url = calendarEventDragUrl(event.id, location);
  const title = event.title.replace(/\s+/g, " ").trim();
  dataTransfer.effectAllowed = "copyMove";
  if (url) {
    dataTransfer.setData("text/uri-list", url);
  }
  dataTransfer.setData("text/plain", title || url || event.id);
  dataTransfer.setData(CALENDAR_EVENT_DRAG_MIME, event.id);
  return url !== null;
}
