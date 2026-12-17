import type { CalendarEvent } from "@shared/types";

const STORAGE_KEY = "calendar-2:search-results:v2";
const MAX_QUERIES = 20;
const MAX_EVENTS = 200;

type Entry = { account: string; query: string; events: CalendarEvent[] };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch (error) {
    console.warn("[calendar-2] Search result cache storage unavailable", error);
    return null;
  }
}

function readableEvent(value: unknown): value is CalendarEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<CalendarEvent>;
  return (
    typeof event.id === "string" &&
    event.id.length > 0 &&
    typeof event.startAt === "string" &&
    Number.isFinite(Date.parse(event.startAt)) &&
    typeof event.endAt === "string" &&
    Number.isFinite(Date.parse(event.endAt))
  );
}

function readEntries(): Entry[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (value): value is Entry =>
        Boolean(value) &&
        typeof value === "object" &&
        typeof (value as Entry).account === "string" &&
        typeof (value as Entry).query === "string" &&
        Array.isArray((value as Entry).events) &&
        (value as Entry).events.every(readableEvent),
    );
  } catch (error) {
    console.warn("[calendar-2] Search result cache unreadable", error);
    return [];
  }
}

export function readCachedSearchResults(
  query: string,
  account: string | null,
): CalendarEvent[] {
  if (!account || !query.trim()) return [];
  const entry = readEntries().find(
    (item) => item.account === account && item.query === query,
  );
  return entry ? entry.events.slice() : [];
}

export function rememberCachedSearchResults(
  query: string,
  events: CalendarEvent[],
  account: string | null,
): void {
  if (!account || !query.trim()) return;
  const store = storage();
  if (!store) return;
  const kept = events.filter(readableEvent).slice(0, MAX_EVENTS);
  if (kept.length === 0) return;
  try {
    const others = readEntries().filter(
      (item) => item.account !== account || item.query !== query,
    );
    store.setItem(
      STORAGE_KEY,
      JSON.stringify(
        [...others, { account, query, events: kept }].slice(-MAX_QUERIES),
      ),
    );
  } catch (error) {
    console.warn("[calendar-2] Search result cache write failed", error);
    return;
  }
}

export function clearCachedSearchResults(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("[calendar-2] Search result cache clear failed", error);
    return;
  }
}
