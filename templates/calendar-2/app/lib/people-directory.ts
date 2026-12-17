import type { CalendarEvent } from "@shared/types";

export interface DirectoryPerson {
  email: string;
  displayName?: string | undefined;
}

export const PEOPLE_SEARCH_LIMIT = 100;

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function emailKey(email: string) {
  return email.trim().toLowerCase();
}

/**
 * One entry per distinct email (case-insensitive), in first-seen order, with
 * the first non-empty name any source had for it. The same name on two
 * addresses stays two entries.
 */
export function mergePeople(
  sources: readonly (readonly DirectoryPerson[])[],
  excludedEmails: readonly string[] = [],
): DirectoryPerson[] {
  const excluded = new Set(excludedEmails.map(emailKey));
  const merged = new Map<string, DirectoryPerson>();
  for (const source of sources) {
    for (const person of source) {
      const email = person.email.trim();
      if (!email.includes("@")) continue;
      const key = emailKey(email);
      if (excluded.has(key)) continue;
      const name = person.displayName?.trim();
      const previous = merged.get(key);
      if (!previous)
        merged.set(key, { email, ...(name ? { displayName: name } : {}) });
      else if (!previous.displayName && name)
        merged.set(key, { email: previous.email, displayName: name });
    }
  }
  return [...merged.values()];
}

/** People the user has shared events with, most recently seen first. */
export function peopleFromEvents(
  events: readonly Pick<CalendarEvent, "attendees" | "startAt">[],
): DirectoryPerson[] {
  const ordered = [...events].sort(
    (left, right) => Date.parse(right.startAt) - Date.parse(left.startAt),
  );
  return ordered.flatMap((event) =>
    (event.attendees ?? []).flatMap((attendee) =>
      attendee.self || attendee.resource || !attendee.email
        ? []
        : [{ email: attendee.email, displayName: attendee.displayName }],
    ),
  );
}

function rank(person: DirectoryPerson, tokens: readonly string[]) {
  const name = normalize(person.displayName ?? "");
  const email = normalize(person.email);
  const words = name.split(/[\s.,_-]+/).filter(Boolean);
  const local = email.split("@")[0] ?? email;
  let total = 0;
  for (const token of tokens) {
    const ranks: number[] = [];
    if (name.startsWith(token)) ranks.push(0);
    else if (words.some((word) => word.startsWith(token))) ranks.push(1);
    if (email.startsWith(token)) ranks.push(2);
    else if (local.split(/[._+-]+/).some((word) => word.startsWith(token)))
      ranks.push(3);
    else if (name.includes(token) || email.includes(token)) ranks.push(4);
    if (ranks.length === 0) return null;
    total += Math.min(...ranks);
  }
  return total;
}

/**
 * Instant client-side filter over the cached directory. Every token must match
 * the start of a name word, the email, or a part of either; results are ranked
 * by how early the match is and keep directory order within a rank.
 */
export function searchPeople(
  people: readonly DirectoryPerson[],
  query: string,
  limit = PEOPLE_SEARCH_LIMIT,
): DirectoryPerson[] {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return people.slice(0, limit);
  return people
    .map((person, index) => ({ person, index, score: rank(person, tokens) }))
    .filter(
      (entry): entry is typeof entry & { score: number } =>
        entry.score !== null,
    )
    .sort((left, right) => left.score - right.score || left.index - right.index)
    .slice(0, limit)
    .map(({ person }) => person);
}
