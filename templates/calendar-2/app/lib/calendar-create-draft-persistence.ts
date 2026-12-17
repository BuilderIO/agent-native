import {
  type OpenEditorState,
  openEditorStateSchema,
} from "@shared/calendar-open-editor";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { addDays, parseDateKey } from "@/lib/calendar-dates";

const STORAGE_KEY = "calendar-2:create-draft";
const DRAFT_TTL_MS = 12 * 60 * 60 * 1000;

interface StoredCreateDraft {
  owner: string;
  savedAt: number;
  values: OpenEditorState;
}

export type CreateDraftReadResult =
  | { status: "ok"; values: OpenEditorState | null }
  | { status: "unavailable"; cause?: unknown };

export type CreateDraftWriteResult =
  | { status: "ok" }
  | { status: "unavailable"; cause?: unknown };

function isStoredCreateDraft(
  value: unknown,
  owner: string,
  now: number,
): value is StoredCreateDraft {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<StoredCreateDraft>;
  if (record.owner !== owner || typeof record.savedAt !== "number")
    return false;
  if (now - record.savedAt > DRAFT_TTL_MS) return false;
  return openEditorStateSchema.safeParse(record.values).success;
}

export function readCreateDraft(
  owner: string | null | undefined,
  now = Date.now(),
): CreateDraftReadResult {
  if (typeof window === "undefined" || !owner)
    return { status: "ok", values: null };
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!raw) return { status: "ok", values: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!isStoredCreateDraft(parsed, owner, now)) {
    return { status: "ok", values: null };
  }
  return { status: "ok", values: parsed.values };
}

export function writeCreateDraft(
  owner: string | null | undefined,
  values: OpenEditorState | null,
): CreateDraftWriteResult {
  if (typeof window === "undefined" || !owner) return { status: "ok" };
  try {
    if (!values) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return { status: "ok" };
    }
    const record: StoredCreateDraft = { owner, savedAt: Date.now(), values };
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    return { status: "ok" };
  } catch (cause) {
    return { status: "unavailable", cause };
  }
}

export interface RestoredCreateDraft {
  date: Date;
  hour: number;
  minute: number;
  endMinute: number | undefined;
  endDate: Date | undefined;
  allDay: boolean;
  timeZoneId: string | undefined;
  calendarId: string | undefined;
  title: string | undefined;
  location: string | undefined;
  description: string | undefined;
  attendees: { email: string }[];
}

function hourMinuteAtTimeZone(
  instant: Date,
  timeZone: string,
): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US-u-nu-latn", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(instant);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(
    parts.find((part) => part.type === "minute")?.value ?? 0,
  );
  return { hour, minute };
}

export function allDayDraftEndDate(
  start: Date,
  exclusiveEndKey: string | null,
): Date | undefined {
  const exclusiveEnd = parseDateKey(exclusiveEndKey);
  const lastDay = exclusiveEnd ? addDays(exclusiveEnd, -1) : null;
  return lastDay && lastDay.getTime() > start.getTime() ? lastDay : undefined;
}

export function restoreCreateDraft(
  values: OpenEditorState,
  fallbackTimeZone: string,
): RestoredCreateDraft | null {
  const attendees = values.attendees.map((email) => ({ email }));
  const shared = {
    timeZoneId: values.timeZone ?? undefined,
    calendarId: values.calendarId || undefined,
    title: values.title || undefined,
    location: values.location || undefined,
    description: values.description || undefined,
    attendees,
  };
  if (values.allDay) {
    const start = parseDateKey(values.startAt);
    if (!start) return null;
    return {
      ...shared,
      date: start,
      hour: 0,
      minute: 0,
      endMinute: undefined,
      endDate: allDayDraftEndDate(start, values.endAt),
      allDay: true,
    };
  }
  if (!values.startAt || !values.endAt) return null;
  const start = new Date(values.startAt);
  const end = new Date(values.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const timeZone = values.timeZone ?? fallbackTimeZone;
  const startParts = hourMinuteAtTimeZone(start, timeZone);
  const endParts = hourMinuteAtTimeZone(end, timeZone);
  const startDayKey = dateKeyAtTimeZone(start, timeZone);
  const endDayKey = dateKeyAtTimeZone(end, timeZone);
  const endDay = parseDateKey(endDayKey);
  return {
    ...shared,
    date: parseDateKey(startDayKey) ?? start,
    hour: startParts.hour,
    minute: startParts.minute,
    endMinute: endParts.hour * 60 + endParts.minute,
    endDate: endDay && endDayKey !== startDayKey ? endDay : undefined,
    allDay: false,
  };
}
