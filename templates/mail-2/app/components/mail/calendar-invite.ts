export interface CalendarInviteAttendee {
  email: string;
  name?: string;
  status?: string;
}

export interface CalendarInvite {
  uid?: string;
  summary: string;
  description: string;
  location: string;
  start: Date;
  end: Date;
  allDay: boolean;
  recurring: boolean;
  method: string;
  status: string;
  attendees: CalendarInviteAttendee[];
  videoUrl?: string;
  videoProvider?: CalendarInviteVideoProvider;
}

export type CalendarInviteVideoProvider = "meet" | "teams" | "zoom" | "roam";

/** Brand names a conferencing provider is shown under; not translated. */
export const CALENDAR_INVITE_VIDEO_TITLES: Record<
  CalendarInviteVideoProvider,
  string
> = {
  meet: "Meet",
  teams: "Teams",
  zoom: "Zoom",
  roam: "Roam",
};

interface IcsProperty {
  name: string;
  params: Record<string, string>;
  value: string;
}

const MEET_LINE =
  /\n(?:Join|Join with Google Meet): (https?:\/\/(?:www\.)?meet\.google\.com\/(.*))/;
const TEAMS_BLOCK =
  /Microsoft Teams meeting[\s\S]*?<(https:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^>\s]+)>/;

/** Anything that can follow a URL inside prose rather than be part of it. */
const PROSE_TAIL = ".,;:!?'\">]}";
const URL_TOKEN = /https?:\/\/[^\s<>"']+/gi;
const NAMED_ENTITY: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi,
    (whole, decimal: string, hex: string, named: string) => {
      if (decimal) return String.fromCodePoint(Number(decimal));
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      return NAMED_ENTITY[named?.toLowerCase() ?? ""] ?? whole;
    },
  );
}

/**
 * Drop prose punctuation that wraps a URL. A trailing `)` is kept when it is
 * balanced by a `(` already inside the address (a real path), and stripped
 * when it only closes an opening parenthesis in the surrounding sentence.
 */
function trimUrlBoundary(value: string): string {
  let url = value;
  while (url.length > 0) {
    const last = url[url.length - 1];
    if (last !== undefined && PROSE_TAIL.includes(last)) {
      url = url.slice(0, -1);
      continue;
    }
    if (last === ")") {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes > opens) {
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return url;
}

function providerLink(
  text: string,
  providerHost: string,
  pathPrefix?: string,
): string | undefined {
  const decoded = decodeEntities(text);
  for (const match of decoded.matchAll(URL_TOKEN)) {
    const candidate = trimUrlBoundary(match[0]);
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      continue;
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== providerHost && !host.endsWith(`.${providerHost}`)) continue;
    if (pathPrefix && !parsed.pathname.startsWith(pathPrefix)) continue;
    return candidate;
  }
  return undefined;
}

export function extractZoomLink(text: string): string | undefined {
  return providerLink(text, "zoom.us", "/j/");
}

export function extractRoamLink(text: string): string | undefined {
  return providerLink(text, "ro.am");
}

function unescapeText(value: string) {
  return value.replace(/\\([nN,;\\])/g, (_, char: string) =>
    char === "n" || char === "N" ? "\n" : char,
  );
}

function unescapeParamValue(value: string) {
  return value.replace(/\^([n'^])/g, (_, char: string) =>
    char === "n" ? "\n" : char === "'" ? '"' : "^",
  );
}

function parseProperty(line: string): IcsProperty | null {
  let quoted = false;
  let colon = -1;
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === '"') quoted = !quoted;
    else if (line[index] === ":" && !quoted) {
      colon = index;
      break;
    }
  }
  if (colon < 1) return null;
  const [name, ...rawParams] = line
    .slice(0, colon)
    .split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  const params: Record<string, string> = {};
  for (const raw of rawParams) {
    const equals = raw.indexOf("=");
    if (equals > 0)
      params[raw.slice(0, equals).toUpperCase()] = unescapeParamValue(
        raw.slice(equals + 1).replace(/^"|"$/g, ""),
      );
  }
  if (name === undefined) return null;
  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Parts read back as numbers, so the format must not follow the reader's locale. */
const OFFSET_PARTS_LOCALE = "en-US";
const MAX_CALENDAR_FORMATTERS = 64;
const calendarDateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getCalendarDateTimeFormatter(
  key: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const existing = calendarDateTimeFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (calendarDateTimeFormatters.size >= MAX_CALENDAR_FORMATTERS) {
    calendarDateTimeFormatters.clear();
  }
  calendarDateTimeFormatters.set(key, formatter);
  return formatter;
}

function zoneOffsetMinutes(timeZone: string, at: Date) {
  const parts = getCalendarDateTimeFormatter(
    `offset\u0000${timeZone}`,
    OFFSET_PARTS_LOCALE,
    {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    },
  ).formatToParts(at);
  const field = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return (
    (Date.UTC(
      field("year"),
      field("month") - 1,
      field("day"),
      field("hour"),
      field("minute"),
      field("second"),
    ) -
      at.getTime()) /
    60_000
  );
}

interface VTimezoneObservance {
  dtstartWallUtcMs: number;
  dtstartMonth: number;
  dtstartDay: number;
  dtstartHour: number;
  dtstartMinute: number;
  dtstartSecond: number;
  offsetFrom: number;
  offsetTo: number;
  rrule?: string | undefined;
  rdates: number[];
}

const ICS_WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

const WINDOWS_TO_IANA_TZ: Record<string, string> = {
  "pacific standard time": "America/Los_Angeles",
  "mountain standard time": "America/Denver",
  "central standard time": "America/Chicago",
  "eastern standard time": "America/New_York",
  "us eastern standard time": "America/Indiana/Indianapolis",
  "atlantic standard time": "America/Halifax",
  "alaskan standard time": "America/Anchorage",
  "hawaiian standard time": "Pacific/Honolulu",
  "us mountain standard time": "America/Phoenix",
  "gmt standard time": "Europe/London",
  "greenwich standard time": "Atlantic/Reykjavik",
  "w. europe standard time": "Europe/Berlin",
  "romance standard time": "Europe/Paris",
  "central europe standard time": "Europe/Budapest",
  "central european standard time": "Europe/Warsaw",
  "e. europe standard time": "Europe/Chisinau",
  "gtb standard time": "Europe/Bucharest",
  "fle standard time": "Europe/Kiev",
  "russian standard time": "Europe/Moscow",
  "india standard time": "Asia/Kolkata",
  "china standard time": "Asia/Shanghai",
  "tokyo standard time": "Asia/Tokyo",
  "korea standard time": "Asia/Seoul",
  "singapore standard time": "Asia/Singapore",
  "aus eastern standard time": "Australia/Sydney",
  "new zealand standard time": "Pacific/Auckland",
  "e. south america standard time": "America/Sao_Paulo",
  utc: "UTC",
  "coordinated universal time": "UTC",
};

function parseIcsOffsetMinutes(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = /^([+-])(\d{2})(\d{2})(\d{2})?$/.exec(raw.trim());
  if (!match) return null;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  const seconds = Number(match[4] ?? 0);
  return sign * (hours * 60 + minutes + seconds / 60);
}

function parseWallClockDateTime(raw: string | undefined) {
  if (!raw) return null;
  const match = /^(\d{4})(\d{2})(\d{2})[Tt](\d{2})(\d{2})(\d{2})([Zz])?$/.exec(
    raw.trim(),
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    isUtc: Boolean(match[7]),
    wallUtcMs: Date.UTC(year, month - 1, day, hour, minute, second),
  };
}

function parseVTimezones(lines: string[]): Map<string, VTimezoneObservance[]> {
  const zones = new Map<string, VTimezoneObservance[]>();
  let inVtz = false;
  let currentTzid = "";
  let currentObs: VTimezoneObservance[] = [];
  let inObs = false;
  let obsProps: IcsProperty[] = [];

  for (const line of lines) {
    if (/^BEGIN:VTIMEZONE$/i.test(line)) {
      inVtz = true;
      currentTzid = "";
      currentObs = [];
      inObs = false;
      obsProps = [];
      continue;
    }
    if (!inVtz) continue;
    if (/^END:VTIMEZONE$/i.test(line)) {
      if (currentTzid && currentObs.length > 0) {
        zones.set(currentTzid.trim().toLowerCase(), currentObs);
      }
      inVtz = false;
      continue;
    }
    if (/^BEGIN:(?:STANDARD|DAYLIGHT)$/i.test(line)) {
      inObs = true;
      obsProps = [];
      continue;
    }
    if (/^END:(?:STANDARD|DAYLIGHT)$/i.test(line)) {
      if (inObs) {
        const prop = (name: string) =>
          obsProps.find((entry) => entry.name === name)?.value;
        const dtstart = parseWallClockDateTime(prop("DTSTART"));
        const offsetFrom = parseIcsOffsetMinutes(prop("TZOFFSETFROM"));
        const offsetTo = parseIcsOffsetMinutes(prop("TZOFFSETTO"));
        if (dtstart && offsetFrom !== null && offsetTo !== null) {
          const rdates: number[] = [];
          for (const entry of obsProps) {
            if (entry.name !== "RDATE") continue;
            for (const token of entry.value.split(",")) {
              const parsed = parseWallClockDateTime(token);
              if (parsed) {
                rdates.push(
                  parsed.isUtc
                    ? parsed.wallUtcMs
                    : parsed.wallUtcMs - offsetFrom * 60_000,
                );
              }
            }
          }
          currentObs.push({
            dtstartWallUtcMs: dtstart.wallUtcMs,
            dtstartMonth: dtstart.month,
            dtstartDay: dtstart.day,
            dtstartHour: dtstart.hour,
            dtstartMinute: dtstart.minute,
            dtstartSecond: dtstart.second,
            offsetFrom,
            offsetTo,
            rrule: prop("RRULE"),
            rdates,
          });
        }
      }
      inObs = false;
      obsProps = [];
      continue;
    }
    const parsed = parseProperty(line);
    if (!parsed) continue;
    if (inObs) obsProps.push(parsed);
    else if (parsed.name === "TZID") currentTzid = parsed.value.trim();
  }
  return zones;
}

function yearlyRuleTransitionWallUtcMs(
  rrule: string,
  year: number,
  obs: VTimezoneObservance,
): { wallUtcMs: number; untilUtcMs: number | null } | null {
  const fields = new Map<string, string>();
  for (const part of rrule.trim().replace(/;+$/, "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      fields.set(
        part.slice(0, eq).trim().toUpperCase(),
        part.slice(eq + 1).trim(),
      );
    }
  }
  if (fields.get("FREQ")?.toUpperCase() !== "YEARLY") return null;
  const month = Number(fields.get("BYMONTH") ?? obs.dtstartMonth);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  let day = obs.dtstartDay;
  const byDay = fields.get("BYDAY");
  const byMonthDay = fields.get("BYMONTHDAY");
  if (byDay || byMonthDay) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    let candidates = Array.from(
      { length: daysInMonth },
      (_, index) => index + 1,
    );
    if (byMonthDay) {
      const monthDays = byMonthDay.split(",").map(Number);
      if (
        monthDays.some(
          (value) =>
            !Number.isInteger(value) || value === 0 || Math.abs(value) > 31,
        )
      )
        return null;
      const allowed = new Set(
        monthDays.map((value) => (value < 0 ? daysInMonth + value + 1 : value)),
      );
      candidates = candidates.filter((value) => allowed.has(value));
    }
    if (byDay) {
      const weekdays = byDay
        .split(",")
        .map((value) => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(value));
      if (weekdays.some((value) => !value || value[1] === "0")) return null;
      candidates = candidates.filter((value) =>
        weekdays.some((match) => {
          if (!match) return false;
          const weekday = ICS_WEEKDAYS.indexOf(
            match[2]?.toUpperCase() as (typeof ICS_WEEKDAYS)[number],
          );
          if (
            new Date(Date.UTC(year, month - 1, value)).getUTCDay() !== weekday
          )
            return false;
          if (!match[1]) return true;
          const ordinal = Number(match[1]);
          return ordinal > 0
            ? Math.ceil(value / 7) === ordinal
            : -Math.ceil((daysInMonth - value + 1) / 7) === ordinal;
        }),
      );
    }
    const firstDay = candidates[0];
    if (firstDay === undefined) return null;
    day = firstDay;
  }
  const untilRaw = fields.get("UNTIL");
  const untilParsed = untilRaw ? parseWallClockDateTime(untilRaw) : null;
  const untilUtcMs = untilParsed
    ? untilParsed.isUtc
      ? untilParsed.wallUtcMs
      : untilParsed.wallUtcMs - obs.offsetFrom * 60_000
    : null;
  return {
    wallUtcMs: Date.UTC(
      year,
      month - 1,
      day,
      obs.dtstartHour,
      obs.dtstartMinute,
      obs.dtstartSecond,
    ),
    untilUtcMs,
  };
}

function resolveVTimezoneOffsetMinutes(
  observances: VTimezoneObservance[],
  wallUtcMs: number,
  wallYear: number,
): number | null {
  if (observances.length === 0) return null;
  let bestTransitionUtc = -Infinity;
  let bestOffset: number | null = null;
  let earliestUtc = Infinity;
  let earliestFromOffset = observances[0]!.offsetFrom;

  for (const obs of observances) {
    const dtstartUtc = obs.dtstartWallUtcMs - obs.offsetFrom * 60_000;
    if (dtstartUtc < earliestUtc) {
      earliestUtc = dtstartUtc;
      earliestFromOffset = obs.offsetFrom;
    }
    const transitions = [dtstartUtc, ...obs.rdates];
    if (obs.rrule) {
      for (const candidateYear of [wallYear - 1, wallYear]) {
        const computed = yearlyRuleTransitionWallUtcMs(
          obs.rrule,
          candidateYear,
          obs,
        );
        if (!computed || computed.wallUtcMs < obs.dtstartWallUtcMs) continue;
        const transitionUtc = computed.wallUtcMs - obs.offsetFrom * 60_000;
        if (
          computed.untilUtcMs !== null &&
          transitionUtc > computed.untilUtcMs
        ) {
          continue;
        }
        transitions.push(transitionUtc);
      }
    }
    const targetUtcWithObs = wallUtcMs - obs.offsetTo * 60_000;
    for (const transitionUtc of transitions) {
      if (
        transitionUtc <= targetUtcWithObs &&
        transitionUtc >= bestTransitionUtc
      ) {
        bestTransitionUtc = transitionUtc;
        bestOffset = obs.offsetTo;
      }
    }
  }
  return bestOffset ?? earliestFromOffset;
}

function resolveIanaTimeZoneCandidate(rawTzid: string): string | null {
  const cleaned = rawTzid.trim().replace(/^["']|["']$/g, "");
  if (!cleaned) return null;
  const mappedWindows = WINDOWS_TO_IANA_TZ[cleaned.toLowerCase()];
  if (mappedWindows) return mappedWindows;
  if (cleaned.startsWith("/")) {
    const suffixMatch =
      /\/([A-Za-z_]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?)$/.exec(cleaned);
    if (suffixMatch?.[1]) return suffixMatch[1];
  }
  return cleaned;
}

function parseIcsDate(
  property: IcsProperty,
  vtimezones?: Map<string, VTimezoneObservance[]>,
) {
  const match = property.value
    .trim()
    .match(/^(\d{4})(\d{2})(\d{2})(?:[Tt](\d{2})(\d{2})(\d{2})([Zz])?)?$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1, 4).map(Number);
  if (year === undefined || month === undefined || day === undefined)
    return null;
  if (!match[4]) return { date: new Date(year, month - 1, day), allDay: true };
  const [hour, minute, second] = match.slice(4, 7).map(Number);
  if (hour === undefined || minute === undefined || second === undefined)
    return null;
  if (match[7])
    return {
      date: new Date(Date.UTC(year, month - 1, day, hour, minute, second)),
      allDay: false,
    };
  const timeZone = property.params.TZID?.trim();
  if (timeZone) {
    const wall = Date.UTC(year, month - 1, day, hour, minute, second);
    const observances = vtimezones?.get(timeZone.toLowerCase());
    if (observances) {
      const offsetMinutes = resolveVTimezoneOffsetMinutes(
        observances,
        wall,
        year,
      );
      if (offsetMinutes !== null) {
        return {
          date: new Date(wall - offsetMinutes * 60_000),
          allDay: false,
        };
      }
    }
    const candidate = resolveIanaTimeZoneCandidate(timeZone);
    if (candidate) {
      try {
        let guess = new Date(wall);
        for (let pass = 0; pass < 2; pass += 1)
          guess = new Date(wall - zoneOffsetMinutes(candidate, guess) * 60_000);
        return { date: guess, allDay: false };
      } catch {
        return null;
      }
    }
    return null;
  }
  return {
    date: new Date(year, month - 1, day, hour, minute, second),
    allDay: false,
  };
}

const EVENT_LINK_LEAD_IN = "View your event at http";

// Calendar mail ends its boilerplate with "View your event at <url>". Remove
// that line (and the line break after it), but only when something follows
// the lead-in on the same line; otherwise look for a later occurrence.
function removeEventLinkLine(text: string): string {
  for (
    let found = text.indexOf(EVENT_LINK_LEAD_IN);
    found !== -1;
    found = text.indexOf(EVENT_LINK_LEAD_IN, found + 1)
  ) {
    const urlStart = found + EVENT_LINK_LEAD_IN.length;
    let lineEnd = urlStart;
    while (lineEnd < text.length && !isLineTerminator(text[lineEnd]!)) {
      lineEnd += 1;
    }
    if (lineEnd === urlStart) continue;
    return text.slice(0, found) + text.slice(lineEnd + 1);
  }
  return text;
}

function isLineTerminator(character: string): boolean {
  return (
    character === "\n" ||
    character === "\r" ||
    character === "\u2028" ||
    character === "\u2029"
  );
}

const USELESS_DESCRIPTION_PATTERNS: Array<RegExp | ((text: string) => string)> =
  [
    /Please do not edit this section of the description\./,
    /Do not edit this section of the description\./,
    removeEventLinkLine,
    /^-::(~:{1,2})+-$/gm,
    /[-_.]{50,}/gm,
  ];
const LONG_SUMMARY = 60;

export function isOneToOneInvite(summary: string, description: string) {
  return /(?:^|[^\w])(?:1\s*(?:on|:|\/|-)\s*1|one[-\s]+on[-\s]+one)(?:$|[^\w])/i.test(
    `${summary}\n${description}`,
  );
}

export function cleanInviteDescription(description: string, summary: string) {
  const title = summary.trim();
  if (!description && title.length <= LONG_SUMMARY) return "";
  let cleaned = description;
  for (const pattern of USELESS_DESCRIPTION_PATTERNS)
    cleaned =
      typeof pattern === "function"
        ? pattern(cleaned)
        : cleaned.replace(pattern, "");
  cleaned = cleaned.trim();
  return title.length > LONG_SUMMARY ? `${title}\n\n${cleaned}` : cleaned;
}

export function parseIcsInvite(text: string): CalendarInvite | null {
  const normalized = text.replace(/^\uFEFF/, "");
  const lines = normalized.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const vtimezones = parseVTimezones(lines);
  const method =
    lines
      .map(parseProperty)
      .find((property) => property?.name === "METHOD")
      ?.value.trim() ?? "";
  const begin = lines.findIndex((line) => /^BEGIN:VEVENT$/i.test(line));
  if (begin < 0) return null;
  let finish = lines.findIndex(
    (line, index) => index > begin && /^END:VEVENT$/i.test(line),
  );
  if (finish < 0) finish = lines.length;
  const properties: IcsProperty[] = [];
  let depth = 0;
  for (const line of lines.slice(begin + 1, finish)) {
    if (/^BEGIN:/i.test(line)) depth += 1;
    else if (/^END:/i.test(line)) depth -= 1;
    else if (depth === 0) {
      const property = parseProperty(line);
      if (property) properties.push(property);
    }
  }
  const first = (name: string) =>
    properties.find((property) => property.name === name);
  const startProperty = first("DTSTART");
  const start = startProperty ? parseIcsDate(startProperty, vtimezones) : null;
  if (!startProperty || !start) return null;
  const endProperty = first("DTEND");
  const durationMatch = first("DURATION")
    ?.value.trim()
    .match(
      /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i,
    );
  const parsedEnd = endProperty ? parseIcsDate(endProperty, vtimezones) : null;
  const durationSign = durationMatch?.[1] === "-" ? -1 : 1;
  const durationMs = durationMatch
    ? durationSign *
      (Number(durationMatch[2] ?? 0) * 7 * 86_400 +
        Number(durationMatch[3] ?? 0) * 86_400 +
        Number(durationMatch[4] ?? 0) * 3_600 +
        Number(durationMatch[5] ?? 0) * 60 +
        Number(durationMatch[6] ?? 0)) *
      1000
    : 0;
  let end = parsedEnd?.date ?? new Date(start.date.getTime() + durationMs);
  if (!parsedEnd && start.allDay) {
    const durationDays =
      durationSign *
      (Number(durationMatch?.[2] ?? 0) * 7 + Number(durationMatch?.[3] ?? 0));
    end = new Date(
      start.date.getFullYear(),
      start.date.getMonth(),
      start.date.getDate() + (durationMs ? durationDays : 1),
    );
  }
  const summary = unescapeText(first("SUMMARY")?.value ?? "");
  const description = unescapeText(first("DESCRIPTION")?.value ?? "");
  const location = unescapeText(first("LOCATION")?.value ?? "");
  const meet = description.match(MEET_LINE);
  const teams = meet ? null : description.match(TEAMS_BLOCK);
  const zoom = meet || teams ? undefined : extractZoomLink(description);
  const roam = meet || teams || zoom ? undefined : extractRoamLink(description);
  const videoProvider: CalendarInvite["videoProvider"] = meet
    ? "meet"
    : teams
      ? "teams"
      : zoom
        ? "zoom"
        : roam
          ? "roam"
          : undefined;
  const videoUrl = meet ? meet[1] : (teams?.[1] ?? zoom ?? roam);
  const uid = first("UID")?.value.trim();
  return {
    ...(uid ? { uid } : {}),
    summary,
    description,
    location,
    start: start.date,
    end,
    allDay: start.allDay,
    recurring: properties.some(
      (property) => property.name === "RRULE" || property.name === "RDATE",
    ),
    method: method.toUpperCase(),
    status: (first("STATUS")?.value.trim() ?? "").toUpperCase(),
    attendees: properties
      .filter((property) => property.name === "ATTENDEE")
      .map((property) => {
        const name = property.params.CN;
        const status = property.params.PARTSTAT?.toUpperCase();
        return {
          email: property.value.replace(/^mailto:/i, "").toLowerCase(),
          ...(name ? { name } : {}),
          ...(status ? { status } : {}),
        };
      }),
    ...(videoProvider !== undefined ? { videoProvider } : {}),
    ...(videoUrl !== undefined ? { videoUrl } : {}),
  };
}

const ORDINAL_RULES = new Intl.PluralRules("en-US", { type: "ordinal" });
const ORDINAL_SUFFIX: Record<string, string> = {
  one: "st",
  two: "nd",
  few: "rd",
  other: "th",
};

export function formatInviteTime(
  invite: Pick<CalendarInvite, "start" | "end" | "allDay" | "recurring">,
  locale: string,
  labels: { at: string; allDay: string; recurring: string },
) {
  const english = locale.toLowerCase().startsWith("en");
  const day = (date: Date) => {
    if (!english)
      return getCalendarDateTimeFormatter(`full\u0000${locale}`, locale, {
        dateStyle: "full",
      }).format(date);
    const number = date.getDate();
    const names = getCalendarDateTimeFormatter(`wdm\u0000${locale}`, locale, {
      weekday: "long",
      month: "long",
    }).formatToParts(date);
    const name = (type: string) =>
      names.find((part) => part.type === type)?.value;
    return `${name("weekday")}, ${name("month")} ${number}${ORDINAL_SUFFIX[ORDINAL_RULES.select(number)]}, ${date.getFullYear()}`;
  };
  const time = (date: Date, withZone: boolean) =>
    getCalendarDateTimeFormatter(
      `time\u0000${locale}\u0000${withZone ? "1" : "0"}`,
      locale,
      {
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: withZone ? "short" : undefined,
      },
    ).format(date);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  let text: string;
  if (!invite.allDay && sameDay(invite.start, invite.end)) {
    text = `${day(invite.start)} ${labels.at} ${time(invite.start, false)} – ${time(invite.end, true)}`;
  } else if (invite.allDay) {
    const last = new Date(
      invite.end.getFullYear(),
      invite.end.getMonth(),
      invite.end.getDate() - 1,
    );
    const startDate = new Date(
      invite.start.getFullYear(),
      invite.start.getMonth(),
      invite.start.getDate(),
    );
    text =
      last.getTime() <= startDate.getTime()
        ? `${day(invite.start)} (${labels.allDay})`
        : `${day(invite.start)} – ${day(last)} (${labels.allDay})`;
  } else {
    const point = (date: Date, withZone: boolean) =>
      `${day(date)} ${labels.at} ${time(date, withZone)}`;
    text = `${point(invite.start, true)} – ${point(invite.end, true)}`;
  }
  return invite.recurring ? `${text} (${labels.recurring})` : text;
}

const MAX_CALENDAR_MESSAGE_DATA_CACHE = 64;
const calendarMessageDataCache = new Map<
  string,
  { changedFields: string | undefined } | null
>();

export function calendarMessageData(html: string | undefined) {
  if (!html || typeof DOMParser === "undefined") return null;
  if (calendarMessageDataCache.has(html)) {
    return calendarMessageDataCache.get(html) ?? null;
  }
  const document = new DOMParser().parseFromString(html, "text/html");
  let result: { changedFields: string | undefined } | null = null;
  if (
    document.querySelector('meta[itemprop="name"][content="Google Calendar"]')
  ) {
    const changed = document
      .querySelector(".info-bar-inner > div")
      ?.textContent?.replace(/^\s*Changed:\s*/i, "")
      .trim();
    result = { changedFields: changed || undefined };
  }
  if (calendarMessageDataCache.size >= MAX_CALENDAR_MESSAGE_DATA_CACHE) {
    const oldest = calendarMessageDataCache.keys().next().value;
    if (oldest !== undefined) calendarMessageDataCache.delete(oldest);
  }
  calendarMessageDataCache.set(html, result);
  return result;
}

export type CalendarInviteNotice =
  | { kind: "canceled" }
  | { kind: "changed" }
  | { kind: "response"; name: string; status: string; self: boolean };

export function inviteNotice(
  invite: CalendarInvite,
  subject: string,
  accountEmail?: string,
): CalendarInviteNotice | null {
  if (invite.method === "CANCEL" || invite.status === "CANCELLED")
    return { kind: "canceled" };
  if (invite.method === "REPLY") {
    const responder = invite.attendees[0];
    if (responder?.status && responder.status !== "NEEDS-ACTION")
      return {
        kind: "response",
        name: responder.name || responder.email,
        status: responder.status,
        self:
          Boolean(accountEmail) &&
          responder.email === accountEmail?.toLowerCase(),
      };
    return null;
  }
  return /updated invitation:/i.test(subject) ? { kind: "changed" } : null;
}
