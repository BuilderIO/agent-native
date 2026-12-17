import { useT } from "@agent-native/core/client/i18n";
import type { CalendarAgentDraft } from "@shared/calendar-agent-draft";
import { type CalendarHourCycle } from "@shared/calendar-view-settings";
import { allDayEventDateKey } from "@shared/calendar-visible-range";
import type { GoogleEventColorId } from "@shared/event-colors";
import type {
  CalendarEvent,
  CalendarEventAttendeeInput,
  CalendarEventAutoDeclineMode,
  CalendarEventCreateType,
  CalendarEventReminder,
} from "@shared/types";
import type { ReactNode } from "react";

import {
  describeRecurrence,
  type RecurrenceDescription,
  type RecurrenceTranslate,
} from "@/components/event-recurrence-text";
import {
  cachedDateTimeFormat,
  cachedNumberFormat,
  resolveValidTimeZone,
} from "@/lib/cached-intl";
import {
  addDays,
  dateKey,
  parseDateKey,
  calendarPreferredLocale,
  is24HourCycle,
} from "@/lib/calendar-dates";

/** Parts read back as numbers or joined into a key, so the format must not follow the reader's locale. */
const INPUT_PARTS_LOCALE = "en-US";
/** The zone label keeps the fixed `GMT±h City` shape the label code splits and matches on. */
const OFFSET_LABEL_LOCALE = "en-US";
export function sortDetailParticipants(
  attendees: NonNullable<CalendarEvent["attendees"]>,
) {
  const responseOrder = {
    accepted: 0,
    tentative: 1,
    declined: 2,
    needsAction: 3,
  };
  const rank = (person: (typeof attendees)[number]) => {
    if (person.organizer) return 0;
    if (person.resource) return 40;
    if (person.self) return 50;
    return (
      (person.optional ? 20 : 10) +
      (person.responseStatus ? responseOrder[person.responseStatus] : 4)
    );
  };
  return [...attendees].sort((a, b) => {
    const difference = rank(a) - rank(b);
    if (difference) return difference;
    if (rank(a) >= 40) return 0;
    return (a.displayName ?? a.email).localeCompare(b.displayName ?? b.email);
  });
}

export type EditTarget =
  | {
      mode: "create";
      calendarId?: string | undefined;
      initialAttendees?: CalendarEventAttendeeInput[] | undefined;
      date: Date;
      hour: number;
      minute?: number;
      endMinute?: number | undefined;
      /** The last day of a draft that ends on a later day than it starts (inclusive for all-day). */
      endDate?: Date | undefined;
      initialTitle?: string | undefined;
      initialLocation?: string | undefined;
      initialDescription?: string | undefined;
      agentDraft?: true | undefined;
      draftApproval?: CalendarAgentDraft["approval"];
      allDay?: boolean;
      timeZoneId?: string | undefined;
    }
  | { mode: "edit"; event: CalendarEvent; justCreated?: true }
  | null;

export type FocusEditorTarget =
  | "title"
  | "calendar"
  | "attendee"
  | "description"
  | "location"
  | "date"
  | "start"
  | "end"
  | "allDay"
  | "timeZone"
  | "time"
  | "recurrence"
  | "reminders"
  | "conferencing"
  | "links";

export type EventEditorBeforeClose = (
  reason?: "outside" | "switch" | "escape",
) => Promise<boolean>;

export type EventEditorType =
  | "event"
  | "availabilityHold"
  | CalendarEventCreateType;

export interface EventEditorValues {
  calendarId: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  availabilityHold?: true;
  eventType?: CalendarEventCreateType;
  /** The status-event switch's choice; only sent for a focus-time / out-of-office create. */
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  location: string;
  // guard:allow-required-description - calendar event payload description field, not UI chrome
  description: string;
  /** False when an open event's field still holds the text it opened with; the save then omits it
 * so a stale copy cannot overwrite a newer one. Undefined means send it. */
  titleChanged?: boolean;
  openedTitle?: string;
  locationChanged?: boolean;
  descriptionChanged?: boolean;
  savedSchedule?: Pick<
    CalendarEvent,
    "allDay" | "startAt" | "endAt" | "startDate" | "endDate"
  >;
  timeZone?: string;
  recurrence?: string[];
  attendees?: CalendarEventAttendeeInput[];
  attendeesChanged?: boolean;
  rsvpChanged?: boolean;
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  colorId?: GoogleEventColorId | null;
  conferenceAction?: "create_google_meet" | "remove";
  customConferenceUrl?: string;
  customConferenceName?: string;
  attachments?: Array<{ url: string; title: string }>;
  sendUpdates?: "all" | "externalOnly" | "none";
}

/**
 * Reads an event type out of a title the way a person would: the whole word
 * only, so "focused review" stays a normal event while "Focus time" does not.
 */
export function inferEventTypeFromTitle(
  title: string,
  labels: { focusTime: string; outOfOffice: string },
): CalendarEventCreateType | null {
  const normalized = title.toLocaleLowerCase();
  const matchesWord = (word: string) => {
    const trimmed = word.trim().toLocaleLowerCase();
    if (!trimmed) return false;
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\s|\\p{P})${escaped}($|\\s|\\p{P})`, "u").test(
      normalized,
    );
  };
  const candidates: Array<{
    eventType: CalendarEventCreateType;
    words: string[];
  }> = [
    { eventType: "outOfOffice", words: ["ooo", labels.outOfOffice] },
    { eventType: "focusTime", words: [labels.focusTime] },
  ];
  for (const candidate of candidates) {
    if (candidate.words.some(matchesWord)) return candidate.eventType;
  }
  return null;
}

export function summarizeEditorParticipants(
  attendees: CalendarEventAttendeeInput[],
  original: CalendarEvent["attendees"],
) {
  const people = attendees.filter(
    (attendee) =>
      !original?.find((item) => item.email === attendee.email)?.resource,
  );
  return {
    count: people.length,
    accepted: people.filter(
      (attendee) => attendee.responseStatus === "accepted",
    ).length,
    tentative: people.filter(
      (attendee) => attendee.responseStatus === "tentative",
    ).length,
    declined: people.filter(
      (attendee) => attendee.responseStatus === "declined",
    ).length,
    needsAction: people.filter(
      (attendee) => attendee.responseStatus === "needsAction",
    ).length,
  };
}

export function sortEditorParticipants(
  attendees: CalendarEventAttendeeInput[],
  original: CalendarEvent["attendees"],
) {
  const byEmail = new Map(
    (original ?? []).map((item) => [item.email.toLowerCase(), item]),
  );
  const statusRank = {
    accepted: 0,
    tentative: 1,
    declined: 2,
    needsAction: 3,
  } as const;
  const rank = (item: CalendarEventAttendeeInput) => {
    const previous = byEmail.get(item.email.toLowerCase());
    if (!previous) return 50;
    if (previous.organizer) return 0;
    if (previous.resource) return 40;
    if (previous.self) return 45;
    return (
      (item.optional ? 20 : 10) +
      (statusRank[item.responseStatus ?? "needsAction"] ?? 3)
    );
  };
  return [...attendees].sort((a, b) => {
    const order = rank(a) - rank(b);
    if (order) return order;
    if (rank(a) >= 40) return 0;
    return (a.displayName ?? a.email).localeCompare(b.displayName ?? b.email);
  });
}

export function isCalendarEventCreateType(
  eventType: CalendarEvent["eventType"],
): eventType is CalendarEventCreateType {
  return (
    eventType === "birthday" ||
    eventType === "focusTime" ||
    eventType === "outOfOffice"
  );
}

function formatWallInput(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): string {
  const rolled = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `${pad(rolled.getUTCFullYear(), 4)}-${pad(rolled.getUTCMonth() + 1)}-${pad(rolled.getUTCDate())}T${pad(rolled.getUTCHours())}:${pad(rolled.getUTCMinutes())}`;
}

export function dateTimeInputForDateKey(
  dateKeyValue: string,
  hour: number,
  minute: number,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKeyValue);
  if (!match) {
    return `${dateKeyValue}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }
  return formatWallInput(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    hour,
    minute,
  );
}

export function dateTimeInputInZone(
  date: Date,
  timeZone: string,
  hour?: number,
  minute?: number,
): string {
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timeZone === localTimeZone) {
    return formatWallInput(
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate(),
      hour ?? date.getHours(),
      minute ?? date.getMinutes(),
    );
  }
  const parts = cachedDateTimeFormat(INPUT_PARTS_LOCALE, {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return formatWallInput(
    Number(values.year),
    Number(values.month),
    Number(values.day),
    hour ?? Number(values.hour),
    minute ?? Number(values.minute),
  );
}

export function dateFromInputInZone(
  value: string,
  timeZone: string,
): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const targetLocalAsUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  );
  const roundTrip = new Date(targetLocalAsUtc);
  if (
    roundTrip.getUTCFullYear() !== Number(year) ||
    roundTrip.getUTCMonth() !== Number(month) - 1 ||
    roundTrip.getUTCDate() !== Number(day) ||
    roundTrip.getUTCHours() !== Number(hour) ||
    roundTrip.getUTCMinutes() !== Number(minute)
  ) {
    return null;
  }
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timeZone === localTimeZone) return new Date(value);

  let candidate = targetLocalAsUtc;
  try {
    const formatter = cachedDateTimeFormat(INPUT_PARTS_LOCALE, {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(
        formatter
          .formatToParts(new Date(candidate))
          .map((part) => [part.type, part.value]),
      );
      const displayedAsUtc = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
      );
      const adjustment = targetLocalAsUtc - displayedAsUtc;
      candidate += adjustment;
      if (adjustment === 0) break;
    }
    return new Date(candidate);
  } catch {
    return new Date(value);
  }
}

export function isValidTimeZone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed) return false;
  return resolveValidTimeZone(trimmed, "") === trimmed;
}

export function convertDateTimeInputZone(
  value: string,
  fromTimeZone: string,
  toTimeZone: string,
): string {
  if (!isValidTimeZone(fromTimeZone) || !isValidTimeZone(toTimeZone)) {
    return value;
  }
  const date = dateFromInputInZone(value, fromTimeZone);
  return date ? dateTimeInputInZone(date, toTimeZone) : value;
}

export function isRecurrenceRule(line: string): boolean {
  return line.toUpperCase().startsWith("RRULE:");
}

export function getRecurrencePresets(
  startValue: string,
  recurrence: string[],
): string[][] {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(startValue);
  if (!match) return recurrence.length ? [recurrence] : [];
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const day = date.getUTCDay();
  const weekday = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][day];
  const monthDay = date.getUTCDate();
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const rules = [
    "RRULE:FREQ=DAILY",
    `RRULE:FREQ=WEEKLY;BYDAY=${day === 0 || day === 6 ? "SA,SU" : "MO,TU,WE,TH,FR"}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${weekday}`,
    `RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=${weekday}`,
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${monthDay === lastDay ? -1 : monthDay}`,
    `RRULE:FREQ=MONTHLY;BYDAY=${Math.ceil(monthDay / 7)}${weekday}`,
    ...(monthDay + 7 > lastDay
      ? [`RRULE:FREQ=MONTHLY;BYDAY=-1${weekday}`]
      : []),
    "RRULE:FREQ=YEARLY",
  ].map((rule) => [rule]);
  if (recurrence.length) {
    const existing = recurrence.find(isRecurrenceRule);
    const normalize = (rule: string) => {
      const fields = new Map<string, string>();
      const seen = new Set<string>();
      for (const part of rule
        .toUpperCase()
        .replace(/^RRULE:/, "")
        .split(";")) {
        const match = /^([^=]+)=([^=]+)$/.exec(part);
        if (!match || seen.has(match[1]!)) return null;
        const key = match[1]!;
        seen.add(key);
        const value = match[2]!;
        if (key === "INTERVAL" && value === "1") continue;
        fields.set(key, value.split(",").sort().join(","));
      }
      return JSON.stringify(
        [...fields.entries()].sort(([a], [b]) => a.localeCompare(b)),
      );
    };
    const equal = (left: string, right: string) => {
      const a = normalize(left);
      return a !== null && a === normalize(right);
    };
    const index = existing
      ? rules.findIndex(([rule]) => equal(rule!, existing))
      : -1;
    if (index >= 0) rules[index] = recurrence;
    else rules.push(recurrence);
  }
  return rules;
}

export function formatRecurrenceLabel(
  recurrence: string[],
  locale?: string,
  titleOnly = false,
): string {
  const rule = recurrence.find(isRecurrenceRule);
  if (!rule) return "Custom schedule";
  const fields = new Map(
    rule
      .slice("RRULE:".length)
      .split(";")
      .map((field) => field.split("=", 2) as [string, string]),
  );
  const days = fields.get("BYDAY")?.split(",").sort().join(",");
  if (
    fields.get("FREQ") === "WEEKLY" &&
    (fields.get("INTERVAL") ?? "1") === "1" &&
    [...fields.keys()].every((key) =>
      ["FREQ", "INTERVAL", "BYDAY"].includes(key),
    )
  ) {
    if (days === "FR,MO,TH,TU,WE") {
      return titleOnly ? "Every weekday" : "Every weekday Mon – Fri";
    }
    if (days === "SA,SU") return "Every weekend day";
  }
  const frequency = fields.get("FREQ")?.toLowerCase();
  if (!frequency) return "Custom schedule";
  const interval = Math.max(1, Number(fields.get("INTERVAL") ?? 1));
  const unit =
    {
      daily: "day",
      weekly: "week",
      monthly: "month",
      yearly: "year",
    }[frequency] ?? frequency;
  const period = interval === 1 ? unit : `${interval} ${unit}s`;
  const byDay = fields
    .get("BYDAY")
    ?.split(",")
    .map((part) => {
      const match = /^(-?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(part);
      if (!match) return part;
      const day = new Map([
        ["SU", 0],
        ["MO", 1],
        ["TU", 2],
        ["WE", 3],
        ["TH", 4],
        ["FR", 5],
        ["SA", 6],
      ]).get(match[2]!);
      const dayName = cachedDateTimeFormat(locale, {
        weekday: "short",
      }).format(new Date(2023, 0, 1 + (day ?? 0)));
      const ordinal = match[1]
        ? frequency === "monthly" && match[1] === "-1"
          ? "the last"
          : formatOrdinal(Number(match[1]))
        : "";
      return `${ordinal ? `${ordinal} ` : ""}${dayName}`;
    });
  const byMonthDay = fields.get("BYMONTHDAY")?.split(",");
  const suffix =
    (frequency === "weekly" || frequency === "monthly") && byDay?.length
      ? ` on ${byDay.join(", ")}`
      : frequency === "monthly" && byMonthDay?.length
        ? ` on ${byMonthDay.map((day) => (day === "-1" ? "the last day" : formatOrdinal(Number(day)))).join(", ")}`
        : "";
  return `Every ${period}${suffix}`;
}

// The cadence reads first; its qualifier (days, month day, count) is quieter.
export function RecurrenceText({
  recurrence,
  start,
  timeZone,
}: {
  recurrence: string[];
  start: string;
  timeZone?: string;
}) {
  const t = useT();
  const locale = calendarPreferredLocale();
  const rule = recurrence.find(isRecurrenceRule);
  const description = rule
    ? describeRecurrence(rule, start, new Date(), timeZone, locale, t)
    : undefined;
  if (!description) return <>{formatRecurrenceLabel(recurrence)}</>;
  return (
    <>
      <span className="calendar-event-editor-recurrence-title">
        {description.title}
      </span>
      {description.detail ? (
        <span className="calendar-event-editor-recurrence-detail">
          {description.detail}
        </span>
      ) : null}
    </>
  );
}

export function formatOrdinal(value: number): string {
  const absolute = Math.abs(value);
  const mod100 = absolute % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? "th"
      : absolute % 10 === 1
        ? "st"
        : absolute % 10 === 2
          ? "nd"
          : absolute % 10 === 3
            ? "rd"
            : "th";
  return `${value}${suffix}`;
}

export function formatTimeZoneLabel(timeZone: string): string {
  if (timeZone === "UTC" || timeZone === "Etc/UTC") return "GMT+0 UTC";
  const offset = cachedDateTimeFormat(OFFSET_LABEL_LOCALE, {
    timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  const segments = timeZone.split("/");
  const city = segments[segments.length - 1]?.replace(/_/g, " ") ?? timeZone;
  return offset ? `${offset} ${city}` : city;
}

export function renderEditorTimeZoneLabel(timeZone: string): ReactNode {
  const label = formatTimeZoneLabel(timeZone);
  const separator = label.indexOf(" ");
  if (separator < 0) return label;

  return (
    <>
      <span className="calendar-event-editor-timezone-offset">
        {label.slice(0, separator)}
      </span>
      <span className="calendar-event-editor-timezone-city">
        {label.slice(separator + 1)}
      </span>
    </>
  );
}

// The repeat menu, the event card and the event detail all read the same
// source strings: a bold cadence ("Every week") plus a quiet qualifier
// ("on Tue, Thu for 4 times", "until Dec 15 ’27", "on Nov 3"). Rules the
// parser cannot read fall back to the older single-formatter label.
export function describeEventRecurrence(
  recurrence: string[],
  start?: string,
  timeZone?: string,
  locale = calendarPreferredLocale(),
  translate?: RecurrenceTranslate,
): RecurrenceDescription | undefined {
  const rule = recurrence.find(isRecurrenceRule);
  if (!rule) return undefined;
  return describeRecurrence(
    rule,
    start ?? "",
    new Date(),
    timeZone,
    locale,
    translate,
  );
}

export function recurrenceLabelText(
  recurrence: string[],
  start?: string,
  timeZone?: string,
  locale?: string,
  translate?: RecurrenceTranslate,
): string {
  const described = describeEventRecurrence(
    recurrence,
    start,
    timeZone,
    locale,
    translate,
  );
  if (!described) return formatRecurrenceLabel(recurrence);
  return [described.title, described.detail].filter(Boolean).join(" ");
}

export function renderPopoverRecurrenceLabel(
  recurrence: string[],
  start?: string,
  timeZone?: string,
  locale?: string,
  translate?: RecurrenceTranslate,
): ReactNode {
  const described = describeEventRecurrence(
    recurrence,
    start,
    timeZone,
    locale,
    translate,
  );
  if (described) {
    return (
      <>
        <span className="calendar-event-popover-recurrence-cadence">
          {described.title}
        </span>
        {described.detail ? (
          <>
            {" "}
            <span className="calendar-event-popover-recurrence-days">
              {described.detail}
            </span>
          </>
        ) : null}
      </>
    );
  }
  const label = formatRecurrenceLabel(recurrence);
  const separator = label.indexOf(" on ");
  if (separator < 0) return label;
  // The card dims the day list so the cadence reads first.
  return (
    <>
      <span className="calendar-event-popover-recurrence-cadence">
        {label.slice(0, separator)}
      </span>{" "}
      <span className="calendar-event-popover-recurrence-days">
        {label.slice(separator + 1)}
      </span>
    </>
  );
}

export function formatPanelTimeZoneLabel(timeZone: string): string {
  return formatTimeZoneLabel(timeZone).replace(/^GMT-/, "GMT\u2212");
}

export function renderPopoverTimeZoneLabel(timeZone: string): ReactNode {
  const label = formatTimeZoneLabel(timeZone);
  const separator = label.indexOf(" ");
  if (separator < 0) return label.replace("-", "\u2212");
  return (
    <>
      <span>{label.slice(0, separator).replace("-", "\u2212")}</span>{" "}
      <span className="calendar-event-popover-timezone-city">
        {label.slice(separator + 1)}
      </span>
    </>
  );
}

export function formatEventTime(
  date: Date,
  timeZone?: string,
  hourCycle?: CalendarHourCycle,
  compactDayPeriod = false,
): string {
  const locale = calendarPreferredLocale();
  const hasMinutes =
    is24HourCycle(locale, hourCycle) ||
    (timeZone
      ? Number(
          cachedDateTimeFormat("en-US", {
            minute: "numeric",
            timeZone,
          }).format(date),
        )
      : date.getMinutes()) !== 0;
  const label = cachedDateTimeFormat(locale, {
    hour: "numeric",
    ...(hourCycle ? { hourCycle } : {}),
    ...(hasMinutes ? { minute: "2-digit" } : {}),
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
  return compactDayPeriod ? compactEnglishDayPeriod(label, locale) : label;
}

function compactEnglishDayPeriod(label: string, locale: string): string {
  return /^en(?:-|$)/i.test(locale)
    ? label.replace(/\s+(?=[AP]M$)/, "")
    : label;
}

export function formatEditorTime(
  value: string,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
  compactDayPeriod = false,
): string {
  const date = dateFromInputInZone(value, timeZone);
  if (!date) return value.slice(11, 16);
  const locale = calendarPreferredLocale();
  // The 24-hour format always shows minutes; only the 12-hour format drops ":00".
  const is24Hour = is24HourCycle(locale, hourCycle);
  const zoneMinute = Number(
    cachedDateTimeFormat("en-US", { minute: "numeric", timeZone }).format(date),
  );
  const showMinutes = is24Hour || zoneMinute !== 0;
  const label = cachedDateTimeFormat(locale, {
    hour: is24Hour ? "2-digit" : "numeric",
    ...(hourCycle ? { hourCycle } : {}),
    ...(showMinutes ? { minute: "2-digit" } : {}),
    timeZone,
  }).format(date);
  return compactDayPeriod ? compactEnglishDayPeriod(label, locale) : label;
}

export function parseEditorTime(value: string): string | null {
  const trimmed = value.trim();
  const ascii = /^(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM)?$/i.exec(trimmed);
  if (ascii) {
    const meridiem = ascii[3]?.toUpperCase();
    return editorClock(
      Number(ascii[1]),
      Number(ascii[2] ?? 0),
      meridiem === "AM" || meridiem === "PM" ? meridiem : undefined,
    );
  }
  return parseLocalizedEditorTime(trimmed);
}

function editorClock(
  hour: number,
  minute: number,
  meridiem?: "AM" | "PM",
): string | null {
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem === "PM" ? 12 : 0);
  } else if (hour > 23) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseLocalizedEditorTime(value: string): string | null {
  const locale = calendarPreferredLocale();
  const periodsAt = (hours: number[]) =>
    [{}, { dayPeriod: "short" as const }].flatMap((extra) =>
      hours.flatMap((hour) =>
        cachedDateTimeFormat(locale, {
          hour: "numeric",
          hourCycle: "h12",
          timeZone: "UTC",
          ...extra,
        })
          .formatToParts(new Date(Date.UTC(2026, 0, 1, hour)))
          .filter((part) => part.type === "dayPeriod")
          .map((part) => part.value.toLocaleLowerCase(locale))
          .filter((period) => period.length > 0),
      ),
    );
  const am = periodsAt([9]);
  const pm = periodsAt([15, 21]);
  const lower = value.toLocaleLowerCase(locale);
  const meridiem = pm.some((period) => lower.includes(period))
    ? "PM"
    : am.some((period) => lower.includes(period))
      ? "AM"
      : undefined;
  const clock = /(\d{1,2})(?:[:.](\d{1,2}))?/.exec(value);
  if (!clock) return null;
  return editorClock(Number(clock[1]), Number(clock[2] ?? 0), meridiem);
}

export function formatPanelDuration(
  durationMinutes: number,
  space = "\u200a",
): string {
  return formatCompactDuration(durationMinutes)
    .replace(/\s+/g, space)
    .replace(/(\d)(?=\p{L})/gu, `$1${space}`);
}

export function formatCompactDuration(durationMinutes: number): string {
  const totalMinutes = Math.max(0, Math.round(durationMinutes));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hourFormat = cachedNumberFormat(calendarPreferredLocale(), {
    style: "unit",
    unit: "hour",
    unitDisplay: "narrow",
  });
  const minuteFormat = cachedNumberFormat(calendarPreferredLocale(), {
    style: "unit",
    unit: "minute",
    unitDisplay: "short",
  });
  if (hours && minutes) {
    return `${hourFormat.format(hours)} ${minuteFormat.format(minutes)}`;
  }
  if (hours) return hourFormat.format(hours);
  return minuteFormat.format(minutes);
}

export function getReminderChoice(
  useDefault: boolean,
  reminders: CalendarEventReminder[],
): string {
  if (useDefault) return "default";
  if (reminders.length === 0) return "none";
  const reminder = reminders[0];
  if (
    reminders.length === 1 &&
    reminder?.method === "popup" &&
    [5, 10, 15, 30, 60].includes(reminder.minutes)
  ) {
    return String(reminder.minutes);
  }
  return "custom";
}

export function getEventStartDate(
  event: CalendarEvent,
  timeZone?: string,
): Date {
  if (event.allDay) {
    const allDayDate = parseDateKey(
      allDayEventDateKey(event.startAt, event.startDate),
    );
    if (allDayDate) return allDayDate;
  }
  const startAt = new Date(event.startAt);
  if (!timeZone) return startAt;
  const parts = cachedDateTimeFormat(INPUT_PARTS_LOCALE, {
    calendar: "gregory",
    day: "2-digit",
    month: "2-digit",
    numberingSystem: "latn",
    timeZone,
    year: "numeric",
  }).formatToParts(startAt);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return (
    parseDateKey(`${values.year}-${values.month}-${values.day}`) ?? startAt
  );
}

export function getAllDayEventEndDate(event: CalendarEvent): Date | undefined {
  const startDay =
    parseDateKey(allDayEventDateKey(event.startAt, event.startDate)) ??
    undefined;
  const endDay =
    parseDateKey(allDayEventDateKey(event.endAt, event.endDate)) ?? undefined;
  if (!endDay) return startDay;
  return startDay && endDay.getTime() <= startDay.getTime()
    ? startDay
    : addDays(endDay, -1);
}

// The recurrence anchor is the event's own start, not the UTC instant
// `startAt` carries: a yearly rule must not read the previous or next day just
// because the event's zone sits on the other side of midnight. All-day events
// keep their date-only `startDate`.
export function getEventRecurrenceStart(
  event: CalendarEvent,
  timeZone?: string,
): string {
  if (event.allDay) {
    return event.startDate ?? dateKey(getEventStartDate(event, timeZone));
  }
  return dateKey(getEventStartDate(event, event.startTimeZone ?? timeZone));
}

export function getBirthdayRecurrence(startAt: string): string[] {
  return startAt.slice(5, 10) === "02-29"
    ? ["RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1"]
    : ["RRULE:FREQ=YEARLY"];
}
