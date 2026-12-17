import {
  formatLocalEventId,
  localEventIdHashInput,
} from "@shared/local-event-id";

/** A Google-valid event id: 32 lowercase hex characters, within Google's a-v and 0-9 alphabet. */
export function newClientEventId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/**
 * The local row id the server will insert for a keyed create, derived the same way
 * (`server/calendar-provider-write-key.ts`) so the optimistic chip carries its saved id rather than
 * a placeholder the confirmed event replaces.
 */
export async function localEventIdForClientMutation(
  ownerEmail: string,
  clientMutationId: string,
): Promise<string> {
  const bytes = new TextEncoder().encode(
    localEventIdHashInput(ownerEmail, clientMutationId),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return formatLocalEventId(hex);
}

export function appEventIdForClientId(
  calendarId: string,
  clientEventId: string,
): string | null {
  const prefix = "gcal_calendar_";
  if (!calendarId.startsWith(prefix)) return null;
  try {
    const base64 = calendarId
      .slice(prefix.length)
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const ref = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
      ),
    ) as Record<string, unknown>;
    const bytes = new TextEncoder().encode(
      JSON.stringify({ ...ref, eventId: clientEventId }),
    );
    const encoded = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    return `gcal_event_${encoded}`;
  } catch {
    return null;
  }
}

/**
 * A write whose outcome the client cannot know: the request timed out, the connection dropped, or
 * the server answered 408/5xx. Maintenance (503) and every other 4xx are definite refusals.
 */
export function isUncertainWriteError(error: unknown): boolean {
  const record = (error ?? {}) as Record<string, unknown>;
  if (record.errorCode === "google_calendar_event_write_unverified")
    return true;
  const status = record.status;
  if (typeof status !== "number") return !("errorCode" in record);
  return status === 408 || (status >= 500 && status !== 503);
}

/** Gives a create input for a Google calendar a client-chosen event id; other providers take none. */
export function withClientEventId<T extends { operation: "create" }>(
  input: T,
  provider: string | undefined,
): T & { eventId?: string } {
  return provider === "google_calendar"
    ? { ...input, eventId: newClientEventId() }
    : input;
}

export function isProviderWritePendingError(error: unknown): boolean {
  const record = (error ?? {}) as Record<string, unknown>;
  return record.errorCode === "provider_write_pending";
}
