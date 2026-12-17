import type { CalendarEvent } from "@shared/types";

const MAX_SEARCH_TERMS = 20;
const MAX_LOCAL_EVENTS = 5000;

type IndexedEvent = { event: CalendarEvent; haystack: string };

let snapshot: { account: string | null; entries: IndexedEvent[] } = {
  account: null,
  entries: [],
};

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD");
}

export function clearLocalCalendarSearchEvents() {
  snapshot = { account: null, entries: [] };
}

export function rememberLocalCalendarSearchEvents(
  account: string | null,
  events: readonly CalendarEvent[],
) {
  if (!account) {
    clearLocalCalendarSearchEvents();
    return;
  }
  snapshot = {
    account,
    entries: events
      .filter((event) => event.calendarVisible !== false)
      .slice(0, MAX_LOCAL_EVENTS)
      .map((event) => ({
        event,
        haystack: normalize(
          [event.title, event.location, event.description]
            .filter(Boolean)
            .join("\n"),
        ),
      })),
  };
}

export function readLocalCalendarSearchEvents(
  account: string | null,
  query: string,
): CalendarEvent[] {
  if (!account || snapshot.account !== account || !query.trim()) return [];
  const terms = normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_TERMS);
  if (terms.length === 0) return [];
  return snapshot.entries
    .filter((entry) => terms.every((term) => entry.haystack.includes(term)))
    .map((entry) => entry.event);
}
