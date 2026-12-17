import type { CalendarPayload } from "@shared/types";

const CALENDAR_SWR_CACHE_PREFIX = "calendar-2:swr-events:v1:";
export const CALENDAR_SWR_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CALENDAR_SWR_MAX_WINDOWS = 6;
const CALENDAR_SWR_MAX_BYTES = 1_500_000;

export interface CalendarSwrRange {
  from: string;
  to: string;
}

export interface CalendarSwrSnapshot {
  range: CalendarSwrRange;
  updatedAt: number;
  payload: CalendarPayload;
}

interface StoredSwrEnvelope {
  version: 1;
  owner: string;
  windows: CalendarSwrSnapshot[];
}

function normalizeOwner(owner: string): string {
  return owner.trim().toLowerCase();
}

function storageKeyForOwner(owner: string): string {
  return `${CALENDAR_SWR_CACHE_PREFIX}${normalizeOwner(owner)}`;
}

function isValidRange(range: CalendarSwrRange): boolean {
  const fromMs = Date.parse(range.from);
  const toMs = Date.parse(range.to);
  return Number.isFinite(fromMs) && Number.isFinite(toMs) && fromMs <= toMs;
}

function isValidSnapshot(
  value: unknown,
  cutoff: number,
): value is CalendarSwrSnapshot {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<CalendarSwrSnapshot>;
  if (
    !record.range ||
    typeof record.range.from !== "string" ||
    typeof record.range.to !== "string" ||
    !isValidRange(record.range)
  ) {
    return false;
  }
  if (
    typeof record.updatedAt !== "number" ||
    !Number.isFinite(record.updatedAt) ||
    record.updatedAt < cutoff
  ) {
    return false;
  }
  if (
    !record.payload ||
    typeof record.payload !== "object" ||
    !Array.isArray(record.payload.events) ||
    record.payload.coverage?.complete !== true
  ) {
    return false;
  }
  return true;
}

function readEnvelope(
  owner: string,
  now: number,
):
  | { status: "ok"; envelope: StoredSwrEnvelope }
  | { status: "unavailable"; cause?: unknown } {
  if (typeof window === "undefined") return { status: "unavailable" };
  const normalized = normalizeOwner(owner);
  if (!normalized) return { status: "unavailable" };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(storageKeyForOwner(normalized));
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!raw) {
    return {
      status: "ok",
      envelope: { version: 1, owner: normalized, windows: [] },
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!parsed || typeof parsed !== "object") return { status: "unavailable" };
  const envelope = parsed as Partial<StoredSwrEnvelope>;
  if (
    envelope.version !== 1 ||
    envelope.owner !== normalized ||
    !Array.isArray(envelope.windows)
  ) {
    return { status: "unavailable" };
  }
  const cutoff = now - CALENDAR_SWR_MAX_AGE_MS;
  const windows = envelope.windows.filter((item): item is CalendarSwrSnapshot =>
    isValidSnapshot(item, cutoff),
  );
  return { status: "ok", envelope: { version: 1, owner: normalized, windows } };
}

export function readCalendarSwrSnapshot(
  owner: string | null | undefined,
  range: CalendarSwrRange,
  now = Date.now(),
): CalendarSwrSnapshot | undefined {
  if (!owner || !isValidRange(range)) return undefined;
  const read = readEnvelope(owner, now);
  if (read.status !== "ok" || read.envelope.windows.length === 0)
    return undefined;
  const reqFrom = Date.parse(range.from);
  const reqTo = Date.parse(range.to);
  let best: CalendarSwrSnapshot | undefined;
  for (const entry of read.envelope.windows) {
    const entryFrom = Date.parse(entry.range.from);
    const entryTo = Date.parse(entry.range.to);
    if (entryFrom <= reqFrom && entryTo >= reqTo) {
      if (!best || entry.updatedAt > best.updatedAt) {
        best = entry;
      }
    }
  }
  return best;
}

export function writeCalendarSwrSnapshot(
  owner: string | null | undefined,
  range: CalendarSwrRange,
  payload: CalendarPayload,
  updatedAt = Date.now(),
): boolean {
  if (
    typeof window === "undefined" ||
    !owner ||
    !isValidRange(range) ||
    !Array.isArray(payload.events) ||
    payload.coverage?.complete !== true
  ) {
    return false;
  }
  const normalized = normalizeOwner(owner);
  if (!normalized) return false;
  const read = readEnvelope(normalized, updatedAt);
  const existing = read.status === "ok" ? read.envelope.windows : [];
  const nextWindows: CalendarSwrSnapshot[] = [
    { range: { from: range.from, to: range.to }, updatedAt, payload },
    ...existing.filter(
      (entry) =>
        !(entry.range.from === range.from && entry.range.to === range.to),
    ),
  ]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, CALENDAR_SWR_MAX_WINDOWS);

  while (nextWindows.length > 0) {
    const serialized = JSON.stringify({
      version: 1,
      owner: normalized,
      windows: nextWindows,
    } satisfies StoredSwrEnvelope);
    if (serialized.length <= CALENDAR_SWR_MAX_BYTES) {
      try {
        window.localStorage.setItem(storageKeyForOwner(normalized), serialized);
        return true;
      } catch (cause) {
        if (nextWindows.length <= 1) {
          console.warn(
            "[calendar-swr-cache] unable to persist snapshot",
            cause,
          );
          return false;
        }
        nextWindows.pop();
        continue;
      }
    }
    nextWindows.pop();
  }
  return false;
}

export function clearCalendarSwrSnapshot(
  owner: string | null | undefined,
): void {
  if (typeof window === "undefined" || !owner) return;
  const normalized = normalizeOwner(owner);
  if (!normalized) return;
  try {
    window.localStorage.removeItem(storageKeyForOwner(normalized));
  } catch (cause) {
    console.warn("[calendar-swr-cache] unable to clear snapshot", cause);
  }
}
