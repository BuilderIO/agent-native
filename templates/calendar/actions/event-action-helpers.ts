import { fail } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import type { WeekdayName } from "../server/lib/event-weekday.js";
import {
  addDaysToDateOnly,
  zonedDateTimeToUtcIso,
} from "../server/lib/find-time.js";
import * as googleCalendar from "../server/lib/google-calendar.js";
import type { CalendarEvent } from "../shared/api.js";
import {
  createGoogleAccountEventId,
  parseGoogleAccountEventId,
} from "../shared/google-calendar-sources.js";

export const cliBoolean = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true");

export const eventTypeInput = z
  .enum(["default", "outOfOffice", "focusTime", "workingLocation"])
  .optional();

export const autoDeclineModeInput = z
  .enum([
    "declineNone",
    "declineAllConflictingInvitations",
    "declineOnlyNewConflictingInvitations",
  ])
  .optional();

export const availabilityInput = z.enum(["opaque", "transparent"]).optional();

export const visibilityInput = z
  .enum(["default", "public", "private", "confidential"])
  .optional();

export const googleColorIdInput = z
  .enum(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"])
  .optional();

export const reminderMethodInput = z.enum(["popup", "email"]).optional();

export const reminderMinutesInput = z.coerce
  .number()
  .int()
  .min(0)
  .max(40320)
  .optional();

export const remindersInput = z
  .array(
    z.object({
      method: z.enum(["popup", "email"]),
      minutes: z.coerce.number().int().min(0).max(40320),
    }),
  )
  .max(5)
  .optional();

export const attachmentsInput = z
  .array(
    z.object({
      fileUrl: z.string().url(),
      title: z.string().min(1),
      mimeType: z.string().optional(),
      iconLink: z.string().url().optional(),
      fileId: z.string().optional(),
    }),
  )
  .max(25)
  .optional();

export const workingLocationTypeInput = z
  .enum(["homeOffice", "officeLocation", "customLocation"])
  .optional();

export const attendeeObjectInput = z.object({
  email: z.string(),
  displayName: z.string().optional(),
  optional: cliBoolean.optional(),
  additionalGuests: z.coerce.number().int().nonnegative().optional(),
  comment: z.string().optional(),
  responseStatus: z
    .enum(["accepted", "declined", "tentative", "needsAction"])
    .optional(),
  organizer: cliBoolean.optional(),
  self: cliBoolean.optional(),
});

export const attendeesInput = z.union([
  z.array(attendeeObjectInput),
  z.string(),
]);

export type NormalizedAttendee = {
  email: string;
  displayName?: string;
  optional?: boolean;
  additionalGuests?: number;
  comment?: string;
  responseStatus?: "accepted" | "declined" | "tentative" | "needsAction";
  organizer?: boolean;
  self?: boolean;
};

export function normalizeAttendees(
  input: z.infer<typeof attendeesInput> | undefined,
): NormalizedAttendee[] | undefined {
  if (input === undefined) return undefined;
  if (typeof input === "string") {
    const fromJson = parseAttendeesJson(input);
    if (fromJson) return normalizeAttendees(fromJson);
    const emails = input
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.includes("@"));
    if (emails.length === 0) return [];
    return emails.map((email) => ({ email }));
  }
  return input
    .filter((a) => a.email && a.email.includes("@"))
    .map((a) => ({
      email: a.email,
      ...(a.displayName ? { displayName: a.displayName } : {}),
      ...(a.optional === true ? { optional: true } : {}),
      ...(a.additionalGuests !== undefined
        ? { additionalGuests: a.additionalGuests }
        : {}),
      ...(a.comment ? { comment: a.comment } : {}),
      ...(a.responseStatus ? { responseStatus: a.responseStatus } : {}),
      ...(a.organizer === true ? { organizer: true } : {}),
      ...(a.self === true ? { self: true } : {}),
    }));
}

function parseAttendeesJson(
  input: string,
): z.infer<typeof attendeeObjectInput>[] | undefined {
  const trimmed = input.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  const attendees: z.infer<typeof attendeeObjectInput>[] = [];
  for (const item of items) {
    const result = attendeeObjectInput.safeParse(
      typeof item === "string" ? { email: item } : item,
    );
    if (result.success) attendees.push(result.data);
  }
  return attendees;
}

export function ensureOrganizerInAttendees(
  attendees: NormalizedAttendee[] | undefined,
  organizerEmail: string,
): NormalizedAttendee[] | undefined {
  if (!attendees || attendees.length === 0) return attendees;
  const organizer = organizerEmail.trim().toLowerCase();
  if (!organizer.includes("@")) return attendees;

  const existing = attendees.find(
    (attendee) => attendee.email.trim().toLowerCase() === organizer,
  );
  if (existing) {
    return attendees.map((attendee) =>
      attendee.email.trim().toLowerCase() === organizer
        ? {
            ...attendee,
            organizer: true,
            self: true,
            responseStatus: attendee.responseStatus ?? "accepted",
          }
        : attendee,
    );
  }

  return [
    {
      email: organizerEmail.trim(),
      organizer: true,
      self: true,
      responseStatus: "accepted",
    },
    ...attendees,
  ];
}

export function requireActionUserEmail(): string {
  const email = getRequestUserEmail();
  if (!email) throw new Error("no authenticated user");
  return email;
}

export function normalizeGoogleEventId(id: string): string {
  const accountEvent = parseGoogleAccountEventId(id);
  if (accountEvent) return accountEvent.googleEventId;
  return id.startsWith("google-") ? id.slice("google-".length) : id;
}

export function googleEventResultId(
  inputId: string,
  googleEventId: string,
  accountEmail: string,
): string {
  return parseGoogleAccountEventId(inputId)
    ? createGoogleAccountEventId({ accountEmail, googleEventId })
    : `google-${googleEventId}`;
}

export function resolveGoogleEventAccountEmail(
  id: string,
  accountEmail: string | undefined,
): string | undefined {
  const accountEvent = parseGoogleAccountEventId(id);
  if (!accountEvent) return accountEmail;
  if (
    accountEmail &&
    accountEmail.trim().toLowerCase() !== accountEvent.accountEmail
  ) {
    throw new Error("Google event account does not match the selected account");
  }
  return accountEvent.accountEmail;
}

export function resolveBulkGoogleEventAccountEmail(
  ids: string[],
  accountEmail: string | undefined,
): string | undefined {
  const scopedCount = ids.filter((id) => parseGoogleAccountEventId(id)).length;
  if (scopedCount > 0 && scopedCount !== ids.length) {
    throw new Error(
      "Bulk event ids cannot mix account-scoped and legacy Google ids",
    );
  }
  const accounts = new Set(
    ids
      .map((id) => resolveGoogleEventAccountEmail(id, accountEmail))
      .filter((email): email is string => !!email)
      .map((email) => email.trim().toLowerCase()),
  );
  if (accounts.size > 1) {
    throw new Error("Bulk event ids must belong to one Google account");
  }
  return accounts.values().next().value ?? accountEmail;
}

export function normalizeWritableGoogleEventId(id: string): string {
  if (id.startsWith("overlay-") && id.slice("overlay-".length).includes("@")) {
    throw new Error("Overlay Google calendar events are read-only");
  }
  if (id.startsWith("google-google-calendar:")) {
    throw new Error("Shared Google calendar events are read-only");
  }
  return normalizeGoogleEventId(id);
}

export const MAX_MATCHED_EVENTS = 200;
export const BULK_EVENT_CONCURRENCY = 4;

export type BulkEventRange = {
  from: string;
  to: string;
  timezone: string;
};

export type BookedGoogleEvent = {
  googleEventId: string;
  calendarAccountId: string | null;
};

export type BulkEventOutcome =
  | "updated"
  | "deleted"
  | "already_absent"
  | "matched"
  | "skipped"
  | "failed";

export interface BulkEventResult {
  id: string;
  title?: string;
  start?: string;
  end?: string;
  weekday?: WeekdayName;
  accountEmail?: string;
  outcome: BulkEventOutcome;
  reason?: string;
}

export function isBookedOnAccount(
  booked: readonly BookedGoogleEvent[],
  googleEventId: string,
  accountEmail: string | undefined,
): boolean {
  return booked.some(
    (row) =>
      row.googleEventId === googleEventId &&
      (!row.calendarAccountId ||
        !accountEmail ||
        row.calendarAccountId.trim().toLowerCase() ===
          accountEmail.trim().toLowerCase()),
  );
}

export const BOOKED_EVENT_REASON =
  'Is the Google event for an active booking; cancel the booking with "cancel-booking" instead';

export function undeletableEventReason(
  event: CalendarEvent,
  booked: readonly BookedGoogleEvent[],
): string | undefined {
  if (
    event.googleEventId &&
    isBookedOnAccount(booked, event.googleEventId, event.accountEmail)
  ) {
    return BOOKED_EVENT_REASON;
  }
  if (event.source === "ical") {
    return "Comes from a subscribed ICS feed, which is read-only";
  }
  if (event.source === "local") {
    return 'Is a booking; cancel the booking with "cancel-booking" instead';
  }
  if (event.overlayEmail) {
    return "Comes from an overlaid Google calendar, which is read-only";
  }
  if (event.calendarReadOnly) {
    return "Comes from a read-only Google calendar source";
  }
  if (!event.googleEventId) return "Has no Google event id to delete";
  return undefined;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function startsWithinRange(
  start: string,
  range: BulkEventRange,
): boolean {
  const startMs = DATE_ONLY_RE.test(start)
    ? new Date(zonedDateTimeToUtcIso(start, "00:00", range.timezone)).getTime()
    : new Date(start).getTime();
  return (
    startMs >= new Date(range.from).getTime() &&
    startMs < new Date(range.to).getTime()
  );
}

export function requireExplicitBound(
  value: string,
  label: "from" | "to",
): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`${label} cannot be blank.`);
  const datePart = trimmed.slice(0, 10);
  if (DATE_ONLY_RE.test(datePart) && !isValidDateOnly(datePart)) {
    throw new Error(`${label} is not a real calendar date: ${datePart}`);
  }
  return trimmed;
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await run(items[index], index);
      }
    }),
  );
  return results;
}

export async function resolveOwnedAccountEmail(
  requestedAccountEmail: string | undefined,
  ownerEmail: string,
): Promise<string> {
  const status = await googleCalendar.getAuthStatus(
    ownerEmail,
    getRequestOrgId(),
  );
  if (!requestedAccountEmail) {
    if (status.accounts.length === 1) {
      return status.accounts[0].email;
    }
    if (status.accounts.length > 1) {
      throw new Error(
        "Multiple Google Calendar accounts are connected. Pass accountEmail from list-events/search-events.",
      );
    }
    return ownerEmail;
  }
  if (requestedAccountEmail === ownerEmail) {
    return ownerEmail;
  }
  const isOwned = status.accounts.some(
    (account) => account.email === requestedAccountEmail,
  );
  if (!isOwned) throw new Error("Account not owned by current user");
  return requestedAccountEmail;
}

export function normalizeRecurrence(
  recurrence: string | string[] | undefined,
): string[] | undefined {
  if (recurrence === undefined) return undefined;
  if (Array.isArray(recurrence)) {
    return recurrence.map((rule) => rule.trim()).filter(Boolean);
  }
  const trimmed = recurrence.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n/)
    .map((rule) => rule.trim())
    .filter(Boolean);
}

export function extractVideoLink(event: {
  location?: string;
  description?: string;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
  };
}): string | undefined {
  const conferenceLink = event.conferenceData?.entryPoints?.find(
    (entryPoint) => entryPoint.entryPointType === "video" && entryPoint.uri,
  )?.uri;
  if (conferenceLink) return conferenceLink;
  if (event.hangoutLink) return event.hangoutLink;

  const text = `${event.location || ""}\n${event.description || ""}`;
  return (
    text.match(/https?:\/\/[^\s<>"')]*zoom\.us\/[^\s<>"')]+/i)?.[0] ||
    text.match(/https?:\/\/meet\.google\.com\/[^\s<>"')]+/i)?.[0] ||
    text.match(/https?:\/\/teams\.microsoft\.com\/[^\s<>"')]+/i)?.[0]
  );
}

export function buildReminderOverrides(args: {
  reminders?: Array<{ method: "popup" | "email"; minutes: number }>;
  reminderMinutes?: number;
  reminderMethod?: "popup" | "email";
  useDefaultReminders?: boolean;
}): {
  reminders?: Array<{ method: "popup" | "email"; minutes: number }>;
  remindersUseDefault?: boolean;
} {
  if (args.useDefaultReminders !== undefined) {
    return args.useDefaultReminders
      ? { remindersUseDefault: true }
      : { remindersUseDefault: false, reminders: args.reminders ?? [] };
  }
  if (args.reminders !== undefined) {
    return { remindersUseDefault: false, reminders: args.reminders };
  }
  if (args.reminderMinutes !== undefined) {
    return {
      remindersUseDefault: false,
      reminders: [
        {
          method: args.reminderMethod ?? "popup",
          minutes: args.reminderMinutes,
        },
      ],
    };
  }
  return {};
}

export function buildStatusEventFields(args: {
  eventType?: "default" | "outOfOffice" | "focusTime" | "workingLocation";
  location?: string;
  title?: string;
  autoDeclineMode?:
    | "declineNone"
    | "declineAllConflictingInvitations"
    | "declineOnlyNewConflictingInvitations";
  declineMessage?: string;
  workingLocationType?: "homeOffice" | "officeLocation" | "customLocation";
  workingLocationLabel?: string;
}) {
  if (!args.eventType || args.eventType === "default") return {};
  if (args.eventType === "outOfOffice") {
    return {
      eventType: args.eventType,
      transparency: "opaque" as const,
      outOfOfficeProperties: {
        autoDeclineMode:
          args.autoDeclineMode ?? "declineAllConflictingInvitations",
        declineMessage:
          args.autoDeclineMode === "declineNone"
            ? undefined
            : (args.declineMessage ?? "Declined because I am out of office"),
      },
    };
  }
  if (args.eventType === "focusTime") {
    return {
      eventType: args.eventType,
      transparency: "opaque" as const,
      focusTimeProperties: {
        autoDeclineMode: "declineNone" as const,
        chatStatus: "doNotDisturb" as const,
      },
    };
  }

  const type = args.workingLocationType ?? "customLocation";
  const label = (
    args.workingLocationLabel ||
    args.location ||
    args.title ||
    ""
  ).trim();
  if (type === "customLocation" && !label) {
    throw new Error(
      "Other working locations require a name. Pass workingLocationLabel.",
    );
  }
  return {
    eventType: args.eventType,
    transparency: "transparent" as const,
    visibility: "public" as const,
    workingLocationProperties:
      type === "homeOffice"
        ? { type, homeOffice: {} }
        : type === "officeLocation"
          ? { type, officeLocation: label ? { label } : {} }
          : { type, customLocation: { label } },
  };
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function requireIanaTimezone(timezone: string | undefined): string {
  if (!timezone) {
    throw new Error("Full-day out-of-office events require an IANA timezone.");
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
  } catch {
    throw new Error(`Invalid IANA timezone: ${timezone}`);
  }
  return timezone;
}

const ZONELESS_DATETIME_PATTERN =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)$/;
const EXPLICIT_TIMEZONE_PATTERN = /(?:Z|[+-]\d{2}:?\d{2}|GMT|UTC)$/i;

function normalizedIso(
  value: string,
  label: "start" | "end",
  zonelessTimezone?: string,
): string {
  const trimmed = value.trim();
  const zoneless = ZONELESS_DATETIME_PATTERN.exec(trimmed);
  const [, zonelessDate, zonelessTime] = zoneless ?? [];
  if (zonelessDate && zonelessTime) {
    const [hour, minute, second = "0"] = zonelessTime.split(":");
    if (
      !isValidDateOnly(zonelessDate) ||
      Number(hour) > 23 ||
      Number(minute) > 59 ||
      Number(second) >= 60
    ) {
      fail(`Invalid event ${label}: ${value}`, {
        errorCode: "invalid_event_timestamp",
      });
    }
    if (zonelessTimezone) {
      return zonedDateTimeToUtcIso(
        zonelessDate,
        zonelessTime,
        zonelessTimezone,
      );
    }
  } else if (
    DATE_ONLY_PATTERN.test(trimmed)
      ? !isValidDateOnly(trimmed)
      : !EXPLICIT_TIMEZONE_PATTERN.test(trimmed)
  ) {
    fail(`Invalid event ${label}: ${value}`, {
      errorCode: "invalid_event_timestamp",
    });
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    fail(`Invalid event ${label}: ${value}`, {
      errorCode: "invalid_event_timestamp",
    });
  }
  return date.toISOString();
}

function normalizeWorkingLocationAllDayDate(value: string): string {
  const date = allDayDatePart(value);
  if (!isValidDateOnly(date)) {
    throw new Error(
      "All-day working location events require valid YYYY-MM-DD dates.",
    );
  }
  return date;
}

export function normalizeCreateEventInput(
  args: {
    title?: string | undefined;
    eventType?:
      | "default"
      | "outOfOffice"
      | "focusTime"
      | "workingLocation"
      | undefined;
    start: string;
    end: string;
    startTimeZone?: string | undefined;
    endTimeZone?: string | undefined;
    allDay?: boolean | undefined;
    fullDay?: boolean | undefined;
  },
  defaultTimezone?: string,
) {
  const explicitStartZone = args.startTimeZone?.trim() || undefined;
  const explicitEndZone = args.endTimeZone?.trim() || undefined;

  if (args.fullDay === true && args.eventType !== "outOfOffice") {
    throw new Error("fullDay is only supported for out-of-office events.");
  }

  const title =
    args.title?.trim() ||
    (args.eventType === "outOfOffice" ? "Out of office" : "");
  if (!title && args.eventType !== "workingLocation") {
    fail("Event title is required.");
  }

  if (args.eventType === "workingLocation" && args.allDay === true) {
    const start = normalizeWorkingLocationAllDayDate(args.start);
    const end = normalizeWorkingLocationAllDayDate(args.end);
    if (end <= start) {
      throw new Error(
        "All-day working location end date must be after its start date.",
      );
    }
    return {
      title,
      start,
      end,
      startTimeZone: undefined,
      endTimeZone: undefined,
      allDay: true,
    };
  }

  if (args.eventType === "outOfOffice" && args.fullDay === true) {
    const timezone = requireIanaTimezone(explicitStartZone ?? explicitEndZone);
    if (
      !DATE_ONLY_PATTERN.test(args.start) ||
      !DATE_ONLY_PATTERN.test(args.end) ||
      !isValidDateOnly(args.start) ||
      !isValidDateOnly(args.end)
    ) {
      throw new Error(
        "Full-day out-of-office events require valid YYYY-MM-DD dates.",
      );
    }
    if (args.end < args.start) {
      throw new Error(
        "Full-day out-of-office end date must be on or after its start date.",
      );
    }
    const start = zonedDateTimeToUtcIso(args.start, "00:00", timezone);
    const end = zonedDateTimeToUtcIso(
      addDaysToDateOnly(args.end, 1),
      "00:00",
      timezone,
    );
    if (new Date(end).getTime() <= new Date(start).getTime()) {
      throw new Error(
        "Full-day out-of-office dates must include at least one valid local instant.",
      );
    }

    return {
      title,
      start,
      end,
      startTimeZone: timezone,
      endTimeZone: timezone,
      allDay: false,
    };
  }

  const startZone = explicitStartZone ?? defaultTimezone;
  const endZone = explicitEndZone ?? startZone;
  const startIso = normalizedIso(
    args.start,
    "start",
    args.allDay ? "UTC" : startZone,
  );
  const endIso = normalizedIso(args.end, "end", args.allDay ? "UTC" : endZone);
  const start = args.allDay ? startIso.slice(0, 10) : startIso;
  const end = args.allDay ? endIso.slice(0, 10) : endIso;
  if (new Date(end).getTime() <= new Date(start).getTime()) {
    throw new Error("Event end must be after its start.");
  }
  const startZoneless = ZONELESS_DATETIME_PATTERN.test(args.start.trim());
  const endZoneless = ZONELESS_DATETIME_PATTERN.test(args.end.trim());
  return {
    title,
    start,
    end,
    startTimeZone: explicitStartZone ?? (startZoneless ? startZone : undefined),
    endTimeZone:
      explicitEndZone ??
      explicitStartZone ??
      (endZoneless ? endZone : undefined),
    allDay: args.allDay ?? false,
  };
}

function allDayDatePart(value: string): string {
  if (DATE_ONLY_PATTERN.test(value)) {
    if (isValidDateOnly(value)) return value;
    throw new Error("All-day status events must use valid YYYY-MM-DD dates.");
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      "All-day status events must use valid date or datetime start and end values.",
    );
  }
  const datePart = date.toISOString().slice(0, 10);
  if (!isValidDateOnly(datePart)) {
    throw new Error("All-day status events must use valid YYYY-MM-DD dates.");
  }
  return datePart;
}

function allDaySpanDays(start: string, end: string): number {
  const startDate = allDayDatePart(start);
  const endDate = allDayDatePart(end);
  const startMs = Date.UTC(
    Number(startDate.slice(0, 4)),
    Number(startDate.slice(5, 7)) - 1,
    Number(startDate.slice(8, 10)),
  );
  const endMs = Date.UTC(
    Number(endDate.slice(0, 4)),
    Number(endDate.slice(5, 7)) - 1,
    Number(endDate.slice(8, 10)),
  );
  return Math.round((endMs - startMs) / 86_400_000);
}

export function validateEventTimeOrder(args: {
  allDay?: boolean;
  start: string;
  end: string;
}) {
  if (args.allDay === true) return;
  const startMs = Date.parse(args.start);
  const endMs = Date.parse(args.end);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw new Error(
      `Event start and end must be valid timestamps: ${args.start} to ${args.end}`,
    );
  }
  if (endMs <= startMs) {
    throw new Error(
      `Event end must be after its start: ${args.start} to ${args.end}`,
    );
  }
}

export function validateStatusEventTiming(args: {
  eventType?: "default" | "outOfOffice" | "focusTime" | "workingLocation";
  allDay?: boolean;
  start: string;
  end: string;
}) {
  if (
    (args.eventType === "outOfOffice" || args.eventType === "focusTime") &&
    args.allDay === true
  ) {
    throw new Error("Out of office and focus time events must be timed.");
  }

  if (args.eventType === "workingLocation" && args.allDay === true) {
    const days = allDaySpanDays(args.start, args.end);
    if (days < 1) {
      throw new Error(
        "All-day working location end date must be after its start date.",
      );
    }
  }
}
