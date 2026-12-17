import { guestBookingInputSchema } from "@shared/calendar-booking";

import { cachedDateTimeFormat } from "./cached-intl";

/** Only checks that the time zone is valid or canonical; nothing is displayed. */
const TIME_ZONE_PROBE_LOCALE = "en-US";

export type BookingAttemptStatus =
  | "retryable"
  | "authorization_required"
  | "provider_conflict";

export type BookingAttempt = {
  version: 1;
  body: string;
  status: BookingAttemptStatus;
};

export type BookingAttemptRead =
  | { kind: "empty" }
  | { kind: "saved"; attempt: BookingAttempt }
  | { kind: "unavailable" };

function key(id: string, slug: string): string {
  return `calendar-booking-attempt:${encodeURIComponent(id)}:${encodeURIComponent(slug)}`;
}

function validAttempt(
  value: unknown,
  id: string,
  slug: string,
): value is BookingAttempt {
  if (!value || typeof value !== "object") return false;
  const attempt = value as Partial<BookingAttempt>;
  if (
    attempt.version !== 1 ||
    typeof attempt.body !== "string" ||
    !["retryable", "authorization_required", "provider_conflict"].includes(
      attempt.status ?? "",
    )
  )
    return false;
  try {
    const body: unknown = JSON.parse(attempt.body);
    if (!body || typeof body !== "object") return false;
    const fields = body as Record<string, unknown>;
    if (
      fields.intent !== "book" ||
      fields.id !== id ||
      fields.slug !== slug ||
      typeof fields.timeZone !== "string"
    )
      return false;
    cachedDateTimeFormat(TIME_ZONE_PROBE_LOCALE, {
      timeZone: fields.timeZone,
    });
    const {
      intent: _intent,
      id: _id,
      slug: _slug,
      timeZone: _timeZone,
      ...guest
    } = fields;
    const parsed = guestBookingInputSchema.safeParse(guest);
    return parsed.success && typeof parsed.data.bookingToken === "string";
  } catch {
    return false;
  }
}

export function readBookingAttempt(
  storage: Storage,
  id: string,
  slug: string,
): BookingAttemptRead {
  try {
    const raw = storage.getItem(key(id, slug));
    if (raw === null) return { kind: "empty" };
    const value: unknown = JSON.parse(raw);
    return validAttempt(value, id, slug)
      ? { kind: "saved", attempt: value }
      : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

export function saveBookingAttempt(
  storage: Storage,
  id: string,
  slug: string,
  attempt: BookingAttempt,
): boolean {
  if (!validAttempt(attempt, id, slug)) return false;
  try {
    const serialized = JSON.stringify(attempt);
    storage.setItem(key(id, slug), serialized);
    return storage.getItem(key(id, slug)) === serialized;
  } catch {
    return false;
  }
}

export function clearBookingAttempt(
  storage: Storage,
  id: string,
  slug: string,
): boolean {
  try {
    storage.removeItem(key(id, slug));
    return true;
  } catch {
    return false;
  }
}

export function newBookingAttempt(input: {
  id: string;
  slug: string;
  fields: Record<string, unknown>;
  crypto: Pick<Crypto, "getRandomValues">;
}): BookingAttempt {
  const bytes = new Uint8Array(32);
  input.crypto.getRandomValues(bytes);
  const bookingToken = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/u, "");
  const body = JSON.stringify({
    ...input.fields,
    intent: "book",
    id: input.id,
    slug: input.slug,
    bookingToken,
  });
  const attempt: BookingAttempt = { version: 1, body, status: "retryable" };
  if (!validAttempt(attempt, input.id, input.slug))
    throw new Error("Invalid booking attempt.");
  return attempt;
}
