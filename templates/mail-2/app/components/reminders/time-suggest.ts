import {
  listIanaZones,
  PLACE_SHORTHANDS,
  PLACE_ZONES,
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

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const MAX_RESULTS = 3;
const SOMEDAY = { y: 2096, m: 9, d: 2 };

const WEEKDAY_WORDS = [
  ["sunday", "sun"],
  ["monday", "mon"],
  ["tuesday", "tues", "tue"],
  ["wednesday", "weds", "wed"],
  ["thursday", "thurs", "thur", "thu"],
  ["friday", "fri"],
  ["saturday", "sat"],
];
const NEXT_SHIFT_LIMIT = [6, 3, 3, 3, 4, 5, 5];
const MONTH_WORDS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const EN_WEEKDAYS = WEEKDAY_WORDS.map((w) => cap(defined(w[0])));
const EN_MONTHS = MONTH_WORDS.map(cap);
const SINGLE_LETTER_MONTHS = new Set(["j", "n"]);

type Unit = "minute" | "hour" | "day" | "week" | "month" | "year";
const UNITS: Array<{ unit: Unit; words: string[]; prior: number }> = [
  {
    unit: "minute",
    words: ["minute", "minutes", "mins", "min", "m"],
    prior: 0.72,
  },
  { unit: "hour", words: ["hour", "hours", "hrs", "hr", "h"], prior: 0.716 },
  { unit: "day", words: ["day", "days", "d"], prior: 0.68 },
  { unit: "week", words: ["week", "weeks", "wks", "wk", "w"], prior: 0.486 },
  { unit: "month", words: ["month", "months", "mo"], prior: 0.404 },
  { unit: "year", words: ["year", "years", "yrs", "yr", "y"], prior: 0.108 },
];
const UNIT_MS: Partial<Record<Unit, number>> = {
  minute: MINUTE,
  hour: HOUR,
};

const NUMBER_WORDS: Array<[string, number]> = [
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["seven", 7],
  ["eight", 8],
  ["nine", 9],
  ["ten", 10],
  ["eleven", 11],
  ["twelve", 12],
  ["thirteen", 13],
  ["fourteen", 14],
  ["fifteen", 15],
  ["sixteen", 16],
  ["seventeen", 17],
  ["eighteen", 18],
  ["nineteen", 19],
  ["twenty", 20],
  ["thirty", 30],
  ["forty", 40],
  ["fifty", 50],
  ["sixty", 60],
  ["seventy", 70],
  ["eighty", 80],
  ["ninety", 90],
];

const PERIODS = [
  { word: "morning", hour: 8 },
  { word: "afternoon", hour: 13 },
  { word: "evening", hour: 20 },
];

const NAMED_CLOCKS: Array<{
  words: string[];
  h: number;
  mi: number;
  text: string;
}> = [
  { words: ["noon", "midday"], h: 12, mi: 0, text: "at 12 pm" },
  { words: ["midnight"], h: 23, mi: 59, text: "at midnight" },
  { words: ["lunch"], h: 12, mi: 0, text: "at 12 pm" },
  { words: ["dinner"], h: 19, mi: 0, text: "at 7 pm" },
];

function defined<T>(value: T | null | undefined): T {
  if (value === undefined || value === null)
    throw new TypeError("expected a value");
  return value;
}

function cap(word: string) {
  return defined(word[0]).toUpperCase() + word.slice(1);
}

interface Ctx {
  now: number;
  locale: string;
  english: boolean;
  monthFirst: boolean;
  deftH: number;
  deftM: number;
  business: boolean;
  skipPrep: boolean;
  allowPast: boolean;
  hideSuffix: boolean;
}

interface Wall {
  y: number;
  m: number;
  d: number;
  h: number;
  mi: number;
}

type Tk = { s: string; k: "n" | "w" | "o" };

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();
function wallIn(zone: string, at: number): Wall {
  let f = zoneFormatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
    zoneFormatters.set(zone, f);
  }
  const v: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(at)))
    if (p.type !== "literal") v[p.type] = Number(p.value);
  return {
    y: defined(v.year),
    m: defined(v.month) - 1,
    d: defined(v.day),
    h: defined(v.hour) % 24,
    mi: defined(v.minute),
  };
}

const utcOfWall = (w: Wall) => Date.UTC(w.y, w.m, w.d, w.h, w.mi);

function instantOf(zone: string | null, w: Wall): number {
  if (zone === null) return new Date(w.y, w.m, w.d, w.h, w.mi).getTime();
  const guess = utcOfWall(w);
  const skew = (t: number) => utcOfWall(wallIn(zone, t)) - t;
  return guess - skew(guess - skew(guess));
}

function wallOf(zone: string | null, at: number): Wall {
  if (zone !== null) return wallIn(zone, at);
  const d = new Date(at);
  return {
    y: d.getFullYear(),
    m: d.getMonth(),
    d: d.getDate(),
    h: d.getHours(),
    mi: d.getMinutes(),
  };
}

function shiftDays(w: Wall, n: number): Wall {
  const d = new Date(Date.UTC(w.y, w.m, w.d + n));
  return { ...w, y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
}

const monthLength = (y: number, m: number) =>
  new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const dayIndex = (w: Wall) => Math.round(Date.UTC(w.y, w.m, w.d) / DAY);
const weekdayOf = (w: Wall) => new Date(Date.UTC(w.y, w.m, w.d)).getUTCDay();

function ordinal(n: number) {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
}

function asciiDigits(text: string) {
  return text.replace(/\p{Nd}/gu, (ch) => {
    const cp = defined(ch.codePointAt(0));
    let zero = cp;
    while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero -= 1;
    return String((cp - zero) % 10);
  });
}

function tokenize(input: string) {
  const text = asciiDigits(input.toLowerCase());
  const trimmed = text.replace(/^ +| +$/g, "");
  const toks: Tk[] = [];
  const re =
    /(\d+)(?:st|nd|rd|th)(?![\p{L}])|q[1-4](?!\d)|\d+(?:[./:-]\d+)*[./:-]?|[\p{L}\p{M}]+|@/gu;
  for (const m of trimmed.matchAll(re)) {
    if (m[1] !== undefined) toks.push({ s: m[1], k: "o" });
    else
      toks.push({
        s: m[0] === "@" ? "at" : m[0],
        k: /^\d/.test(m[0]) ? "n" : "w",
      });
  }
  if (toks.length > 1)
    for (const tok of toks)
      if (tok.k === "n" && /^\d{1,2}\.$/.test(tok.s))
        tok.s = tok.s.slice(0, -1);
  return { toks, blank: trimmed === "", spaced: /\s$/.test(text) };
}

const prefixOf = (word: string, tok: string, min = 1) =>
  tok.length >= min && word.startsWith(tok);

const formatOrderCache = new Map<string, boolean>();
export function monthBeforeDayFor(locale: string): boolean {
  const cached = formatOrderCache.get(locale);
  if (cached !== undefined) return cached;
  let result: boolean;
  try {
    const parts = new Intl.DateTimeFormat(locale).formatToParts(
      new Date(2025, 1, 3),
    );
    result =
      parts.findIndex((p) => p.type === "month") <
      parts.findIndex((p) => p.type === "day");
  } catch {
    result = locale === "en-US";
  }
  formatOrderCache.set(locale, result);
  return result;
}

const nearness = (days: number) => 1 / (1 + Math.max(0, days) / 60);

function dayCompletions(token: string, final: boolean): number[] {
  const n = Number(token);
  const out = [n];
  if (final && token.length === 1 && n >= 1 && n <= 3)
    for (let k = 0; k <= 9; k += 1) out.push(n * 10 + k);
  return out.filter((d) => d >= 1 && d <= 31);
}

function monthDayList(
  ctx: Ctx,
  today: Wall,
  m: number,
  days: number[],
  dayFirst: boolean,
  year: number | null,
): DayPick[] {
  const picks: DayPick[] = [];
  for (const d of days) {
    let w = upcomingFor(today, m, d);
    if (year !== null) {
      const typed = {
        y: year,
        m,
        d: Math.min(d, monthLength(year, m)),
        h: 0,
        mi: 0,
      };
      if (dayIndex(typed) >= dayIndex(today)) w = typed;
    }
    if (d > monthLength(w.y, m) && d !== days[0]) continue;
    picks.push({
      w,
      text: dateText(ctx, w, today, dayFirst, false),
      score:
        0.25 *
        nearness(dayIndex(w) - dayIndex(today)) *
        (d === days[0] ? 1 : 0.9),
    });
  }
  return picks;
}

function weekdayNumberDates(
  ctx: Ctx,
  today: Wall,
  wd: number,
  n: number,
): DayPick[] {
  const picks: DayPick[] = [];
  const add = (w: Wall) => {
    const text = ctx.english
      ? `${ctx.skipPrep ? "" : "on "}${EN_WEEKDAYS[wd]} ${ctx.hideSuffix ? w.d : ordinal(w.d)} ${EN_MONTHS[w.m]}${w.y !== today.y ? ` ${w.y}` : ""}`
      : dateText(ctx, w, today, true, true);
    picks.push({ w, text, score: 0.045 - dayIndex(w) * 1e-9 });
  };
  if (ctx.monthFirst) {
    if (n < 1 || n > 12) return picks;
    const year = today.m < n - 1 ? today.y : today.y + 1;
    for (let d = 1; d <= monthLength(year, n - 1); d += 1) {
      const w = { y: year, m: n - 1, d, h: 0, mi: 0 };
      if (weekdayOf(w) === wd && dayIndex(w) > dayIndex(today)) add(w);
    }
  } else if (n >= 1 && n <= 31) {
    for (let k = 0; k < 24 && picks.length < 3; k += 1) {
      const total = today.y * 12 + today.m + k;
      const y = Math.floor(total / 12);
      const m = total - y * 12;
      if (n > monthLength(y, m)) continue;
      const w = { y, m, d: n, h: 0, mi: 0 };
      if (weekdayOf(w) === wd && dayIndex(w) > dayIndex(today)) add(w);
    }
  }
  return picks;
}

function domList(ctx: Ctx, days: number[]): DaySel {
  return (today) => {
    const picks: DayPick[] = [];
    for (const d of days)
      for (let k = 0, found = 0; k < 14 && found < 3; k += 1) {
        const total = today.y * 12 + today.m + k;
        const y = Math.floor(total / 12);
        const m = total - y * 12;
        if (d > monthLength(y, m)) continue;
        const w = { y, m, d, h: 0, mi: 0 };
        if (dayIndex(w) <= dayIndex(today)) continue;
        found += 1;
        picks.push({
          w,
          text: dateText(ctx, w, today, true, false),
          score:
            0.1 *
            nearness(dayIndex(w) - dayIndex(today)) *
            (d === days[0] ? 1 : 0.9),
        });
      }
    return picks;
  };
}

interface DayPick {
  w: Wall;
  text: string;
  score: number;
  auto?: boolean;
  tonight?: boolean;
  period?: boolean;
  someday?: boolean;
}
type DaySel = (today: Wall) => DayPick[];

interface ClockPick {
  h: number;
  mi: number;
  text: string;
  score: number;
  single?: boolean;
}
interface ZonePick {
  zone: string | null;
  text: string;
  score: number;
}

interface Slots {
  day?: DaySel;
  clock?: ClockPick[];
  period?: { hour: number; word: string };
  zone?: ZonePick[];
  weight: number;
  atOnly?: boolean;
}

interface Hit {
  parts: string[];
  at: number;
  score: number;
  zoned: boolean;
  someday?: boolean;
  tier?: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string, key: string, opts: Intl.DateTimeFormatOptions) {
  const k = `${locale}|${key}`;
  let f = formatterCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, opts);
    formatterCache.set(k, f);
  }
  return f;
}
const rtfCache = new Map<string, Intl.RelativeTimeFormat>();
function rtf(locale: string, numeric: "auto" | "always") {
  const k = `${locale}|${numeric}`;
  let f = rtfCache.get(k);
  if (!f) {
    f = new Intl.RelativeTimeFormat(locale, { numeric });
    rtfCache.set(k, f);
  }
  return f;
}

function relativeDayText(ctx: Ctx, offset: number, english: string) {
  if (ctx.english) return english;
  return rtf(ctx.locale, "auto").format(offset, "day");
}

function weekdayText(ctx: Ctx, wd: number) {
  if (ctx.english) return defined(EN_WEEKDAYS[wd]);
  return dtf(ctx.locale, "wd", { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2023, 0, 1 + wd)),
  );
}

function dateText(
  ctx: Ctx,
  w: Wall,
  today: Wall,
  dayFirst: boolean,
  withWeekday: boolean,
) {
  const year = w.y !== today.y;
  const suffix = ctx.hideSuffix;
  if (ctx.english) {
    const day = suffix ? String(w.d) : ordinal(w.d);
    const base = dayFirst
      ? `${day} ${EN_MONTHS[w.m]}`
      : `${EN_MONTHS[w.m]} ${day}`;
    const head = withWeekday ? `${EN_WEEKDAYS[weekdayOf(w)]} ` : "";
    return `${ctx.skipPrep ? "" : withWeekday ? "" : "on "}${head}${base}${year ? ` ${w.y}` : ""}`.trim();
  }
  const f = dtf(ctx.locale, `date${year}${withWeekday}`, {
    ...(withWeekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    ...(year ? { year: "numeric" as const } : {}),
  });
  return f.format(
    new Date(Date.UTC(w.y, w.m, w.d, 12)).getTime()
      ? new Date(w.y, w.m, w.d, 12)
      : new Date(),
  );
}

function clockText(
  ctx: Ctx,
  h: number,
  mi: number,
  showMinutes: boolean,
  english: string,
) {
  if (ctx.english) return english;
  const f = dtf(ctx.locale, `clock${showMinutes}`, {
    hour: "numeric",
    ...(showMinutes ? { minute: "2-digit" as const } : {}),
  });
  return f.format(new Date(2000, 0, 1, h === 23 && mi === 59 ? 0 : h, mi));
}

function meridiemClock(
  ctx: Ctx,
  h: number,
  mi: number,
  ampm: "am" | "pm" | null,
  showMinutes: boolean,
  weight: number,
  digitsForm = false,
): ClockPick[] {
  const out: ClockPick[] = [];
  if (mi > 59) return out;
  const mm = showMinutes ? `:${String(mi).padStart(2, "0")}` : "";
  const add = (hour: number, minute: number, english: string, score: number) =>
    out.push({
      h: hour,
      mi: minute,
      text: clockText(
        ctx,
        hour,
        minute,
        showMinutes && !(hour === 23 && minute === 59),
        english,
      ),
      score,
    });
  if (ampm) {
    if (h === 0) h = 12;
    if (h < 1 || h > 12) return out;
    add(
      (h % 12) + (ampm === "pm" ? 12 : 0),
      mi,
      `at ${h}${mm} ${ampm}`,
      weight,
    );
    return out;
  }
  if (h > 24) return out;
  if (h === 24 || (h === 0 && mi === 0 && digitsForm)) {
    if (mi !== 0) return out;
    add(23, 59, "at midnight", weight * 0.5);
    return out;
  }
  if (h === 0 || h === 24) {
    add(0, mi, `at 12${mm} am`, weight);
    return out;
  }
  if (h > 12) {
    add(h, mi, `at ${h - 12}${mm} pm`, weight);
    return out;
  }
  if (h === 12) {
    add(12, mi, `at 12${mm} pm`, weight);
    add(23, 59, "at midnight", weight * 0.5);
    return out;
  }
  if (h >= 7) add(h, mi, `at ${h}${mm} am`, weight * (h === 7 ? 1.04 : 1));
  add(h + 12, mi, `at ${h}${mm} pm`, weight * (h >= 8 ? 0.5 : 1));
  return out;
}

function readClock(
  ctx: Ctx,
  toks: Tk[],
  i: number,
  final: boolean,
  afterDay: boolean,
): Array<[ClockPick[], number]> {
  const t = defined(toks[i]);
  const n = toks[i + 1];
  const out: Array<[ClockPick[], number]> = [];
  const mer = (tok: Tk | undefined): "am" | "pm" | null =>
    tok && tok.k === "w" && (tok.s === "am" || tok.s === "a")
      ? "am"
      : tok && tok.k === "w" && (tok.s === "pm" || tok.s === "p")
        ? "pm"
        : null;
  if (t.k === "w") {
    const picks: ClockPick[] = [];
    for (const named of NAMED_CLOCKS) {
      const min = named.words[0] === "lunch" ? 1 : 3;
      if (named.words.some((w) => (final ? prefixOf(w, t.s, min) : w === t.s)))
        picks.push({
          h: named.h,
          mi: named.mi,
          text: clockText(ctx, named.h, named.mi, false, named.text),
          score: named.h === 23 ? 0.5 : 1,
        });
    }
    if (picks.length) out.push([picks, 1]);
    return out;
  }
  if (t.k !== "n") return out;
  const m = /^(\d+)(?:([:.])(\d*))?$/.exec(t.s);
  if (!m) return out;
  const dot = m[2] === ".";
  const hasMin = m[3] !== undefined && m[3] !== "";
  if (m[3] === "" && final) {
    const h = Number(m[1]);
    const list: ClockPick[] = [];
    for (const mi of [0, 30])
      list.push(...meridiemClock(ctx, h, mi, mer(n), true, 1));
    if (list.length) out.push([list.slice(0, 3), 1]);
    return out;
  }
  const meridiem = mer(n);
  if (hasMin && defined(m[3]).length === 1 && final) {
    const h = Number(m[1]);
    const tails: Record<string, number[]> = {
      "0": [0],
      "1": [15],
      "3": [30],
      "4": [45],
      "5": [50, 55],
    };
    const list: ClockPick[] = [];
    for (const mi of tails[defined(m[3])] ?? [])
      list.push(...meridiemClock(ctx, h, mi, mer(n), true, 1));
    if (list.length) out.push([list, mer(n) ? 2 : 1]);
    return out;
  }
  if (hasMin && defined(m[3]).length === 2) {
    const h = Number(m[1]);
    const mi = Number(m[3]);
    if (meridiem) out.push([meridiemClock(ctx, h, mi, meridiem, true, 1), 2]);
    else
      out.push([
        meridiemClock(ctx, h, mi, null, true, 1).filter(
          (c) => !dot || c.h >= 12,
        ),
        1,
      ]);
    return out;
  }
  if (!hasMin) {
    const digits = defined(m[1]);
    if (digits.length <= 2) {
      const h = Number(digits);
      if (meridiem) out.push([meridiemClock(ctx, h, 0, meridiem, false, 1), 2]);
      else if (afterDay && digits.length <= 2 && h >= 1 && h <= 12)
        out.push([meridiemClock(ctx, h, 0, null, false, 1), 1]);
    } else if (digits.length === 3 || digits.length === 4) {
      const h = Number(digits.slice(0, digits.length - 2));
      const mi = Number(digits.slice(-2));
      if (digits !== "1000") {
        if (meridiem)
          out.push([meridiemClock(ctx, h, mi, meridiem, true, 1, true), 2]);
        else {
          const picks = meridiemClock(ctx, h, mi, null, true, 1, true);
          for (const pick of picks) if (h >= 7 && h <= 12) pick.single = true;
          out.push([picks, 1]);
        }
      }
    }
  }
  return out;
}

function weekdayMatches(tok: string, final: boolean): number[] {
  const out: number[] = [];
  WEEKDAY_WORDS.forEach((words, wd) => {
    if (words.some((w) => (final ? prefixOf(w, tok) : w === tok))) out.push(wd);
  });
  return out;
}

function monthMatches(tok: string, final: boolean): number[] {
  if (tok.length === 1 && !SINGLE_LETTER_MONTHS.has(tok)) return [];
  const out: number[] = [];
  MONTH_WORDS.forEach((word, m) => {
    const short = word.slice(0, 3);
    if (
      final
        ? prefixOf(word, tok)
        : tok === word || tok === short || (m === 8 && tok === "sept")
    )
      out.push(m);
  });
  return out;
}

function upcomingFor(
  today: Wall,
  m: number,
  d: number,
  strictFuture = true,
): Wall {
  let y = today.y;
  const make = (year: number) => ({
    y: year,
    m,
    d: Math.min(d, monthLength(year, m)),
    h: 0,
    mi: 0,
  });
  let w = make(y);
  if (
    strictFuture
      ? dayIndex(w) <= dayIndex(today)
      : dayIndex(w) < dayIndex(today)
  ) {
    y += 1;
    w = make(y);
  }
  return w;
}

function dateDay(
  ctx: Ctx,
  m: number,
  d: number,
  dayFirst: boolean,
  year: number | null,
  score: number,
): DaySel {
  return (today) => {
    const w =
      year === null
        ? upcomingFor(today, m, d)
        : { y: year, m, d: Math.min(d, monthLength(year, m)), h: 0, mi: 0 };
    const away = dayIndex(w) - dayIndex(today);
    return [
      {
        w,
        text: dateText(ctx, w, today, dayFirst, false),
        score: score * nearness(away) * 0.25,
      },
    ];
  };
}

function monthSpan(
  ctx: Ctx,
  m: number,
  from: number,
  dayFirst: boolean,
): DaySel {
  return (today) => {
    const picks: DayPick[] = [];
    let first = upcomingFor(today, m, from, false);
    if (m === today.m) {
      const todayAhead =
        instantOf(null, { ...today, h: ctx.deftH, mi: ctx.deftM }) > ctx.now;
      const start = todayAhead ? today.d : today.d + 1;
      first =
        start <= monthLength(today.y, m)
          ? { y: today.y, m, d: start, h: 0, mi: 0 }
          : { y: today.y + 1, m, d: 1, h: 0, mi: 0 };
    }
    for (let k = 0; k < 3; k += 1) {
      const d = first.d + k;
      if (d > monthLength(first.y, m)) break;
      const w = { ...first, d };
      picks.push({
        w,
        text: dateText(ctx, w, today, dayFirst, false),
        score: 0.25 * nearness(dayIndex(w) - dayIndex(today)),
      });
    }
    return picks;
  };
}

function nextWeekdayPick(
  ctx: Ctx,
  today: Wall,
  wd: number,
  next: boolean,
): DayPick {
  const delta = ((wd - weekdayOf(today) + 6) % 7) + 1;
  const jump =
    next && delta <= defined(NEXT_SHIFT_LIMIT[wd]) ? delta + 7 : delta;
  const w = shiftDays(today, jump);
  const name = weekdayText(ctx, wd);
  const text = ctx.english
    ? next
      ? `next ${name}`
      : ctx.skipPrep
        ? name
        : `on ${name}`
    : next
      ? dateText(ctx, w, today, false, true)
      : name;
  return { w, text, score: (next ? 0.4 : 0.8) * 0.92 ** (jump - 1) };
}

function readDay(
  ctx: Ctx,
  toks: Tk[],
  i: number,
  final: boolean,
): Array<[DaySel, number, boolean]> {
  const t = defined(toks[i]);
  const nxt = toks[i + 1];
  const out: Array<[DaySel, number, boolean]> = [];
  const push = (sel: DaySel, used: number, isMeridiemLike = false) =>
    out.push([sel, used, isMeridiemLike]);
  if (t.k === "w") {
    const w = t.s;
    const isTomorrow = ["tomorrow", "tomorow", "tmrw"].some((x) =>
      final ? prefixOf(x, w) : x === w,
    );
    if (isTomorrow)
      push(
        (today) => [
          {
            w: shiftDays(today, 1),
            text: relativeDayText(ctx, 1, "tomorrow"),
            score: 0.9,
          },
        ],
        1,
      );
    const isToday = final ? prefixOf("today", w, 3) : w === "today";
    if (isToday)
      push(
        (today) => [
          { w: today, text: relativeDayText(ctx, 0, "today"), score: 0.5 },
        ],
        1,
      );
    const isTonight =
      (final ? prefixOf("tonight", w, 3) : w === "tonight") || w === "tn";
    if (isTonight)
      push(
        (today) => [
          {
            w: today,
            text: ctx.english ? "tonight" : relativeDayText(ctx, 0, "today"),
            score: 0.4,
            tonight: true,
          },
        ],
        1,
      );
    const listWord =
      final &&
      ((i === 0 && toks.length === 1) || toks.length === 1) &&
      (prefixOf("on", w) || prefixOf("until", w) || prefixOf("this", w, 3));
    if (listWord)
      push(
        (today) =>
          [1, 2, 3].map((k) => {
            const wd = (weekdayOf(today) + k) % 7;
            return nextWeekdayPick(ctx, today, wd, false);
          }),
        1,
      );
    if (w === "whenever")
      push(
        () => [
          {
            w: { ...SOMEDAY, h: 0, mi: 0 },
            text: "whenever",
            score: 0.00005,
            someday: true,
          },
        ],
        1,
      );
    if (
      w === "next" ||
      (!final && prefixOf("next", w, 3) && nxt) ||
      (final && prefixOf("next", w))
    ) {
      if (nxt && nxt.k === "w") {
        const nf = i + 1 === toks.length - 1;
        for (const wd of weekdayMatches(nxt.s, nf))
          push((today) => [nextWeekdayPick(ctx, today, wd, true)], 2);
        for (const mo of monthMatches(nxt.s, nf))
          push((today) => {
            let y = today.y + 1;
            const soon =
              Date.UTC(y, mo, 1) - Date.UTC(today.y, today.m, today.d) <
              90 * 86_400_000;
            if (soon) y += 1;
            const w2 = { y, m: mo, d: 1, h: 0, mi: 0 };
            return [
              {
                w: w2,
                text: ctx.english
                  ? `next ${EN_MONTHS[mo]}`
                  : dtf(ctx.locale, "month-year", {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    }).format(new Date(Date.UTC(y, mo, 1))),
                score: 0.3,
              },
            ];
          }, 2);
        if (prefixOf("week", nxt.s) && nf ? true : nxt.s === "week")
          push((today) => {
            const sundayBased = weekdayOf(today);
            const toMonday =
              sundayBased === 0
                ? 8
                : 8 - sundayBased + (sundayBased >= 1 ? 0 : 0);
            const w2 = shiftDays(today, toMonday);
            return [
              {
                w: w2,
                text: ctx.english
                  ? "next week"
                  : dateText(ctx, w2, today, false, true),
                score: 0.58,
              },
            ];
          }, 2);
        if (
          nf ? prefixOf("month", nxt.s) && nxt.s !== "mon" : nxt.s === "month"
        )
          push((today) => {
            const w2 = {
              y: today.m === 11 ? today.y + 1 : today.y,
              m: (today.m + 1) % 12,
              d: 1,
              h: 0,
              mi: 0,
            };
            return [
              {
                w: w2,
                text: ctx.english
                  ? "next month"
                  : dateText(ctx, w2, today, false, false),
                score: 0.48,
              },
            ];
          }, 2);
        if (nf ? prefixOf("year", nxt.s) : nxt.s === "year")
          push((today) => {
            const w2 = { y: today.y + 1, m: 0, d: 1, h: 0, mi: 0 };
            return [
              {
                w: w2,
                text: ctx.english
                  ? "next year"
                  : dateText(ctx, w2, today, false, false),
                score: 0.366,
              },
            ];
          }, 2);
        if (nf ? prefixOf("quarter", nxt.s) : nxt.s === "quarter")
          push((today) => {
            const q = Math.floor(today.m / 3) + 1;
            const w2 =
              q === 4
                ? { y: today.y + 1, m: 0, d: 1, h: 0, mi: 0 }
                : { y: today.y, m: q * 3, d: 1, h: 0, mi: 0 };
            return [
              {
                w: w2,
                text: ctx.english
                  ? "next quarter"
                  : dateText(ctx, w2, today, false, false),
                score: 0.23,
              },
            ];
          }, 2);
      }
      if (final && i === toks.length - 1 && prefixOf("next", w)) {
        push((today) => {
          const toMonday = (8 - weekdayOf(today)) % 7 || 7;
          const w2 = shiftDays(today, weekdayOf(today) === 0 ? 8 : toMonday);
          return [{ w: w2, text: "next week", score: 0.362 }];
        }, 1);
        push(
          (today) => [
            {
              w: {
                y: today.m === 11 ? today.y + 1 : today.y,
                m: (today.m + 1) % 12,
                d: 1,
                h: 0,
                mi: 0,
              },
              text: "next month",
              score: 0.299,
            },
          ],
          1,
        );
        push((today) => {
          const q = Math.floor(today.m / 3) + 1;
          const w2 =
            q === 4
              ? { y: today.y + 1, m: 0, d: 1, h: 0, mi: 0 }
              : { y: today.y, m: q * 3, d: 1, h: 0, mi: 0 };
          return [{ w: w2, text: "next quarter", score: 0.229 }];
        }, 1);
      }
    }
    const wdFinal = final;
    for (const wd of weekdayMatches(w, wdFinal)) {
      push((today) => [nextWeekdayPick(ctx, today, wd, false)], 1);
      if (
        nxt &&
        nxt.k === "n" &&
        /^\d{1,2}$/.test(nxt.s) &&
        i + 1 === toks.length - 1 &&
        !wdFinal
      ) {
        const n = Number(nxt.s);
        push((today) => weekdayNumberDates(ctx, today, wd, n), 2);
      }
    }
    const months = monthMatches(w, final);
    if (months.length) {
      const m = defined(months[0]);
      const dnum =
        nxt && (nxt.k === "n" || nxt.k === "o") && /^\d{1,2}$/.test(nxt.s)
          ? Number(nxt.s)
          : null;
      if (dnum !== null && dnum >= 1) {
        const lastTok = i + 1 === toks.length - 1;
        const year =
          toks[i + 2] &&
          defined(toks[i + 2]).k === "n" &&
          /^\d{4}$/.test(defined(toks[i + 2]).s)
            ? Number(defined(toks[i + 2]).s)
            : null;
        const days = dayCompletions(
          defined(nxt).s,
          lastTok && defined(nxt).k === "n",
        ).filter((d) => d === dnum || d <= monthLength(2028, m));
        push(
          (today) => monthDayList(ctx, today, m, days, false, year),
          year !== null ? 3 : 2,
        );
      } else if (nxt && nxt.k === "n" && /^\d{4}$/.test(nxt.s) && !final) {
        const year = Number(nxt.s);
        push(
          (today) => [
            {
              w: { y: year, m, d: 1, h: 0, mi: 0 },
              text: `to ${EN_MONTHS[m]} ${year}`,
              score: 0.016,
            },
          ],
          2,
        );
      } else {
        push(monthSpan(ctx, m, 1, false), 1);
      }
    }
    if (w === "q1" || /^q[1-4]$/.test(w)) {
      const q = Number(w[1]);
      push((today) => {
        const y =
          today.m < (q - 1) * 3
            ? today.y
            : today.y + (today.m >= q * 3 || today.m >= (q - 1) * 3 ? 1 : 0);
        return [
          {
            w: { y, m: (q - 1) * 3, d: 1, h: 0, mi: 0 },
            text: `in Q${q} ${y}`,
            score: 0.04,
          },
        ];
      }, 1);
    }
    if (w === "this" && nxt && nxt.k === "w") {
      const nf = i + 1 === toks.length - 1;
      for (const wd of weekdayMatches(nxt.s, nf))
        push((today) => [nextWeekdayPick(ctx, today, wd, false)], 2);
    }
  } else {
    const num = t.s;
    if (
      t.k === "o" ||
      (/^\d{1,2}$/.test(num) &&
        nxt &&
        nxt.k === "w" &&
        monthMatches(nxt.s, i + 1 === toks.length - 1).length)
    ) {
      const d = Number(num);
      if (nxt && nxt.k === "w") {
        const months = monthMatches(nxt.s, i + 1 === toks.length - 1);
        if (months.length && d >= 1 && d <= 31) {
          const year =
            toks[i + 2] &&
            defined(toks[i + 2]).k === "n" &&
            /^\d{4}$/.test(defined(toks[i + 2]).s)
              ? Number(defined(toks[i + 2]).s)
              : null;
          push(
            dateDay(ctx, defined(months[0]), d, true, year, 1),
            year !== null ? 3 : 2,
          );
        }
      }
    }
    if (
      /^\d{1,2}$/.test(num) &&
      (t.k === "o" ||
        (i > 0 && defined(toks[i - 1]).s === "the" && i === toks.length - 1))
    ) {
      const days = dayCompletions(num, final && t.k === "n");
      if (days.length) push(domList(ctx, days), 1);
    }
    const trailing = /^(\d{1,2})[/]$/.exec(num);
    if (trailing && final) {
      const mo = Number(trailing[1]);
      if (mo >= 1 && mo <= 12) push(monthSpan(ctx, mo - 1, 1, false), 1);
    }
    const dm = /^(\d{1,2})([./-])(\d{1,2})(?:\2(\d{2,4}))?\.?$/.exec(num);
    if (dm && t.k === "n") {
      const a = Number(dm[1]);
      const b = Number(dm[3]);
      const yr = dm[4]
        ? dm[4].length === 2
          ? 2000 + Number(dm[4])
          : Number(dm[4])
        : null;
      const first =
        ctx.monthFirst && dm[2] !== "."
          ? true
          : dm[2] === "."
            ? ctx.monthFirst
            : ctx.monthFirst;
      const orders: Array<[number, number, boolean]> = first
        ? [[a, b, false]]
        : [[b, a, true]];
      for (const [mo, d, dayFirst] of orders) {
        const dayTok = dayFirst ? defined(dm[1]) : defined(dm[3]);
        const comps =
          yr === null && dm[4] === undefined
            ? dayCompletions(dayTok, final && !dayFirst)
            : [d];
        if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31)
          push(
            (today) =>
              monthDayList(
                ctx,
                today,
                mo - 1,
                comps.filter((c) => c === d || c <= monthLength(2028, mo - 1)),
                dayFirst,
                yr,
              ),
            1,
          );
        else if (d >= 1 && d <= 12 && mo >= 1 && mo <= 31)
          push(dateDay(ctx, d - 1, mo, !dayFirst, yr, 0.1), 1);
      }
    }
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(num);
    if (iso) {
      const y = Number(iso[1]);
      const m = Number(iso[2]) - 1;
      const d = Number(iso[3]);
      if (m >= 0 && m < 12 && d >= 1 && d <= monthLength(y, m))
        push((today) => {
          const w = { y, m, d, h: 0, mi: 0 };
          return dayIndex(w) < dayIndex(today)
            ? []
            : [
                {
                  w,
                  text: dateText(ctx, w, today, false, false),
                  score: 0.002,
                },
              ];
        }, 1);
    }
  }
  return out;
}

interface Count {
  n: number;
  article: boolean;
}

function unitFor(tok: string, final: boolean, article = false): Unit[] {
  const exact = UNITS.filter((u) => u.words.includes(tok)).map((u) => u.unit);
  if (!final) return exact;
  const loose = UNITS.filter((u) =>
    u.words.some((w) => w.length > 2 && w.startsWith(tok)),
  ).map((u) => u.unit);
  if (article && tok.length === 1) return loose;
  return exact.length ? exact : loose;
}

function addCalendar(
  today: Wall,
  unit: Unit,
  n: number,
  business: boolean,
): Wall {
  if (unit === "day" && business) {
    let w = today;
    let left = n;
    while (left > 0) {
      w = shiftDays(w, 1);
      const wd = weekdayOf(w);
      if (wd !== 0 && wd !== 6) left -= 1;
    }
    return w;
  }
  if (unit === "day") return shiftDays(today, n);
  if (unit === "week") return shiftDays(today, n * 7);
  if (unit === "month") {
    const total = today.y * 12 + today.m + n;
    const y = Math.floor(total / 12);
    const m = total - y * 12;
    return { ...today, y, m, d: Math.min(today.d, monthLength(y, m)) };
  }
  return {
    ...today,
    y: today.y + n,
    d: Math.min(today.d, monthLength(today.y + n, today.m)),
  };
}

function countLabel(
  ctx: Ctx,
  n: number,
  unit: Unit,
  article: boolean,
  business: boolean,
) {
  const base = business && unit === "day" ? "weekday" : unit;
  if (ctx.english) {
    if (article && n === 1) return `${unit === "hour" ? "an" : "a"} ${base}`;
    return `${n} ${base}${n === 1 ? "" : "s"}`;
  }
  return "";
}

function readDuration(
  ctx: Ctx,
  toks: Tk[],
  start: number,
): Array<{
  pairs: Array<{ count: Count; unit: Unit }>;
  end: number;
  partialCount?: number[];
  bare?: boolean;
}> {
  const out: Array<{
    pairs: Array<{ count: Count; unit: Unit }>;
    end: number;
  }> = [];
  const pairs: Array<{ count: Count; unit: Unit }> = [];
  let i = start;
  const last = toks.length - 1;
  while (i < toks.length) {
    if (defined(toks[i]).s === "and" && pairs.length) {
      i += 1;
      continue;
    }
    const t = defined(toks[i]);
    let count: Count | null = null;
    if (t.k === "n" && /^\d+(\.\d+)?$/.test(t.s))
      count = { n: Number(t.s), article: false };
    else if (t.k === "w" && (t.s === "a" || t.s === "an"))
      count = { n: 1, article: true };
    else if (t.k === "w") {
      const nw = NUMBER_WORDS.find(([w]) => w === t.s);
      if (nw) count = { n: nw[1], article: false };
    }
    let unitTok: Tk | undefined;
    if (count) unitTok = toks[i + 1];
    else if (t.k === "w" && pairs.length === 0) {
      unitTok = t;
      count = { n: 1, article: true };
    }
    if (!count || !unitTok || unitTok.k !== "w" || count.n <= 0) break;
    const final = (unitTok === t ? i : i + 1) === last;
    const units = unitFor(unitTok.s, final, count.article);
    if (units.length === 0) break;
    if (final && units.length > 1) {
      for (const unit of units)
        out.push({
          pairs: [...pairs, { count, unit }],
          end: i + (unitTok === t ? 1 : 2),
        });
      break;
    }
    const unit = defined(units[0]);
    pairs.push({ count, unit });
    i += unitTok === t ? 1 : 2;
    out.push({ pairs: [...pairs], end: i });
  }
  return out;
}

interface ZoneEntry {
  text: string;
  zone: string;
  names: string[];
  abbreviation: boolean;
}

let zoneIndex: ZoneEntry[] | null = null;
function zoneEntries(): ZoneEntry[] {
  if (zoneIndex) return zoneIndex;
  const entries: ZoneEntry[] = [];
  for (const [abbr, zone] of Object.entries(ZONE_ABBREVIATIONS)) {
    const isAbbr = !abbr.includes(" ");
    entries.push({
      text: isAbbr ? abbr : `in ${abbr}`,
      zone: isAbbr ? zone : "",
      names: [abbr.toLowerCase()],
      abbreviation: isAbbr,
    });
  }
  for (const [name, zone] of Object.entries(PLACE_ZONES))
    entries.push({
      text: `in ${name}`,
      zone,
      names: [name.toLowerCase()],
      abbreviation: false,
    });
  for (const zone of listIanaZones()) {
    const city = defined(zone.split("/").pop()).replace(/_/g, " ");
    entries.push({
      text: `in ${city}`,
      zone,
      names: [city.toLowerCase()],
      abbreviation: false,
    });
  }
  zoneIndex = entries;
  return entries;
}

function readZone(toks: Tk[], i: number): ZonePick[] {
  const rest = toks.slice(i);
  if (rest.some((t) => t.k !== "w")) return [];
  let phrase = rest.map((t) => t.s).join(" ");
  const shorthand = PLACE_SHORTHANDS[phrase.toUpperCase()];
  if (shorthand) phrase = shorthand.toLowerCase();
  const picks: ZonePick[] = [];
  const seen = new Set<string>();
  const entries = zoneEntries();
  for (const e of entries) {
    if (e.names.some((n) => n === phrase)) {
      const key = e.text;
      if (!seen.has(key)) {
        seen.add(key);
        picks.push({ zone: e.zone || null, text: e.text, score: 1 });
      }
    }
  }
  if (picks.length) return picks;
  if (phrase.length >= 2)
    for (const e of entries) {
      if (e.names.some((n) => n.startsWith(phrase))) {
        if (!seen.has(e.text)) {
          seen.add(e.text);
          picks.push({
            zone: e.zone || null,
            text: e.text,
            score: 1 - picks.length * 0.01,
          });
        }
      }
    }
  return picks.slice(0, 3);
}

function parseSlots(ctx: Ctx, toks: Tk[], start: number, out: Slots[]) {
  const last = toks.length - 1;
  const walk = (i: number, slots: Slots) => {
    if (i >= toks.length) {
      if (slots.day || slots.clock || slots.period) out.push(slots);
      return;
    }
    const t = defined(toks[i]);
    const final = i === last;
    const skippable =
      t.k === "w" &&
      (t.s === "at" ||
        t.s === "on" ||
        t.s === "the" ||
        t.s === "until" ||
        t.s === "in" ||
        t.s === "this");
    if (skippable && i < last && !(t.s === "at" && slots.clock)) {
      if (t.s === "in" && !slots.day) {
        for (const alt of dayFromDuration(ctx, toks, i + 1))
          walk(alt.end, { ...slots, day: alt.sel });
        return;
      }
      if (
        t.s !== "this" ||
        !weekdayMatches(defined(toks[i + 1]).s, i + 1 === last).length
      ) {
        walk(i + 1, slots);
        return;
      }
    }
    if (!slots.day && (t.k === "n" || t.s === "a" || t.s === "an")) {
      for (const alt of dayFromDuration(ctx, toks, i))
        walk(alt.end, { ...slots, day: alt.sel });
    }
    if (
      final &&
      slots.day &&
      !slots.clock &&
      !slots.period &&
      t.k === "w" &&
      (t.s === "at" || t.s === "a")
    ) {
      if (t.s === "at") {
        const clock: ClockPick[] = [0, 1, 2].map((k) => {
          const h = ctx.deftH + k;
          return {
            h,
            mi: ctx.deftM,
            text: hour12Text(ctx, h, ctx.deftM),
            score: 1 - k * 0.0005,
          };
        });
        out.push({ ...slots, clock });
      } else out.push({ ...slots, weight: 0.55 });
      return;
    }
    if (!slots.day) {
      for (const [sel, used] of readDay(
        ctx,
        toks,
        i,
        final || i + used0(toks, i) - 1 === last,
      )) {
        walk(i + used, { ...slots, day: sel });
      }
    }
    if (!slots.period && t.k === "w") {
      for (const p of PERIODS) {
        if (
          final
            ? prefixOf(
                p.word,
                t.s,
                p.word === "morning"
                  ? 3
                  : p.word === "evening" && slots.day
                    ? 1
                    : 2,
              )
            : p.word === t.s
        )
          walk(i + 1, { ...slots, period: { hour: p.hour, word: p.word } });
      }
    }
    if (!slots.clock && !slots.period) {
      const afterDay =
        Boolean(slots.day) || (i > 0 && defined(toks[i - 1]).s === "at");
      const afterWeekday =
        i > 0 &&
        weekdayMatches(defined(toks[i - 1]).s, false).length > 0 &&
        defined(toks[i]).k === "n";
      for (const [clock, used] of readClock(
        ctx,
        toks,
        i,
        i + 1 === last + 1 ? final : false,
        afterDay,
      )) {
        const adjusted =
          afterWeekday && toks[i + 1] === undefined
            ? clock.map((c) => ({
                ...c,
                score: c.h > 12 && c.h < 19 ? c.score * 0.5 : c.score,
              }))
            : clock;
        if (clock.length) walk(i + used, { ...slots, clock: adjusted });
      }
    }
    if (slots.clock && !slots.zone) {
      const zone = readZone(toks, i);
      if (zone.length) out.push({ ...slots, zone });
    }
  };
  walk(start, { weight: 1 });
}

function dayFromDuration(
  ctx: Ctx,
  toks: Tk[],
  start: number,
): Array<{ sel: DaySel; end: number }> {
  const out: Array<{ sel: DaySel; end: number }> = [];
  for (const d of readDuration(ctx, toks, start)) {
    if (!d.pairs.every((p) => p.unit !== "minute" && p.unit !== "hour"))
      continue;
    if (d.pairs.some((p) => p.count.n <= 0 || !Number.isInteger(p.count.n)))
      continue;
    const texts = d.pairs.map((p) =>
      countLabel(
        ctx,
        p.count.n,
        p.unit,
        p.count.article,
        ctx.business && p.unit === "day",
      ),
    );
    out.push({
      end: d.end,
      sel: (today) => {
        let w = today;
        for (const p of d.pairs)
          w = addCalendar(w, p.unit, p.count.n, ctx.business);
        return [
          {
            w,
            text: ctx.english
              ? `in ${texts.join(" and ")}`
              : localDuration(ctx, d.pairs),
            score: 0.5 * 0.9 ** (dayIndex(w) - dayIndex(today)),
          },
        ];
      },
    });
  }
  return out;
}

function used0(toks: Tk[], i: number) {
  return toks[i]?.s === "next" ? 2 : 1;
}

function hour12Text(ctx: Ctx, h: number, mi: number) {
  const mm = mi ? `:${String(mi).padStart(2, "0")}` : "";
  const suffix = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return clockText(ctx, h, mi, mi !== 0, `at ${hh}${mm} ${suffix}`);
}

function finalizeSlots(ctx: Ctx, slots: Slots): Hit[] {
  const hits: Hit[] = [];
  const zones: ZonePick[] = slots.zone ?? [{ zone: null, text: "", score: 1 }];
  zones.forEach((zp, zi) => {
    const zone = zp.zone;
    const today = wallOf(null, ctx.now);
    const zonedAt = (instant: number) =>
      zone !== null && !sameAsHost(zone, instant);
    let clocks: ClockPick[] | null = slots.clock ?? null;
    let periodWord = "";
    if (slots.period && !clocks) {
      clocks = [
        {
          h: slots.period.hour,
          mi: ctx.deftM,
          text: hour12Text(ctx, slots.period.hour, ctx.deftM),
          score: 1,
        },
      ];
      periodWord = slots.period.word;
    }
    const emit = (day: DayPick, clock: ClockPick | null) => {
      const hh = clock ? clock.h : ctx.deftH;
      const mm = clock ? clock.mi : ctx.deftM;
      if (day.tonight && !clock) {
        const at8 = instantOf(zone, { ...day.w, h: 20, mi: 0 });
        if (at8 <= ctx.now && !ctx.allowPast) return;
        hits.push({
          parts: [day.text, hour12Text(ctx, 20, 0), zp.text],
          at: at8,
          score: 0.04 * zp.score,
          zoned: zonedAt(at8),
        });
        return;
      }
      if (day.tonight && clock && clock.h < 12) return;
      const midnight = Boolean(
        clock && clock.h === 23 && clock.mi === 59 && zone !== null,
      );
      const at =
        instantOf(zone, { ...day.w, h: hh, mi: mm }) + (midnight ? MINUTE : 0);
      const past = zone !== null || zp.text ? at <= ctx.now : at < ctx.now;
      if (past && !ctx.allowPast) return;
      const clockPart = clock ? clock.text : "";
      const dayText = day.text;
      const dayScore = day.score * (past ? 0.4 : 1);
      hits.push({
        parts: [dayText, periodWord, clockPart, zp.text],
        at,
        score:
          (clock ? clock.score * 0.1 * dayScore : dayScore) *
            zp.score *
            slots.weight -
          zi * 1e-6,
        zoned: zonedAt(at),
        ...(day.someday ? { someday: true } : {}),
      });
    };
    const dayFor = (offset: number, text: string, factor: number): DayPick => ({
      w: shiftDays(today, offset),
      text,
      score: factor,
      auto: zone !== null,
    });
    if (slots.day) {
      for (const d of slots.day(today)) {
        const dayHasPeriod = Boolean(periodWord);
        if (dayHasPeriod && slots.period) {
          emit(d, defined(clocks?.[0]));
        } else if (clocks) for (const c of clocks) emit(d, c);
        else emit(d, null);
      }
    } else if (clocks && slots.clock) {
      let morningAhead = false;
      for (const c of clocks) {
        if (c.single && morningAhead) continue;
        const before = hits.length;
        emit(dayFor(0, relativeDayText(ctx, 0, "today"), 1), c);
        if (
          slots.zone &&
          hits.length > before &&
          defined(hits[before]).at > ctx.now
        )
          continue;
        const todayAhead =
          hits.length > before && defined(hits[before]).at > ctx.now;
        if (c.single && todayAhead && clocks.indexOf(c) > 0) continue;
        if (c.single && todayAhead) morningAhead = true;
        emit(dayFor(1, relativeDayText(ctx, 1, "tomorrow"), 0.88), c);
        if (zone !== null && hits.length === before)
          emit(dayFor(2, relativeDayText(ctx, 1, "tomorrow"), 0.8), c);
      }
    } else if (clocks && slots.period) {
      const c = defined(clocks[0]);
      const todayAt = instantOf(zone, { ...today, h: c.h, mi: c.mi });
      const useToday = todayAt > ctx.now;
      const word = ctx.english
        ? useToday
          ? "this"
          : "tomorrow"
        : relativeDayText(ctx, useToday ? 0 : 1, "");
      emit({ w: shiftDays(today, useToday ? 0 : 1), text: word, score: 1 }, c);
    }
  });
  return hits;
}

const hostZoneOffsetAt = (at: number) => -new Date(at).getTimezoneOffset();
function sameAsHost(zone: string, at: number) {
  const w = wallIn(zone, at);
  return Math.round((utcOfWall(w) - at) / MINUTE) === hostZoneOffsetAt(at);
}

function durationHits(
  ctx: Ctx,
  pairs: Array<{ count: Count; unit: Unit }>,
  scoreBase: number,
): Hit | null {
  const today = wallOf(null, ctx.now);
  const calendar = pairs.some((p) => p.unit !== "minute" && p.unit !== "hour");
  let wall = today;
  let elapsed = 0;
  const texts: string[] = [];
  for (const { count, unit } of pairs) {
    texts.push(
      countLabel(
        ctx,
        count.n,
        unit,
        count.article,
        ctx.business && unit === "day",
      ),
    );
    const ms = UNIT_MS[unit];
    if (ms !== undefined) elapsed += count.n * ms;
    else {
      if (!Number.isInteger(count.n)) return null;
      wall = addCalendar(wall, unit, count.n, ctx.business);
    }
  }
  let at: number;
  if (calendar && elapsed === 0)
    at = instantOf(null, { ...wall, h: ctx.deftH, mi: ctx.deftM });
  else if (calendar)
    at = instantOf(null, { ...wall, h: today.h, mi: today.mi }) + elapsed;
  else at = ctx.now + elapsed;
  if (ctx.english)
    return {
      parts: [`in ${texts.join(" and ")}`],
      at,
      score: scoreBase,
      zoned: false,
    };
  const only = pairs.length === 1 ? defined(pairs[0]) : null;
  const shown =
    ctx.business && only && only.unit === "day"
      ? [
          {
            count: {
              ...only.count,
              n: dayIndex(wallOf(null, at)) - dayIndex(today),
            },
            unit: only.unit,
          },
        ]
      : pairs;
  return {
    parts: [localDuration(ctx, shown)],
    at,
    score: scoreBase,
    zoned: false,
  };
}

function localDuration(ctx: Ctx, pairs: Array<{ count: Count; unit: Unit }>) {
  const f = rtf(ctx.locale, "always");
  const split = pairs.map((p) => {
    const parts = f.formatToParts(p.count.n, p.unit);
    const at = parts.findIndex((part) => part.type === "integer");
    const lead =
      at < 0
        ? ""
        : parts
            .slice(0, at)
            .map((part) => part.value)
            .join("");
    const body = parts
      .slice(Math.max(at, 0))
      .map((part) => part.value)
      .join("");
    return { lead, body, whole: parts.map((part) => part.value).join("") };
  });
  const first = defined(split[0]);
  if (split.length === 1 || !first.lead) {
    return split
      .map((piece, idx) => (idx === 0 ? piece.whole : piece.body))
      .join(" ");
  }
  const list = new Intl.ListFormat(ctx.locale, {
    type: "conjunction",
    style: "long",
  });
  return first.lead + list.format(split.map((piece) => piece.body));
}

function collect(input: string, ctx: Ctx): Hit[] {
  const pair = /^\s*(\d{1,2}) (\d{1,2})\s*$/.exec(input);
  if (pair)
    return [":", "/"].flatMap((sep) =>
      collect(`${pair[1]}${sep}${pair[2]}`, ctx),
    );
  const lunch = ctx.english
    ? /^\s*(tomorrow )?after lunch\s*$/i.exec(input)
    : null;
  if (lunch) return [afterLunch(ctx, Boolean(lunch[1]))];
  const { toks, blank, spaced } = tokenize(input);
  if (blank) return fillers(ctx, 0.126);
  if (toks.length === 0) return [...junk(ctx)];
  const hits: Hit[] = [];
  const first = defined(toks[0]);
  const lead =
    first.k === "w" &&
    ["in", "after", "for"].includes(first.s) &&
    (toks.length > 1 || spaced)
      ? 1
      : 0;
  const fillerWords = new Set(["i", "in", "for", "a", "an", "after"]);
  if (
    toks.every((t) => t.k === "w" && fillerWords.has(t.s)) &&
    !(toks.length === 1 && defined(toks[0]).s === "after" && !spaced)
  )
    return fillers(
      ctx,
      toks.some((t) => t.s === "a" || t.s === "an") ? 0.108 : 0.126,
    );
  const durs = readDuration(ctx, toks, lead);
  for (const d of durs) {
    if (d.end === toks.length) {
      const prior = defined(
        UNITS.find((u) => u.unit === defined(d.pairs[0]).unit),
      ).prior;
      const hit = durationHits(
        ctx,
        d.pairs,
        prior * (lead ? 0.7 : 1) * (d.pairs.length > 1 ? 0.8 : 1),
      );
      if (hit) hits.push(hit);
    }
  }
  const slots: Slots[] = [];
  parseSlots(ctx, toks, lead, slots);
  for (const s of slots) hits.push(...finalizeSlots(ctx, s));
  const bare = toks.length === lead + 1 ? defined(toks[lead]) : null;
  if (bare && bare.k === "n" && /^\d+$/.test(bare.s)) {
    const n = Number(bare.s);
    if (bare.s.length <= 2 && !bare.s.startsWith("0")) {
      for (const unit of ["minute", "hour", "day"] as Unit[]) {
        const hit = durationHits(
          ctx,
          [{ count: { n, article: false }, unit }],
          0.45 - ["minute", "hour", "day"].indexOf(unit) * 0.01,
        );
        if (hit) hits.push(hit);
      }
    } else if (bare.s.length === 3) {
      const units: Unit[] = hits.length ? ["minute"] : ["minute", "hour"];
      for (const unit of units) {
        const hit = durationHits(
          ctx,
          [{ count: { n, article: false }, unit }],
          0.44,
        );
        if (hit) hits.push({ ...hit, tier: hits.length ? 1 : 0 });
      }
    }
  }
  return hits;
}

function hourHits(input: string, ctx: Ctx): Hit[] {
  const text = input.toLowerCase().trimStart();
  const score = /^(tod|toda|today)\s?$/.test(text)
    ? 0.1
    : /^today (a|at)\s?$/.test(text)
      ? 0.07
      : /^(@|at)\s?$/.test(text)
        ? 0.005
        : 0;
  if (!score) return [];
  const today = wallOf(null, ctx.now);
  const first = Math.round(today.h + today.mi / 60 + 1.5);
  const hits: Hit[] = [];
  for (let h = first; hits.length < 3 && h < 24; h++) {
    const at = instantOf(null, { ...today, h, mi: 0 });
    if (at <= ctx.now) continue;
    hits.push({
      parts: [relativeDayText(ctx, 0, "today"), hour12Text(ctx, h, 0)],
      at,
      score,
      zoned: false,
    });
  }
  return hits;
}

function afterLunch(ctx: Ctx, tomorrow: boolean): Hit {
  const today = wallOf(null, ctx.now);
  const noonToday = instantOf(null, { ...today, h: 12, mi: 0 });
  const next = tomorrow || noonToday <= ctx.now;
  const day = shiftDays(today, next ? 1 : 0);
  return {
    parts: [next ? "tomorrow" : "this", "afternoon", "at 12 pm"],
    at: instantOf(null, { ...day, h: 12, mi: 0 }),
    score: tomorrow ? 0.035 : 0.0001,
    zoned: false,
  };
}

function fillers(ctx: Ctx, score: number): Hit[] {
  const mk = (unit: Unit, s: number) =>
    defined(durationHits(ctx, [{ count: { n: 1, article: true }, unit }], s));
  return [mk("minute", score), mk("hour", score), mk("day", score - 0.007)];
}

function junk(ctx: Ctx): Hit[] {
  const today = wallOf(null, ctx.now);
  const tomorrow = shiftDays(today, 1);
  const todayAt = instantOf(null, { ...today, h: ctx.deftH, mi: ctx.deftM });
  const todayHit: Hit[] =
    todayAt > ctx.now
      ? [
          {
            parts: [relativeDayText(ctx, 0, "today")],
            at: todayAt,
            score: 0.2,
            zoned: false,
          },
        ]
      : [];
  return [
    ...todayHit,
    {
      parts: [relativeDayText(ctx, 1, "tomorrow")],
      at: instantOf(null, { ...tomorrow, h: ctx.deftH, mi: ctx.deftM }),
      score: 0.227,
      zoned: false,
    },
    ...fillers(ctx, 0.18).slice(0, 2),
  ];
}

const LEX_WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const LEX_MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const EN_UNITS: Unit[] = ["minute", "hour", "day", "week", "month", "year"];
const lexiconCache = new Map<string, Map<string, string>>();

const stripMarks = (w: string) =>
  w
    .toLowerCase()
    .replace(/[.,]+$/g, "")
    .trim();

function lexiconFor(locale: string) {
  const hit = lexiconCache.get(locale);
  if (hit) return hit;
  const lex = new Map<string, string>();
  const add = (native: string, english: string) => {
    const key = stripMarks(native);
    const accented =
      /\p{Script=Latin}/u.test(key) && /\p{M}/u.test(key.normalize("NFD"));
    const plain = accented ? key.normalize("NFD").replace(/\p{M}/gu, "") : key;
    if (plain && !lex.has(plain)) lex.set(plain, english);
  };
  const days = (style: "long" | "short") =>
    dtf(locale, `lex-wd-${style}`, { weekday: style, timeZone: "UTC" });
  const months = (style: "long" | "short") =>
    dtf(locale, `lex-mo-${style}`, { month: style, timeZone: "UTC" });
  for (let wd = 0; wd < 7; wd++) {
    const at = new Date(Date.UTC(2023, 0, 1 + wd));
    add(days("long").format(at), defined(LEX_WEEKDAYS[wd]));
    add(days("short").format(at), defined(LEX_WEEKDAYS[wd]));
  }
  for (let mo = 0; mo < 12; mo++) {
    const at = new Date(Date.UTC(2023, mo, 1));
    add(months("long").format(at), defined(LEX_MONTHS[mo]));
    add(months("short").format(at), defined(LEX_MONTHS[mo]));
  }
  const periods = (style: "short" | "long", hour: number) =>
    dtf(locale, `lex-dp-${style}`, {
      hour: "numeric",
      hour12: true,
      dayPeriod: style,
      timeZone: "UTC",
    })
      .formatToParts(new Date(Date.UTC(2023, 0, 1, hour)))
      .filter((part) => part.type === "dayPeriod")
      .map((part) => part.value);
  for (const style of ["short", "long"] as const) {
    for (const word of periods(style, 8)) add(word, "am");
    for (const word of periods(style, 20)) add(word, "pm");
  }
  const always = rtf(locale, "always");
  const forms = EN_UNITS.map((unit) =>
    [1, 2, 5].map((n) => {
      const parts = always.formatToParts(n, unit);
      const idx = parts.findIndex((p) => p.type === "integer");
      return {
        unit,
        n,
        tail:
          idx < 0
            ? ""
            : parts
                .slice(idx + 1)
                .map((p) => p.value)
                .join("")
                .trim(),
        lead:
          idx < 0
            ? ""
            : parts
                .slice(0, idx)
                .map((p) => p.value)
                .join("")
                .trim(),
      };
    }),
  ).flat();
  const tails = forms.map((f) => f.tail).filter(Boolean);
  let common = "";
  if (tails.length) {
    const first = defined(tails[0]);
    for (let i = 1; i <= first.length; i++) {
      const suffix = first.slice(first.length - i);
      if (tails.every((t) => t.endsWith(suffix))) common = suffix;
      else break;
    }
  }
  for (const f of forms) {
    const word = f.tail.slice(0, f.tail.length - common.length).trim();
    if (word) add(word, f.n === 1 ? f.unit : f.unit + "s");
  }
  const leads = new Set(forms.map((f) => f.lead).filter(Boolean));
  for (const lead of leads) if (lead.toLowerCase() === "in") add(lead, "in");
  lexiconCache.set(locale, lex);
  return lex;
}

function localizeInput(input: string, locale: string) {
  const lex = lexiconFor(locale);
  if (locale.startsWith("hi")) return input;
  if (locale.startsWith("ja"))
    input = input.replace(
      /(\d{1,2})月(\d{1,2})日?/u,
      (_m, mo: string, d: string) => `${LEX_MONTHS[Number(mo) - 1] ?? ""} ${d}`,
    );
  if (locale.startsWith("fr"))
    input = input.replace(
      /\b(\d{1,2})h(\d{2})?(?![\p{L}\d])/giu,
      (_m, h: string, mi?: string) => (mi ? `${h}:${mi}` : `at ${h}`),
    );
  if (locale.startsWith("de"))
    input = input
      .replace(/^(\d{1,2})\.(?=\s*\p{L})/u, "$1")
      .replace(/(\d{1,2})\s*uhr?/i, "at $1");
  const keys = [...lex.keys()];
  const cjk =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  const translate = (word: string, final: boolean) => {
    const key = stripMarks(word);
    const exact = lex.get(key);
    if (exact !== undefined) return exact;
    if (!final || key.length < (cjk.test(key) ? 1 : 2)) return word;
    const candidates = new Set(
      keys
        .filter((k) => k.startsWith(key))
        .map((k) => defined(lex.get(k)).replace(/s$/, "")),
    );
    return candidates.size === 1 ? defined([...candidates][0]) : word;
  };
  const pieces = input.split(/(\s+)/);
  const lastWord = pieces
    .map((p, i) => (p.trim() ? i : -1))
    .filter((i) => i >= 0)
    .pop();
  const spaced = /\s$/.test(input);
  const out = pieces.map((piece, i) => {
    if (!piece.trim()) return piece;
    const final = i === lastWord && !spaced;
    if (cjk.test(piece) || /^\d+\p{L}/u.test(piece)) {
      const m = /^(\d+)(.*)$/u.exec(asciiDigits(piece));
      if (m && m[2] && (cjk.test(piece) || lex.has(stripMarks(m[2]))))
        return `${m[1]} ${translate(m[2], final)}`;
    }
    return translate(piece, final);
  });
  return out
    .join("")
    .replace(
      /\b(\d{1,2})\.(\d{1,2})\.?(\d{0,4})$/,
      (_m, a, b, c) => `${a}/${b}${c ? "/" + c : ""}`,
    );
}

export function suggestTimes(
  input: string,
  options: TimeSuggestOptions = {},
): TimeSuggestion[] {
  const nowDate = options.now ?? new Date();
  if (!Number.isFinite(nowDate.getTime())) return [];
  const locale = options.locale ?? "en-US";
  const ctx: Ctx = {
    now: nowDate.getTime(),
    locale,
    english: defined(locale.split("-")[0]).toLowerCase() === "en",
    monthFirst: options.monthBeforeDay ?? monthBeforeDayFor(locale),
    deftH: options.defaultTime?.hours ?? 7,
    deftM: options.defaultTime?.minutes ?? 0,
    business: options.businessDaysOnly ?? false,
    skipPrep: options.skipPrepositions ?? false,
    allowPast: options.allowPastDates ?? false,
    hideSuffix: options.hideSuffixes ?? false,
  };
  if (/(^|\s)-\d/.test(input)) return [];
  const localized = ctx.english ? input : localizeInput(input, locale);
  const shortWord = /(^|\s)\p{L}{1,2}$/u.test(input.trim());
  let found = localized === input || shortWord ? [] : collect(localized, ctx);
  if (!found.length) found = collect(input, ctx);
  if (!found.length && localized !== input) found = collect(localized, ctx);
  if (!found.length) found = hourHits(input, ctx);
  const hits = found.filter((h) => Number.isFinite(h.at));
  const seen = new Set<string>();
  const unique = hits.filter((h) => {
    const key = `${h.parts.filter(Boolean).join(" ")}@${h.at}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  unique.sort((a, b) => b.score - a.score);
  const chosen = unique.slice(0, MAX_RESULTS);
  chosen.sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
  return chosen.map((h) => ({
    label: h.parts.filter(Boolean).join(" "),
    date: new Date(h.at),
    confidence: Math.max(0, h.score),
    timezoneConverted: h.zoned,
    someday: h.someday ?? false,
  }));
}
