export interface CalendarCommandSearchEntry {
  label: string;
  searchTerms?: string[];
  onSelect?: () => void;
}

export const CALENDAR_COMMAND_SEARCH_TERMS = {
  createEvent: ["creation", "compose", "new"],
  showTeammateCalendar: [
    "hide",
    "view",
    "check",
    "overlay",
    "add",
    "team mate",
    "colleagues",
    "person",
    "people",
    "friends",
    "schedule",
    "scheduling",
    "available",
    "availability",
    "booking",
  ],
  createSchedulingLink: [
    "selecting",
    "selection",
    "suggesting",
    "suggestion",
    "holds",
    "booking",
    "slots",
    "marking",
    "schedule",
    "scheduling",
    "propose",
  ],
  goToDate: ["date", "view", "jump", "show", "navigate", "navigation"],
  goToToday: [
    "goto",
    "reset",
    "back",
    "home",
    "navigate",
    "navigation",
    "now",
    "current",
    "jump",
  ],
  alignToday: [
    "Left-align today in view",
    "reset",
    "back",
    "home",
    "navigate",
    "navigation",
    "now",
    "current",
    "adjusted",
    "jump",
  ],
  periodNavigation: ["goto", "view", "jump", "show", "navigate", "navigation"],
} as const;

export function matchesInOrder(query: string, value: string) {
  let cursor = 0;
  for (const character of query) {
    cursor = value.indexOf(character, cursor);
    if (cursor < 0) return false;
    cursor += 1;
  }
  return true;
}

export function normalizeSearchText(value: string) {
  return value.toLowerCase().replace(/[\s-]+/g, " ");
}

export function getEntrySearchValue(entry: CalendarCommandSearchEntry) {
  return [entry.label, ...(entry.searchTerms ?? [])].join(" ");
}

export function matchesEntry(query: string, entry: CalendarCommandSearchEntry) {
  return (
    entry.onSelect !== undefined &&
    (matchesInOrder(query, normalizeSearchText(entry.label)) ||
      (entry.searchTerms ?? []).some((term) =>
        matchesInOrder(query, normalizeSearchText(term)),
      ))
  );
}

export function isExactSearchMatch(
  query: string,
  entry: CalendarCommandSearchEntry,
) {
  return (
    entry.onSelect !== undefined &&
    (normalizeSearchText(entry.label) === query ||
      (entry.searchTerms ?? []).some(
        (term) => normalizeSearchText(term) === query,
      ))
  );
}

export function findMatchingEntry(
  query: string,
  entries: CalendarCommandSearchEntry[],
) {
  return (
    entries.find((entry) => isExactSearchMatch(query, entry)) ??
    entries.find((entry) => matchesEntry(query, entry))
  );
}
