import {
  CALENDAR_IMPORT_MAX_BYTES,
  type CalendarImportFormat,
} from "../shared/calendar-import.js";
import {
  isKnownTimeZone,
  parseCalendarDateKey,
  wallTimeToIso,
} from "../shared/zoned-wall-time.js";

const maxEvents = 250;
const dayMs = 86_400_000;
const hourMs = 3_600_000;

export type CalendarImportEvent = {
  uid: string | null;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  description: string;
  location: string;
  visibility: "private" | "public" | "confidential" | null;
  transparency: "transparent" | "opaque" | null;
};

type ImportedTime = { iso: string; allDay: boolean };

function invalid(message: string): never {
  throw new Error(message);
}

function dateKey(value: string): string {
  if (!parseCalendarDateKey(value))
    invalid("The file contains an invalid event date.");
  return value;
}

function dateOnly(value: string): ImportedTime {
  return { iso: dateKey(value) + "T00:00:00.000Z", allDay: true };
}

function timed(value: string, zone: string): ImportedTime {
  if (!isKnownTimeZone(zone)) {
    invalid("The file uses an unsupported event time zone.");
  }
  try {
    return { iso: wallTimeToIso(value, zone), allDay: false };
  } catch {
    invalid("The file contains an invalid event time.");
  }
}

function validateEvent(event: CalendarImportEvent): CalendarImportEvent {
  if (event.startAt >= event.endAt) {
    invalid("An event ends before or at its start time.");
  }
  if (
    (event.uid?.length ?? 0) > 1024 ||
    event.title.length > 1024 ||
    event.location.length > 8192 ||
    event.description.length > 32768
  ) {
    invalid("The file contains an event with fields that are too long.");
  }
  return event;
}

const unescapeText = (value: string) =>
  value.replace(/\\([nN,;\\])/g, (_, next: string) =>
    next === "n" || next === "N" ? "\n" : next,
  );

type IcsProperty = { parameters: string; value: string };
type IcsEvent = Map<string, IcsProperty>;
function icsProperty(line: string) {
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (char === '"') quoted = !quoted;
    if (char !== ":" || quoted) continue;
    const header = line.slice(0, index);
    const parameterStart = header.indexOf(";");
    const name = (
      parameterStart === -1 ? header : header.slice(0, parameterStart)
    ).toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(name)) break;
    return {
      name,
      parameters: parameterStart === -1 ? "" : header.slice(parameterStart),
      value: line.slice(index + 1),
    };
  }
  return invalid("The iCalendar file contains a malformed property.");
}
const durableFields = new Set([
  "DTSTART",
  "DTEND",
  "DURATION",
  "UID",
  "SUMMARY",
  "DESCRIPTION",
  "LOCATION",
  "RRULE",
  "RDATE",
  "EXDATE",
  "EXRULE",
  "RECURRENCE-ID",
  "STATUS",
  "TRANSP",
  "CLASS",
]);

function icsRecords(text: string) {
  const lines = text
    .replace(/(?:\r\n|\r|\n)[ \t]/g, "")
    .trim()
    .split(/\r\n|\r|\n/);
  if (
    lines[0]?.toUpperCase() !== "BEGIN:VCALENDAR" ||
    lines[lines.length - 1]?.toUpperCase() !== "END:VCALENDAR"
  ) {
    invalid("Select a valid iCalendar (.ics) file.");
  }
  const components = ["VCALENDAR"];
  const events: IcsEvent[] = [];
  let event: IcsEvent | undefined;
  for (const line of lines.slice(1, -1)) {
    if (!line) continue;
    const { name, parameters, value } = icsProperty(line);
    const component = value.toUpperCase();
    if (name === "BEGIN") {
      if (component === "VEVENT") {
        if (components.length !== 1)
          invalid("The iCalendar file contains a nested event.");
        event = new Map();
      }
      components.push(component);
    } else if (name === "END") {
      if (components.length === 1 || components.pop() !== component) {
        invalid("The iCalendar file contains mismatched sections.");
      }
      if (component === "VEVENT" && event) {
        events.push(event);
        if (events.length > maxEvents)
          invalid("Import up to 250 events per file.");
        event = undefined;
      }
    } else if (
      event &&
      components[components.length - 1] === "VEVENT" &&
      durableFields.has(name)
    ) {
      if (event.has(name)) invalid("An iCalendar event repeats a property.");
      event.set(name, { parameters, value });
    }
  }
  if (components.length !== 1)
    invalid("The iCalendar file contains an incomplete section.");
  return events;
}

function icsTime(property: IcsProperty, fallbackZone: string): ImportedTime {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i.exec(
    property.value,
  );
  if (!match) invalid("The file contains an invalid iCalendar date or time.");
  const [, year, month, day, hour, minute, second, utc] = match;
  const date = dateKey(`${year}-${month}-${day}`);
  if (!hour) return dateOnly(date);
  const timeZone = /(?:^|;)TZID=(?:"([^"]+)"|([^;]+))/i.exec(
    property.parameters,
  );
  const zone = utc ? "UTC" : (timeZone?.[1] ?? timeZone?.[2] ?? fallbackZone);
  return timed(`${date}T${hour}:${minute}:${second}`, zone);
}

function icsEvent(record: IcsEvent, zone: string): CalendarImportEvent {
  if (
    ["RRULE", "RDATE", "EXDATE", "EXRULE", "RECURRENCE-ID"].some((key) =>
      record.has(key),
    )
  ) {
    invalid(
      "Recurring events are supported in connected Google calendars. Import this file in Google Calendar to keep its recurrence.",
    );
  }
  const startValue = record.get("DTSTART");
  const endValue = record.get("DTEND");
  if (!startValue) invalid("An iCalendar event is missing its start date.");
  const start = icsTime(startValue, zone);
  if (record.has("DURATION"))
    invalid(
      "An event uses a duration. Export it with explicit start and end times.",
    );
  const end = endValue
    ? icsTime(endValue, zone)
    : start.allDay
      ? {
          iso: new Date(Date.parse(start.iso) + dayMs).toISOString(),
          allDay: true,
        }
      : invalid("A timed iCalendar event is missing its end time.");
  if (start.allDay !== end.allDay)
    invalid("An event mixes date-only and timed values.");
  if (record.get("STATUS")?.value.toUpperCase() === "CANCELLED") {
    invalid("The file contains a cancelled event.");
  }
  const text = (key: string) => unescapeText(record.get(key)?.value ?? "");
  const visibility = record.get("CLASS")?.value.toLowerCase();
  const transparency = record.get("TRANSP")?.value.toLowerCase();
  return validateEvent({
    uid: text("UID") || null,
    title: text("SUMMARY"),
    startAt: start.iso,
    endAt: end.iso,
    allDay: start.allDay,
    description: text("DESCRIPTION"),
    location: text("LOCATION"),
    visibility:
      visibility === "private" ||
      visibility === "public" ||
      visibility === "confidential"
        ? visibility
        : null,
    transparency:
      transparency === "transparent" || transparency === "opaque"
        ? transparency
        : null,
  });
}

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let state: "bare" | "quoted" | "closed" = "bare";
  function finishField() {
    row.push(field);
    field = "";
    state = "bare";
  }
  function finishRow() {
    finishField();
    if (row.some((value) => value.trim())) rows.push(row);
    row = [];
    if (rows.length > maxEvents + 1)
      invalid("Import up to 250 events per file.");
  }
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (state === "quoted") {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        state = "closed";
      } else {
        field += char;
      }
    } else if (char === ",") {
      finishField();
    } else if (char === "\n" || char === "\r") {
      finishRow();
      if (char === "\r" && text[index + 1] === "\n") index++;
    } else if (char === '"' && state === "bare" && !field) {
      state = "quoted";
    } else if (state === "closed" || char === '"') {
      invalid("The CSV contains a malformed quoted field.");
    } else {
      field += char;
    }
  }
  if (state === "quoted") invalid("The CSV contains an unclosed quoted field.");
  finishRow();
  return rows;
}

function csvDate(value: string): string {
  const mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!mdy) return dateKey(value);
  return dateKey(
    `${mdy[3]}-${mdy[1]?.padStart(2, "0")}-${mdy[2]?.padStart(2, "0")}`,
  );
}

function csvTime(value: string): string {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i.exec(value);
  if (!match) invalid("The CSV contains an invalid event time.");
  const [, hours, minutes, seconds = "00", suffix] = match;
  const hour = Number(hours);
  const meridiem = suffix?.toUpperCase();
  if (meridiem && (hour < 1 || hour > 12))
    invalid("The CSV contains an invalid event time.");
  const clockHour = meridiem
    ? (hour % 12) + (meridiem === "PM" ? 12 : 0)
    : hour;
  return `${String(clockHour).padStart(2, "0")}:${minutes}:${seconds}`;
}

function csvFlag(value: string, label: "All Day Event" | "Private") {
  const flag = value.toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  if (flag) invalid(`Use True or False for ${label}.`);
}

function csvEvents(text: string, zone: string) {
  const [header, ...rows] = csvRows(text);
  const fields = header?.map((value) => value.trim().toLowerCase()) ?? [];
  if (
    !fields.includes("subject") ||
    !fields.includes("start date") ||
    new Set(fields).size !== fields.length
  ) {
    invalid("Use a CSV with Subject and Start Date column headers.");
  }
  return rows.map((row) => {
    if (row.length > fields.length) invalid("A CSV row contains extra values.");
    const get = (key: string) => row[fields.indexOf(key)]?.trim() ?? "";
    const startDate = csvDate(get("start date"));
    const lastDate = csvDate(get("end date") || get("start date"));
    const startTime = get("start time");
    const endTime = get("end time");
    const allDayValue = csvFlag(get("all day event"), "All Day Event");
    const privateValue = csvFlag(get("private"), "Private");
    const allDay = allDayValue ?? (!startTime && !endTime);
    const startAt = allDay
      ? dateOnly(startDate).iso
      : timed(`${startDate}T${csvTime(startTime || "00:00")}`, zone).iso;
    const endAt = allDay
      ? new Date(Date.parse(dateOnly(lastDate).iso) + dayMs).toISOString()
      : endTime || lastDate !== startDate
        ? timed(`${lastDate}T${csvTime(endTime || startTime || "00:00")}`, zone)
            .iso
        : new Date(Date.parse(startAt) + hourMs).toISOString();
    return validateEvent({
      uid: null,
      title: get("subject"),
      startAt,
      endAt,
      allDay,
      description: get("description"),
      location: get("location"),
      visibility: privateValue ? "private" : null,
      transparency: null,
    });
  });
}

export function parseCalendarImport(
  text: string,
  format: CalendarImportFormat,
  zone: string,
): CalendarImportEvent[] {
  if (Buffer.byteLength(text, "utf8") > CALENDAR_IMPORT_MAX_BYTES) {
    invalid("Select a calendar file that is 256 KB or smaller.");
  }
  for (const character of text) {
    const code = character.charCodeAt(0);
    if (
      code < 32 &&
      character !== "\t" &&
      character !== "\r" &&
      character !== "\n"
    ) {
      invalid("The file contains an unsupported control character.");
    }
  }
  const content = text.replace(/^\uFEFF/, "");
  return format === "csv"
    ? csvEvents(content, zone)
    : icsRecords(content).map((record) => icsEvent(record, zone));
}
