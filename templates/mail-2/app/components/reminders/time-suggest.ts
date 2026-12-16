import {
  listIanaZones,
  PLACE_SHORTHANDS,
  PLACE_ZONES,
  PREFERRED_ZONE_TOKENS,
  ZONE_ABBREVIATIONS,
} from "./time-suggest-zones";

export interface TimeSuggestOptions {
  now?: Date | undefined;
  locale?: string | undefined;
  defaultTime?: { hours: number; minutes: number } | undefined;
  monthBeforeDay?: boolean | undefined;
  businessDaysOnly?: boolean | undefined;
  skipPrepositions?: boolean | undefined;
  allowPastDates?: boolean | undefined;
  hideSuffixes?: boolean | undefined;
  minuteResolution?: number | undefined;
}

export interface TimeSuggestion {
  label: string;
  date: Date;
  confidence: number;
  timezoneConverted: boolean;
  someday: boolean;
}

interface Token {
  type: string;
  value: string;
  parsed: number;
  confidence?: number | undefined;
  guessed?: boolean | undefined;
  suggested?: boolean | undefined;
  optional?: boolean | undefined;
  tag?: string | undefined;
}

interface Slot {
  type: string;
  optional: boolean;
  forceSuggest: boolean;
  disableSuggest: boolean;
  tag: string | undefined;
}

type Interpreter = "relative" | "subsequent" | "absolute";

interface Rule {
  interpreter: Interpreter;
  confidence: number;
  skipTimeUpgrade?: boolean;
}

interface Parse {
  rule: string;
  tokens: Token[];
}

interface Interpretation {
  label: string;
  date: Date;
  confidence: number;
  rule: string;
  tokens: Token[];
  timezoneConverted: boolean;
  someday: boolean;
}

interface RelativeAmount {
  quantity: number;
  unit: Intl.RelativeTimeFormatUnit;
}

interface ResolvedOptions {
  locale: string;
  defaultTime: { hours: number; minutes: number };
  monthBeforeDay: boolean;
  businessDaysOnly: boolean;
  skipPrepositions: boolean;
  allowPastDates: boolean;
  hideSuffixes: boolean;
  minuteResolution: number;
}

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ORDINAL_SUFFIX: Readonly<Record<number, string>> = {
  1: "st",
  2: "nd",
  3: "rd",
  21: "st",
  22: "nd",
  23: "rd",
  31: "st",
};

const INPUT_REWRITES: ReadonlyArray<readonly [string, string]> = [
  ["12 noon", "noon"],
  ["12 midnight", "midnight"],
  ["0000", "midnight"],
  ["000", "midnight"],
  ["q1", "qone"],
  ["q2", "qtwo"],
  ["q3", "qthree"],
  ["q4", "qfour"],
];

const NUMBER_WORDS = words(
  "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
);
const TENS_WORDS = words(
  "ten twenty thirty forty fifty sixty seventy eighty ninety hundred",
);
const NAMED_TIMES: ReadonlyArray<readonly [string, string]> = [
  ["dawn", "0600"],
  ["breakfast", "0800"],
  ["midday", "1200"],
  ["noon", "1200"],
  ["lunch", "1200"],
  ["teatime", "1500"],
  ["dinner", "1900"],
  ["dusk", "2100"],
  ["midnight", "2400"],
];
const ORDINAL_WORDS = words(
  "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth",
);
const MONTH_NUMBERS = words(
  "1 2 3 4 5 6 7 8 9 10 11 12 01 02 03 04 05 06 07 08 09",
);
const HOUR_NUMBERS = words(
  "1 2 3 4 5 6 7 8 9 00 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24",
);
const DAY_NUMBERS = words(
  "1 2 3 4 5 6 7 8 9 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31",
);

const VOCABULARY: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["unit", words("minutes mins hours hrs days weeks fortnights months years")],
  ["timespan", ["week", "month", "quarter", "year"]],
  ["dayname", DAY_NAMES.map((name) => name.toLowerCase())],
  ["monthname", MONTH_NAMES.map((name) => name.toLowerCase())],
  ["quartername", ["qone", "qtwo", "qthree", "qfour"]],
  ["am", ["am", "pm"]],
  ["th", ["st", "nd", "rd", "th"]],
  ["this", ["this"]],
  ["a", ["a", "an"]],
  ["and", ["and", "&"]],
  ["the", ["the"]],
  ["next", ["next"]],
  ["tomorrow", ["tomorrow", "tomorow", "tmrw"]],
  ["today", ["today"]],
  ["tonight", ["tonight"]],
  ["daylight", ["morning", "afternoon", "evening", "night"]],
  ["colon", [":"]],
  ["of", ["of"]],
  ["time", ["time"]],
  ["someday", ["whenever", "meh", "shrug"]],
  ["slash", ["/", "\\", "-", "–"]],
  ["on", ["on", "this", "until", "to"]],
  ["at", ["at", "@"]],
  ["in", ["in", "after", "for"]],
];

const UNIT_ALIASES: Readonly<Record<string, string>> = {
  hrs: "hours",
  mins: "minutes",
};

const COMPATIBLE_UNIT_PAIRS = new Set([
  "hours:minutes",
  "days:hours",
  "weeks:days",
  "months:days",
  "months:weeks",
  "years:weeks",
  "years:months",
]);

const RELATIVE_UNITS: Readonly<Record<string, Intl.RelativeTimeFormatUnit>> = {
  minutes: "minute",
  hours: "hour",
  days: "day",
  weeks: "week",
  months: "month",
  years: "year",
};

const BASE_RULES: ReadonlyArray<
  readonly [string, (monthBeforeDay: boolean) => Rule]
> = [
  [
    "in? quantity unit and? quantity?> unit? time?",
    () => ({ interpreter: "relative", confidence: 0.9 }),
  ],
  [
    "in? quantity unit and?> a> unit",
    () => ({ interpreter: "relative", confidence: 0.9 }),
  ],
  [
    "in? a? unit and? quantity unit",
    () => ({ interpreter: "relative", confidence: 0.9 }),
  ],
  [
    "in? a? unit and?> a?> unit?",
    () => ({ interpreter: "relative", confidence: 0.9 }),
  ],
  [
    "on? next? dayname daylight?",
    () => ({ interpreter: "subsequent", confidence: 0.95 }),
  ],
  [
    "tomorrow daylight?",
    () => ({ interpreter: "subsequent", confidence: 1.2 }),
  ],
  ["this?> daylight?", () => ({ interpreter: "subsequent", confidence: 0.3 })],
  ["today>", () => ({ interpreter: "subsequent", confidence: 1 })],
  ["tonight", () => ({ interpreter: "subsequent", confidence: 0.8 })],
  [
    "at?> hour> am?> today",
    () => ({ interpreter: "subsequent", confidence: 1, skipTimeUpgrade: true }),
  ],
  [
    "next monthname",
    () => ({
      interpreter: "subsequent",
      confidence: 0.4,
      skipTimeUpgrade: true,
    }),
  ],
  [
    "next quartername",
    () => ({
      interpreter: "subsequent",
      confidence: 0.4,
      skipTimeUpgrade: true,
    }),
  ],
  ["someday", () => ({ interpreter: "subsequent", confidence: 0.5 })],
  [
    "next timespan",
    () => ({
      interpreter: "subsequent",
      confidence: 0.9,
      skipTimeUpgrade: true,
    }),
  ],
  [
    "in? monthname? year",
    () => ({
      interpreter: "subsequent",
      confidence: 0.1,
      skipTimeUpgrade: true,
    }),
  ],
  [
    "in? quartername> year?",
    () => ({
      interpreter: "subsequent",
      confidence: 0.1,
      skipTimeUpgrade: true,
    }),
  ],
  [
    "on? dayname? the? day th? slash? of? month slash?> year?",
    (monthBeforeDay) => ({
      interpreter: "absolute",
      confidence: monthBeforeDay ? 0.05 : 0.5,
    }),
  ],
  [
    "on? dayname? month slash? day th? slash?> year?",
    (monthBeforeDay) => ({
      interpreter: "absolute",
      confidence: monthBeforeDay ? 0.5 : 0.05,
    }),
  ],
  [
    "on? year slash? month slash? day th?",
    () => ({ interpreter: "absolute", confidence: 0.01 }),
  ],
];

const SOMEDAY_TIME = 4e12;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function words(value: string) {
  return value.split(" ");
}

function capitalize(value: string) {
  return value.replace(/[a-z]/, (letter) => letter.toUpperCase());
}

function titleCase(value: string) {
  return value.replace(
    /\w\S*/g,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
  );
}

function prefixFilter(prefix: string, list: readonly string[]) {
  return list.filter((item) => item.startsWith(prefix));
}

function addDays(date: Date, amount: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function dateKey(date: Date) {
  const time = date.getTime();
  return Number.isNaN(time) ? "invalid" : String(Math.floor(time / 1000));
}

function uniqueBy<T>(items: readonly T[], key: (item: T) => string) {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const value = key(item);
    if (seen.has(value)) continue;
    seen.add(value);
    result.push(item);
  }
  return result;
}

interface ZoneTables {
  zoneTokens: string[];
  namedZoneTokens: string[];
  preferredZoneTokens: string[];
  multiWordZones: Map<string, string[]>;
  zoneByCity: Map<string, string>;
  placeZones: Map<string, string>;
  spelledOutZones: Map<string, string>;
}

let zoneTables: ZoneTables | null = null;

function getZoneTables(): ZoneTables {
  if (zoneTables) return zoneTables;
  const abbreviationTokens = Object.keys(ZONE_ABBREVIATIONS).map((key) =>
    key.toLowerCase(),
  );
  const shorthandTokens = Object.keys(PLACE_SHORTHANDS).map((key) =>
    key.toLowerCase(),
  );
  const placeTokens = Object.keys(PLACE_ZONES).map((key) =>
    key.replace(/ /g, "_").toLowerCase(),
  );
  const zoneByCity = new Map<string, string>();
  for (const zone of listIanaZones()) {
    const city = zone.match(/\/([^/]*)$/)?.[1];
    if (!city || zone.startsWith("Etc/")) continue;
    zoneByCity.set(city.replace("-", "_").toLowerCase(), zone);
  }
  const namedZoneTokens = [
    ...shorthandTokens,
    ...placeTokens,
    ...zoneByCity.keys(),
  ];
  const zoneTokens = [...abbreviationTokens, ...namedZoneTokens];
  const multiWordZones = new Map<string, string[]>();
  for (const token of zoneTokens) {
    if (!token.includes("_")) continue;
    const [first = ""] = token.split("_");
    const list = multiWordZones.get(first) ?? [];
    list.push(token);
    multiWordZones.set(first, list);
  }
  const placeZones = new Map<string, string>();
  for (const [name, zone] of Object.entries(PLACE_ZONES)) {
    placeZones.set(name.toLowerCase(), zone);
  }
  const spelledOutZones = new Map<string, string>();
  for (const [name, zone] of Object.entries(ZONE_ABBREVIATIONS)) {
    if (name !== name.toUpperCase())
      spelledOutZones.set(name.toLowerCase(), zone);
  }
  zoneTables = {
    spelledOutZones,
    zoneTokens,
    namedZoneTokens,
    preferredZoneTokens: [
      ...PREFERRED_ZONE_TOKENS,
      ...abbreviationTokens,
      ...shorthandTokens,
    ],
    multiWordZones,
    zoneByCity,
    placeZones,
  };
  return zoneTables;
}

function resolveZone(token: string) {
  const tables = getZoneTables();
  const upper = token.toUpperCase();
  const abbreviation = ZONE_ABBREVIATIONS[upper];
  if (abbreviation) {
    return { zone: abbreviation, placeName: false, placeShorthand: false };
  }
  const spelledOut = tables.spelledOutZones.get(token);
  if (spelledOut) {
    return { zone: spelledOut, placeName: true, placeShorthand: false };
  }
  const city = tables.zoneByCity.get(token);
  if (city) return { zone: city, placeName: true, placeShorthand: false };
  const shorthand = PLACE_SHORTHANDS[upper];
  if (shorthand) {
    return {
      zone: PLACE_ZONES[shorthand],
      placeName: false,
      placeShorthand: true,
    };
  }
  return {
    zone: tables.placeZones.get(token.replace(/_/g, " ").toLowerCase()),
    placeName: true,
    placeShorthand: false,
  };
}

const INTL_CACHE_LIMIT = 64;
const wallClockFormatters = new Map<string, Intl.DateTimeFormat>();
const localeDateFormatters = new Map<string, Intl.DateTimeFormat>();
const relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();
const unitFormatters = new Map<string, Intl.NumberFormat>();
const listFormatters = new Map<string, Intl.ListFormat>();
const monthBeforeDayCache = new Map<string, boolean>();
const localizedDigitsCache = new Map<string, ReadonlyMap<string, string>>();

function localizedDigitsFor(locale: string) {
  const cached = localizedDigitsCache.get(locale);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits = new Map<string, string>();
  for (let digit = 0; digit < 10; digit += 1) {
    const localized = formatter.format(digit);
    if (localized !== String(digit)) digits.set(localized, String(digit));
  }
  if (localizedDigitsCache.size >= INTL_CACHE_LIMIT) {
    const oldest = localizedDigitsCache.keys().next().value;
    if (oldest !== undefined) localizedDigitsCache.delete(oldest);
  }
  localizedDigitsCache.set(locale, digits);
  return digits;
}

function normalizeLocalizedDigits(value: string, locale: string) {
  const digits = localizedDigitsFor(locale);
  if (digits.size === 0) return value;
  return Array.from(
    value,
    (character) => digits.get(character) ?? character,
  ).join("");
}

function relativeTimeFormatterFor(
  locale: string,
  numeric: "always" | "auto" = "always",
): Intl.RelativeTimeFormat {
  const key = `${locale}|${numeric}`;
  const cached = relativeTimeFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.RelativeTimeFormat(locale, {
    numeric,
    style: "long",
  });
  if (relativeTimeFormatters.size >= INTL_CACHE_LIMIT) {
    const oldest = relativeTimeFormatters.keys().next().value;
    if (oldest !== undefined) relativeTimeFormatters.delete(oldest);
  }
  relativeTimeFormatters.set(key, formatter);
  return formatter;
}

function localizeRelativeDayPrefix(label: string, locale: string) {
  const day = label.match(/^(today|tomorrow)(?=\s|$)/)?.[0];
  if (!day) return label;
  return label.replace(
    day,
    relativeTimeFormatterFor(locale, "auto").format(
      day === "today" ? 0 : 1,
      "day",
    ),
  );
}

function unitFormatterFor(
  locale: string,
  unit: Intl.RelativeTimeFormatUnit,
): Intl.NumberFormat {
  const key = `${locale}|${unit}`;
  const cached = unitFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(locale, {
    style: "unit",
    unit,
    unitDisplay: "long",
  });
  if (unitFormatters.size >= INTL_CACHE_LIMIT) {
    const oldest = unitFormatters.keys().next().value;
    if (oldest !== undefined) unitFormatters.delete(oldest);
  }
  unitFormatters.set(key, formatter);
  return formatter;
}

function listFormatterFor(locale: string): Intl.ListFormat {
  const cached = listFormatters.get(locale);
  if (cached) return cached;
  const formatter = new Intl.ListFormat(locale, {
    style: "long",
    type: "conjunction",
  });
  if (listFormatters.size >= INTL_CACHE_LIMIT) {
    const oldest = listFormatters.keys().next().value;
    if (oldest !== undefined) listFormatters.delete(oldest);
  }
  listFormatters.set(locale, formatter);
  return formatter;
}

function localeDateFormatterFor(
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = options ? `${locale}|${JSON.stringify(options)}` : locale;
  const cached = localeDateFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (localeDateFormatters.size >= INTL_CACHE_LIMIT) {
    const oldest = localeDateFormatters.keys().next().value;
    if (oldest !== undefined) localeDateFormatters.delete(oldest);
  }
  localeDateFormatters.set(key, formatter);
  return formatter;
}

function wallClockFormatterFor(zone: string): Intl.DateTimeFormat {
  const cached = wallClockFormatters.get(zone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  if (wallClockFormatters.size >= INTL_CACHE_LIMIT) {
    const oldest = wallClockFormatters.keys().next().value;
    if (oldest !== undefined) wallClockFormatters.delete(oldest);
  }
  wallClockFormatters.set(zone, formatter);
  return formatter;
}

function wallClockUtcIn(instant: number, zone: string) {
  const parts = wallClockFormatterFor(zone).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  return Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour") % 24,
    part("minute"),
    part("second"),
  );
}

function instantInZone(wall: number, zone: string) {
  const offsetAt = (instant: number) => wallClockUtcIn(instant, zone) - instant;
  const before = offsetAt(wall - DAY);
  const after = offsetAt(wall + DAY);
  if (offsetAt(wall - before) === before) return wall - before;
  if (offsetAt(wall - after) === after) return wall - after;
  return wall - before;
}

export function monthBeforeDayFor(locale: string) {
  const cached = monthBeforeDayCache.get(locale);
  if (cached !== undefined) return cached;
  let result: boolean;
  try {
    const parts = localeDateFormatterFor(locale).formatToParts(
      new Date(2025, 1, 3),
    );
    result =
      parts.findIndex((part) => part.type === "month") <
      parts.findIndex((part) => part.type === "day");
  } catch {
    result = locale === "en-US";
  }
  if (monthBeforeDayCache.size >= INTL_CACHE_LIMIT) {
    const oldest = monthBeforeDayCache.keys().next().value;
    if (oldest !== undefined) monthBeforeDayCache.delete(oldest);
  }
  monthBeforeDayCache.set(locale, result);
  return result;
}

interface LocalizedVocabulary {
  monthNames: readonly string[];
  monthIndexByName: ReadonlyMap<string, number>;
  dayNames: readonly string[];
  dayIndexByName: ReadonlyMap<string, number>;
  unitWords: ReadonlyArray<readonly [string, string]>;
}

const localizedVocabularyCache = new Map<string, LocalizedVocabulary>();

function lettersOnly(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}]+/gu, "");
}

function uniqueLetterNames(names: readonly string[]): string[] | null {
  const letters = names.map(lettersOnly);
  if (letters.some((name) => !name)) return null;
  return new Set(letters).size === letters.length ? letters : null;
}

function buildLocalizedVocabulary(locale: string): LocalizedVocabulary {
  let monthNames: string[] | null = null;
  let dayNames: string[] | null = null;
  let sharedMonthMarker: string | null = null;
  try {
    const monthFormatter = new Intl.DateTimeFormat(locale, { month: "long" });
    const formattedMonths = Array.from({ length: 12 }, (_, index) =>
      monthFormatter.format(new Date(2025, index, 15)),
    );
    const monthLetters = formattedMonths.map(lettersOnly);
    monthNames = uniqueLetterNames(formattedMonths);
    if (
      !monthNames &&
      monthLetters[0] &&
      monthLetters.every((m) => m === monthLetters[0])
    )
      sharedMonthMarker = monthLetters[0];
    const dayFormatter = new Intl.DateTimeFormat(locale, { weekday: "long" });
    dayNames = uniqueLetterNames(
      Array.from({ length: 7 }, (_, index) =>
        dayFormatter.format(new Date(2025, 0, 5 + index)),
      ),
    );
  } catch {
    monthNames = null;
    dayNames = null;
  }
  const unitWords: Array<readonly [string, string]> = [];
  const canonicalByUnit: Readonly<Record<string, string>> = {
    minute: "minutes",
    hour: "hours",
    day: "days",
    week: "weeks",
    month: "months",
    year: "years",
  };
  for (const [unit, canonical] of Object.entries(canonicalByUnit)) {
    for (const unitDisplay of ["long", "short", "narrow"] as const) {
      try {
        const parts = new Intl.NumberFormat(locale, {
          style: "unit",
          unit: unit as Intl.NumberFormatOptions["unit"],
          unitDisplay,
        }).formatToParts(3);
        const word = lettersOnly(
          parts.find((part) => part.type === "unit")?.value ?? "",
        );
        if (word && !unitWords.some(([existing]) => existing === word))
          unitWords.push([word, canonical]);
      } catch {
        continue;
      }
    }
  }
  if (
    sharedMonthMarker &&
    !unitWords.some(([existing]) => existing === sharedMonthMarker)
  )
    unitWords.push([sharedMonthMarker, "months"]);
  const monthIndexByName = new Map<string, number>();
  for (const [index, name] of (monthNames ?? []).entries())
    monthIndexByName.set(name, index);
  const dayIndexByName = new Map<string, number>();
  for (const [index, name] of (dayNames ?? []).entries())
    dayIndexByName.set(name, index);
  return {
    monthNames: monthNames ?? [],
    monthIndexByName,
    dayNames: dayNames ?? [],
    dayIndexByName,
    unitWords,
  };
}

function localizedVocabularyFor(locale: string): LocalizedVocabulary {
  const cached = localizedVocabularyCache.get(locale);
  if (cached) return cached;
  const vocabulary = buildLocalizedVocabulary(locale);
  if (localizedVocabularyCache.size >= INTL_CACHE_LIMIT) {
    const oldest = localizedVocabularyCache.keys().next().value;
    if (oldest !== undefined) localizedVocabularyCache.delete(oldest);
  }
  localizedVocabularyCache.set(locale, vocabulary);
  return vocabulary;
}

const ruleCache = new Map<boolean, Map<string, Rule>>();

function grammarFor(monthBeforeDay: boolean) {
  const cached = ruleCache.get(monthBeforeDay);
  if (cached) return cached;
  const grammar = new Map<string, Rule>();
  for (const [pattern, build] of BASE_RULES) {
    const rule = build(monthBeforeDay);
    if (rule.skipTimeUpgrade) {
      grammar.set(pattern, rule);
    } else {
      grammar.set(`at?> hour colon?> minute? am? time? ${pattern}`, rule);
      grammar.set(
        `${pattern} at?> hour? colon?> minute? am? time? in? timezone?`,
        rule,
      );
    }
  }
  ruleCache.set(monthBeforeDay, grammar);
  return grammar;
}

const slotCache = new Map<string, Slot[]>();

function slotsFor(pattern: string) {
  const cached = slotCache.get(pattern);
  if (cached) return cached;
  const slots = pattern.split(" ").map((part) => {
    const [raw = "", tag] = part.split("~");
    let end = 0;
    while (end < raw.length) {
      const code = raw.charCodeAt(end);
      if ((code >= 97 && code <= 122) || code === 95) end += 1;
      else break;
    }
    const flags = raw.slice(end);
    return {
      type: raw.slice(0, end),
      optional: flags.includes("?"),
      disableSuggest: flags.includes("-"),
      forceSuggest: flags.includes(">"),
      tag,
    };
  });
  slotCache.set(pattern, slots);
  return slots;
}

class TimeOfDay {
  private readonly seen = {
    day: false,
    time: false,
    ampm: false,
    hours: false,
    minutes: false,
    daylight: false,
    timezone: false,
  };

  private readonly start: {
    hours: number | null;
    minutes: number | null;
    ampm: string | null;
    hourLength: number | null;
    daylight: string | null;
  } = {
    hours: null,
    minutes: null,
    ampm: null,
    hourLength: null,
    daylight: null,
  };

  private readonly zoneToken: string | null = null;
  private readonly hours: number;
  private readonly minutes: number;
  private converted = false;
  private zoneLabel: string | null = null;

  constructor(
    tokens: readonly Token[],
    private readonly parser: TimeParser,
  ) {
    let zoneToken: string | null = null;
    for (const token of tokens) {
      const { value, type, guessed, parsed } = token;
      if (!value) continue;
      switch (type) {
        case "hour": {
          const fourDigits = value.length === 4;
          const hours = fourDigits ? Math.floor(parsed / 100) : parsed;
          const minutes = fourDigits ? parsed % 100 : 0;
          this.seen.hours = true;
          if (minutes) this.seen.minutes = true;
          this.start.hours = hours;
          this.start.minutes = minutes;
          this.start.hourLength = value.length;
          break;
        }
        case "minute":
          this.start.minutes = parsed;
          this.seen.minutes = true;
          break;
        case "am":
          this.start.ampm = value;
          this.seen.ampm = true;
          break;
        case "timezone":
          zoneToken = value;
          this.seen.timezone = true;
          break;
        case "dayname":
        case "day":
          if (!guessed) this.seen.day = true;
          break;
        case "tomorrow":
        case "this":
        case "today":
          this.seen.day = true;
          break;
        case "tonight":
          this.start.daylight = "night";
          this.seen.daylight = true;
          this.seen.day = true;
          break;
        case "unit":
          if (value === "days" && !guessed) this.seen.day = true;
          else if (value === "minutes" || value === "hours")
            this.seen.time = true;
          break;
        case "daylight":
          this.start.daylight = value;
          this.seen.daylight = true;
          break;
      }
    }
    this.zoneToken = zoneToken;
    const defaults = parser.options.defaultTime;
    let hours = this.start.hours ?? defaults.hours;
    let minutes = this.start.minutes ?? defaults.minutes;
    if (this.start.hourLength === 1) hours = hours < 8 ? hours + 12 : hours;
    if (this.start.daylight && this.start.hours === null)
      hours = daylightHours(this.start.daylight) ?? hours;
    if (this.start.ampm) hours = adjustForMeridiem(hours, this.start.ampm);
    if (hours === 24) {
      minutes = 0;
    } else if (parser.options.minuteResolution) {
      const step = parser.options.minuteResolution;
      minutes = Math.round(minutes / step) * step;
    }
    this.hours = hours;
    this.minutes = minutes;
  }

  apply(date: Date) {
    if (this.seen.hours && this.hours === 24) {
      date.setHours(23);
      date.setMinutes(59);
    } else {
      if (this.start.daylight === "night" && this.hours < 6)
        date.setDate(date.getDate() + 1);
      date.setHours(this.hours);
      date.setMinutes(this.minutes);
    }
    if (this.zoneToken) {
      const local = new Date(date).setHours(this.hours, this.minutes, 0, 0);
      const instant = this.parser.zonedInstant(
        date,
        this.zoneToken,
        this.hours,
        this.minutes,
      );
      date.setTime(instant ?? local);
      if (instant !== null && instant !== local) this.converted = true;
    }
    date.setSeconds(0);
    date.setMilliseconds(0);
    return date;
  }

  timezoneConverted() {
    return this.converted;
  }

  confidence() {
    return this.timeConfidence() * this.meridiemConfidence();
  }

  hasSeenTime() {
    return (
      this.seen.hours ||
      this.seen.minutes ||
      this.seen.ampm ||
      this.seen.timezone ||
      this.seen.daylight
    );
  }

  format(text: string) {
    const zone = this.zoneToken ? this.formatZone() : null;
    if (this.seen.hours && this.hours === 24)
      return isEnglishLocale(this.parser.options.locale)
        ? `${text} at midnight${zone ? ` ${zone}` : ""}`
        : `${text} ${this.localizedTime(0, 0, false)}${zone ? ` ${zone}` : ""}`;
    let result = text;
    if (this.seen.daylight) {
      const daylight = this.start.daylight;
      result =
        result === "today" && daylight === "night"
          ? "tonight"
          : result === "today"
            ? `this ${daylight}`
            : `${result} ${daylight}`;
    }
    if (this.seen.daylight || this.seen.hours || this.seen.minutes) {
      const hour = this.hours % 12 ? this.hours % 12 : 12;
      const minutes =
        this.seen.minutes || this.minutes
          ? `:${this.minutes < 10 ? `0${this.minutes}` : this.minutes}`
          : "";
      const showMinutes = Boolean(this.seen.minutes || this.minutes);
      result = isEnglishLocale(this.parser.options.locale)
        ? `${result} at ${hour}${minutes}${this.hours < 12 ? " am" : " pm"}${zone ? ` ${zone}` : ""}`
        : `${result} ${this.localizedTime(this.hours, this.minutes, showMinutes)}${zone ? ` ${zone}` : ""}`;
    }
    return result;
  }

  private localizedTime(hours: number, minutes: number, showMinutes: boolean) {
    return localeDateFormatterFor(this.parser.options.locale, {
      hour: "numeric",
      minute: showMinutes ? "2-digit" : undefined,
    }).format(new Date(2000, 0, 1, hours, minutes));
  }

  private formatZone() {
    if (this.zoneLabel === null) {
      const token = this.zoneToken ?? "";
      const resolved = resolveZone(token);
      this.zoneLabel = resolved.placeShorthand
        ? `in ${PLACE_SHORTHANDS[token.toUpperCase()]}`
        : resolved.placeName
          ? `in ${titleCase(token.replace(/_/g, " "))}`
          : token.toUpperCase();
    }
    return this.zoneLabel;
  }

  private timeConfidence() {
    let confidence = 1;
    const start = this.start;
    if (!this.seen.hours && (this.seen.minutes || this.seen.ampm))
      confidence *= 0;
    if (this.seen.daylight) {
      if (
        (start.daylight === "morning" && this.hours > 12) ||
        (start.daylight === "afternoon" && (this.hours < 12 || this.hours > 20))
      ) {
        confidence *= 0;
      } else if (start.daylight === "evening") {
        if (this.hours < 15) confidence *= 0;
        else if (this.hours !== 20) confidence *= 0.9;
      } else if (
        start.daylight === "night" &&
        this.hours > 6 &&
        this.hours < 15
      ) {
        confidence *= 0;
      }
    }
    if (this.zoneToken) {
      if (this.seen.hours || this.seen.daylight) {
        confidence *= getZoneTables().preferredZoneTokens.includes(
          this.zoneToken,
        )
          ? 0.025
          : 0.01;
      } else {
        confidence *= 0;
      }
    }
    if (this.seen.time && this.seen.hours) confidence *= 0;
    if ((this.seen.hours || this.seen.daylight) && !this.seen.day)
      confidence *= 0.1;
    const roundMinutes = [0, 15, 30, 45];
    const defaultMinutes = this.parser.options.defaultTime.minutes || 0;
    if (defaultMinutes && !roundMinutes.includes(defaultMinutes))
      roundMinutes.push(defaultMinutes);
    if (!roundMinutes.includes(this.minutes)) confidence *= 0.1;
    if (this.hours < 7 || this.hours > 19) confidence *= 0.5;
    if (start.hourLength === 4) return 0.1 * confidence;
    if (this.seen.hours || this.seen.daylight)
      return (
        confidence *
        (0.1 + 0.15 * (Number(this.seen.minutes) + Number(this.seen.ampm)))
      );
    return confidence;
  }

  private meridiemConfidence() {
    return this.start.hours !== null && this.start.hours > 12 && this.start.ampm
      ? 0
      : 1;
  }
}

function daylightHours(daylight: string) {
  if (daylight === "morning") return 8;
  if (daylight === "afternoon") return 13;
  if (daylight === "evening" || daylight === "night") return 20;
  return undefined;
}

function adjustForMeridiem(hours: number, meridiem: string) {
  if (meridiem === "pm" && hours < 12) return hours + 12;
  if (meridiem === "am" && hours >= 12) return hours - 12;
  return hours;
}

type Suggestor = (word: string, numeric: number) => Token[];

class TimeParser {
  readonly options: ResolvedOptions;
  readonly now: Date;
  private readonly suggestors: ReadonlyArray<readonly [string, Suggestor]>;
  private readonly suggestorByType: Map<string, Suggestor>;

  constructor(now: Date, options: ResolvedOptions) {
    this.now = new Date(now.getTime());
    this.options = options;
    this.suggestors = this.buildSuggestors();
    this.suggestorByType = new Map(this.suggestors);
  }

  zonedInstant(date: Date, token: string, hours: number, minutes: number) {
    if (getZoneTables().spelledOutZones.has(token)) return null;
    const zone = resolveZone(token).zone;
    if (!zone) return null;
    const wall = Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      hours,
      minutes,
    );
    return instantInZone(wall, zone);
  }

  suggest(input: string) {
    let text = normalizeLocalizedDigits(input, this.options.locale);
    if (this.options.locale.toLowerCase().startsWith("ja")) {
      const japaneseDate = text.match(/^\s*(\d{1,2})月(\d{1,2})日?\s*$/u);
      const month = japaneseDate
        ? MONTH_NAMES[Number(japaneseDate[1]) - 1]
        : undefined;
      if (japaneseDate && month) text = `${month} ${japaneseDate[2]}`;
    }
    if (this.options.locale.toLowerCase().startsWith("ar")) {
      text = text
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .replace(/(^|\s)صباحا?(?=\s|$)/gu, "$1am")
        .replace(/(^|\s)مساءا?(?=\s|$)/gu, "$1pm");
    }
    if (/^[a12]? *$/.test(text)) text = `in ${text}`;
    for (const [from, to] of INPUT_REWRITES) {
      text = text.toLowerCase().replace(from, to);
    }
    switch (text.toLowerCase().trim()) {
      case "tod":
      case "toda":
        text = "today";
        break;
      case "nig":
      case "nigh":
      case "night":
      case "tn":
        text = "tonight";
        break;
    }
    if ("after".startsWith(text) && text !== "a") text = "afternoon";
    if (/^next mon$/i.test(text.trim())) text = "next monday";

    let compactResults: Interpretation[] = [];
    const expandedWords = text.split(" ").map((word) => {
      let digitEnd = 0;
      while (
        digitEnd < word.length &&
        word.charCodeAt(digitEnd) >= 48 &&
        word.charCodeAt(digitEnd) <= 57
      ) {
        digitEnd += 1;
      }
      if (digitEnd !== 3 && digitEnd !== 4) return word;
      const digits = word.slice(0, digitEnd);
      const splitAt = digitEnd - 2;
      const hourStr = digits.slice(0, splitAt);
      const minStr = digits.slice(splitAt);
      const hourNum = Number(hourStr);
      const minNum = Number(minStr);
      if (hourNum >= 0 && hourNum < 24 && minNum >= 0 && minNum < 60) {
        return `${hourStr}:${minStr}${word.slice(digitEnd)}`;
      }
      return word;
    });
    const clockText = expandedWords.join(" ");
    if (clockText !== text) compactResults = this.run(clockText).slice(0, 2);

    let results = this.run(text).slice(0, 3);
    if (compactResults.length) {
      results = uniqueBy(
        uniqueBy([...compactResults, ...results.slice(0, 1)], (result) =>
          dateKey(result.date),
        ),
        (result) => result.label,
      );
    }
    return results;
  }

  private run(text: string) {
    const grammar = grammarFor(this.options.monthBeforeDay);
    return this.output(this.parse(this.tokenize(text), grammar), grammar);
  }

  private buildSuggestors(): Array<readonly [string, Suggestor]> {
    const options = this.options;
    const now = this.now;
    const list: Array<readonly [string, Suggestor]> = [
      [
        "quantity",
        (word, numeric) => {
          if (Number.isNaN(numeric) && word) {
            const exact = NUMBER_WORDS.includes(word);
            const vocabulary: string[] = ["", ...NUMBER_WORDS];
            TENS_WORDS.forEach((tens, index) => {
              vocabulary[(index + 1) * 10] = tens;
            });
            return prefixFilter(word, vocabulary).map((value) => ({
              type: "quantity",
              value,
              parsed: vocabulary.indexOf(value),
              confidence: exact && word !== value ? 5e-4 : 0.05,
            }));
          }
          return !Number.isNaN(numeric) &&
            numeric < 1000 &&
            word.length < 4 &&
            word.charAt(0) !== "0"
            ? [{ type: "quantity", value: word, parsed: numeric }]
            : [];
        },
      ],
      [
        "hour",
        (word, numeric) => {
          const hourToken = (value: string | number): Token => ({
            type: "hour",
            value: String(value),
            parsed: parseInt(String(value), 10),
          });
          if (Number.isNaN(numeric) && word) {
            return NAMED_TIMES.filter(([name]) => name.startsWith(word)).map(
              ([, time]) => hourToken(time),
            );
          }
          if (word.length >= 4)
            return numeric <= 2400 && numeric % 100 < 60
              ? [hourToken(word)]
              : [];
          if (word.length === 3) {
            if (numeric > 240) return [];
            return options.minuteResolution >= 10 || numeric === 240
              ? [hourToken(`${word}0`)]
              : [hourToken(`${word}0`), hourToken(`${word}5`)];
          }
          if (word === "1" || word === "2")
            return [hourToken(numeric), hourToken(numeric + 12)];
          const hours = prefixFilter(word, HOUR_NUMBERS);
          if (numeric <= 12 && numeric > 0) hours.push(String(numeric + 12));
          return hours.map(hourToken);
        },
      ],
      [
        "day",
        (word, numeric) => {
          if (Number.isNaN(numeric) && word) {
            if ("day".indexOf(word) === 0)
              return [{ type: "dayword", value: "day", parsed: 0 }];
            return prefixFilter(word, ORDINAL_WORDS).map((value) => ({
              type: "day",
              value,
              parsed: ORDINAL_WORDS.indexOf(value) + 1,
              confidence: 0.05,
            }));
          }
          if (Number.isNaN(numeric)) return [];
          return prefixFilter(word, DAY_NUMBERS).map((value) => ({
            type: "day",
            value,
            parsed: parseInt(value, 10),
          }));
        },
      ],
      [
        "month",
        (word, numeric) => {
          if (Number.isNaN(numeric) || !word) {
            return prefixFilter(
              word,
              MONTH_NAMES.map((name) => name.toLowerCase()),
            ).map((value) => ({
              type: "month",
              value,
              parsed: MONTH_NAMES.findIndex(
                (name) => name.toLowerCase() === value,
              ),
            }));
          }
          return prefixFilter(word, MONTH_NUMBERS).map((value) => ({
            type: "month",
            value,
            parsed: parseInt(value, 10) - 1,
          }));
        },
      ],
      [
        "minute",
        (word, numeric) => {
          if (Number.isNaN(numeric)) return [];
          let values: string[];
          if (
            word.length > 2 ||
            numeric >= 60 ||
            numeric !== Math.round(numeric)
          )
            values = [];
          else if (word.length === 2) values = [word];
          else if (word.length === 0) values = ["00", "30"];
          else if (numeric < 6)
            values =
              options.minuteResolution >= 10
                ? [`${word}0`]
                : [`${word}0`, `${word}5`];
          else values = [`0${word}`];
          return values.map((value) => ({
            type: "minute",
            value,
            parsed: parseInt(value, 10),
          }));
        },
      ],
      [
        "year",
        (word, numeric) => {
          if (Number.isNaN(numeric)) return [];
          const year = now.getFullYear();
          const shortYear = year % 100;
          const values =
            word.length === 4 &&
            ((numeric >= year && numeric - year < 10) ||
              (numeric <= year && year - numeric < 10))
              ? [word]
              : prefixFilter(
                  word,
                  [
                    shortYear,
                    shortYear + 1,
                    shortYear + 2,
                    year,
                    year + 1,
                    year + 2,
                  ].map(String),
                );
          return values.map((value) => ({
            type: "year",
            value,
            parsed: parseInt(value, 10),
          }));
        },
      ],
      [
        "timezone",
        (word) => {
          const tokens = getZoneTables().zoneTokens;
          return prefixFilter(word, tokens).map((value) => ({
            type: "timezone",
            value,
            parsed: tokens.indexOf(value),
          }));
        },
      ],
    ];
    const localized = localizedVocabularyFor(options.locale);
    if (localized.monthNames.length) {
      list.push([
        "month",
        (word, numeric) => {
          if (word && !Number.isNaN(numeric)) return [];
          return localized.monthNames
            .filter((name) => name.startsWith(word))
            .map((name) => ({
              type: "month",
              value: name,
              parsed: localized.monthIndexByName.get(name) ?? 0,
            }));
        },
      ]);
      list.push([
        "monthname",
        (word) => {
          if (!word) return [];
          return localized.monthNames
            .filter((name) => name.startsWith(word))
            .map((name) => ({
              type: "monthname",
              value: name,
              parsed: localized.monthIndexByName.get(name) ?? 0,
            }));
        },
      ]);
    }
    if (localized.dayNames.length) {
      list.push([
        "dayname",
        (word) => {
          if (!word) return [];
          return localized.dayNames
            .filter((name) => name.startsWith(word))
            .map((name) => ({
              type: "dayname",
              value: name,
              parsed: localized.dayIndexByName.get(name) ?? 0,
            }));
        },
      ]);
    }
    if (localized.unitWords.length) {
      list.push([
        "unit",
        (word) => {
          if (!word) return [];
          return localized.unitWords
            .filter(([alias]) => alias.startsWith(word))
            .map(([alias, value], index) => ({
              type: "unit",
              value,
              parsed: index,
            }));
        },
      ]);
    }
    for (const [type, vocabulary] of VOCABULARY) {
      const localizedTokens =
        type === "time" && options.locale.toLowerCase().startsWith("de")
          ? [...vocabulary, "uhr"]
          : vocabulary;
      list.push([
        type,
        (word) =>
          prefixFilter(word, localizedTokens).map((match) => {
            const value = UNIT_ALIASES[match] ?? match;
            return { type, value, parsed: localizedTokens.indexOf(value) };
          }),
      ]);
    }
    return list;
  }

  private split(text: string) {
    const parts =
      text.toLowerCase().match(/(\d*\.\d)(?!\d)|\d+|\p{L}+|[:/\\\-@&–]/gu) ??
      [];
    return this.joinZoneWords(parts);
  }

  private joinZoneWords(parts: string[]) {
    const tables = getZoneTables();
    const first = parts
      .filter((part) => part !== "st")
      .find((part) => tables.multiWordZones.has(part));
    if (first !== undefined) {
      const at = parts.indexOf(first);
      const candidates = tables.multiWordZones.get(first) ?? [];
      let joined = [first];
      for (let index = at + 1; index < parts.length; index += 1) {
        const part = parts[index];
        if (part === undefined) break;
        const next = [...joined, part];
        const key = next.join("_");
        if (!candidates.some((candidate) => candidate.includes(key))) break;
        joined = next;
      }
      const following = parts[at + joined.length];
      if (
        tables.namedZoneTokens.includes(joined.join("_")) &&
        following !== undefined &&
        "time".startsWith(following)
      )
        parts.splice(at + joined.length, 1);
      parts.splice(at, joined.length, joined.join("_"));
    } else {
      const beforeLast = parts[parts.length - 2];
      const last = parts[parts.length - 1];
      if (
        beforeLast !== undefined &&
        last !== undefined &&
        tables.namedZoneTokens.includes(beforeLast) &&
        "time".startsWith(last)
      )
        parts.pop();
    }
    return parts;
  }

  private tokenize(text: string) {
    const parts = this.split(text);
    let afterQuantity = false;
    return parts.map((part, index) => {
      const numeric = parseFloat(part);
      let word = part === "weds" ? "wed" : part;
      if (index > 0 && afterQuantity && (word === "m" || word === "mi"))
        word = "minutes";
      afterQuantity = false;
      const alternatives: Token[] = [];
      for (const [type, suggest] of this.suggestors) {
        for (const alternative of suggest(word, numeric)) {
          if (alternative.type === "quantity") afterQuantity = true;
          const value = parseFloat(alternative.value);
          const hourMatch =
            type === "hour" && (value === numeric || value === numeric + 12);
          if (
            Number.isNaN(numeric) ||
            value === numeric ||
            index + 1 === parts.length ||
            hourMatch
          )
            alternatives.push(alternative);
        }
      }
      return alternatives;
    });
  }

  private parse(tokens: Token[][], grammar: Map<string, Rule>) {
    const parses: Parse[] = [];
    for (const rule of grammar.keys()) {
      for (const match of this.parseSlots(slotsFor(rule), tokens, false)) {
        parses.push({ rule, tokens: match });
      }
    }
    return parses;
  }

  private parseSlots(
    slots: readonly Slot[],
    tokens: readonly Token[][],
    forced: boolean,
  ): Token[][] {
    if (tokens.length === 0) return this.suggestSlot(slots, forced);
    const slot = slots[0];
    let results: Token[][] = [];
    if (slot?.optional) {
      results = results.concat(
        this.parseSlots(slots.slice(1), tokens, slot.forceSuggest),
      );
    }
    if (!slot) return results;
    for (const alternative of tokens[0] ?? []) {
      if (alternative.type !== slot.type) continue;
      const rest = this.parseSlots(
        slots.slice(1),
        tokens.slice(1),
        slot.forceSuggest,
      );
      for (const tail of rest) {
        results.push([
          { optional: slot.optional, tag: slot.tag, ...alternative },
          ...tail,
        ]);
      }
    }
    return results;
  }

  private suggestSlot(slots: readonly Slot[], forced: boolean): Token[][] {
    const slot = slots.find((part) =>
      forced ? !part.forceSuggest : !part.optional || part.disableSuggest,
    );
    if (!slot || slot.disableSuggest) return [[]];
    const suggest = this.suggestorByType.get(slot.type);
    if (!suggest) return [];
    return suggest("", 0).map((suggestion) => [
      {
        type: slot.type,
        tag: slot.tag,
        value: suggestion.value,
        guessed: !forced,
        suggested: true,
        parsed: suggestion.parsed,
      },
    ]);
  }

  private output(parses: readonly Parse[], grammar: Map<string, Rule>) {
    const interpreted = parses.map((parse) => {
      const rule = grammar.get(parse.rule);
      if (!rule) throw new Error(`Unknown time rule "${parse.rule}"`);
      const result = this.interpret(rule.interpreter, parse);
      result.confidence *= rule.confidence;
      result.confidence *= this.dateConfidence(result.date);
      result.confidence *= tokenConfidence(result.tokens);
      return result;
    });
    let best = 0;
    for (const result of interpreted) {
      const confidence = result.confidence || 0;
      if (confidence > best) best = confidence;
    }
    const nowTime = this.now.getTime();
    const kept = interpreted
      .filter((result) => {
        const inFuture = result.date.getTime() >= nowTime;
        return (
          !textualOverlap(result) &&
          (this.options.allowPastDates || inFuture) &&
          result.confidence > best / 3
        );
      })
      .sort((left, right) =>
        left.date < right.date ? -1 : left.date > right.date ? 1 : 0,
      );
    const byConfidence = uniqueBy(kept, (result) => result.label).sort(
      (left, right) =>
        left.confidence < right.confidence
          ? 1
          : left.confidence > right.confidence
            ? -1
            : 0,
    );
    return uniqueBy(byConfidence, (result) => dateKey(result.date));
  }

  private interpret(interpreter: Interpreter, parse: Parse) {
    if (interpreter === "relative") return this.relative(parse);
    if (interpreter === "subsequent") return this.subsequent(parse);
    return this.absolute(parse);
  }

  private relative(parse: Parse): Interpretation {
    const { tokens } = parse;
    let date = new Date(this.now.getTime());
    let quantity = 1;
    let article = true;
    const description: string[] = [];
    let confidence = 1;
    let lastTyped: string | null = null;
    let previousUnit: string | null = null;
    const amounts = {
      minutes: 0,
      hours: 0,
      days: 0,
      weekdays: 0,
      months: 0,
      years: 0,
    };
    const relativeAmounts: RelativeAmount[] = [];
    const time = new TimeOfDay(tokens, this);
    for (const [index, token] of tokens.entries()) {
      if (!token.guessed) lastTyped = token.type;
      switch (token.type) {
        case "a":
          quantity = 1;
          article = true;
          break;
        case "quantity":
          if (token.tag !== "duration" && token.tag !== "duration_and") {
            quantity = token.parsed;
            article = false;
          }
          break;
        case "unit":
          if (!Number.isNaN(quantity)) {
            switch (token.value) {
              case "minutes":
                amounts.minutes += quantity;
                break;
              case "hours":
                amounts.hours += quantity;
                break;
              case "days":
                amounts.weekdays += quantity;
                break;
              case "weeks":
                amounts.days += 7 * quantity;
                break;
              case "fortnights":
                confidence *= 0.1;
                amounts.days += 14 * quantity;
                break;
              case "months":
                amounts.months += quantity;
                break;
              case "years":
                amounts.years += quantity;
                break;
            }
            description.push(
              description.length === 0
                ? "in "
                : tokens.length === index + 1
                  ? " and "
                  : ", ",
            );
            description.push(
              article
                ? token.value === "hours"
                  ? "an "
                  : "a "
                : `${quantity} `,
            );
            const single = quantity === 1 || article;
            if (token.value === "days") {
              const word = this.options.businessDaysOnly ? "weekday" : "day";
              description.push(single ? word : `${word}s`);
            } else if (token.value) {
              description.push(
                single ? token.value.replace(/s$/, "") : token.value,
              );
            }
            article = true;
          }
          const relativeUnit = RELATIVE_UNITS[token.value];
          if (relativeUnit)
            relativeAmounts.push({ quantity, unit: relativeUnit });
          if (
            previousUnit &&
            !COMPATIBLE_UNIT_PAIRS.has(`${previousUnit}:${token.value}`)
          )
            confidence *= 0.01;
          previousUnit = token.value;
          break;
      }
    }
    if (lastTyped === "and") confidence *= 0.01;
    if (tokens[tokens.length - 1]?.type === "quantity") confidence *= 0.01;
    if (!description.length) confidence *= 0;
    if (amounts.months || amounts.years) {
      const targetMonth = (date.getMonth() + amounts.months) % 12;
      date.setMonth(date.getMonth() + amounts.months + 12 * amounts.years);
      const monthFraction = Number(
        (amounts.months % 1).toFixed(1).substring(2),
      );
      if (monthFraction !== 0) {
        const monthLength = new Date(
          date.getFullYear(),
          date.getMonth(),
          0,
        ).getDate();
        amounts.days = parseInt(String((monthFraction / 10) * monthLength), 10);
      } else if (date.getMonth() !== targetMonth) {
        date.setDate(0);
      }
    }
    if (amounts.days || amounts.weekdays) {
      if (this.options.businessDaysOnly) {
        const result = addDays(new Date(date), amounts.days);
        let remaining = amounts.weekdays;
        const weekdayAmount = relativeAmounts.find(
          ({ unit }) => unit === "day",
        );
        while (remaining > 0) {
          result.setDate(result.getDate() + 1);
          const weekday = result.getDay();
          if (weekday !== 0 && weekday !== 6) remaining -= 1;
          else if (weekdayAmount) weekdayAmount.quantity += 1;
        }
        date.setTime(result.getTime());
      } else {
        date.setDate(date.getDate() + amounts.days + amounts.weekdays);
      }
    }
    if (amounts.minutes || amounts.hours) {
      const elapsed =
        date.getTime() +
        Math.trunc(amounts.minutes + 60 * amounts.hours) * MINUTE;
      date.setTime(elapsed - (elapsed % MINUTE));
    } else {
      date = time.apply(date);
    }
    return {
      label: time.format(
        localizedRelativeLabel(this.options.locale, relativeAmounts) ??
          description.join(""),
      ),
      date,
      confidence: confidence * time.confidence(),
      rule: parse.rule,
      tokens,
      timezoneConverted: time.timezoneConverted(),
      someday: false,
    };
  }

  private advanceTimespan(date: Date, span: string) {
    switch (span) {
      case "week":
        date.setDate(date.getDate() + 8 - date.getDay());
        break;
      case "month":
        date.setDate(1);
        date.setMonth(date.getMonth() + 1);
        break;
      case "quarter": {
        const month = date.getMonth();
        const boundary = month + 3 - (month % 3);
        if (boundary === 12) date.setFullYear(date.getFullYear() + 1);
        date.setDate(1);
        date.setMonth(boundary % 12);
        break;
      }
      case "year":
        date.setDate(1);
        date.setMonth(0);
        date.setFullYear(date.getFullYear() + 1);
        break;
    }
  }

  private resolveNextWeekdayDelta(
    todayIso: number,
    targetIso: number,
    hasNext: boolean,
  ): number {
    if (!hasNext) {
      return todayIso < targetIso
        ? targetIso - todayIso
        : 7 - todayIso + targetIso;
    }
    if (targetIso >= todayIso) return targetIso - todayIso + 7;
    if (todayIso === 7) return targetIso === 6 ? 6 : targetIso + 7;
    return todayIso - targetIso > 3
      ? targetIso - todayIso + 14
      : targetIso - todayIso + 7;
  }

  private subsequent(parse: Parse): Interpretation {
    const { tokens } = parse;
    const baseline = this.now;
    let targetDate = new Date(baseline.getTime());
    const clock = new TimeOfDay(tokens, this);
    const hadExplicitTime = clock.hasSeenTime();
    let hasNextPrefix = false;
    let dateWasSpecified = false;
    let isSomeday = false;
    let score = 1;
    const parts: string[] = [];
    const english = isEnglishLocale(this.options.locale);

    for (const tok of tokens) {
      if (tok.type === "next") {
        hasNextPrefix = true;
      } else if (tok.type === "timespan") {
        if (hasNextPrefix) {
          this.advanceTimespan(targetDate, tok.value);
          parts.push(`next ${tok.value}`);
        }
        dateWasSpecified = true;
      } else if (tok.type === "dayname") {
        const mark = parts.length;
        const delta = this.resolveNextWeekdayDelta(
          baseline.getDay() || 7,
          tok.parsed || 7,
          hasNextPrefix,
        );
        targetDate.setDate(targetDate.getDate() + delta);
        if (english) {
          if (hasNextPrefix) parts.push("next ");
          else if (!this.options.skipPrepositions) parts.push("on ");
          parts.push(capitalize(tok.value));
        } else {
          parts.length = mark;
          parts.push(
            localeDateFormatterFor(this.options.locale, {
              weekday: "long",
              day: hasNextPrefix ? "numeric" : undefined,
              month: hasNextPrefix ? "long" : undefined,
            }).format(targetDate),
          );
        }
        dateWasSpecified = true;
      } else if (tok.type === "monthname") {
        const curMonth = baseline.getMonth();
        const wantMonth = tok.parsed;
        targetDate.setDate(1);
        targetDate.setMonth(wantMonth);
        const yearBump = hasNextPrefix
          ? wantMonth >= curMonth
            ? 1
            : curMonth - wantMonth > 8
              ? 2
              : 1
          : wantMonth <= curMonth
            ? 1
            : 0;
        if (yearBump)
          targetDate.setFullYear(targetDate.getFullYear() + yearBump);
        if (english) {
          parts.push(hasNextPrefix ? "next " : "to ");
          parts.push(
            hasNextPrefix ? capitalize(tok.value) : `${capitalize(tok.value)} `,
          );
        } else {
          parts.push(
            localeDateFormatterFor(this.options.locale, {
              month: "long",
              ...(hasNextPrefix ? { year: "numeric" as const } : {}),
            }).format(targetDate),
          );
        }
        dateWasSpecified = true;
      } else if (tok.type === "quartername") {
        const curQ = Math.floor(baseline.getMonth() / 3) + 1;
        const wantQ = tok.parsed + 1;
        targetDate.setDate(1);
        targetDate.setMonth((wantQ - 1) * 3);
        if (hasNextPrefix || curQ >= wantQ) {
          targetDate.setFullYear(targetDate.getFullYear() + 1);
        }
        if (hasNextPrefix) {
          parts.push("next ", `Q${wantQ}`);
        } else {
          if (!this.options.skipPrepositions) parts.push("in ");
          parts.push(`Q${wantQ} `);
        }
        dateWasSpecified = true;
      } else if (tok.type === "year") {
        targetDate.setFullYear(Number(tok.value));
        if (!dateWasSpecified) {
          targetDate.setMonth(0);
          targetDate.setDate(1);
        }
        parts.push(tok.value);
      } else if (tok.type === "tomorrow") {
        targetDate.setDate(targetDate.getDate() + 1);
        parts.push("tomorrow");
        dateWasSpecified = true;
      } else if (tok.type === "tonight" || tok.type === "today") {
        parts.push("today");
        dateWasSpecified = true;
      } else if (tok.type === "someday") {
        parts.push(tok.value);
        targetDate.setTime(SOMEDAY_TIME);
        isSomeday = true;
      }
    }

    const baseDay = new Date(targetDate.getTime());
    targetDate = clock.apply(targetDate);
    if (clock.hasSeenTime() && !dateWasSpecified) {
      const hoursDelta = Math.ceil(
        Math.abs(targetDate.getTime() - baseline.getTime()) / HOUR,
      );
      if (hoursDelta > 24 || targetDate.getTime() <= baseline.getTime()) {
        parts.push("tomorrow");
        baseDay.setDate(baseDay.getDate() + (hoursDelta > 24 ? 2 : 1));
        targetDate = clock.apply(baseDay);
      } else {
        parts.push("today");
      }
    }
    if (hadExplicitTime && parts.at(-1) === "today" && targetDate >= baseline) {
      score /= this.dateConfidence(targetDate);
    }

    return {
      label: localizeRelativeDayPrefix(
        clock.format(parts.join("")),
        this.options.locale,
      ),
      date: targetDate,
      confidence: score * clock.confidence(),
      rule: parse.rule,
      tokens,
      timezoneConverted: clock.timezoneConverted(),
      someday: isSomeday,
    };
  }

  private resolveAbsoluteCalendarDate(tokens: Parse["tokens"], baseline: Date) {
    const order: Record<string, number> = {};
    let explicitYear = false;
    let daySpecified = false;
    let overflowed = false;
    let wantedDay: number | undefined;
    let wantedWeekday: number | undefined;
    let wantedOrdinal: string | undefined;

    const candidate = new Date(baseline.getTime());
    tokens.forEach((tok, idx) => {
      if (!tok.value) return;
      order[tok.type] = idx + 1;
      switch (tok.type) {
        case "year": {
          const baseYear = tok.parsed < 2000 ? tok.parsed + 2000 : tok.parsed;
          const adjustedYear =
            overflowed && candidate.getMonth() === 0 ? baseYear + 1 : baseYear;
          const snapshotDay = candidate.getDate();
          candidate.setFullYear(adjustedYear);
          overflowed = overflowed || candidate.getDate() !== snapshotDay;
          explicitYear = !tok.guessed;
          break;
        }
        case "month": {
          if (overflowed) {
            candidate.setMonth(tok.parsed + 1);
          } else {
            if (!daySpecified) candidate.setDate(1);
            candidate.setMonth(tok.parsed);
            overflowed = candidate.getMonth() !== tok.parsed;
          }
          break;
        }
        case "day": {
          wantedDay = tok.parsed;
          candidate.setDate(tok.parsed);
          overflowed = overflowed || candidate.getDate() !== tok.parsed;
          daySpecified = true;
          break;
        }
        case "dayname":
          wantedWeekday = tok.parsed;
          break;
        case "th":
          wantedOrdinal = tok.value;
          break;
      }
    });

    if (overflowed) candidate.setDate(0);
    if (candidate.getTime() < baseline.getTime()) {
      if (order.day && order.month && !explicitYear) {
        const snapshotDay = candidate.getDate();
        candidate.setFullYear(candidate.getFullYear() + 1);
        if (candidate.getDate() !== snapshotDay) candidate.setDate(0);
      } else if (!order.day && !order.month) {
        candidate.setDate(candidate.getDate() + 1);
      }
    }
    if (explicitYear && !order.day) {
      candidate.setMonth(0, 1);
    }

    return {
      candidate,
      order,
      explicitYear,
      wantedDay,
      wantedWeekday,
      wantedOrdinal,
    };
  }

  private absolute(parse: Parse): Interpretation {
    const { tokens } = parse;
    const baseline = this.now;
    const clock = new TimeOfDay(tokens, this);
    const {
      candidate,
      order,
      explicitYear,
      wantedDay,
      wantedWeekday,
      wantedOrdinal,
    } = this.resolveAbsoluteCalendarDate(tokens, baseline);

    const suffix = ORDINAL_SUFFIX[candidate.getDate()] ?? "th";
    const multipliers: number[] = [];
    if (wantedDay && candidate.getDate() !== wantedDay) multipliers.push(0.1);
    if (
      wantedWeekday !== undefined &&
      !Number.isNaN(wantedWeekday) &&
      candidate.getDay() !== wantedWeekday
    ) {
      multipliers.push(0.1);
    }
    if (wantedOrdinal && wantedOrdinal === suffix) multipliers.push(12);
    if (candidate.getTime() - baseline.getTime() > 3 * DAY) {
      multipliers.push(0.8);
    }
    if (order.hour || order.minute) multipliers.push(0.1);
    const score = multipliers.reduce((acc, factor) => acc * factor, 1);

    const includeYear =
      explicitYear || candidate.getFullYear() !== baseline.getFullYear();
    const formatted = this.formatAbsoluteDateLabel(
      candidate,
      suffix,
      wantedWeekday,
      order,
      includeYear,
    );

    return {
      label: clock.format(formatted).trim(),
      date: clock.apply(candidate),
      confidence: score * clock.confidence(),
      rule: parse.rule,
      tokens,
      timezoneConverted: clock.timezoneConverted(),
      someday: false,
    };
  }

  private formatAbsoluteDateLabel(
    date: Date,
    suffix: string,
    weekday: number | undefined,
    order: Record<string, number>,
    includeYear: boolean,
  ): string {
    if (!isEnglishLocale(this.options.locale)) {
      return localeDateFormatterFor(this.options.locale, {
        weekday: weekday !== undefined ? "long" : undefined,
        day: "numeric",
        month: "long",
        year: includeYear ? "numeric" : undefined,
      }).format(date);
    }
    const dayText = this.options.hideSuffixes
      ? String(date.getDate())
      : `${date.getDate()}${suffix}`;
    const monthText = MONTH_NAMES[date.getMonth()] ?? "";
    const prep = this.options.skipPrepositions ? "" : "on";
    const head =
      weekday !== undefined
        ? `${prep} ${DAY_NAMES[date.getDay()]} `
        : `${prep} `;
    const dayBeforeMonth = Boolean(
      order.dayname ||
      (order.day !== undefined &&
        order.month !== undefined &&
        order.day < order.month),
    );
    const body = dayBeforeMonth
      ? `${dayText} ${monthText}`
      : `${monthText} ${dayText}`;
    return includeYear
      ? `${head}${body} ${date.getFullYear()}`
      : `${head}${body}`;
  }

  dateConfidence(date: Date) {
    let days = (date.getTime() - this.now.getTime()) / DAY;
    if (this.options.allowPastDates) days = Math.abs(days);
    const highSlope = (value: number) => 0.8 * Math.exp(-0.08 * value);
    const lowSlope = (value: number) =>
      Math.pow(value, 0.25) * Math.exp(1 - Math.pow(value + 6, 0.25));
    if (days < 0) return 1e-5;
    if (days < 5) return highSlope(days);
    return (lowSlope(days) * highSlope(5)) / lowSlope(5);
  }
}

function tokenConfidence(tokens: readonly Token[]) {
  let count = 0;
  let guessed = 0;
  let optional = 0;
  let product = 1;
  for (const token of tokens) {
    count += 1;
    guessed += 0.75 * Number(Boolean(token.guessed));
    optional += 0.9 * Number(Boolean(token.optional));
    product *= token.confidence || 1;
  }
  return (product * (count - guessed - optional)) / count;
}

function textualOverlap({ rule, label, tokens }: Interpretation) {
  if (!rule.includes("am? in?") || !label.includes("pm")) return false;
  const usedAfter = tokens.some(({ value }) => value === "after");
  return usedAfter && tokens.every(({ type }) => type !== "am");
}

function localizedRelativeLabel(
  locale: string,
  amounts: readonly RelativeAmount[],
): string | null {
  if (isEnglishLocale(locale) || !amounts.length) return null;
  const formatter = relativeTimeFormatterFor(locale);
  if (amounts.length === 1) {
    const amount = amounts[0];
    return amount ? formatter.format(amount.quantity, amount.unit) : null;
  }
  const joined = listFormatterFor(locale).format(
    amounts.map((amount) =>
      unitFormatterFor(locale, amount.unit).format(amount.quantity),
    ),
  );
  const reference = formatter.formatToParts(1, "hour");
  const firstValue = reference.findIndex((part) => part.type !== "literal");
  const lastValue = reference.reduce(
    (last, part, index) => (part.type === "literal" ? last : index),
    -1,
  );
  const prefix = reference
    .slice(0, firstValue)
    .map((part) => part.value)
    .join("");
  const suffix = reference
    .slice(lastValue + 1)
    .map((part) => part.value)
    .join("");
  return `${prefix}${joined}${suffix}`;
}

function isEnglishLocale(locale: string) {
  return locale.split("-")[0]?.toLowerCase() === "en";
}

export function suggestTimes(
  input: string,
  options: TimeSuggestOptions = {},
): TimeSuggestion[] {
  const now = options.now ?? new Date();
  if (!Number.isFinite(now.getTime())) return [];
  const parser = new TimeParser(now, {
    locale: options.locale ?? "en-US",
    defaultTime: options.defaultTime ?? { hours: 7, minutes: 0 },
    monthBeforeDay:
      options.monthBeforeDay ?? monthBeforeDayFor(options.locale ?? "en-US"),
    businessDaysOnly: options.businessDaysOnly ?? false,
    skipPrepositions: options.skipPrepositions ?? false,
    allowPastDates: options.allowPastDates ?? false,
    hideSuffixes: options.hideSuffixes ?? false,
    minuteResolution: options.minuteResolution ?? 1,
  });
  return parser.suggest(input).map((result) => ({
    label: result.label,
    date: result.date,
    confidence: result.confidence,
    timezoneConverted: result.timezoneConverted,
    someday: result.someday,
  }));
}
