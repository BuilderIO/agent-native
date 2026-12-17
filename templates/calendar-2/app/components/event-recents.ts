import { useSession } from "@agent-native/core/client/hooks";
import { type QueryClient, QueryClientContext } from "@tanstack/react-query";
import { useContext } from "react";

import type { CalendarEvent, CalendarPayload } from "../../shared/types.js";

export interface RecentParticipant {
  email: string;
  displayName?: string;
}

export interface RecentLocation {
  name: string;
  formattedAddress?: string;
}

/** The location string stored after picking a suggestion. A place with a
 * formatted address keeps it after the name; plain text stays as typed. */
export function formatChosenLocation(location: RecentLocation): string {
  return location.formattedAddress
    ? `${location.name}, ${location.formattedAddress}`
    : location.name;
}

export interface RecentLink {
  url: string;
  title: string;
}

/** The signed-in account's email, or null while signed out. Recents are contacts, so they are keyed per account. */
export type RecentsAccount = string | null;

export function useRecentsAccount(): RecentsAccount {
  return useSession().session?.email ?? null;
}

type RecentsKind = "participants" | "locations" | "links";

/** The pre-account keys (`calendar-2:recent-participants` and friends) are never read: they hold whoever used the browser first. */
function storageKey(kind: RecentsKind, account: RecentsAccount): string | null {
  if (!account) return null;
  return `calendar-2:recent-${kind}:${encodeURIComponent(account.trim().toLowerCase())}`;
}

const MAX_RECENTS = 20;

let persistRecentLocations: ((places: RecentLocation[]) => void) | null = null;

export function setRecentLocationsPersister(
  persister: ((places: RecentLocation[]) => void) | null,
): void {
  persistRecentLocations = persister;
}

function uniqueLocations(places: readonly (RecentLocation | null)[]) {
  const byText = new Map<string, RecentLocation>();
  for (const place of places) {
    if (typeof place?.name !== "string" || !place.name.trim()) continue;
    const text = formatChosenLocation(place);
    if (place.formattedAddress || !byText.has(text)) byText.set(text, place);
  }
  return [...byText.values()].slice(0, MAX_RECENTS);
}

export function hydrateRecentLocations(
  account: RecentsAccount,
  places: readonly RecentLocation[],
): void {
  const key = storageKey("locations", account);
  if (key === null) return;
  const local = recentLocations(account);
  const saved = uniqueLocations(places).map((place) =>
    place.formattedAddress
      ? { name: place.name, formattedAddress: place.formattedAddress }
      : (local.find((entry) => formatChosenLocation(entry) === place.name) ?? {
          name: place.name,
        }),
  );
  const savedKey = `${key}:saved`;
  const previous = read<RecentLocation | null>(savedKey);
  const accountPlaces = [...saved, ...previous];
  const localOnly = local
    .filter(
      (entry) =>
        !accountPlaces.some(
          (place) =>
            place &&
            formatChosenLocation(place) === formatChosenLocation(entry),
        ),
    )
    .slice(0, MAX_RECENTS);
  const merged = [
    ...saved.slice(0, MAX_RECENTS - localOnly.length),
    ...localOnly,
  ];
  write(key, merged);
  write(savedKey, saved);
  if (localOnly.length > 0) persistRecentLocations?.(merged);
}

function read<T>(key: string | null): T[] {
  if (key === null) return [];
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch (error) {
    console.warn("Recent suggestions are unavailable.", error);
    return [];
  }
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (error) {
    console.warn("Recent suggestions were unreadable and were ignored.", error);
    return [];
  }
}

function write<T>(key: string | null, items: T[]) {
  if (key === null) return;
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify(items.slice(0, MAX_RECENTS)),
    );
  } catch (error) {
    console.warn("Recent suggestions could not be saved.", error);
  }
}

function pushRecent<T>(
  key: string | null,
  item: T,
  same: (left: T, right: T) => boolean,
): T[] {
  const next = [
    item,
    ...read<T>(key).filter((entry) => !same(entry, item)),
  ].slice(0, MAX_RECENTS);
  write(key, next);
  return next;
}

export function recentParticipants(
  account: RecentsAccount,
): RecentParticipant[] {
  return read<RecentParticipant>(storageKey("participants", account)).filter(
    (entry) => typeof entry?.email === "string",
  );
}

export function rememberParticipant(
  account: RecentsAccount,
  participant: RecentParticipant,
) {
  pushRecent(
    storageKey("participants", account),
    participant,
    (left, right) => left.email.toLowerCase() === right.email.toLowerCase(),
  );
}

export function seedRecentParticipant(account: RecentsAccount, email: string) {
  const key = storageKey("participants", account);
  if (key === null) return;
  try {
    if (window.localStorage.getItem(key) === null) write(key, [{ email }]);
  } catch (error) {
    console.warn("Recent suggestions could not be initialized.", error);
  }
}

export function forgetParticipant(account: RecentsAccount, email: string) {
  write(
    storageKey("participants", account),
    read<RecentParticipant>(storageKey("participants", account)).filter(
      (entry) => entry.email.toLowerCase() !== email.toLowerCase(),
    ),
  );
}

export function recentLocations(account: RecentsAccount): RecentLocation[] {
  const places = read<RecentLocation | null>(storageKey("locations", account));
  return uniqueLocations(places);
}

export function rememberLocation(
  account: RecentsAccount,
  location: RecentLocation,
) {
  const next = uniqueLocations([location, ...recentLocations(account)]);
  write(storageKey("locations", account), next);
  persistRecentLocations?.(next);
}

export function forgetLocation(
  account: RecentsAccount,
  location: RecentLocation,
) {
  const next = recentLocations(account).filter(
    (entry) => formatChosenLocation(entry) !== formatChosenLocation(location),
  );
  write(storageKey("locations", account), next);
  persistRecentLocations?.(next);
}

export function recentLinks(account: RecentsAccount): RecentLink[] {
  return read<RecentLink>(storageKey("links", account)).filter(
    (entry) => typeof entry?.url === "string",
  );
}

export function rememberLink(account: RecentsAccount, link: RecentLink) {
  pushRecent(
    storageKey("links", account),
    link,
    (left, right) => left.url === right.url,
  );
}

export function forgetLink(account: RecentsAccount, url: string) {
  write(
    storageKey("links", account),
    read<RecentLink>(storageKey("links", account)).filter(
      (entry) => entry.url !== url,
    ),
  );
}

function cachedEvents(queryClient: QueryClient | undefined): CalendarEvent[] {
  if (!queryClient) return [];
  return queryClient
    .getQueriesData<CalendarPayload>({ queryKey: ["action", "list-events"] })
    .flatMap(([, payload]) => payload?.events ?? []);
}

/** People on events already loaded for the calendar grid, most frequent first. */
export function knownParticipants(
  queryClient: QueryClient | undefined,
  excludeEmails: ReadonlySet<string> = new Set(),
): RecentParticipant[] {
  const counts = new Map<string, RecentParticipant & { count: number }>();
  for (const event of cachedEvents(queryClient)) {
    {
      for (const attendee of event.attendees ?? []) {
        const email = attendee.email.toLowerCase();
        if (attendee.resource || attendee.self || excludeEmails.has(email)) {
          continue;
        }
        const entry = counts.get(email);
        if (entry) {
          entry.count++;
          if (
            entry.displayName === undefined &&
            attendee.displayName !== undefined
          ) {
            entry.displayName = attendee.displayName;
          }
        } else {
          const participant: RecentParticipant & { count: number } = {
            email,
            count: 1,
          };
          if (attendee.displayName !== undefined) {
            participant.displayName = attendee.displayName;
          }
          counts.set(email, participant);
        }
      }
    }
  }
  return [...counts.values()]
    .sort((left, right) => right.count - left.count)
    .map(({ email, displayName }) =>
      displayName === undefined ? { email } : { email, displayName },
    );
}

/** Video-call links stored in a location field are not places to suggest. */
export function isWebAddress(value: string) {
  return /^https?:\/\//i.test(value);
}

/** Locations on events already loaded for the calendar grid, most frequent first. */
export function knownLocations(
  queryClient: QueryClient | undefined,
): RecentLocation[] {
  const counts = new Map<string, number>();
  for (const event of cachedEvents(queryClient)) {
    {
      const name = event.location?.trim();
      if (name && !isWebAddress(name)) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([name]) => ({ name }));
}

/** The editor also renders outside a query provider (embedded previews), where there is nothing cached to suggest. */
export function useOptionalQueryClient(): QueryClient | undefined {
  return useContext(QueryClientContext);
}
