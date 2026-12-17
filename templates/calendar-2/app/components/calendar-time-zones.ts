// Searchable time zone catalog for the event editor's zone picker.

import { placeZoneIds, zonePlaceNames } from "@/lib/calendar-zone-places";

export interface ZoneEntry {
  id: string;
  city: string;
  title: string;
  shortOffset: string;
  longOffset: string;
  offsetMinutes: number;
  /** Public names searched alongside the id: Intl names and region aliases. */
  searchTerms?: string[];
}

export interface ZoneRow {
  entry: ZoneEntry;
  isRecent: boolean;
  showDivider: boolean;
}

const RECENT_ZONES_KEY = "calendar-recent-time-zones";
const RECENT_ZONES_LIMIT = 5;

const POPULAR_ZONES = [
  "America/Los_Angeles",
  "America/New_York",
  "Europe/London",
  "Europe/Brussels",
  "Asia/Kolkata",
];

const FALLBACK_ZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

// Public place names people type instead of a city. Partial by design: this
// list only keeps names that resolve to a single canonical zone in the platform
// catalog, so it never guesses at a country that spans several zones (Brazil,
// China, Australia are intentionally absent). Keyed by zone id: list every
// runtime alias id for the same zone, since the platform may report either the
// modern id or its legacy link (Kolkata/Calcutta).
const GEOGRAPHIC_ZONE_ALIASES: Record<string, string[]> = {
  "America/Los_Angeles": ["california"],
  "Pacific/Honolulu": ["hawaii"],
  "Asia/Tokyo": ["japan"],
  "Asia/Kolkata": ["india"],
  "Asia/Calcutta": ["india"],
  "Asia/Seoul": ["south korea"],
  "Europe/London": ["england", "uk", "britain"],
};

const catalogCache = new Map<string, ZoneEntry[]>();
const searchTermsCache = new Map<string, string[]>();
const ZONE_PART_FORMATTER_CACHE_LIMIT = 512;
const zonePartFormatters = new Map<string, Intl.DateTimeFormat | null>();
const resolvedZoneIdCache = new Map<string, string>();

type ZonePartName =
  | "short"
  | "long"
  | "shortGeneric"
  | "longGeneric"
  | "shortOffset"
  | "longOffset";

/** Folds case and diacritics so "Sao Paulo" and "São Paulo" compare equal. */
function foldZoneText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getZonePartFormatter(
  timeZone: string,
  timeZoneName: ZonePartName,
  locale?: string,
): Intl.DateTimeFormat | null {
  const resolvedLocale = locale ?? "en-US";
  const key = `${resolvedLocale}|${timeZone}|${timeZoneName}`;
  const cached = zonePartFormatters.get(key);
  if (cached !== undefined) return cached;
  if (zonePartFormatters.size >= ZONE_PART_FORMATTER_CACHE_LIMIT) {
    zonePartFormatters.clear();
  }
  try {
    const formatter = new Intl.DateTimeFormat(resolvedLocale, {
      timeZone,
      timeZoneName,
    });
    zonePartFormatters.set(key, formatter);
    return formatter;
    // coercion-ok: invalid/unsupported timeZoneName or zone id caches null so repeated lookups skip throwing.
  } catch {
    zonePartFormatters.set(key, null);
    return null;
  }
}

function zonePart(
  timeZone: string,
  timeZoneName: ZonePartName,
  at: Date,
  locale?: string,
): string | undefined {
  const formatter = getZonePartFormatter(timeZone, timeZoneName, locale);
  if (!formatter) return undefined;
  return formatter
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
}

/** Intl emits labels like "GMT-3" or "UTC" where no letter abbreviation exists. */
function isOffsetLabel(value: string): boolean {
  return /^(gmt|utc)\s*(?:[+\u2212-]\d|$)/i.test(value.trim());
}

/**
 * Public search names for a zone. Bounded Intl work: one probe in standard
 * time and one in daylight time, cached per zone and year so keystrokes only
 * read the list.
 */
export function zoneSearchTerms(id: string, at = new Date()): string[] {
  const year = at.getUTCFullYear();
  const key = `${id}#${year}`;
  const cached = searchTermsCache.get(key);
  if (cached) return cached;
  const probes = [
    new Date(Date.UTC(year, 0, 15, 12)),
    new Date(Date.UTC(year, 6, 15, 12)),
  ];
  const terms = new Set<string>();
  for (const probe of probes) {
    for (const field of ["short", "longGeneric", "shortGeneric"] as const) {
      const name = zonePart(id, field, probe);
      if (name && !isOffsetLabel(name)) terms.add(name);
    }
  }
  for (const alias of GEOGRAPHIC_ZONE_ALIASES[id] ?? []) terms.add(alias);
  // Well-known city/region/nickname names from our own place index, so a
  // person can type "Mumbai", "Saigon" or "the windy city" and still reach the
  // zone the platform catalog exposes under its IANA id.
  for (const place of zonePlaceNames(id)) terms.add(place);
  const list = [...terms];
  searchTermsCache.set(key, list);
  return list;
}

function offsetMinutesFromLong(longOffset: string): number {
  const match = /GMT([+\u2212-])(\d{2}):(\d{2})/.exec(longOffset);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "+" ? minutes : -minutes;
}

export function zoneCityLabel(id: string): string {
  const segments = id.split("/");
  return (segments[segments.length - 1] ?? id).replace(/_/g, " ");
}

export function zoneShortOffset(id: string, at = new Date()): string {
  return zonePart(id, "shortOffset", at) ?? "GMT";
}

export function buildZoneEntry(
  id: string,
  at = new Date(),
  locale?: string,
): ZoneEntry {
  const longOffset = zonePart(id, "longOffset", at, locale) ?? "GMT";
  const canonicalLongOffset = zonePart(id, "longOffset", at, "en-US") ?? "GMT";
  return {
    id,
    city: zoneCityLabel(id),
    title: zonePart(id, "long", at, locale) ?? zoneCityLabel(id),
    shortOffset: zonePart(id, "shortOffset", at, locale) ?? "GMT",
    longOffset,
    offsetMinutes: offsetMinutesFromLong(canonicalLongOffset),
    searchTerms: zoneSearchTerms(id, at),
  };
}

const CURRENT_ZONE_IDS: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Europe/Kiev": "Europe/Kyiv",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Katmandu": "Asia/Kathmandu",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Africa/Asmera": "Africa/Asmara",
  "Pacific/Truk": "Pacific/Chuuk",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Enderbury": "Pacific/Kanton",
  "America/Coral_Harbour": "America/Atikokan",
};

export function currentZoneId(id: string): string {
  const current = CURRENT_ZONE_IDS[id];
  if (!current) return id;
  const cached = resolvedZoneIdCache.get(id);
  if (cached !== undefined) return cached;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: current });
    resolvedZoneIdCache.set(id, current);
    return current;
    // coercion-ok: a runtime that rejects the current id keeps listing the id it reported.
  } catch {
    resolvedZoneIdCache.set(id, id);
    return id;
  }
}

function zoneCatalogKey(now: Date, locale?: string): string {
  return `${Math.floor(now.getTime() / 3_600_000)}:${locale ?? "en-US"}`;
}

export function hasZoneCatalog(now: Date, locale?: string): boolean {
  return catalogCache.has(zoneCatalogKey(now, locale));
}

export function rememberZoneCatalog(
  entries: ZoneEntry[],
  now: Date,
  locale?: string,
): ZoneEntry[] {
  const key = zoneCatalogKey(now, locale);
  const cached = catalogCache.get(key);
  if (cached) return cached;
  if (catalogCache.size >= 8) catalogCache.clear();
  catalogCache.set(key, entries);
  return entries;
}

export function zoneCatalog(now = new Date(), locale?: string): ZoneEntry[] {
  const cached = catalogCache.get(zoneCatalogKey(now, locale));
  if (cached) return cached;
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  const supported = intl.supportedValuesOf?.("timeZone") ?? FALLBACK_ZONES;
  const listed = supported.includes("UTC") ? supported : ["UTC", ...supported];
  const ids = [...new Set(listed.map(currentZoneId))];
  const entries = ids
    .map((id) => buildZoneEntry(id, now, locale))
    .sort(
      (a, b) =>
        a.offsetMinutes - b.offsetMinutes || a.city.localeCompare(b.city),
    );
  return rememberZoneCatalog(entries, now, locale);
}

export function zoneRowTitle(entry: ZoneEntry): string {
  return `${entry.title}\u2002\u2013\u2002${entry.city}`;
}

export function zoneFullTitle(entry: ZoneEntry): string {
  const offset = entry.longOffset.replace(/\u2212/g, "-");
  return `(${offset}) ${entry.title} \u2013 ${entry.city}`;
}

function wordStarts(text: string, token: string): boolean {
  return foldZoneText(text)
    .split(/[^a-z0-9+\u2212:-]+/)
    .some((word) => word.startsWith(token));
}

/** Exact beats prefix beats substring, matching the picker's rank order. */
function componentScore(value: string, token: string): number {
  const folded = foldZoneText(value).trim();
  if (!folded || !token) return 0;
  if (folded === token) return 1;
  if (folded.startsWith(token)) return 0.9;
  if (folded.includes(token)) return 0.5;
  return 0;
}

function offsetTokenMinutes(token: string): number | null {
  const match = /^(?:gmt|utc)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(
    token.trim(),
  );
  if (!match) return null;
  const minutes = Number(match[3] ?? "0");
  if (minutes > 59) return null;
  const total = Number(match[2]) * 60 + minutes;
  return match[1] === "-" ? -total : total;
}

function tokenScore(entry: ZoneEntry, token: string): number {
  let score = 0;
  const consider = (value: number) => {
    if (value > score) score = value;
  };

  consider(componentScore(entry.city, token));
  consider(componentScore(entry.title, token));
  for (const term of entry.searchTerms ?? []) {
    consider(componentScore(term, token));
  }

  const offsets = [
    entry.longOffset,
    entry.shortOffset,
    entry.longOffset.replace("GMT", "UTC"),
    entry.shortOffset.replace("GMT", "UTC"),
  ].map((offset) => offset.toLowerCase());

  const tokenOffset = offsetTokenMinutes(token);
  if (tokenOffset !== null && tokenOffset === entry.offsetMinutes) consider(1);

  const offsetToken = token.replace(/^(gmt|utc)/, "");
  if (offsetToken && /^[+-]/.test(offsetToken)) {
    if (
      offsets.some((offset) => offset.replace(/^(gmt|utc)/, "") === offsetToken)
    ) {
      consider(0.95);
    } else if (
      offsets.some((offset) =>
        offset.replace(/^(gmt|utc)/, "").startsWith(offsetToken),
      )
    ) {
      consider(0.7);
    }
  }

  if (wordStarts(entry.city, token)) consider(0.9);
  if (wordStarts(entry.title, token)) consider(0.8);
  if (wordStarts(entry.id.replace(/[/_]/g, " "), token)) consider(0.7);
  if (offsets.some((offset) => offset.startsWith(token))) consider(0.6);
  return score;
}

export function searchZones(
  query: string,
  entries: ZoneEntry[],
  recentIds: string[] = [],
): ZoneRow[] {
  const tokens = foldZoneText(query.trim()).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const recents = recentIds
      .map((id) => byId.get(id))
      .filter((entry): entry is ZoneEntry => Boolean(entry));
    const popular = POPULAR_ZONES.map((id) => byId.get(id)).filter(
      (entry): entry is ZoneEntry => Boolean(entry),
    );
    return [
      ...recents.map((entry) => ({
        entry,
        isRecent: true,
        showDivider: false,
      })),
      ...popular.map((entry, index) => ({
        entry,
        isRecent: false,
        showDivider: index === 0 && recents.length > 0,
      })),
      ...entries.map((entry, index) => ({
        entry,
        isRecent: false,
        showDivider: index === 0 && (recents.length > 0 || popular.length > 0),
      })),
    ];
  }
  // A whole-query exact place name (for example "st louis") is a stronger
  // signal than the same words matching a zone's independent Intl labels, so
  // it must win the keyboard default. `placeZoneIds` is the index's exact
  // whole-place lookup, including the multi-zone entries the index lists.
  const exactPlaceZones = new Set(placeZoneIds(query));
  return entries
    .map((entry) => {
      const scores = tokens.map((token) => tokenScore(entry, token));
      const baseScore = scores.every((value) => value > 0)
        ? scores.reduce((sum, value) => sum + value, 0) / scores.length
        : 0;
      const score = baseScore + (exactPlaceZones.has(entry.id) ? 1 : 0);
      return { entry, score };
    })
    .filter((match) => match.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.entry.offsetMinutes - b.entry.offsetMinutes ||
        a.entry.city.localeCompare(b.entry.city),
    )
    .map((match) => ({
      entry: match.entry,
      isRecent: false,
      showDivider: false,
    }));
}

/** `seed` stands in only until the first selection or removal writes the store. */
export function readRecentZoneIds(seed: string[] = []): string[] {
  try {
    const stored = window.localStorage.getItem(RECENT_ZONES_KEY);
    if (stored === null) return [...new Set(seed)].slice(0, RECENT_ZONES_LIMIT);
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
    // coercion-ok: recents are a convenience list; unreadable storage shows none and nothing reads the difference.
  } catch {
    return [];
  }
}

function writeRecentZoneIds(ids: string[]): string[] {
  try {
    window.localStorage.setItem(RECENT_ZONES_KEY, JSON.stringify(ids));
    // coercion-ok: recents are a convenience; a blocked store just means none are kept.
  } catch {}
  return ids;
}

export function addRecentZoneId(id: string, seed: string[] = []): string[] {
  return writeRecentZoneIds(
    [
      id,
      ...readRecentZoneIds(seed).filter((existing) => existing !== id),
    ].slice(0, RECENT_ZONES_LIMIT),
  );
}

export function removeRecentZoneId(id: string, seed: string[] = []): string[] {
  return writeRecentZoneIds(
    readRecentZoneIds(seed).filter((existing) => existing !== id),
  );
}

/** Splits a row title around the query tokens so matches can be emphasised. */
export function highlightSegments(
  text: string,
  query: string,
): { text: string; match: boolean }[] {
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [{ text, match: false }];
  const folded = foldTextWithSourceIndexes(text);
  const marked = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    const foldedToken = foldZoneText(token);
    if (!foldedToken) continue;
    let from = 0;
    for (;;) {
      const found = folded.text.indexOf(foldedToken, from);
      if (found < 0) break;
      const start = folded.sourceIndex[found] ?? 0;
      const last = found + foldedToken.length - 1;
      const end = graphemeEnd(text, (folded.sourceIndex[last] ?? start) + 1);
      marked.fill(true, start, end);
      from = found + foldedToken.length;
    }
  }
  const segments: { text: string; match: boolean }[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const last = segments[segments.length - 1];
    if (last && last.match === marked[index]) last.text += text[index];
    else
      segments.push({ text: text[index] ?? "", match: marked[index] ?? false });
  }
  return segments;
}

/** Folds text while remembering which source character each folded one came from. */
function foldTextWithSourceIndexes(text: string): {
  text: string;
  sourceIndex: number[];
} {
  const chars: string[] = [];
  const sourceIndex: number[] = [];
  for (let at = 0; at < text.length; at += 1) {
    const folded = foldZoneText(text[at] ?? "");
    for (const char of folded) {
      chars.push(char);
      sourceIndex.push(at);
    }
  }
  return { text: chars.join(""), sourceIndex };
}

const COMBINING_MARK =
  /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/;

/** A match that lands on a base letter must also cover its combining marks. */
function graphemeEnd(text: string, end: number): number {
  let next = end;
  while (next < text.length && COMBINING_MARK.test(text[next] ?? "")) {
    next += 1;
  }
  return next;
}
