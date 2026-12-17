import type { CalendarEvent } from "@shared/types";

/** Parts read back as numbers, and the reminder line keeps its fixed English month and am/pm shape. */
const REMINDER_PARTS_LOCALE = "en-US";

export type CalendarReminderDetailEvent = Pick<
  CalendarEvent,
  "startAt" | "endAt" | "allDay" | "conferenceData"
> & {
  // The reminder event carries a location only when the event has one, so the
  // formatter accepts an absent location the same way it renders one.
  location?: string | undefined;
  hangoutLink?: string | undefined;
};

const HAIR_SPACE = "\u200A";
const EN_DASH = "\u2013";
const THIN_SPACE = "\u2009";

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  monthShort: string;
}

const WALL_PART_FORMATTER_CACHE_LIMIT = 64;
const wallPartFormatters = new Map<
  string,
  { full: Intl.DateTimeFormat; month: Intl.DateTimeFormat }
>();

function getWallPartFormatters(timeZone: string) {
  let cached = wallPartFormatters.get(timeZone);
  if (!cached) {
    if (wallPartFormatters.size >= WALL_PART_FORMATTER_CACHE_LIMIT) {
      wallPartFormatters.clear();
    }
    cached = {
      full: new Intl.DateTimeFormat(REMINDER_PARTS_LOCALE, {
        timeZone,
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hourCycle: "h23",
      }),
      month: new Intl.DateTimeFormat(REMINDER_PARTS_LOCALE, {
        timeZone,
        month: "numeric",
      }),
    };
    wallPartFormatters.set(timeZone, cached);
  }
  return cached;
}

function wallParts(instant: number, timeZone: string): WallParts {
  const { full, month } = getWallPartFormatters(timeZone);
  const date = new Date(instant);
  const parts = full.formatToParts(date);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: Number(value("year")),
    month: Number(month.format(date)),
    day: Number(value("day")),
    hour: Number(value("hour")),
    minute: Number(value("minute")),
    monthShort: value("month"),
  };
}

function hour12(hour: number) {
  return hour % 12 === 0 ? 12 : hour % 12;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function ampm(hour: number) {
  return hour < 12 ? "am" : "pm";
}

function timeText(
  wall: WallParts,
  withMinutes: boolean,
  format24HourTime: boolean,
) {
  if (format24HourTime) return `${pad2(wall.hour)}:${pad2(wall.minute)}`;
  return withMinutes
    ? `${hour12(wall.hour)}:${pad2(wall.minute)}`
    : `${hour12(wall.hour)}`;
}

function sameWallDay(a: WallParts, b: WallParts) {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

function wallDayNumber(wall: WallParts) {
  return Date.UTC(wall.year, wall.month - 1, wall.day) / (24 * HOUR_MS);
}

function isMultiDay(
  start: number,
  end: number,
  startWall: WallParts,
  endWall: WallParts,
  timeZone: string,
) {
  if (!Number.isFinite(end)) return false;
  const span = end - start;
  if (timeZone === "UTC") return span >= 24 * HOUR_MS - MINUTE_MS;
  if (span < 23 * HOUR_MS - MINUTE_MS) return false;
  if (span >= 25 * HOUR_MS - MINUTE_MS) return true;
  return (
    wallDayNumber(endWall) - wallDayNumber(startWall) === 1 &&
    endWall.hour * 60 + endWall.minute + 1 >=
      startWall.hour * 60 + startWall.minute
  );
}

const NO_BREAK_SPACE = "\u00A0";

function formatConferenceId(id: string, providerName: string | undefined) {
  const normalized = providerName?.trim().toLowerCase();
  if (normalized === "zoom") {
    if (id.length === 9 || id.length === 10) {
      return [id.slice(0, 3), id.slice(3, 6), id.slice(6)].join(NO_BREAK_SPACE);
    }
    if (id.length === 11) {
      return [id.slice(0, 3), id.slice(3, 7), id.slice(7)].join(NO_BREAK_SPACE);
    }
  } else if (normalized === "webex" && id.length === 11) {
    return [id.slice(0, 4), id.slice(4, 7), id.slice(7)].join(NO_BREAK_SPACE);
  }
  return id;
}

function conferenceId(event: CalendarReminderDetailEvent) {
  const entries = event.conferenceData?.entryPoints;
  const entry =
    entries?.find((point) => point.entryPointType === "video") ?? entries?.[0];
  const raw =
    entry?.passcode ||
    entry?.pin ||
    entry?.meetingCode ||
    entry?.password ||
    null;
  return raw
    ? formatConferenceId(raw, event.conferenceData?.conferenceSolution?.name)
    : null;
}

export function formatCalendarReminderDetail(
  event: CalendarReminderDetailEvent,
  now: Date,
  timeZone: string,
  format24HourTime: boolean,
): string {
  const start = Date.parse(event.startAt);
  if (!Number.isFinite(start)) return "";
  const end = Date.parse(event.endAt);
  const startWall = wallParts(start, timeZone);
  const endWall = Number.isFinite(end) ? wallParts(end, timeZone) : startWall;
  const nowWall = wallParts(now.getTime(), timeZone);
  const monthDay = `${startWall.monthShort} ${startWall.day}`;
  const lines: string[] = [];

  if (isMultiDay(start, end, startWall, endWall, timeZone)) {
    lines.push(monthDay);
  } else if (sameWallDay(startWall, nowWall)) {
    const startShowsMinutes = format24HourTime || startWall.minute > 0;
    const endShowsMinutes = format24HourTime || endWall.minute > 0;
    let from = timeText(startWall, startShowsMinutes, format24HourTime);
    let to = timeText(endWall, endShowsMinutes, format24HourTime);
    if (!format24HourTime) {
      from = `${from}${THIN_SPACE}${ampm(startWall.hour)}`;
      to = `${to}${THIN_SPACE}${ampm(endWall.hour)}`;
      if (startWall.hour < 12 === endWall.hour < 12) {
        from = timeText(startWall, startShowsMinutes, false);
      }
    }
    lines.push(`${from}${HAIR_SPACE}${EN_DASH}${HAIR_SPACE}${to}`);
  } else {
    const startTime = format24HourTime
      ? `${pad2(startWall.hour)}:${pad2(startWall.minute)}`
      : `${hour12(startWall.hour)}:${pad2(startWall.minute)}${ampm(
          startWall.hour,
        )}`;
    lines.push(`${monthDay}, ${startTime}`);
  }

  const location = (event.location ?? "").trim();
  if (location && !location.startsWith("http")) lines.push(location);

  const providerName = event.conferenceData?.conferenceSolution?.name?.trim();
  if (providerName) {
    const id = conferenceId(event);
    lines.push(id ? `${providerName} ID: ${id}` : providerName);
  }

  return lines.join("\n");
}
