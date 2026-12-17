import {
  calendarViewEventIdentity,
  type CalendarViewEvent,
} from "@/components/views/calendar-view-events";

function calendarIdentity(event: CalendarViewEvent) {
  return JSON.stringify([
    event.provider ?? null,
    event.connectionId ?? null,
    event.calendarId,
  ]);
}

export function calendarDayEventCopyGroups(
  events: readonly CalendarViewEvent[],
) {
  const groups = new Map<string, CalendarViewEvent[]>();
  const calendars = new Map<string, Set<string>>();
  for (const event of events) {
    if (!event.calendarVisible || event.status === "cancelled") continue;
    const key = calendarViewEventIdentity(event);
    const seen = calendars.get(key) ?? new Set<string>();
    const calendar = calendarIdentity(event);
    if (seen.has(calendar)) continue;
    seen.add(calendar);
    calendars.set(key, seen);
    const copies = groups.get(key) ?? [];
    copies.push(event);
    groups.set(key, copies);
  }
  return groups;
}

export function calendarDayAdditionalCopies(
  event: CalendarViewEvent,
  groups: ReadonlyMap<string, readonly CalendarViewEvent[]>,
  selected: boolean,
) {
  if (selected) return [];
  const calendar = calendarIdentity(event);
  return (groups.get(calendarViewEventIdentity(event)) ?? [])
    .filter((copy) => calendarIdentity(copy) !== calendar)
    .slice(0, 3);
}
