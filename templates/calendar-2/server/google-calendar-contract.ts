export interface GoogleCalendarRef {
  connectionId: string;
  accountId: string;
  calendarId: string;
}

export interface GoogleEventRef extends GoogleCalendarRef {
  eventId: string;
}

export function makeGoogleCalendarId(ref: GoogleCalendarRef): string {
  return `gcal_calendar_${encodeRef({
    connectionId: ref.connectionId,
    accountId: ref.accountId,
    calendarId: ref.calendarId,
  })}`;
}

export function makeGoogleEventId(ref: GoogleEventRef): string {
  return `gcal_event_${encodeRef({
    connectionId: ref.connectionId,
    accountId: ref.accountId,
    calendarId: ref.calendarId,
    eventId: ref.eventId,
  })}`;
}

export function decodeGoogleCalendarId(id: string): GoogleCalendarRef | null {
  return id.startsWith("gcal_calendar_")
    ? decodeRef<GoogleCalendarRef>(id.slice("gcal_calendar_".length), [
        "connectionId",
        "accountId",
        "calendarId",
      ])
    : null;
}

export function decodeGoogleEventId(id: string): GoogleEventRef | null {
  return id.startsWith("gcal_event_")
    ? decodeRef<GoogleEventRef>(id.slice("gcal_event_".length), [
        "connectionId",
        "accountId",
        "calendarId",
        "eventId",
      ])
    : null;
}

function encodeRef(value: GoogleCalendarRef | GoogleEventRef): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeRef<T>(value: string, required: string[]): T | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (!isRecord(parsed)) return null;
    if (
      !required.every(
        (key) => typeof parsed[key] === "string" && parsed[key].length > 0,
      )
    ) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Whether an incoming schedule field would actually move an event, rather than resending the
 * instant it already has. A caller that edits only the repeat rule still sends the event's
 * current start/end/all-day back, and that resend must not read as a series time move.
 * An unparseable current value counts as changed, so the safety refusal is kept.
 */
export function googleScheduleValueDiffers(
  value: string,
  expected: string,
  allDay: boolean,
): boolean {
  return allDay
    ? value.slice(0, 10) !== expected.slice(0, 10)
    : Date.parse(value) !== Date.parse(expected);
}

export function dateOnly(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Google Calendar returned an unreadable ${field}.`);
  }
  const date = value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Google Calendar returned an invalid ${field}.`);
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`Google Calendar returned an invalid ${field}.`);
  }
  return date;
}

function parseDateTimeInTimeZone(value: string, timeZone: string): Date {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/,
  );
  if (!match) return new Date(value);
  const [, year, month, day, hour, minute, second = "0", fraction = "0"] =
    match;
  const targetMs = Number(`0.${fraction}`) * 1000;
  const desired = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    targetMs,
  );
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  let guess = desired;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = formatter.formatToParts(new Date(guess));
    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    const rendered = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
      targetMs,
    );
    const difference = desired - rendered;
    if (difference === 0) return new Date(guess);
    guess += difference;
  }
  const verified = new Date(guess);
  const finalParts = Object.fromEntries(
    formatter.formatToParts(verified).map((part) => [part.type, part.value]),
  );
  if (
    Number(finalParts.year) !== Number(year) ||
    Number(finalParts.month) !== Number(month) ||
    Number(finalParts.day) !== Number(day) ||
    Number(finalParts.hour) !== Number(hour) ||
    Number(finalParts.minute) !== Number(minute) ||
    Number(finalParts.second) !== Number(second)
  ) {
    throw new Error("Event time does not exist in the selected time zone.");
  }
  return verified;
}

export function parseGoogleDateTime(value: string, timeZone?: string): Date {
  const includesOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return timeZone && !includesOffset
    ? parseDateTimeInTimeZone(value, timeZone)
    : new Date(value);
}

export function toGoogleEventDateTime(
  value: string,
  allDay: boolean,
  field: string,
  timeZone?: string,
) {
  if (allDay) return { date: dateOnly(value.slice(0, 10), field) };
  const parsed = parseGoogleDateTime(value, timeZone);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Event time must be a valid date and time.");
  }
  return {
    dateTime: parsed.toISOString(),
    ...(timeZone ? { timeZone } : {}),
  };
}
