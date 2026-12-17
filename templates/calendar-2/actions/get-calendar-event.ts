import {
  defineAction,
  defineActionErrors,
  isActionContractError,
  isAgentConnectionRequiredError,
} from "@agent-native/core/action";
import { z } from "zod";

import { getCalendarColors } from "../server/calendar-color-store.js";
import {
  canonicalEventId,
  getCalendarEvent,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  localTimeFields,
  resolveDisplayTimeZone,
} from "../server/display-time-zone.js";
import { withAppEncodedRecurringParent } from "../server/event-id-format.js";
import {
  resolveShortEventRef,
  withShortEventRef,
} from "../server/event-short-ref.js";
import { getGoogleCalendarEventOrNull } from "../server/google-calendar.js";
import { withPendingCalendarWrite } from "../server/pending-calendar-writes.js";
import { recognizeCalendarEventConferenceLinks } from "../shared/conference-links.js";
import { isCancelledEvent } from "../shared/event-status.js";
import type { CalendarEvent } from "../shared/types.js";

const cancelledExceptionOutcome = "cancelled" as const;

/**
 * Longest a single by-id read may take before it answers with a typed timeout. Past this the
 * agent's tool call was being cut off with no result at all ("Interrupted before this tool
 * returned a result"), three times in a row, which ended the run.
 */
export const GET_CALENDAR_EVENT_DEADLINE_MS = 15_000;

const errors = defineActionErrors(
  "calendar_event_read_timeout",
  "calendar_event_read_rate_limited",
  "calendar_event_read_failed",
);

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          Object.assign(new Error("deadline"), { calendarReadDeadline: true }),
        ),
      ms,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

function isStructuredRateLimit(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  const response = record.response as Record<string, unknown> | undefined;
  const codes = [
    record.status,
    record.statusCode,
    record.code,
    response?.status,
  ];
  if (codes.some((c) => c === 429 || c === "429")) return true;
  return [record.reason, record.errorCode].some(
    (r) =>
      typeof r === "string" &&
      /^(rateLimitExceeded|userRateLimitExceeded|RESOURCE_EXHAUSTED|too_many_requests)$/i.test(
        r,
      ),
  );
}

/** Every failure leaves as a typed error with a next step; provider refusals keep their own code. */
function typedReadFailure(error: unknown): never {
  if (isActionContractError(error) || isAgentConnectionRequiredError(error))
    throw error;
  if (
    error &&
    typeof error === "object" &&
    (error as { calendarReadDeadline?: unknown }).calendarReadDeadline === true
  )
    return errors.fail(
      `Reading this event took longer than ${GET_CALENDAR_EVENT_DEADLINE_MS / 1000}s and was stopped. Nothing was changed. Retry once; if it times out again, use list-events for the event's day instead.`,
      "calendar_event_read_timeout",
      { statusCode: 504 },
    );
  const message = error instanceof Error ? error.message : String(error);
  if (
    isStructuredRateLimit(error) ||
    /rate limit|throttl|HTTP 429/i.test(message)
  )
    return errors.fail(
      "Google Calendar is rate limiting reads right now. Nothing was changed; retry in a few seconds.",
      "calendar_event_read_rate_limited",
      { statusCode: 429 },
    );
  return errors.fail(
    `The event could not be read (${message}). Nothing was changed; retry once, or use list-events for the event's day.`,
    "calendar_event_read_failed",
    { statusCode: 502 },
  );
}

const eventSchema = z.custom<CalendarEvent>((value) => {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<CalendarEvent>;
  return (
    typeof event.id === "string" &&
    typeof event.calendarId === "string" &&
    typeof event.title === "string" &&
    typeof event.startAt === "string" &&
    typeof event.endAt === "string" &&
    typeof event.allDay === "boolean"
  );
});

export default defineAction({
  description:
    "Read one accessible calendar event by its event id: description, guests with responses, conference links, and startLocal/endLocal wall-clock strings in the user's display time zone (quote those, do not convert the UTC stamps yourself).",
  schema: z.object({
    eventId: z.string().min(1).describe("Calendar event id."),
  }),
  outputSchema: z.object({
    // `outcome` is the typed answer a caller needs: a cancelled provider exception is
    // readable by id, and reporting it as a bare null made "deleted" and "never
    // existed" indistinguishable (the incident read-back path relied on this).
    outcome: z.enum(["found", "cancelled", "not-found"]),
    event: eventSchema.nullable(),
    displayTimeZone: z.string().optional(),
    startLocal: z.string().optional(),
    endLocal: z.string().optional(),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  errors,
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    try {
      return await withDeadline(
        readEvent(ownerEmail, args.eventId),
        GET_CALENDAR_EVENT_DEADLINE_MS,
      );
    } catch (error) {
      typedReadFailure(error);
    }
  },
});

async function readEvent(ownerEmail: string, requestedId: string) {
  const eventId = await canonicalEventId(
    ownerEmail,
    await resolveShortEventRef(ownerEmail, requestedId),
  );
  const google = eventId.startsWith("gcal_event_");
  // The display zone is a local read; start it beside the provider read.
  const [rawEvent, displayTimeZone] = await Promise.all([
    google
      ? withCallerOrgContext(ownerEmail, () =>
          getGoogleCalendarEventOrNull({ eventId }),
        )
      : getCalendarEvent({ ownerEmail, eventId }),
    resolveDisplayTimeZone(ownerEmail),
  ]);
  // A deleted event stays readable with status "cancelled"; the views skip those entries when they
  // list events, so a single-event read uses the same rule instead of handing back a ghost, and
  // says why it is empty so a caller can tell a cancellation from a missing event.
  if (!rawEvent) return { outcome: "not-found" as const, event: null };
  if (isCancelledEvent(rawEvent))
    return { outcome: cancelledExceptionOutcome, event: null };
  const colorOverride = google
    ? (await getCalendarColors(ownerEmail)).get(rawEvent.calendarId)
    : undefined;
  const colored = colorOverride
    ? { ...rawEvent, calendarColor: colorOverride }
    : rawEvent;
  const event = google
    ? await withCallerOrgContext(ownerEmail, () =>
        withPendingCalendarWrite(ownerEmail, colored),
      )
    : colored;
  const conferenceLinks = recognizeCalendarEventConferenceLinks(event);
  const encoded = withAppEncodedRecurringParent(event);
  return {
    outcome: "found" as const,
    event: withShortEventRef(
      ownerEmail,
      conferenceLinks.length > 0 ? { ...encoded, conferenceLinks } : encoded,
    ),
    ...(displayTimeZone ? { displayTimeZone } : {}),
    ...localTimeFields(event, displayTimeZone),
  };
}
