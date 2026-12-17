import { defineAction, fail } from "@agent-native/core/action";
import {
  readAppState,
  withAuthorizedAgentNavigation,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { buildDeepLink } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { isCalendarEventDeclinedByCurrentUser } from "../app/lib/calendar-view-settings.js";
import {
  calendarWriteUsesDraft,
  stageCalendarDraft,
} from "../server/calendar-agent-drafts.js";
import { calendarDraftReviewSummary } from "../server/calendar-draft-preview.js";
import { announceCalendarEventChange } from "../server/calendar-event-change-announce.js";
import { runWithCalendarProviderWriteKey } from "../server/calendar-provider-write-key.js";
import { queueCalendarEventOperation } from "../server/calendar-provider-writes.js";
import {
  createCalendarEvent,
  listCalendarEvents,
  requireUserEmail,
  resolveDefaultEventCalendar,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { createdCalendarEventReceipt } from "../server/created-calendar-event-receipt.js";
import { withCreatedCalendarEventReceipt } from "../server/created-calendar-event-result.js";
import { resolveDisplayTimeZone } from "../server/display-time-zone.js";
import { createEventReviewGate } from "../server/own-event-write-review";
import { callerMustAsk, isAgentCaller } from "../shared/agent-caller.js";
import {
  AGENT_EVENT_EDIT_KEY,
  agentEventEdit,
} from "../shared/agent-event-edit.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import {
  agentEventNavigationCommand,
  dateKeyInTimeZone,
} from "../shared/calendar-visible-range.js";
import { isSafeConferenceUrl } from "../shared/conference-links.js";
import { GOOGLE_EVENT_COLOR_IDS } from "../shared/event-colors.js";
import { assertValidEventTimeRange } from "../shared/event-time-range.js";
import { EVENT_TITLE_MAX_LENGTH } from "../shared/event-title.js";
import { hasDuplicateReminders } from "../shared/reminder-validation.js";
import { CALENDAR_VIEW_MODES } from "../shared/types.js";
import {
  hasUtcOffset,
  isKnownTimeZone,
  parseCalendarDateKey,
  wallTimeToIso,
} from "../shared/zoned-wall-time.js";
import navigate from "./navigate.js";

// Every optional string and array rejects empty values on purpose: a model's
// empty placeholder is then schema-invalid and the runtime strips it, instead of
// being ambiguous with "clear this field".
const optionalText = (description: string) =>
  z.string().trim().min(1).optional().describe(description);

const TIME_FORMAT_NOTE =
  'Either an ISO timestamp with an offset ("2026-11-17T22:00:00Z") or a wall time without an offset ("2026-11-17T14:00") interpreted in timeZone, or when timeZone is omitted in the calendar\'s display time zone (displayTimeZone from view-screen).';

export const createEventSchema = z
  .object({
    clientMutationId: z
      .string()
      .uuid()
      .optional()
      .describe(
        "A new random UUID (v4) for each new event or change; send one on every create. Reuse it unchanged to retry the same intent after a timeout or lost result: the retry returns the first attempt's event instead of a duplicate. Never reuse it for a different event.",
      ),
    calendarId: optionalText(
      "Calendar id to create on, from list-events calendars[].id. A Google calendar's own id or its account address resolves to that connected calendar, and \"primary\" or the user's own email to their primary calendar. Omit it to use the saved writable default calendar, falling back to the account's primary calendar; omit rather than send an empty value. If it fails with calendar_default_unavailable and details.choices, several accounts have a writable primary and no default is saved: ask the user which, then retry with that calendarId.",
    ),
    eventId: z
      .string()
      .regex(/^[a-v0-9]{5,1024}$/)
      .optional()
      .describe(
        "Optional client-chosen Google event id (lowercase a-v and 0-9, 5 to 1024 characters) so a retried create returns the same event instead of adding a duplicate. Omit it unless retrying a create.",
      ),
    title: z
      .string()
      .trim()
      .max(EVENT_TITLE_MAX_LENGTH)
      .describe(
        'The exact title the person gave this event, including one named in an earlier message; when creating several events, each call carries its own title. Never substitute a generic placeholder such as "Meeting". Empty only when the person asked for an untitled event.',
      ),
    startAt: z.string().trim().min(1).describe(`Start. ${TIME_FORMAT_NOTE}`),
    endAt: z.string().trim().min(1).describe(`End. ${TIME_FORMAT_NOTE}`),
    allDay: z
      .boolean()
      .optional()
      .describe("All-day event; startAt and endAt are dates. Omit for timed."),
    timeZone: z
      .string()
      .trim()
      .min(1)
      .refine(isKnownTimeZone, {
        message: 'Unknown time zone; use an IANA name like "America/New_York".',
      })
      .optional()
      .describe(
        "IANA time zone for wall-time startAt/endAt and for the event; required for recurring events. Omit to use the calendar's display time zone. Omit this field entirely rather than sending an empty value.",
      ),
    eventType: z
      .enum(["birthday", "focusTime", "outOfOffice"])
      .optional()
      .describe(
        'Google Calendar event type: a birthday, a focus time, or an out-of-office block. Only set this on a Google Calendar; on a local calendar omit eventType and create the requested block as a normal event, such as a focus block titled "Focus block". Focus time and out of office require timed, busy events on primary calendars. Birthday requires one all-day date, annual recurrence, private visibility, and free availability. Omit for a normal event.',
      ),
    autoDeclineMode: z
      .enum([
        "declineNone",
        "declineAllConflictingInvitations",
        "declineOnlyNewConflictingInvitations",
      ])
      .optional()
      .describe(
        "How a focus-time or out-of-office event answers conflicting invitations: declineNone (default), declineOnlyNewConflictingInvitations, or declineAllConflictingInvitations. Only valid with eventType focusTime or outOfOffice.",
      ),
    location: optionalText("Event location. Omit when there is none."),
    description: optionalText("Event description. Omit when there is none."),
    colorId: z
      .enum(GOOGLE_EVENT_COLOR_IDS)
      .optional()
      .describe(
        "Event color: 1 Lavender, 2 Sage, 3 Grape, 4 Flamingo, 5 Banana, 6 Tangerine, 7 Peacock, 8 Graphite, 9 Blueberry, 10 Basil, or 11 Tomato. Omit to use the calendar color.",
      ),
    attendees: z
      .array(
        z.object({
          email: z.string().email().describe("Invitee email."),
          displayName: optionalText("Invitee display name."),
          optional: z
            .boolean()
            .optional()
            .describe("Whether this invitee is optional."),
        }),
      )
      .min(1)
      .max(200)
      .optional()
      .describe("Invitees. Omit when there are none."),
    recurrence: z
      .array(
        z
          .string()
          .regex(/^(RRULE|EXRULE|RDATE|EXDATE)(;[^:]+)?:.+$/i)
          .max(2048),
      )
      .min(1)
      .max(50)
      .optional()
      .describe(
        'Google Calendar recurrence rule lines, such as RRULE:FREQ=WEEKLY; omit for no recurrence. A span given as a duration or end date ("for 3 months", "until March") is UNTIL=<last day, end of day in timeZone, written in UTC like 20270217T075959Z>; use COUNT only when the user gives a number of occurrences. Never add a COUNT or UNTIL the user did not ask for. The result is the saved series: report it from the result. To check its occurrences make one list-events call (format "summary") over their span, never one read per occurrence; delete the whole series with one manage-event delete of the returned id with recurrenceScope "all".',
      ),
    conferenceAction: z
      .enum(["create_google_meet"])
      .optional()
      .describe('"create_google_meet" to request a Meet link; omit for none.'),
    customConferenceUrl: z
      .string()
      .trim()
      .url()
      .max(2048)
      .regex(/^[Hh][Tt][Tt][Pp][Ss]:\/\//, {
        message: "Custom conferencing links must use https://.",
      })
      .refine((value) => isSafeConferenceUrl(value), {
        message:
          "Custom conferencing links must use https:// without embedded credentials.",
      })
      .optional()
      .describe(
        "Custom https:// video conferencing link to store in conferenceData.entryPoints; omit when using conferenceAction or no custom link.",
      ),
    customConferenceName: optionalText(
      "Label for the custom conferencing provider stored in conferenceData.conferenceSolution.name.",
    ),
    transparency: z
      .enum(["opaque", "transparent"])
      .optional()
      .describe(
        'Availability: "opaque" blocks time; "transparent" leaves it available. Omit for the default.',
      ),
    visibility: z
      .enum(["default", "public", "private", "confidential"])
      .optional()
      .describe("Visibility; omit for the default."),
    reminders: z
      .array(
        z.object({
          method: z.enum(["popup", "email"]).describe("Delivery method."),
          minutes: z
            .number()
            .int()
            .min(0)
            .max(40320)
            .describe("Minutes before the event; 0 to 40320."),
        }),
      )
      .min(1)
      .max(5)
      .optional()
      .describe("Reminder overrides; omit to use the calendar defaults."),
    timeSource: z
      .enum(["user", "agent-chosen"])
      .optional()
      .describe(
        'Where startAt came from. "user": the person explicitly stated the clock time in their message, told you to save the event on their calendar, or asked you to block time in freed intervals they named (the slots a move, decline, or delete batch cleared) — save one focus block per freed interval with "user". "agent-chosen": the person gave only a day or a span ("next Tuesday", "next week") and you picked the time or slot yourself — including reusing or copying the clock time from an open unsaved draft or a prior event/draft for a new booking; create-event refuses that and you must call navigate with draft instead, so the person reviews the time and Saves. Required on every agent create; omit only for a frontend Save.',
      ),
    conflictsAcknowledged: z
      .boolean()
      .optional()
      .describe(
        "Set true only after create-event refused with calendar_conflict_confirmation_required, you told the person which events overlap, and they confirmed they still want this event. Never send it on the first attempt. Omit otherwise.",
      ),
    sendUpdates: z
      .enum(["all", "externalOnly", "none"])
      .optional()
      .describe(
        'Attendee notifications: "all", "externalOnly", or "none"; defaults to "none".',
      ),
  })
  .strict()
  .superRefine((args, context) => {
    if (hasDuplicateReminders(args.reminders)) {
      context.addIssue({
        code: "custom",
        path: ["reminders"],
        message: "Each reminder must be a different method and lead time.",
      });
    }
    if (args.customConferenceName && !args.customConferenceUrl) {
      context.addIssue({
        code: "custom",
        path: ["customConferenceName"],
        message: "Provide customConferenceUrl with customConferenceName.",
      });
    }
    if (
      args.autoDeclineMode !== undefined &&
      args.eventType !== "focusTime" &&
      args.eventType !== "outOfOffice"
    ) {
      context.addIssue({
        code: "custom",
        path: ["autoDeclineMode"],
        message:
          "Automatic decline applies only to a focus-time or out-of-office event; send eventType with it.",
      });
    }
    if (args.customConferenceUrl && args.conferenceAction) {
      context.addIssue({
        code: "custom",
        path: ["customConferenceUrl"],
        message: "Choose either conferenceAction or customConferenceUrl.",
      });
    }
  });

function nextCalendarDate(dateKey: string): string {
  const parts = parseCalendarDateKey(dateKey);
  if (!parts) {
    fail("Start time must be a valid date and time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const parsed = new Date(0);
  parsed.setUTCFullYear(parts.year, parts.month - 1, parts.day + 1);
  parsed.setUTCHours(0, 0, 0, 0);
  if (parsed.getUTCFullYear() > 9999) {
    fail("Start time must be a valid date and time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  return parsed.toISOString().slice(0, 10);
}

async function findOverlappingEvents(
  ownerEmail: string,
  startAt: string,
  endAt: string,
) {
  const start = Date.parse(startAt);
  const end = Date.parse(endAt);
  const events = await listCalendarEvents({
    ownerEmail,
    from: startAt,
    to: endAt,
    caller: "create-event",
  });
  return events.filter(
    (event) =>
      !event.allDay &&
      event.status !== "cancelled" &&
      event.transparency !== "transparent" &&
      !isCalendarEventDeclinedByCurrentUser(event) &&
      Date.parse(event.startAt) < end &&
      Date.parse(event.endAt) > start,
  );
}

function eventDateForLink(
  args: { startAt?: unknown; timeZone?: unknown; allDay?: unknown } | null,
  result: unknown,
): string | null {
  const startAt = typeof args?.startAt === "string" ? args.startAt : undefined;
  const literal = startAt ? /^(\d{4})-(\d{2})-(\d{2})/.exec(startAt) : null;
  if (!startAt || !literal) return null;
  const literalDate = `${literal[1]}-${literal[2]}-${literal[3]}`;
  if (args?.allDay === true) return literalDate;
  const zones =
    result && typeof result === "object"
      ? (result as {
          startTimeZone?: unknown;
          displayTimeZone?: unknown;
          startAt?: unknown;
        })
      : {};
  const named = (value: unknown): value is string =>
    typeof value === "string" && !!value && isKnownTimeZone(value);
  const createZone = [args?.timeZone, zones.startTimeZone].find(named);
  const zone = [zones.displayTimeZone, createZone].find(named);
  let instant = hasUtcOffset(startAt)
    ? Date.parse(startAt)
    : typeof zones.startAt === "string"
      ? Date.parse(zones.startAt)
      : NaN;
  if (!Number.isFinite(instant) && createZone) {
    try {
      instant = Date.parse(wallTimeToIso(startAt, createZone));
    } catch {
      instant = NaN;
    }
  }
  if (!zone || !Number.isFinite(instant)) return literalDate;
  return dateKeyInTimeZone(new Date(instant), zone);
}

export default defineAction({
  description:
    'Create and save a new local or Google Calendar event. Use this when the user has given the day and time, or told you to add or put the event on their calendar. When the request is to book, schedule, follow up or set up time with someone and does not give the clock time ("book time with Avery next week", "set up a 30 min follow up", "follow up next Tuesday": a day alone is not a time, and copying a clock time from an open unsaved draft or prior event is still agent-chosen, never user-stated), do not call this: call navigate with draft instead, which opens an unsaved draft for the user to review and Save and saves nothing. When a move, decline, or delete batch just cleared slots and the person asks to block focus time in them, those freed intervals are user-stated: save one create-event per freed interval in the same turn with timeSource "user" and no eventType on a local calendar, instead of one draft. When the user names a destination calendar, use its writable calendarId. If you do not already have the ID, call list-events once and match the requested name in calendars. Ask which calendar when there is no unique writable match. If the user names no destination, omit calendarId to use the saved writable default or the account\'s primary calendar without a lookup. Omit unused fields, empty strings, and empty arrays. Interpret relative dates (today, tomorrow, yesterday, this week) and times the user says in the calendar\'s display time zone (currentDateInTimezone / displayTimeZone), never the UTC currentDate: pass startAt/endAt as a wall time like 2026-11-17T14:00 and they are converted in that zone, or pass an ISO timestamp with an offset. For single-day all-day events, passing startAt and endAt as the same YYYY-MM-DD date or exclusive next day both work. To invite a named person, call search-contacts once for their email, then create-event with attendees in the same turn (when the person says "them", "her" or "him", they mean the person on the screen or named earlier in the chat: use that person\'s email and never leave the guest off); guest events open a Calendar draft for confirmation, so do not read the screen or list events first. Omit sendUpdates unless the user explicitly asks to notify attendees; adding a guest alone does not request an email. Supports recurrence, invitees, reminders, a Google Meet link, availability, visibility, and attendee notifications. A saved create automatically reveals and selects the new event in the calendar pane on the current view, so do not call navigate afterwards unless the user asked to switch view An agent create is refused with calendar_conflict_confirmation_required when the time overlaps an existing event: report the conflicts to the person and wait for their confirmation before retrying with conflictsAcknowledged: true. Use the returned shortRef for follow-up event actions whenever it is available. To check for conflicts and schedule several named meetings in the first free slot, read the whole span once with one list-events call (format "summary"), pick every slot yourself from that one read, then create each meeting once in order; never re-read between creates, and one create-event result confirms its event.',
  schema: createEventSchema,
  // A signed user turn writes the caller's own event straight to the grid, like a manual add;
  // anything that notifies another person goes to review.
  userTurn: "direct",
  mcpTool: true,
  mcpApp: { structuredContent: true },
  allowPersistentApproval: false,
  needsApproval: (args, ctx) =>
    callerMustAsk(ctx?.caller) &&
    !calendarWriteUsesDraft("create-event", ctx) &&
    ((args.autoDeclineMode !== undefined &&
      args.autoDeclineMode !== "declineNone") ||
      createEventReviewGate(args)),
  // A keyed create answers a retry with the first attempt's event instead of a second one, so
  // the agent may repeat it after a lost result; an unkeyed create appends.
  retrySafe: (input) =>
    input.clientMutationId !== undefined || input.eventId !== undefined,
  // Points the pane at the event itself, so the grid opens on it instead of on whatever hour it
  // happened to scroll to.
  link: ({ args, result }) => {
    const id = (result as { id?: unknown } | null)?.id;
    const date = eventDateForLink(
      args as {
        startAt?: unknown;
        timeZone?: unknown;
        allDay?: unknown;
      } | null,
      result,
    );
    if (typeof id !== "string" || !date) return null;
    const [year, month, day] = date.split("-");
    return {
      url: buildDeepLink({
        app: "calendar-2",
        view: "day",
        to: `/day/${year}/${month}/${day}?eventId=${encodeURIComponent(id)}`,
      }),
      label: "Open event in Calendar",
      view: "day",
    };
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    if (args.timeSource !== "user" && isAgentCaller(ctx?.caller)) {
      fail(
        'Not saved: an agent create requires timeSource: "user" when the person explicitly stated the clock time or asked to save the event. A time picked by the agent or copied from an open draft or prior event is not user-stated. Pick a free slot with suggest-meeting-times or list-events, then call navigate with draft (title, startAt/endAt as ISO instants with offset, 30 minutes unless told otherwise, attendees with the guest email) so the person can review and Save.',
        { errorCode: "calendar_agent_time_required", statusCode: 400 },
      );
    }
    const needsZoneForWallTime =
      !args.allDay &&
      (!hasUtcOffset(args.startAt) || !hasUtcOffset(args.endAt));
    const isRecurring = Boolean(args.recurrence?.length);
    const needsZone = needsZoneForWallTime || (isRecurring && !args.allDay);
    let zone = args.timeZone;
    let zoneFallbackNote: string | undefined;
    if (!zone && (needsZone || isRecurring)) {
      zone = (await resolveDisplayTimeZone(ownerEmail)) ?? undefined;
      if (!zone && needsZone && isRecurring) {
        fail(
          "No display time zone is saved; pass timeZone for a recurring event.",
          { errorCode: "calendar_input_invalid", statusCode: 400 },
        );
      }
      if (!zone && needsZone) {
        zone = "UTC";
        zoneFallbackNote =
          "No display time zone is saved, so times without an offset were read as UTC. Pass timeZone or save a display time zone to change this.";
      }
    }
    const resolveTime = (value: string) => {
      if (args.allDay || hasUtcOffset(value) || !zone) return value;
      try {
        return wallTimeToIso(value, zone);
      } catch (error) {
        fail(
          error instanceof Error
            ? error.message
            : "Start and end times must be valid dates and times.",
          { errorCode: "calendar_input_invalid", statusCode: 400 },
        );
      }
    };
    const normalizedEndAt =
      args.allDay &&
      /^\d{4}-\d{2}-\d{2}$/.test(args.startAt) &&
      args.endAt === args.startAt
        ? nextCalendarDate(args.startAt)
        : args.endAt;
    const timeZone =
      args.timeZone ?? (needsZone || isRecurring ? zone : undefined);
    const operation = {
      operation: "create" as const,
      ...(args.calendarId !== undefined ? { calendarId: args.calendarId } : {}),
      ...(args.eventId !== undefined ? { eventId: args.eventId } : {}),
      title: args.title,
      startAt: resolveTime(args.startAt),
      endAt: resolveTime(normalizedEndAt),
      ...(args.allDay !== undefined ? { allDay: args.allDay } : {}),
      ...(args.eventType !== undefined ? { eventType: args.eventType } : {}),
      ...(args.autoDeclineMode !== undefined
        ? { autoDeclineMode: args.autoDeclineMode }
        : {}),
      ...(args.location !== undefined ? { location: args.location } : {}),
      ...(args.description !== undefined
        ? { description: args.description }
        : {}),
      ...(args.colorId !== undefined ? { colorId: args.colorId } : {}),
      ...(timeZone !== undefined ? { timeZone } : {}),
      ...(args.recurrence !== undefined ? { recurrence: args.recurrence } : {}),
      ...(args.attendees !== undefined
        ? {
            attendees: args.attendees.map(
              ({ email, displayName, optional }) => ({
                email,
                ...(displayName !== undefined ? { displayName } : {}),
                ...(optional !== undefined ? { optional } : {}),
              }),
            ),
          }
        : {}),
      ...(args.transparency !== undefined
        ? { transparency: args.transparency }
        : {}),
      ...(args.visibility !== undefined ? { visibility: args.visibility } : {}),
      ...(args.reminders !== undefined ? { reminders: args.reminders } : {}),
      ...(args.conferenceAction !== undefined
        ? { conferenceAction: args.conferenceAction }
        : {}),
      ...(args.customConferenceUrl !== undefined
        ? { customConferenceUrl: args.customConferenceUrl }
        : {}),
      ...(args.customConferenceName !== undefined
        ? { customConferenceName: args.customConferenceName }
        : {}),
      ...(args.sendUpdates !== undefined
        ? { sendUpdates: args.sendUpdates }
        : {}),
    };
    assertValidEventTimeRange(operation.startAt, operation.endAt);
    if (
      isAgentCaller(ctx?.caller) &&
      !args.conflictsAcknowledged &&
      !operation.allDay &&
      operation.transparency !== "transparent"
    ) {
      const conflicts = await withCallerOrgContext(ownerEmail, async () =>
        findOverlappingEvents(ownerEmail, operation.startAt, operation.endAt),
      );
      if (conflicts.length > 0) {
        fail(
          `Not saved: the requested time overlaps ${conflicts.length} existing event(s): ${conflicts
            .map(
              (event) =>
                `"${event.title}" (${event.startAt} to ${event.endAt})`,
            )
            .join(
              ", ",
            )}. Tell the person about these conflicts and wait for their confirmation; only if they still want it, call create-event again with conflictsAcknowledged: true.`,
          {
            errorCode: "calendar_conflict_confirmation_required",
            statusCode: 409,
          },
        );
      }
    }
    if (
      ctx &&
      calendarWriteUsesDraft("create-event", ctx) &&
      (await createEventReviewGate(args))
    ) {
      const {
        title,
        startAt,
        endAt,
        allDay,
        calendarId: requestedCalendarId,
        location,
        description,
      } = operation;
      const calendarId =
        requestedCalendarId ??
        (await withCallerOrgContext(ownerEmail, () =>
          resolveDefaultEventCalendar(ownerEmail),
        ));
      const attendees = operation.attendees?.map(({ email }) => email);
      return stageCalendarDraft({
        ownerEmail,
        ctx,
        write: {
          action: "create-event",
          args: {
            ...args,
            calendarId,
            clientMutationId: args.clientMutationId ?? crypto.randomUUID(),
            startAt,
            endAt,
            ...(timeZone ? { timeZone } : {}),
          },
        },
        preview: {
          title,
          startAt,
          endAt,
          ...(allDay !== undefined ? { allDay } : {}),
          calendarId,
          ...(location ? { location } : {}),
          ...(description ? { description } : {}),
          ...(attendees ? { attendees } : {}),
        },
        summary: calendarDraftReviewSummary("Create this event.", operation),
        message: `I drafted “${title}.” Say yes or click Save in Calendar to confirm.`,
      });
    }
    const announce = (result?: unknown) =>
      announceCalendarEventChange({
        action: "create-event",
        ownerEmail,
        args: operation,
        requestSource: ctx?.requestHeaders?.get("x-request-source"),
        result,
      });
    const { queued, created } = await withCallerOrgContext(
      ownerEmail,
      async () => {
        const queuedResult = await queueCalendarEventOperation(
          { ...operation, clientMutationId: args.clientMutationId },
          ownerEmail,
          ctx?.requestHeaders?.get("X-Provider-Mutation-Id"),
        );
        if (queuedResult && "_providerWrite" in queuedResult) {
          return { queued: queuedResult, created: null };
        }
        const { operation: _operation, ...input } = operation;
        const createdResult =
          queuedResult ??
          (args.clientMutationId
            ? await runWithCalendarProviderWriteKey(args.clientMutationId, () =>
                createCalendarEvent({ ...input, ownerEmail }),
              )
            : await createCalendarEvent({ ...input, ownerEmail }));
        return { queued: null, created: createdResult };
      },
    );
    if (queued) {
      await announce();
      let navigationNotice: string | undefined;
      if (isAgentCaller(ctx?.caller)) {
        try {
          const date = hasUtcOffset(operation.startAt)
            ? new Intl.DateTimeFormat("en-CA", {
                timeZone: timeZone ?? zone ?? "UTC",
              }).format(new Date(operation.startAt))
            : operation.startAt.slice(0, 10);
          await withAuthorizedAgentNavigation(() =>
            writeAppStateForCurrentTab("navigate", {
              date,
              calendarViewMode: "day",
            }),
          );
        } catch {
          navigationNotice =
            "The change was queued, but the calendar tab could not be updated.";
        }
      }
      return {
        ...queued,
        message: `${queued.message} Tracking id: ${(queued._providerWrite as { id: string }).id}.${zoneFallbackNote ? ` ${zoneFallbackNote}` : ""}`,
        ...(navigationNotice ? { navigationNotice } : {}),
      };
    }
    await announce(created);
    const createdId =
      "id" in created && typeof created.id === "string" && created.id
        ? created.id
        : undefined;
    let navigationNotice: string | undefined;
    if (isAgentCaller(ctx?.caller) && createdId) {
      try {
        await writeAppStateForCurrentTab(
          AGENT_EVENT_EDIT_KEY,
          agentEventEdit([createdId], Date.now()),
        );
      } catch {
        navigationNotice =
          "The event was saved, but the calendar tab could not be updated.";
      }
      let revealed = false;
      const createdStartAt =
        "startAt" in created && typeof created.startAt === "string"
          ? created.startAt
          : undefined;
      if (createdStartAt) {
        try {
          const navigation = await readAppState("navigation");
          const current =
            navigation && typeof navigation === "object"
              ? (navigation as Record<string, unknown>)
              : {};
          const mode = CALENDAR_VIEW_MODES.find(
            (candidate) => candidate === current.calendarViewMode,
          );
          const weekStartsOn = parseCalendarViewSettings(
            await getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
          ).weekStartsOn;
          const command = agentEventNavigationCommand({
            weekStartsOn,
            event: {
              id: createdId,
              startAt: createdStartAt,
              allDay: "allDay" in created && created.allDay === true,
              ...("startDate" in created &&
              typeof created.startDate === "string"
                ? { startDate: created.startDate }
                : {}),
            },
            currentDate:
              typeof current.date === "string" ? current.date : undefined,
            currentMode: mode ?? "week",
            timeZone:
              typeof current.timeZone === "string" && current.timeZone
                ? current.timeZone
                : zone,
          });
          if (command) {
            await withAuthorizedAgentNavigation(() =>
              writeAppStateForCurrentTab("navigate", {
                ...command,
                ...(current.panel === "scheduling"
                  ? { panel: null, schedulingLinkId: null }
                  : {}),
              }),
            );
            revealed = true;
          }
        } catch {
          revealed = false;
        }
      }
      if (!revealed) {
        try {
          await navigate.run(
            {
              eventId: createdId,
              timeZone: zone,
              navigationMode: "reveal",
            } as never,
            ctx as never,
          );
        } catch {
          try {
            await withAuthorizedAgentNavigation(() =>
              writeAppStateForCurrentTab("navigate", { eventId: createdId }),
            );
          } catch {
            navigationNotice =
              "The event was saved, but the calendar tab could not be updated.";
          }
        }
      }
    }
    const resolvedDisplayZone =
      !args.allDay && (args.timeZone || (!zone && hasUtcOffset(args.startAt)))
        ? await resolveDisplayTimeZone(ownerEmail)
        : null;
    const displayTimeZone =
      resolvedDisplayZone && resolvedDisplayZone !== args.timeZone
        ? resolvedDisplayZone
        : null;
    const receipt = createdCalendarEventReceipt(
      created,
      resolvedDisplayZone ?? zone,
    );
    return receipt || zoneFallbackNote || navigationNotice || displayTimeZone
      ? {
          ...withCreatedCalendarEventReceipt(ownerEmail, created, receipt),
          ...(zoneFallbackNote ? { timeZoneNote: zoneFallbackNote } : {}),
          ...(navigationNotice ? { navigationNotice } : {}),
          ...(displayTimeZone ? { displayTimeZone } : {}),
        }
      : created;
  },
});
