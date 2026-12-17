/**
 * Confirming a calendar write from a provider readback.
 *
 * Google answers a write with its own spelling of what was saved: a time sent as
 * `2026-11-17T22:00:00.000Z` reads back as `2026-11-17T14:00:00-08:00`, recurrence
 * parameters come back in another order or case, and an empty title reads back as
 * the "(No title)" placeholder. A readback that compared strings called every such
 * write unconfirmed, and an unconfirmed queued write holds every later write on that
 * connection, so the agent could neither finish nor retry. These checks compare by
 * meaning: the same instant, the same rule, the same text.
 */
import type { CalendarEvent } from "../shared/types.js";

export interface RequestedEventFields {
  title?: string;
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  location?: string;
  description?: string;
  recurrence?: string[];
}

/** Same instant, whatever offset or precision each side is written in; all-day values compare as dates. */
export function sameEventTime(
  actual: unknown,
  expected: string,
  allDay = false,
): boolean {
  if (typeof actual !== "string") return false;
  const want = expected.trim();
  const got = actual.trim();
  if (allDay) return got.slice(0, 10) === want.slice(0, 10);
  const wantMs = Date.parse(want);
  const gotMs = Date.parse(got);
  return Number.isFinite(wantMs) && Number.isFinite(gotMs) && wantMs === gotMs;
}

function normalizeRecurrenceLine(line: unknown): string | null {
  if (typeof line !== "string") return null;
  const trimmed = line.trim();
  const colon = trimmed.indexOf(":");
  if (colon < 0) return null;
  const [name = "", ...params] = trimmed.slice(0, colon).split(";");
  const upperName = name.trim().toUpperCase();
  const values = trimmed
    .slice(colon + 1)
    .split(";")
    .map((part) => part.trim().toUpperCase())
    .filter(
      (part) =>
        Boolean(part) && !(upperName === "RRULE" && part === "INTERVAL=1"),
    )
    .map((part) => {
      // A list value (BYDAY=TU,MO or an EXDATE list) means the same in any order.
      const eq = part.indexOf("=");
      const key = eq < 0 ? "" : part.slice(0, eq + 1);
      const list = (eq < 0 ? part : part.slice(eq + 1)).split(",").sort();
      return key + list.join(",");
    })
    .sort();
  return [
    upperName,
    params
      .map((part) => part.trim().toUpperCase())
      .sort()
      .join(";"),
    values.join(";"),
  ].join(":");
}

/** Same recurrence lines by meaning: parameter and token order and case do not matter; a value does. */
export function sameRecurrence(actual: unknown, expected: string[]): boolean {
  if (!Array.isArray(actual) || actual.length !== expected.length) return false;
  const got = actual.map(normalizeRecurrenceLine);
  const want = expected.map(normalizeRecurrenceLine);
  if (got.includes(null) || want.includes(null)) return false;
  got.sort();
  want.sort();
  return got.every((line, index) => line === want[index]);
}

const collapse = (value: string) => value.replace(/\s+/g, " ").trim();

/**
 * The requested fields the saved event disagrees with, by meaning. An empty list
 * means the readback confirms every field the request named.
 */
export function eventReadbackMismatches(
  saved: CalendarEvent,
  requested: RequestedEventFields,
): string[] {
  const mismatched: string[] = [];
  if (requested.title !== undefined) {
    const want = collapse(requested.title);
    const titleMatches = want
      ? collapse(saved.title ?? "") === want
      : saved.titleMissing === true || collapse(saved.title ?? "") === "";
    if (!titleMatches) mismatched.push("title");
  }
  if (
    requested.startAt !== undefined &&
    !sameEventTime(
      saved.startAt,
      requested.startAt,
      requested.allDay ?? saved.allDay,
    )
  )
    mismatched.push("startAt");
  if (
    requested.endAt !== undefined &&
    !sameEventTime(
      saved.endAt,
      requested.endAt,
      requested.allDay ?? saved.allDay,
    )
  )
    mismatched.push("endAt");
  if (
    requested.allDay !== undefined &&
    Boolean(saved.allDay) !== requested.allDay
  )
    mismatched.push("allDay");
  if (
    requested.location !== undefined &&
    collapse(saved.location ?? "") !== collapse(requested.location)
  )
    mismatched.push("location");
  if (
    requested.description !== undefined &&
    (saved.description ?? "").trim() !== requested.description.trim()
  )
    mismatched.push("description");
  if (
    requested.recurrence !== undefined &&
    !sameRecurrence(saved.recurrence ?? [], requested.recurrence)
  )
    mismatched.push("recurrence");
  return mismatched;
}
