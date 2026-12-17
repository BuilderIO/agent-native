import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";
import { defineAction, fail } from "@agent-native/core/action";
import {
  readAppState,
  withAuthorizedAgentNavigation,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  calendarHasImmediateSaveConsent,
  calendarWriteUsesDraft,
  stageCalendarDraft,
} from "../server/calendar-agent-drafts.js";
import {
  calendarDraftReviewSummary,
  calendarEventDraftPreview,
  calendarRsvpReview,
} from "../server/calendar-draft-preview.js";
import { announceCalendarEventChange } from "../server/calendar-event-change-announce.js";
import { restoreCalendarEvent } from "../server/calendar-event-restore.js";
import { runWithCalendarProviderWriteKey } from "../server/calendar-provider-write-key.js";
import { queueCalendarEventOperation } from "../server/calendar-provider-writes.js";
import {
  canonicalEventId,
  createCalendarEvent,
  getCalendarEvent,
  deleteCalendarEvent,
  requireUserEmail,
  updateCalendarEvent,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { createdCalendarEventReceipt } from "../server/created-calendar-event-receipt.js";
import { withCreatedCalendarEventReceipt } from "../server/created-calendar-event-result.js";
import {
  formatLocalWallTime,
  resolveDisplayTimeZone,
  resolveEventTimeZone,
  travelTimeZone,
} from "../server/display-time-zone.js";
import { withAppEncodedRecurringParent } from "../server/event-id-format.js";
import { resolveShortEventRef } from "../server/event-short-ref.js";
import { getGoogleCalendarEventOrNull } from "../server/google-calendar.js";
import { manageEventReviewGate } from "../server/own-event-write-review.js";
import { readStoredCalendarEvent } from "../server/stored-calendar-event.js";
import { callerMustAsk, isAgentCaller } from "../shared/agent-caller.js";
import {
  AGENT_EVENT_EDIT_KEY,
  agentEventEdit,
} from "../shared/agent-event-edit.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import { agentEventNavigationCommand } from "../shared/calendar-visible-range.js";
import { isSafeConferenceUrl } from "../shared/conference-links.js";
import { GOOGLE_EVENT_COLOR_IDS } from "../shared/event-colors.js";
import { assertValidEventTimeRange } from "../shared/event-time-range.js";
import {
  EVENT_TITLE_EXPECTATION_LIMIT,
  EVENT_TITLE_MAX_LENGTH,
} from "../shared/event-title.js";
import { hasDuplicateReminders } from "../shared/reminder-validation.js";
import type { CalendarEvent } from "../shared/types.js";
import { CALENDAR_VIEW_MODES } from "../shared/types.js";
import {
  hasUtcOffset,
  isKnownTimeZone,
  parseCalendarDateKey,
  wallTimeToIso,
} from "../shared/zoned-wall-time.js";

const invitationResponse = z.enum(["accepted", "declined", "tentative"]);

const EVENT_DETAIL_FIELDS = {
  location: z.string().optional().describe("Event location."),
  description: z.string().optional().describe("Event description."),
  colorId: z
    .enum(GOOGLE_EVENT_COLOR_IDS)
    .nullable()
    .optional()
    .describe(
      "Event color to apply on create or update: 1 Lavender, 2 Sage, 3 Grape, 4 Flamingo, 5 Banana, 6 Tangerine, 7 Peacock, 8 Graphite, 9 Blueberry, 10 Basil, or 11 Tomato. Use null on update to restore the calendar color; omit to leave the color unchanged.",
    ),
  attendees: z
    .array(
      z.object({
        email: z.string().email().describe("Invitee email."),
        displayName: z.string().optional().describe("Invitee display name."),
        optional: z
          .boolean()
          .optional()
          .describe("Whether this invitee is optional."),
        responseStatus: z
          .enum(["accepted", "declined", "tentative", "needsAction"])
          .optional()
          .describe(
            'Invitee RSVP state: "accepted", "declined", "tentative", or "needsAction".',
          ),
      }),
    )
    .max(200)
    .optional()
    .describe(
      "Google Calendar invitees and their RSVP status. Send only to add or remove guests: it replaces the whole guest list and holds the write for approval, so omit it when renaming, moving or otherwise editing an event and leave the guests alone.",
    ),
  selfResponseStatus: invitationResponse
    .optional()
    .describe(
      "Update only the connected account's response to a Google Calendar invitation.",
    ),
  responseScope: z
    .enum(["single", "all"])
    .optional()
    .describe(
      'How far the connected account\'s response reaches: "all" writes it on the series parent as well as on the selected occurrence, so the whole series carries the answer; omit to answer for the selected event only. Requires selfResponseStatus; this is not a series move.',
    ),
  selfResponseComment: z
    .string()
    .max(1024)
    .optional()
    .describe("Note to include with your invitation response."),
  selfResponse: invitationResponse
    .optional()
    .describe(
      "Your RSVP response for a Google Calendar invitation; update only, without other changes.",
    ),
  transparency: z
    .enum(["opaque", "transparent"])
    .optional()
    .describe(
      'Availability: "opaque" blocks time; "transparent" leaves time available. Omit for the Google Calendar default.',
    ),
  visibility: z
    .enum(["default", "public", "private", "confidential"])
    .optional()
    .describe(
      'Visibility: "default", "public", "private", or "confidential"; omit for the Google Calendar default.',
    ),
  remindersUseDefault: z
    .boolean()
    .optional()
    .describe(
      "Use the calendar's default reminders; omit to preserve existing reminders on update.",
    ),
  reminders: z
    .array(
      z.object({
        method: z
          .enum(["popup", "email"])
          .describe('Reminder delivery method: "popup" or "email".'),
        minutes: z
          .number()
          .int()
          .min(0)
          .max(40320)
          .describe("Minutes before the event; range 0 to 40320."),
      }),
    )
    .max(5)
    .optional()
    .describe("Google Calendar event reminder overrides"),
};

export const manageEventSchema = z
  .object({
    clientMutationId: z
      .string()
      .uuid()
      .optional()
      .describe(
        "A new random UUID (v4) for each new event or change; send one on every create. Reuse it unchanged to retry the same intent after a timeout or lost result: the retry returns the first attempt's event instead of a duplicate. Never reuse it for a different event.",
      ),
    operation: z
      .enum(["create", "update", "delete", "restore"])
      .describe(
        'Event operation: "update", "delete", or "restore" (bring back one cancelled Google Calendar event occurrence by the exact event id you deleted, never the series id; notifying nobody). "create" is for frontend compatibility only; agents must use create-event for a user-requested saved event, or navigate with draft for a booking request without a clock time.',
      ),
    eventId: z
      .string()
      .optional()
      .describe(
        "Event id or shortRef, required for update or delete; prefer shortRef whenever an action returns one. On create it is an optional client-chosen Google event id (lowercase a-v and 0-9, 5 to 1024 characters) so a retried create returns the same event instead of a duplicate. To change one occurrence of a recurring series, pass that occurrence's own id or shortRef (from the event list or search), never the series id, and omit recurrenceScope; a start or end change on a series id without recurrenceScope is refused.",
      ),
    eventIds: z
      .array(z.string().min(1))
      .min(1)
      .max(100)
      .optional()
      .describe(
        'Delete, or restore, several events in one call: pass eventIds instead of eventId with operation "delete" or "restore" (recurrenceScope and sendUpdates apply to each delete). The events are written concurrently and the result lists one entry per event with ok true or false, so check every entry; a failed event does not stop the others. Always use this for two or more events, never one call per event.',
      ),
    updates: z
      .array(
        z
          .object({
            eventId: z.string().min(1),
            title: z
              .string()
              .max(EVENT_TITLE_MAX_LENGTH)
              .optional()
              .describe(
                "New title for this event; omit to leave it unchanged. Use the exact title the person gave.",
              ),
            expectedTitles: z
              .array(z.string())
              .min(1)
              .max(EVENT_TITLE_EXPECTATION_LIMIT)
              .optional()
              .describe(
                "Titles the editor last saw on this event, for a rename that must not overwrite a change made elsewhere; the update is refused with calendar_event_title_conflict when the stored title is none of these.",
              ),
            startAt: z
              .string()
              .optional()
              .describe(
                "ISO start timestamp with an explicit UTC offset (such as 2026-12-14T15:00:00-08:00) or paired with timeZone; date-only YYYY-MM-DD for all-day events.",
              ),
            endAt: z
              .string()
              .optional()
              .describe(
                "ISO end timestamp with an explicit UTC offset (such as 2026-12-14T16:00:00-08:00) or paired with timeZone; date-only YYYY-MM-DD for all-day events.",
              ),
            timeZone: z
              .string()
              .refine((value) => value === "" || isKnownTimeZone(value), {
                message:
                  'Unknown time zone; use an IANA name like "America/New_York".',
              })
              .optional(),
            calendarId: z.string().optional(),
            allDay: z.boolean().optional(),
            sendUpdates: z.enum(["all", "externalOnly", "none"]).optional(),
            ...EVENT_DETAIL_FIELDS,
          })
          .superRefine((entry, context) => {
            if (
              entry.selfResponseStatus !== undefined &&
              entry.attendees !== undefined
            ) {
              context.addIssue({
                code: "custom",
                path: ["selfResponseStatus"],
                message:
                  "Update your response separately from guest list changes.",
              });
            }
            const responding =
              entry.selfResponseStatus !== undefined ||
              entry.selfResponse !== undefined;
            if (entry.selfResponseComment !== undefined && !responding) {
              context.addIssue({
                code: "custom",
                path: ["selfResponseComment"],
                message: "Choose a response when updating your note.",
              });
            }
            if (entry.responseScope !== undefined && !responding) {
              context.addIssue({
                code: "custom",
                path: ["responseScope"],
                message: "Choose a response when choosing how far it applies.",
              });
            }
          }),
      )
      .min(2)
      .max(100)
      .optional()
      .describe(
        'Change two or more events in one call: operation "update" with an updates array, each entry carrying its own eventId and fields (move, rename, set the location, description, color, availability, visibility or reminders, add or remove guests, or answer an invitation with selfResponseStatus). When the request selects events by a title or another attribute ("move every Studio standup"), the array carries only the events that match it; never include an event you decided does not match. Each update is attempted concurrently and results include one ok/error entry per event; failures do not stop the others.',
      ),
    calendarId: z
      .string()
      .optional()
      .describe(
        'Calendar id from list-events calendars[].id, required for create and optional for update; "primary", the user\'s own email or a Google account address also resolves to that calendar. Local events can move between local calendars. Standalone standard Google events can move between writable calendars in the same connected account; save other changes separately before moving. Google writes require confirmed target write permission. Recurring and special Google event types cannot move between calendars.',
      ),
    title: z
      .string()
      .max(EVENT_TITLE_MAX_LENGTH)
      .optional()
      .describe(
        'Event title; required for create. Use the exact title the person gave (including in an earlier message), never a generic placeholder such as "Meeting".',
      ),
    expectedTitles: z
      .array(z.string())
      .min(1)
      .max(EVENT_TITLE_EXPECTATION_LIMIT)
      .optional()
      .describe(
        "Titles the editor last saw on this event, for a rename of one event without recurrenceScope. The update is refused with calendar_event_title_conflict, writing nothing, when the stored title is none of these and differs from title. Omit to rename unconditionally.",
      ),
    startAt: z
      .string()
      .optional()
      .describe(
        "ISO start timestamp; required for create. Provide with endAt to change timing. For agent calls on timed events, include an explicit UTC offset (such as 2026-12-14T15:00:00-08:00) or pass timeZone; date-only YYYY-MM-DD for all-day events.",
      ),
    endAt: z
      .string()
      .optional()
      .describe(
        "ISO end timestamp; required for create. Provide with startAt to change timing. For agent calls on timed events, include an explicit UTC offset (such as 2026-12-14T16:00:00-08:00) or pass timeZone; date-only YYYY-MM-DD for all-day events.",
      ),
    allDay: z
      .boolean()
      .optional()
      .describe(
        "Whether this is an all-day event; defaults to false on create.",
      ),
    autoDeclineMode: z
      .enum([
        "declineNone",
        "declineAllConflictingInvitations",
        "declineOnlyNewConflictingInvitations",
      ])
      .optional()
      .describe(
        "How a focus-time or out-of-office event answers conflicting invitations: declineNone (default), declineOnlyNewConflictingInvitations, or declineAllConflictingInvitations. Only valid with eventType focusTime or outOfOffice on create.",
      ),
    eventType: z
      .enum(["birthday", "focusTime", "outOfOffice", "default"])
      .optional()
      .describe(
        'Create or change a Google Calendar event type: a birthday, a focus time, an out-of-office block, or "default" to turn a status event back into a normal one. Focus time and out of office require timed, busy events on primary calendars. Birthday requires one all-day date, annual recurrence, private visibility, and free availability, and can only be set when creating.',
      ),
    ...EVENT_DETAIL_FIELDS,
    timeZone: z
      .string()
      .refine((value) => value === "" || isKnownTimeZone(value), {
        message: 'Unknown time zone; use an IANA name like "America/New_York".',
      })
      .optional()
      .describe(
        'IANA time zone for a timed Google Calendar event; required for recurring events. With recurrenceScope "following" or "all" it moves the series (or the following events) to this zone; without new startAt/endAt the same instants are kept.',
      ),
    recurrence: z
      .array(
        z
          .string()
          .regex(/^(RRULE|EXRULE|RDATE|EXDATE)(;[^:]+)?:.+$/i)
          .max(2048),
      )
      .max(50)
      .optional()
      .describe(
        'Google Calendar recurrence rule lines, such as RRULE:FREQ=WEEKLY; omit for no recurrence. A span given as a duration or end date ("for 3 months", "until March") is UNTIL=<last day, end of day in timeZone, written in UTC like 20270217T075959Z>; use COUNT only when the user gives a number of occurrences. Never add a COUNT or UNTIL the user did not ask for. With recurrenceScope "following" on a non-first occurrence, earlier occurrences keep the old rule and the new rule starts at this occurrence; with "all" it replaces the series rule.',
      ),
    recurrenceScope: z
      .enum(["all", "following"])
      .optional()
      .describe(
        "For deletion, use all to delete the verified Google Calendar series, or following to truncate an owned unattended timed daily/weekly series at a non-first verified occurrence. Following deletion rejects exceptions at/after that original occurrence, unsupported rules and ambiguous times. Omit for the selected event. For updates, use all to move the entire Google Calendar series or following to split a supported series at this occurrence; omit to update only the chosen event. Whole-series moves require a same-day timed change. A recurrence and/or timeZone change also works with all (alone) or following (optionally with startAt and endAt) on a timed Google series; following keeps earlier occurrences unchanged and is refused on the first occurrence (use all). Following moves support verified timed daily or single-weekday weekly date changes, preserving supported COUNT/UNTIL rules; guests, exceptions, special details, first-occurrence date changes, and time-zone transitions cannot be split. A birthday has no single-occurrence change: an update or delete of any year applies to the whole birthday series.",
      ),
    conferenceAction: z
      .enum(["create_google_meet", "remove"])
      .optional()
      .describe(
        'Conference action: "create_google_meet" to request a unique Meet link or "remove"; omit to preserve existing conferencing.',
      ),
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
        "Custom https:// video conferencing link to store in conferenceData.entryPoints; omit when using conferenceAction or preserving conferencing.",
      ),
    customConferenceName: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Optional label for the custom conferencing provider stored in conferenceData.conferenceSolution.name.",
      ),
    attachments: z
      .array(
        z.object({
          url: z
            .string()
            .url()
            .max(2048)
            .regex(/^[Hh][Tt][Tt][Pp][Ss]?:\/\//, {
              message: "Attachments must be web links.",
            })
            .refine(
              (value) => {
                if (!URL.canParse(value)) return false;
                const parsed = new URL(value);
                return !parsed.username && !parsed.password;
              },
              {
                message: "Attachments cannot include embedded credentials.",
              },
            ),
          title: z.string().trim().max(200),
        }),
      )
      .max(25)
      .optional()
      .describe(
        "Google Calendar event attachment links; replaces the whole list, so send every attachment to keep. Omit to preserve existing attachments.",
      ),
    sendUpdates: z
      .enum(["all", "externalOnly", "none"])
      .optional()
      .describe(
        'Google Calendar attendee notifications: "all", "externalOnly", or "none"; defaults to "none". Omit it unless the person asked to notify guests: "all" or "externalOnly" holds the write for approval.',
      ),
  })
  .superRefine(({ clientMutationId: _clientMutationId, ...args }, context) => {
    if (args.remindersUseDefault && args.reminders?.length) {
      context.addIssue({
        code: "custom",
        path: ["reminders"],
        message: "Use default reminders or event-specific reminders, not both.",
      });
    }
    if (hasDuplicateReminders(args.reminders)) {
      context.addIssue({
        code: "custom",
        path: ["reminders"],
        message: "Each reminder must be a different method and lead time.",
      });
    }
    if (
      args.operation === "restore" &&
      Object.keys(args).some(
        (key) =>
          !["operation", "eventId", "eventIds", "sendUpdates"].includes(key),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["operation"],
        message: "Restoring an event only takes its event id.",
      });
    }
    if (args.operation === "restore" && !args.eventId && !args.eventIds) {
      context.addIssue({
        code: "custom",
        path: ["eventId"],
        message: "Choose the cancelled event to restore.",
      });
    }
    if (
      args.operation === "delete" &&
      args.recurrenceScope &&
      Object.keys(args).some(
        (key) =>
          ![
            "operation",
            "eventId",
            "eventIds",
            "recurrenceScope",
            "sendUpdates",
          ].includes(key),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceScope"],
        message:
          "Series deletion only supports all or following events and a notification choice.",
      });
    }
    const seriesRuleChange =
      args.recurrence !== undefined || args.timeZone !== undefined;
    const seriesEditableFields = [
      "title",
      "description",
      "location",
      "attachments",
      "colorId",
      "transparency",
      "visibility",
      "remindersUseDefault",
      "reminders",
      "attendees",
      "conferenceAction",
      "customConferenceUrl",
      "customConferenceName",
    ] as const;
    const hasSeriesEditableField = seriesEditableFields.some(
      (key) => args[key] !== undefined,
    );
    if (
      args.recurrenceScope &&
      args.operation !== "delete" &&
      (args.operation !== "update" ||
        ((!args.startAt || !args.endAt) &&
          !seriesRuleChange &&
          !hasSeriesEditableField))
    ) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceScope"],
        message: "A series move requires an update with start and end times.",
      });
    }
    if (
      args.recurrenceScope &&
      args.operation === "update" &&
      !seriesRuleChange &&
      Object.entries(args).some(
        ([key, value]) =>
          value !== undefined &&
          !(
            args.startAt === undefined && args.endAt === undefined
              ? [
                  "operation",
                  "eventId",
                  "recurrenceScope",
                  "sendUpdates",
                  ...seriesEditableFields,
                ]
              : [
                  "operation",
                  "eventId",
                  "recurrenceScope",
                  "startAt",
                  "endAt",
                  "allDay",
                  "sendUpdates",
                ]
          ).includes(key),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceScope"],
        message:
          "A series move can only change the event time and notification choice.",
      });
    }
    if (
      args.recurrenceScope &&
      args.operation === "update" &&
      seriesRuleChange &&
      Object.entries(args).some(
        ([key, value]) =>
          value !== undefined &&
          ![
            "operation",
            "eventId",
            "recurrenceScope",
            "recurrence",
            "timeZone",
            "sendUpdates",
            ...(args.recurrenceScope === "following"
              ? ["startAt", "endAt", ...seriesEditableFields]
              : []),
          ].includes(key),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceScope"],
        message:
          "A series recurrence or time-zone change can only carry that field, editable series fields or start and end times (following only), and a notification choice.",
      });
    }
    if (args.operation === "create") {
      if (
        args.eventId !== undefined &&
        !/^[a-v0-9]{5,1024}$/.test(args.eventId)
      ) {
        context.addIssue({
          code: "custom",
          path: ["eventId"],
          message:
            "A client event id uses lowercase a-v and 0-9, 5 to 1024 characters.",
        });
      }
      if (!args.calendarId) {
        context.addIssue({
          code: "custom",
          path: ["calendarId"],
          message: "Choose a calendar.",
        });
      }
      if (args.title === undefined) {
        context.addIssue({
          code: "custom",
          path: ["title"],
          message: "Add an event title.",
        });
      }
      if (!args.startAt) {
        context.addIssue({
          code: "custom",
          path: ["startAt"],
          message: "Add a start time.",
        });
      }
      if (!args.endAt) {
        context.addIssue({
          code: "custom",
          path: ["endAt"],
          message: "Add an end time.",
        });
      }
      if (args.conferenceAction === "remove") {
        context.addIssue({
          code: "custom",
          path: ["conferenceAction"],
          message:
            "A new event cannot remove conferencing that does not exist.",
        });
      }
    }
    if (
      args.selfResponseStatus !== undefined &&
      (args.operation !== "update" || args.attendees !== undefined)
    ) {
      context.addIssue({
        code: "custom",
        path: ["selfResponseStatus"],
        message: "Update your response separately from guest list changes.",
      });
    }
    if (
      args.selfResponseComment !== undefined &&
      args.selfResponseStatus === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["selfResponseComment"],
        message: "Choose a response when updating your note.",
      });
    }
    if (
      args.responseScope !== undefined &&
      (args.operation !== "update" || args.selfResponseStatus === undefined)
    ) {
      context.addIssue({
        code: "custom",
        path: ["responseScope"],
        message: "Choose a response when choosing how far it applies.",
      });
    }
    if (args.updates !== undefined && args.operation !== "update") {
      context.addIssue({
        code: "custom",
        path: ["updates"],
        message: "Batch updates require operation update.",
      });
    }
    if (
      args.updates !== undefined &&
      Object.entries<unknown>(args).some(
        ([key, value]) =>
          value !== undefined &&
          !["operation", "updates", "sendUpdates"].includes(key),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["updates"],
        message:
          "Batch updates carry each event's fields inside updates; only a shared sendUpdates value may be set outside the array.",
      });
    }
    if (args.eventIds !== undefined) {
      if (
        (args.operation !== "delete" && args.operation !== "restore") ||
        args.eventId !== undefined
      ) {
        context.addIssue({
          code: "custom",
          path: ["eventIds"],
          message:
            "Several event ids are only for deleting or restoring, without eventId.",
        });
      }
    } else if (args.operation !== "create" && !args.eventId && !args.updates) {
      context.addIssue({
        code: "custom",
        path: ["eventId"],
        message: "Choose an event.",
      });
    }
    if (args.operation === "create" && args.eventType === "default") {
      context.addIssue({
        code: "custom",
        path: ["eventType"],
        message:
          '"default" turns an existing status event back into a normal event; leave the type empty when creating.',
      });
    }
    if (
      args.operation !== "create" &&
      args.eventType !== undefined &&
      args.eventType === "birthday"
    ) {
      context.addIssue({
        code: "custom",
        path: ["eventType"],
        message:
          "A birthday can only be made when creating the event; a focus time, an out-of-office block or default can be set on an existing event.",
      });
    }
    if (args.autoDeclineMode !== undefined) {
      if (args.eventType !== "focusTime" && args.eventType !== "outOfOffice") {
        context.addIssue({
          code: "custom",
          path: ["autoDeclineMode"],
          message:
            "Automatic decline applies only to a focus-time or out-of-office event; send eventType with it.",
        });
      }
    }
    if (
      args.colorId !== undefined &&
      ((args.operation !== "update" && args.operation !== "create") ||
        (args.operation === "create" && args.colorId === null))
    ) {
      context.addIssue({
        code: "custom",
        path: ["colorId"],
        message:
          args.operation === "create"
            ? "Omit colorId when creating an event with the calendar default color."
            : "Event color can only be set when creating or updating an event.",
      });
    }
    if (
      args.customConferenceUrl !== undefined &&
      args.operation !== "create" &&
      args.operation !== "update"
    ) {
      context.addIssue({
        code: "custom",
        path: ["customConferenceUrl"],
        message:
          "Custom conferencing links can only be set when creating or updating an event.",
      });
    }
    if (args.customConferenceName && !args.customConferenceUrl) {
      context.addIssue({
        code: "custom",
        path: ["customConferenceName"],
        message: "Provide customConferenceUrl with customConferenceName.",
      });
    }
    if (args.customConferenceUrl && args.conferenceAction) {
      context.addIssue({
        code: "custom",
        path: ["customConferenceUrl"],
        message: "Choose either conferenceAction or customConferenceUrl.",
      });
    }
    if (args.selfResponse !== undefined && args.operation !== "update") {
      context.addIssue({
        code: "custom",
        path: ["selfResponse"],
        message: "A response requires an event update.",
      });
    }
  });

type DeleteOutcome = { deleted: boolean; eventId: string } & Record<
  string,
  unknown
>;
type BatchDeleteEntry =
  | ({ ok: true } & DeleteOutcome)
  | {
      ok: false;
      deleted: false;
      eventId: string;
      error: { message: string; code?: string };
    };

const BATCH_WRITE_CONCURRENCY = 5;

async function canonicalizeEventReferences<
  T extends z.infer<typeof manageEventSchema>,
>(args: T, ownerEmail: string): Promise<T> {
  const resolve = async (id: string) =>
    canonicalEventId(ownerEmail, await resolveShortEventRef(ownerEmail, id));
  return {
    ...args,
    ...(args.eventId ? { eventId: await resolve(args.eventId) } : {}),
    ...(args.eventIds
      ? { eventIds: await Promise.all(args.eventIds.map(resolve)) }
      : {}),
    ...(args.updates
      ? {
          updates: await Promise.all(
            args.updates.map(async (update) => ({
              ...update,
              eventId: await resolve(update.eventId),
            })),
          ),
        }
      : {}),
  } as T;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = [] as R[];
  results.length = items.length;
  const queue = items.entries();
  const worker = async () => {
    for (const [index, item] of queue) results[index] = await fn(item);
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

async function deleteOneEvent(
  args: z.infer<typeof manageEventSchema>,
  ownerEmail: string,
  eventId: string,
): Promise<DeleteOutcome> {
  const result = await deleteCalendarEvent({
    ownerEmail,
    eventId,
    ...(args.recurrenceScope ? { recurrenceScope: args.recurrenceScope } : {}),
    ...(args.sendUpdates !== undefined
      ? { sendUpdates: args.sendUpdates }
      : {}),
  });
  if (result && "alreadyDeleted" in result)
    return {
      deleted: false,
      alreadyDeleted: true,
      eventId,
      note: "The provider has no event with this id (already deleted, or the id is not a calendar event id). Nothing was deleted by this call.",
    };
  return { deleted: true, eventId, ...result };
}

export async function runOperation(
  args: z.infer<typeof manageEventSchema>,
  ownerEmail: string,
): Promise<CalendarEvent | Record<string, unknown>> {
  if (args.operation === "update" && args.updates) {
    const results = await mapWithConcurrency(
      args.updates,
      BATCH_WRITE_CONCURRENCY,
      async (update) => {
        try {
          const oneUpdate = normalizeEventTimes({
            ...args,
            ...update,
            eventId: update.eventId,
            updates: undefined,
          });
          const result = await runOperation(oneUpdate, ownerEmail);
          return { ok: true as const, eventId: update.eventId, result };
        } catch (error) {
          const raw =
            error && typeof error === "object"
              ? ((error as { errorCode?: unknown }).errorCode ??
                (error as { code?: unknown }).code)
              : undefined;
          return {
            ok: false as const,
            eventId: update.eventId,
            error: {
              message: error instanceof Error ? error.message : String(error),
              ...(typeof raw === "string" ? { code: raw } : {}),
            },
          };
        }
      },
    );
    return { updated: results.every((entry) => entry.ok), results };
  }
  if (args.operation === "create") {
    return createCalendarEvent({
      ownerEmail,
      calendarId: args.calendarId!,
      ...(args.eventId !== undefined ? { eventId: args.eventId } : {}),
      title: args.title!,
      startAt: args.startAt!,
      endAt: args.endAt!,
      ...(args.allDay !== undefined ? { allDay: args.allDay } : {}),
      // "default" is an update-only value: on create the plain event IS the default.
      ...(args.eventType !== undefined && args.eventType !== "default"
        ? { eventType: args.eventType }
        : {}),
      ...(args.autoDeclineMode !== undefined
        ? { autoDeclineMode: args.autoDeclineMode }
        : {}),
      ...(args.location !== undefined ? { location: args.location } : {}),
      ...(args.description !== undefined
        ? { description: args.description }
        : {}),
      ...(args.colorId != null ? { colorId: args.colorId } : {}),
      ...(args.timeZone !== undefined ? { timeZone: args.timeZone } : {}),
      ...(args.recurrence !== undefined ? { recurrence: args.recurrence } : {}),
      ...(args.attendees !== undefined
        ? {
            attendees: args.attendees.map(
              ({ email, displayName, optional, responseStatus }) => ({
                email,
                ...(displayName !== undefined ? { displayName } : {}),
                ...(optional !== undefined ? { optional } : {}),
                ...(responseStatus !== undefined ? { responseStatus } : {}),
              }),
            ),
          }
        : {}),
      ...(args.transparency !== undefined
        ? { transparency: args.transparency }
        : {}),
      ...(args.visibility !== undefined ? { visibility: args.visibility } : {}),
      ...(args.remindersUseDefault !== undefined
        ? { remindersUseDefault: args.remindersUseDefault }
        : {}),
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
      ...(args.attachments !== undefined
        ? { attachments: args.attachments }
        : {}),
      ...(args.sendUpdates !== undefined
        ? { sendUpdates: args.sendUpdates }
        : {}),
    });
  }
  if (args.operation === "restore" && !args.eventIds) {
    return restoreCalendarEvent({ ownerEmail, eventId: args.eventId! });
  }
  if (
    (args.operation === "delete" || args.operation === "restore") &&
    args.eventIds
  ) {
    // Each event is its own provider write, so each reports its own outcome; one refusal must not
    // read as success for the rest, nor abort them.
    const write = (eventId: string) =>
      args.operation === "restore"
        ? restoreCalendarEvent({
            ownerEmail,
            eventId,
          })
        : deleteOneEvent(args, ownerEmail, eventId);
    const results = await mapWithConcurrency(
      [...new Set(args.eventIds)],
      BATCH_WRITE_CONCURRENCY,
      async (eventId): Promise<BatchDeleteEntry> => {
        try {
          const outcome = await write(eventId);
          return {
            ok: true,
            ...(args.operation === "restore"
              ? { deleted: false, eventId, ...(outcome as object) }
              : (outcome as DeleteOutcome)),
          };
        } catch (error) {
          const raw =
            error && typeof error === "object"
              ? ((error as { errorCode?: unknown }).errorCode ??
                (error as { code?: unknown }).code)
              : undefined;
          const code = typeof raw === "string" ? raw : undefined;
          return {
            ok: false,
            deleted: false,
            eventId,
            error: {
              message: error instanceof Error ? error.message : String(error),
              ...(code ? { code } : {}),
            },
          };
        }
      },
    );
    return args.operation === "restore"
      ? { restored: results.every((entry) => entry.ok), results }
      : {
          deleted: results.every((entry) => entry.ok && entry.deleted),
          results,
        };
  }
  if (args.operation === "delete") {
    return deleteOneEvent(args, ownerEmail, args.eventId!);
  }
  return updateCalendarEvent({
    ownerEmail,
    eventId: args.eventId!,
    ...(args.recurrenceScope ? { recurrenceScope: args.recurrenceScope } : {}),
    ...(args.calendarId !== undefined ? { calendarId: args.calendarId } : {}),
    ...(args.title !== undefined ? { title: args.title } : {}),
    ...(args.expectedTitles !== undefined
      ? { expectedTitles: args.expectedTitles }
      : {}),
    ...(args.startAt !== undefined ? { startAt: args.startAt } : {}),
    ...(args.endAt !== undefined ? { endAt: args.endAt } : {}),
    ...(args.allDay !== undefined ? { allDay: args.allDay } : {}),
    ...(args.location !== undefined ? { location: args.location } : {}),
    ...(args.description !== undefined
      ? { description: args.description }
      : {}),
    ...(args.colorId !== undefined ? { colorId: args.colorId } : {}),
    ...(args.timeZone !== undefined ? { timeZone: args.timeZone } : {}),
    ...(args.recurrence !== undefined ? { recurrence: args.recurrence } : {}),
    ...(args.attendees !== undefined
      ? {
          attendees: args.attendees.map(
            ({ email, displayName, optional, responseStatus }) => ({
              email,
              ...(displayName !== undefined ? { displayName } : {}),
              ...(optional !== undefined ? { optional } : {}),
              ...(responseStatus !== undefined ? { responseStatus } : {}),
            }),
          ),
        }
      : {}),
    ...(args.eventType !== undefined ? { eventType: args.eventType } : {}),
    ...(args.autoDeclineMode !== undefined
      ? { autoDeclineMode: args.autoDeclineMode }
      : {}),
    ...(args.selfResponseStatus !== undefined
      ? { selfResponseStatus: args.selfResponseStatus }
      : {}),
    ...(args.selfResponseComment !== undefined
      ? { selfResponseComment: args.selfResponseComment }
      : {}),
    ...(args.responseScope !== undefined
      ? { responseScope: args.responseScope }
      : {}),
    ...(args.selfResponse !== undefined
      ? { selfResponse: args.selfResponse }
      : {}),
    ...(args.transparency !== undefined
      ? { transparency: args.transparency }
      : {}),
    ...(args.visibility !== undefined ? { visibility: args.visibility } : {}),
    ...(args.remindersUseDefault !== undefined
      ? { remindersUseDefault: args.remindersUseDefault }
      : {}),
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
    ...(args.attachments !== undefined
      ? { attachments: args.attachments }
      : {}),
    ...(args.sendUpdates !== undefined
      ? { sendUpdates: args.sendUpdates }
      : {}),
  });
}

async function showWrittenEvent(
  result: unknown,
  ownerEmail: string,
): Promise<void> {
  try {
    if (!result || typeof result !== "object") return;
    const event = result as {
      id?: unknown;
      startAt?: unknown;
      allDay?: unknown;
      startDate?: unknown;
    };
    if (typeof event.id !== "string" || typeof event.startAt !== "string") {
      return;
    }
    const navigation = await readAppState("navigation");
    const current =
      navigation && typeof navigation === "object"
        ? (navigation as Record<string, unknown>)
        : {};
    const mode = CALENDAR_VIEW_MODES.find(
      (candidate) => candidate === current.calendarViewMode,
    );
    const settings = parseCalendarViewSettings(
      await getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
    );
    const travelZone = travelTimeZone(navigation);
    const primaryZone = settings.displayTimeZones.find(
      ({ role }) => role === "primary",
    )?.id;
    const browserZone =
      typeof current.timeZone === "string" && current.timeZone
        ? current.timeZone
        : undefined;
    const command = agentEventNavigationCommand({
      weekStartsOn: settings.weekStartsOn,
      event: {
        id: event.id,
        startAt: event.startAt,
        allDay: event.allDay === true,
        ...(typeof event.startDate === "string"
          ? { startDate: event.startDate }
          : {}),
      },
      currentDate: typeof current.date === "string" ? current.date : undefined,
      currentMode: mode ?? "week",
      timeZone: travelZone ?? primaryZone ?? browserZone,
    });
    if (!command) return;
    await withAuthorizedAgentNavigation(() =>
      writeAppStateForCurrentTab("navigate", {
        ...command,
        ...(current.panel === "scheduling"
          ? { panel: null, schedulingLinkId: null }
          : {}),
      }),
    );
  } catch (error) {
    console.warn("Could not show the written event on the calendar", error);
  }
}

function nextDateKey(dateKey: string): string | null {
  const parts = parseCalendarDateKey(dateKey);
  if (!parts) return null;
  const next = new Date(0);
  next.setUTCFullYear(parts.year, parts.month - 1, parts.day + 1);
  next.setUTCHours(0, 0, 0, 0);
  return next.getUTCFullYear() > 9999 ? null : next.toISOString().slice(0, 10);
}

function normalizeEventTimes(
  args: z.infer<typeof manageEventSchema>,
  fallbackTimeZone?: string,
): z.infer<typeof manageEventSchema> {
  if (args.operation !== "create" && args.operation !== "update") return args;
  let { startAt, endAt } = args;
  if (
    args.allDay === true &&
    startAt !== undefined &&
    startAt === endAt &&
    /^\d{4}-\d{2}-\d{2}$/.test(startAt)
  ) {
    endAt = nextDateKey(startAt) ?? endAt;
  }
  const timeZone = args.timeZone ?? fallbackTimeZone;
  if (args.allDay !== true && timeZone) {
    const zone = timeZone;
    const resolve = (value: string | undefined) => {
      if (value === undefined || hasUtcOffset(value)) return value;
      if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value.trim())) return value;
      try {
        return wallTimeToIso(value.trim(), zone);
      } catch {
        return value;
      }
    };
    startAt = resolve(startAt);
    endAt = resolve(endAt);
  }
  if (startAt === args.startAt && endAt === args.endAt) return args;
  return {
    ...args,
    ...(startAt !== undefined ? { startAt } : {}),
    ...(endAt !== undefined ? { endAt } : {}),
  };
}

function recurrenceScopeLine(
  recurrenceScope: string | undefined,
  stored: Awaited<ReturnType<typeof getCalendarEvent>>,
  incomingRecurrence?: readonly string[] | null,
): string {
  if (recurrenceScope === "following")
    return " Applies to this and following events.";
  if (recurrenceScope === "all") return " Applies to all events in the series.";
  const isBirthday = stored?.eventType === "birthday";
  const isSeriesRecord =
    Boolean(stored?.recurrence?.length) && !stored?.recurringEventId;
  const setsRecurrence =
    incomingRecurrence !== undefined &&
    (Boolean(stored?.recurringEventId) || Boolean(incomingRecurrence?.length));
  if (isBirthday || isSeriesRecord || setsRecurrence)
    return " Applies to all events in the series.";
  if (stored?.recurringEventId) return " This event only.";
  return "";
}

function isMoveEntry(
  operation: z.infer<typeof manageEventSchema>["operation"],
  entry: {
    startAt?: string | undefined;
    endAt?: string | undefined;
    calendarId?: string | undefined;
    timeZone?: string | undefined;
    allDay?: boolean | undefined;
  },
): boolean {
  return (
    operation === "update" &&
    (entry.startAt !== undefined ||
      entry.endAt !== undefined ||
      entry.calendarId !== undefined ||
      entry.timeZone !== undefined ||
      entry.allDay !== undefined)
  );
}

function refuseMovingOthersMeeting(
  stored: {
    title?: string;
    organizerSelf?: boolean;
    organizerDisplayName?: string;
    organizerEmail?: string;
  },
  isBatch: boolean,
): never {
  const rawOrganizer =
    stored.organizerDisplayName ??
    stored.organizerEmail ??
    "the meeting organizer";
  const organizer =
    rawOrganizer.length > 100 ? `${rawOrganizer.slice(0, 99)}…` : rawOrganizer;
  const rawTitle = stored.title?.trim() || "Untitled meeting";
  const title = rawTitle.length > 100 ? `${rawTitle.slice(0, 99)}…` : rawTitle;
  const nextStep = isBatch
    ? "Leave it out of the batch and send the remaining events again."
    : "Ask them or decline instead.";
  fail(`Cannot move “${title},” organized by ${organizer}. ${nextStep}`, {
    errorCode: "calendar_cannot_move_others_meeting",
    statusCode: 400,
  });
}

function isAlreadyDeletedBatchItem(
  operation: z.infer<typeof manageEventSchema>["operation"],
  item: { ok: boolean; alreadyDeleted?: unknown; result?: unknown },
): boolean {
  return (
    operation === "delete" &&
    item.ok &&
    (item.alreadyDeleted === true ||
      Boolean(
        item.result &&
        typeof item.result === "object" &&
        (item.result as { alreadyDeleted?: unknown }).alreadyDeleted === true,
      ))
  );
}

function buildBatchOutcomeSummary(
  operation: z.infer<typeof manageEventSchema>["operation"],
  results: ReadonlyArray<{
    eventId: string;
    ok: boolean;
    result?: unknown;
    error?: { message?: string };
  }>,
  snapshots: ReadonlyMap<
    string,
    Awaited<ReturnType<typeof readStoredCalendarEvent>>
  >,
  displayTimeZone: string | null,
  movedEventIds: ReadonlySet<string>,
  locationUpdatedEventIds: ReadonlySet<string>,
): string {
  const alreadyGoneCount = results.filter((item) =>
    isAlreadyDeletedBatchItem(operation, item),
  ).length;
  const failedCount = results.filter((item) => !item.ok).length;
  const okCount = results.length - failedCount - alreadyGoneCount;
  const verb =
    operation === "delete"
      ? "deleted"
      : operation === "restore"
        ? "restored"
        : "updated";
  const notes: string[] = [];
  if (failedCount > 0) notes.push(`${failedCount} failed`);
  if (alreadyGoneCount > 0) notes.push(`${alreadyGoneCount} already gone`);
  const suffix = notes.length > 0 ? ` (${notes.join(", ")})` : "";
  const header = `${okCount} of ${results.length} event${results.length === 1 ? "" : "s"} ${verb}${suffix}.`;
  const ordered = [
    ...results.filter((item) => !item.ok),
    ...results.filter((item) => item.ok),
  ];
  const lineLimit = Math.max(
    60,
    Math.floor((1500 - header.length) / Math.max(1, ordered.length)),
  );
  const lines = ordered.map((item) => {
    const stored = snapshots.get(item.eventId);
    const updated =
      item.result && typeof item.result === "object"
        ? (item.result as {
            title?: unknown;
            startAt?: unknown;
            allDay?: unknown;
            startTimeZone?: unknown;
            location?: unknown;
          })
        : undefined;
    const rawTitle =
      (typeof updated?.title === "string" && updated.title.trim()) ||
      stored?.title.trim() ||
      item.eventId;
    const title = rawTitle.length > 48 ? `${rawTitle.slice(0, 47)}…` : rawTitle;
    const savedLocation =
      locationUpdatedEventIds.has(item.eventId) &&
      typeof updated?.location === "string"
        ? updated.location.trim()
        : "";
    const locationSuffix = savedLocation ? ` (location: ${savedLocation})` : "";
    let line: string;
    if (!item.ok) {
      const reason = item.error?.message?.trim() || "failed";
      line = `- Failed: ${title} (${reason})`;
    } else if (isAlreadyDeletedBatchItem(operation, item)) {
      line = `- Already gone, nothing deleted: ${title}`;
    } else if (operation === "delete") {
      line = `- Deleted: ${title}`;
    } else if (operation === "restore") {
      line = `- Restored: ${title}`;
    } else if (
      movedEventIds.has(item.eventId) &&
      typeof updated?.startAt === "string"
    ) {
      const zone = resolveEventTimeZone(displayTimeZone, {
        startTimeZone:
          typeof updated.startTimeZone === "string"
            ? updated.startTimeZone
            : stored?.startTimeZone,
        endTimeZone: stored?.endTimeZone,
      }).timeZone;
      const when =
        formatLocalWallTime(
          updated.startAt,
          zone,
          typeof updated.allDay === "boolean" ? updated.allDay : stored?.allDay,
        ) ?? updated.startAt;
      line = `- Moved: ${title} -> ${when}${locationSuffix}`;
    } else {
      line = `- Updated: ${title}${locationSuffix}`;
    }
    return line.length > lineLimit ? `${line.slice(0, lineLimit - 1)}…` : line;
  });
  return [header, ...lines].join("\n");
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isBareTimedValue(
  value: string | undefined,
  allDay: boolean | undefined,
): boolean {
  if (!value || allDay) return false;
  return !DATE_ONLY_PATTERN.test(value) && !hasUtcOffset(value);
}

function findBareTimedField(entry: {
  startAt?: string | undefined;
  endAt?: string | undefined;
  timeZone?: string | undefined;
  allDay?: boolean | undefined;
}): "startAt" | "endAt" | null {
  if (entry.timeZone || entry.allDay === true) return null;
  if (isBareTimedValue(entry.startAt, false)) return "startAt";
  if (isBareTimedValue(entry.endAt, false)) return "endAt";
  return null;
}

function refuseBareTime(field: "startAt" | "endAt"): never {
  fail(
    `Cannot interpret ${field} without a UTC offset or timeZone. Resend ${field} with an explicit UTC offset (such as 2026-12-14T15:00:00-08:00), pass timeZone, or send a date such as 2026-12-14 for an all-day event.`,
    { errorCode: "calendar_time_zone_required", statusCode: 400 },
  );
}

function approvalTimeRange(start: string, end: string | null | undefined) {
  if (!end || end === start) return start;
  const localDay = (time: string) =>
    time.match(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}/)?.[0];
  return `${start}–${localDay(start) === localDay(end) ? end.replace(/^.*?, /, "") : end}`;
}

function approvalTitlePrefix(
  title: string,
  operation: z.infer<typeof manageEventSchema>["operation"],
  savedStart: string | undefined,
) {
  return savedStart && (operation === "delete" || operation === "restore")
    ? `${title} · ${savedStart} · `
    : `${title}: `;
}

async function originalSingleApprovalNotice(
  args: z.infer<typeof manageEventSchema>,
  ctx?: { userEmail?: string },
  allowRefusal = true,
): Promise<string | undefined> {
  const ownerEmail = ctx?.userEmail;
  if (!ownerEmail || args.operation === "create") return undefined;
  const entries = args.updates
    ? args.updates.map((update) => ({
        ...args,
        ...update,
        eventId: update.eventId,
      }))
    : (
        args.eventIds ??
        [args.eventId].filter((id): id is string => Boolean(id))
      ).map((eventId) => ({ ...args, eventId }));
  const savedDisplayTimeZone = await resolveDisplayTimeZone(ownerEmail);
  const lines = await Promise.all(
    entries.slice(0, 8).map(async (rawEntry) => {
      let stored: Awaited<ReturnType<typeof readStoredCalendarEvent>> = null;
      let readFailed = false;
      try {
        stored = await readStoredCalendarEvent(ownerEmail, rawEntry.eventId);
      } catch {
        readFailed = true;
      }
      if (readFailed || !stored) return "Could not read this event";
      if (
        allowRefusal &&
        isMoveEntry(args.operation, rawEntry) &&
        stored.organizerSelf === false
      )
        refuseMovingOthersMeeting(stored, false);
      if (allowRefusal && args.operation === "update") {
        const bareField = findBareTimedField(rawEntry);
        if (bareField) refuseBareTime(bareField);
      }
      const storedZone = resolveEventTimeZone(
        savedDisplayTimeZone,
        stored,
      ).timeZone;
      const entry = normalizeEventTimes(
        rawEntry as z.infer<typeof manageEventSchema>,
        storedZone,
      );
      const newZone = entry.timeZone ?? storedZone;
      const title = stored.title.trim() || "Calendar event";
      const shortTitle = title.length > 100 ? `${title.slice(0, 99)}…` : title;
      const guests =
        stored.attendees?.filter(
          (person) =>
            !person.self &&
            !person.resource &&
            person.email.trim() &&
            person.email.trim().toLowerCase() !== ownerEmail.toLowerCase(),
        ).length ?? 0;
      const oldTime =
        formatLocalWallTime(stored.startAt, storedZone, stored.allDay) ??
        undefined;
      const newTime =
        entry.startAt || entry.endAt
          ? (formatLocalWallTime(
              entry.startAt ?? stored.startAt,
              newZone,
              entry.allDay ?? stored.allDay,
            ) ?? undefined)
          : undefined;
      const notify =
        (entry.sendUpdates ?? args.sendUpdates ?? "none") !== "none";
      const count = `${guests} ${guests === 1 ? "guest" : "guests"}`;
      const response = entry.selfResponseStatus ?? entry.selfResponse;
      const responseLine = response
        ? calendarRsvpReview(response, shortTitle, oldTime)
        : undefined;
      let actionLine: string;
      if (args.operation === "delete") {
        actionLine = `Cancels for ${count}${notify ? ", email sent." : ", no email sent."}`;
      } else if (args.operation === "restore") {
        actionLine = `Restores for ${count}${notify ? ", email sent." : ", no email sent."}`;
      } else if (args.operation === "update" && oldTime && newTime) {
        const from = entry.endAt
          ? approvalTimeRange(
              oldTime,
              formatLocalWallTime(stored.endAt, storedZone, stored.allDay),
            )
          : oldTime;
        const to = entry.endAt
          ? approvalTimeRange(
              newTime,
              formatLocalWallTime(
                entry.endAt,
                newZone,
                entry.allDay ?? stored.allDay,
              ),
            )
          : newTime;
        actionLine = `Move ${shortTitle} from ${from} to ${to}.`;
        const organizerIsCaller =
          stored.organizerSelf !== false &&
          (!stored.organizerEmail ||
            stored.organizerEmail.toLowerCase() === ownerEmail.toLowerCase());
        if (guests === 0 && organizerIsCaller) actionLine += " Solo event.";
        else {
          actionLine += ` Moves for ${count}${notify ? ", email sent." : ", no email sent."}`;
        }
      } else if (responseLine) {
        actionLine = responseLine;
      } else {
        actionLine = `Updates for ${count}${notify ? ", email sent." : ", no email sent."}`;
      }
      if (responseLine && actionLine !== responseLine)
        actionLine += ` ${responseLine}`;
      if (response && entry.selfResponseComment)
        actionLine += ` Response note: ${entry.selfResponseComment}`;
      actionLine += recurrenceScopeLine(
        entry.responseScope === "all" ? "all" : entry.recurrenceScope,
        stored,
        entry.recurrence,
      );
      return actionLine.startsWith("Move ") || responseLine
        ? actionLine
        : `${approvalTitlePrefix(shortTitle, args.operation, oldTime)}${actionLine}`;
    }),
  );
  if (entries.length > 8) lines.push(`and ${entries.length - 8} more.`);
  let summary = lines.join("\n");
  if (summary.length >= 2000) summary = `${summary.slice(0, 1_790)}…`;
  return summary;
}

const inAppApprovalDetails = new Map<string, string>();

async function buildManageEventApprovalNotice(
  args: z.infer<typeof manageEventSchema>,
  ctx?: { userEmail?: string },
  options: { allowRefusal?: boolean } = {},
): Promise<string | undefined> {
  const allowRefusal = options.allowRefusal ?? true;
  const isBatch =
    (args.operation === "update" && (args.updates?.length ?? 0) > 1) ||
    ((args.operation === "delete" || args.operation === "restore") &&
      (args.eventIds?.length ?? 0) > 1);
  if (!isBatch) return originalSingleApprovalNotice(args, ctx, allowRefusal);
  const ownerEmail = ctx?.userEmail;
  const entries = args.updates
    ? args.updates.map((update) => ({
        ...args,
        ...update,
        eventId: update.eventId,
      }))
    : (
        args.eventIds ??
        [args.eventId].filter((id): id is string => Boolean(id))
      ).map((eventId) => ({ ...args, eventId }));
  const savedDisplayTimeZone = ownerEmail
    ? await resolveDisplayTimeZone(ownerEmail)
    : null;
  const lineLimit = Math.floor((2000 - (entries.length - 1)) / entries.length);
  const formatApprovalTime = (
    value: string | undefined,
    timeZone: string,
    allDay?: boolean,
  ) =>
    value
      ? (formatLocalWallTime(value, timeZone, allDay) ?? undefined)
      : undefined;
  const decorated = await Promise.all(
    entries.map(async (rawEntry) => {
      let entry = rawEntry as z.infer<typeof manageEventSchema>;
      let stored: Awaited<ReturnType<typeof readStoredCalendarEvent>> = null;
      let readFailed = false;
      try {
        const email = ownerEmail;
        const eventId = entry.eventId;
        if (!email || !eventId) {
          readFailed = true;
        } else {
          stored = await readStoredCalendarEvent(email, eventId);
        }
      } catch {
        readFailed = true;
      }
      if (readFailed || !stored)
        return {
          line: "Could not read this event",
          priority: 2,
          hasGuests: true,
        };
      if (
        allowRefusal &&
        isMoveEntry(args.operation, entry) &&
        stored.organizerSelf === false
      )
        refuseMovingOthersMeeting(stored, true);
      if (allowRefusal && args.operation === "update") {
        const bareField = findBareTimedField(entry);
        if (bareField) refuseBareTime(bareField);
      }
      const title = stored.title.trim() || "Calendar event";
      const storedZone = resolveEventTimeZone(
        savedDisplayTimeZone,
        stored,
      ).timeZone;
      entry = normalizeEventTimes(entry, storedZone);
      const shortTitle = title.length > 60 ? `${title.slice(0, 59)}…` : title;
      const guests =
        stored.attendees?.filter(
          (person) =>
            !person.self &&
            !person.resource &&
            person.email.trim() &&
            person.email.trim().toLowerCase() !== ownerEmail?.toLowerCase(),
        ).length ?? 0;
      const externalOrganizer = Boolean(
        stored.organizerEmail &&
        stored.organizerEmail.toLowerCase() !== ownerEmail?.toLowerCase(),
      );
      const oldZone = storedZone;
      const newZone = entry.timeZone ?? oldZone;
      const oldTime = formatApprovalTime(
        stored.startAt,
        oldZone,
        stored.allDay,
      );
      const newTime = formatApprovalTime(
        entry.startAt ?? stored.startAt,
        newZone,
        entry.allDay ?? stored.allDay,
      );
      const oldEnd = formatApprovalTime(stored.endAt, oldZone, stored.allDay);
      const newEnd = formatApprovalTime(
        entry.endAt ?? stored.endAt,
        newZone,
        entry.allDay ?? stored.allDay,
      );
      const notify =
        (entry.sendUpdates ?? args.sendUpdates ?? "none") !== "none";
      const hiddenGuests = Boolean(
        stored.attendeesOmitted ||
        (stored.organizerSelf === false && guests === 0),
      );
      const count = `${guests} ${guests === 1 ? "guest" : "guests"}`;
      const responseLine = entry.selfResponseStatus
        ? calendarRsvpReview(entry.selfResponseStatus, shortTitle, oldTime)
        : undefined;
      let actionLine = `Move ${shortTitle}.`;
      if (args.operation === "delete") {
        actionLine = hiddenGuests
          ? `Cancels this event; guest list hidden${notify ? ", email sent." : ", no email sent."}`
          : `Cancels for ${count}${notify ? ", email sent." : ", no email sent."}`;
      } else if (args.operation === "restore") {
        actionLine = hiddenGuests
          ? `Restores this event; guest list hidden${notify ? ", email sent." : ", no email sent."}`
          : `Restores for ${count}${notify ? ", email sent." : ", no email sent."}`;
      } else if (
        args.operation === "update" &&
        entry.calendarId !== undefined &&
        entry.startAt === undefined &&
        entry.endAt === undefined &&
        entry.timeZone === undefined &&
        entry.allDay === undefined
      ) {
        actionLine = `Move ${shortTitle} to calendar ${entry.calendarId}.`;
        if (stored.organizerSelf !== false && !hiddenGuests)
          actionLine += ` Moves for ${count}${notify ? ", email sent." : ", no email sent."}`;
        else if (hiddenGuests) actionLine += " Guest list hidden.";
      } else if (
        args.operation === "update" &&
        !(
          entry.startAt !== undefined ||
          entry.endAt !== undefined ||
          entry.timeZone !== undefined ||
          entry.allDay !== undefined
        )
      ) {
        actionLine = responseLine ?? `Update ${shortTitle}.`;
        if (notify) actionLine += " Email sent.";
      } else if (
        args.operation === "update" &&
        oldTime &&
        newTime &&
        (entry.startAt !== undefined ||
          entry.endAt !== undefined ||
          entry.timeZone !== undefined ||
          entry.allDay !== undefined)
      ) {
        const from = approvalTimeRange(oldTime, oldEnd);
        const sameLocalDay =
          oldTime.match(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}/)?.[0] ===
          newTime.match(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}/)?.[0];
        const toStart =
          sameLocalDay && !entry.allDay && !stored.allDay
            ? newTime.replace(/^.*?, /, "")
            : newTime;
        const newSameLocalDay =
          newTime.match(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}/)?.[0] ===
          newEnd?.match(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}/)?.[0];
        const to =
          newEnd && newEnd !== newTime
            ? `${toStart}–${newSameLocalDay ? newEnd.replace(/^.*?, /, "") : newEnd}`
            : toStart;
        actionLine = `Move ${shortTitle} from ${from} to ${to}.`;
        const organizerIsCaller =
          stored.organizerSelf !== false &&
          (!stored.organizerEmail ||
            stored.organizerEmail.toLowerCase() === ownerEmail?.toLowerCase());
        const solo = guests === 0 && !hiddenGuests && organizerIsCaller;
        if (solo) actionLine += " Solo event.";
        else if (hiddenGuests) actionLine += " Guest list hidden.";
        else
          actionLine += ` Moves for ${count}${notify ? ", email sent." : ", no email sent."}`;
        if (entry.calendarId !== undefined)
          actionLine += ` Moves to calendar ${entry.calendarId}.`;
      }
      if (responseLine && !actionLine.startsWith(responseLine))
        actionLine += ` ${responseLine}`;
      actionLine += recurrenceScopeLine(
        entry.recurrenceScope,
        stored,
        entry.recurrence,
      );
      if (
        hiddenGuests &&
        stored.organizerSelf !== false &&
        !/guest list hidden|guest list not visible|organizer is someone else/i.test(
          actionLine,
        )
      )
        actionLine += " Guest list hidden.";
      let organizerLabel: string | undefined;
      const organizer = stored.organizerDisplayName ?? stored.organizerEmail;
      if ((externalOrganizer || stored.organizerSelf === false) && organizer) {
        organizerLabel = `${organizer.slice(0, 24)}${organizer.length > 24 ? "…" : ""}`;
        actionLine += ` Organizer: ${organizerLabel}${stored.organizerSelf === false ? " (someone else)" : ""}.`;
      }
      const titlePrefix =
        actionLine.startsWith("Move ") ||
        (responseLine && actionLine.startsWith(responseLine))
          ? ""
          : approvalTitlePrefix(shortTitle, args.operation, oldTime);
      let line = `${titlePrefix}${actionLine}`;
      if (
        line.length > lineLimit &&
        organizerLabel &&
        organizerLabel.length > 8
      ) {
        const organizer = organizerLabel;
        organizerLabel = `${organizer.slice(0, Math.max(7, organizer.length - (line.length - lineLimit) - 1))}…`;
        actionLine = actionLine.replace(
          `Organizer: ${organizer}${stored.organizerSelf === false ? " (someone else)" : ""}.`,
          () =>
            `Organizer: ${organizerLabel}${stored.organizerSelf === false ? " (someone else)" : ""}.`,
        );
        line = `${titlePrefix}${actionLine}`;
      }
      if (line.length > lineLimit) {
        const shortenedLength = shortTitle.length - (line.length - lineLimit);
        if (shortenedLength < 12)
          fail(
            "This approval batch is too long. Please send a smaller batch.",
            {
              errorCode: "calendar_approval_batch_too_long",
              statusCode: 400,
            },
          );
        const clippedTitle =
          shortenedLength >= shortTitle.length
            ? shortTitle
            : `${shortTitle.slice(0, shortenedLength - 1)}…`;
        line = titlePrefix
          ? `${approvalTitlePrefix(clippedTitle, args.operation, oldTime)}${actionLine}`
          : actionLine.replace(shortTitle, () => clippedTitle);
      }
      if (line.length > lineLimit)
        fail("This approval batch is too long. Please send a smaller batch.", {
          errorCode: "calendar_approval_batch_too_long",
          statusCode: 400,
        });
      return {
        line,
        priority:
          guests ||
          stored.attendeesOmitted ||
          stored.organizerSelf === false ||
          externalOrganizer
            ? 1
            : 0,
      };
    }),
  );
  decorated.sort((a, b) => b.priority - a.priority);
  const finalText = decorated.map((item) => item.line).join("\n");
  if (finalText.length > 2000)
    fail("This approval batch is too long. Please send a smaller batch.", {
      errorCode: "calendar_approval_batch_too_long",
      statusCode: 400,
    });
  return finalText;
}

async function manageWriteNeedsReview(
  args: z.infer<typeof manageEventSchema>,
  ctx?: { userEmail?: string },
): Promise<boolean> {
  if (args.autoDeclineMode && args.autoDeclineMode !== "declineNone")
    return true;
  if (!args.updates) return manageEventReviewGate(args, ctx);
  const decisions = await Promise.all(
    args.updates.map((update) =>
      manageEventReviewGate(
        {
          ...args,
          ...update,
          eventId: update.eventId,
          sendUpdates: update.sendUpdates ?? args.sendUpdates,
        },
        ctx,
      ),
    ),
  );
  return decisions.some(Boolean);
}

export default defineAction({
  description:
    'Create, update, or delete local or Google Calendar events (delete or restore many at once with eventIds; move or reschedule two or more events, including clearing a day, concurrently in one update call with updates; both return per-event results), including timing, recurrence, invitees, reminders, conferencing, event color, and attendee notifications. When the user asks to book, schedule, or set up time with someone and gives no day and time, do not create a saved event here: call navigate with draft instead, which opens an unsaved draft for the user to review and Save. Google event types can be selected only when creating an event. Focus time and out of office require timed, busy events on primary calendars. Birthday requires one all-day date, annual recurrence, private visibility, and free availability. Google event mutations follow the connected account\'s confirmed provider write permission; read-only calendars remain readable. Calendar chat opens a draft for changes that need review. A saved create or time update automatically reveals and selects the event on the current view, so do not call navigate afterwards unless the user asked to switch view. Refer to people by name or "they" unless the calendar or the user gives their pronouns, for example "Ines organizes it, so it is up to them". When the user asks to clear a day or move their meetings, move only meetings with other people that the user organizes. Leave solo blocks such as focus time or notes unless the user says everything or names them, and never move a meeting someone else organizes. Put every event the request changes in one call, including events that would not need approval alone, so the approval shows all of them. When the request selects events by a title or another attribute ("move every Studio standup"), build updates from the events that match that attribute and nothing else: never add an event you decided does not match, even when it is on the same day or shares a word, guest, or duration with a match. Name the events you left out in your reply, and never say the draft holds only the matching events when it holds another. After an approval, make no change it did not show. Finish by naming what you left and offering the next step.',
  schema: manageEventSchema,
  // Event ids are opaque handles, not secrets: record the exact event so the trail names it
  // (the generic argument redaction masks long encoded ids).
  audit: {
    target: (args, result) => ({
      type: "calendar_event",
      id:
        args.eventId ??
        args.eventIds?.join(",") ??
        (result && typeof result === "object" && "id" in result
          ? String(result.id)
          : undefined),
    }),
    summary: (args) =>
      args.eventIds
        ? `${args.operation} ${args.eventIds.length} calendar events`
        : `${args.operation} calendar event${args.eventId ? ` ${args.eventId}` : ""}`,
  },
  userTurn: "direct",
  mcpTool: true,
  mcpApp: { structuredContent: true },
  allowPersistentApproval: false,
  approvalLabel: (args, ctx) => {
    const isBatch =
      (args.operation === "update" && (args.updates?.length ?? 0) > 1) ||
      ((args.operation === "delete" || args.operation === "restore") &&
        (args.eventIds?.length ?? 0) > 1);
    if (!isBatch) {
      if (args.operation === "create") return "Create this calendar event?";
      if (args.operation === "delete") return "Delete this calendar event?";
      if (args.operation === "restore") return "Restore this calendar event?";
      const singleUpdate =
        args.updates?.length === 1 ? args.updates[0] : undefined;
      const isMove =
        args.startAt !== undefined ||
        args.endAt !== undefined ||
        args.calendarId !== undefined ||
        args.timeZone !== undefined ||
        args.allDay !== undefined ||
        singleUpdate?.startAt !== undefined ||
        singleUpdate?.endAt !== undefined ||
        singleUpdate?.calendarId !== undefined ||
        singleUpdate?.timeZone !== undefined ||
        singleUpdate?.allDay !== undefined;
      return isMove
        ? "Move this calendar event?"
        : "Update this calendar event?";
    }
    const cacheKey = ctx?.userEmail
      ? `${ctx.userEmail}\n${JSON.stringify(args)}`
      : undefined;
    const details = cacheKey ? inAppApprovalDetails.get(cacheKey) : undefined;
    if (cacheKey && details) {
      inAppApprovalDetails.delete(cacheKey);
      const verb =
        args.operation === "delete"
          ? "Delete these calendar events?"
          : args.operation === "restore"
            ? "Restore these calendar events?"
            : "Apply these calendar changes?";
      return `${verb}\n\n${details}`;
    }
    const count = args.updates?.length ?? args.eventIds?.length ?? 1;
    const subject = `${count} event${count === 1 ? "" : "s"}`;
    if (args.operation === "update")
      return `Review ${subject} and their event details before moving.`;
    if (args.operation === "delete")
      return `Review ${subject} and guest impact before deleting.`;
    return `Review ${subject} and guest impact before restoring.`;
  },
  approvalNotice: buildManageEventApprovalNotice,
  needsApproval: async (args, ctx) => {
    if (!callerMustAsk(ctx?.caller)) return false;
    const oversizedAgentBatch =
      (args.updates?.length ?? 0) > 10 || (args.eventIds?.length ?? 0) > 10;
    if (calendarWriteUsesDraft("manage-event", ctx) && !oversizedAgentBatch)
      return false;
    const ownerEmail = ctx?.userEmail;
    const canonicalArgs = ownerEmail
      ? await canonicalizeEventReferences(args, ownerEmail)
      : args;
    const shouldAsk =
      oversizedAgentBatch || (await manageWriteNeedsReview(canonicalArgs, ctx));
    if (shouldAsk) {
      const isBatch =
        (args.operation === "update" && (args.updates?.length ?? 0) > 1) ||
        ((args.operation === "delete" || args.operation === "restore") &&
          (args.eventIds?.length ?? 0) > 1);
      const details = isBatch
        ? await buildManageEventApprovalNotice(args, ctx, {
            allowRefusal: false,
          })
        : undefined;
      if (details && ctx?.userEmail) {
        inAppApprovalDetails.set(
          `${ctx.userEmail}\n${JSON.stringify(args)}`,
          details,
        );
        if (inAppApprovalDetails.size > 64) {
          const oldest = inAppApprovalDetails.keys().next().value;
          if (oldest !== undefined) inAppApprovalDetails.delete(oldest);
        }
      }
    }
    return shouldAsk;
  },
  // An update, delete or restore by id sets an end state, so a retry after a lost result cannot
  // duplicate it; any notification resends, and a following split is not a replace-by-id. A
  // create appends unless it is keyed: the same clientMutationId or eventId answers a retry with
  // the first attempt's event (queued, direct Google, and local paths alike) and sends nothing twice.
  retrySafe: (input) =>
    input.operation === "create"
      ? input.clientMutationId !== undefined || input.eventId !== undefined
      : (input.sendUpdates ?? "none") === "none" &&
        !(input.updates ?? []).some(
          (update) =>
            (update.sendUpdates ?? input.sendUpdates ?? "none") !== "none",
        ) &&
        input.recurrenceScope !== "following",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  run: async (rawArgs, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    let args = normalizeEventTimes(
      await canonicalizeEventReferences(rawArgs, ownerEmail),
    );
    const batchSize = args.updates?.length ?? args.eventIds?.length ?? 0;
    if (callerMustAsk(ctx?.caller) && batchSize > 10)
      fail("This batch exceeds 10 events. Please send a smaller batch.", {
        errorCode: "calendar_batch_too_large",
        statusCode: 400,
      });
    const isBatch = Boolean(args.updates || args.eventIds);
    const isSingleAgentMove = Boolean(
      callerMustAsk(ctx?.caller) &&
      args.operation === "update" &&
      args.eventId &&
      (args.startAt !== undefined ||
        args.endAt !== undefined ||
        args.calendarId !== undefined ||
        args.timeZone !== undefined ||
        args.allDay !== undefined),
    );
    const batchSnapshots = new Map<
      string,
      Awaited<ReturnType<typeof readStoredCalendarEvent>>
    >();
    if (isBatch || isSingleAgentMove) {
      const entries = args.updates
        ? args.updates.map((update) => ({
            eventId: update.eventId,
            moves: isMoveEntry(args.operation, update),
          }))
        : args.eventIds
          ? args.eventIds.map((eventId) => ({ eventId, moves: false }))
          : args.eventId
            ? [{ eventId: args.eventId, moves: true }]
            : [];
      const snapshots = await Promise.all(
        entries.map(async ({ eventId, moves }) => {
          try {
            const stored = await readStoredCalendarEvent(ownerEmail, eventId);
            return { eventId, moves, stored };
          } catch {
            return { eventId, moves, stored: null };
          }
        }),
      );
      for (const { eventId, stored } of snapshots) {
        if (stored) batchSnapshots.set(eventId, stored);
      }
      const unreadable = snapshots.find(({ stored }) => !stored);
      if (callerMustAsk(ctx?.caller) && unreadable)
        fail(
          `Could not read event ${unreadable.eventId}; the ${isBatch ? "batch" : "event"} was not changed.`,
          {
            errorCode: "calendar_batch_event_unreadable",
            statusCode: 400,
          },
        );
      const refusedMeeting = snapshots.find(
        ({ moves, stored }) =>
          callerMustAsk(ctx?.caller) &&
          moves &&
          stored?.organizerSelf === false,
      );
      if (refusedMeeting?.stored) {
        refuseMovingOthersMeeting(refusedMeeting.stored, isBatch);
      }
      if (callerMustAsk(ctx?.caller) && isBatch) {
        const notice = await buildManageEventApprovalNotice(args, ctx);
        if (!notice?.trim())
          fail("Could not build an approval notice for this batch.", {
            errorCode: "calendar_approval_notice_unavailable",
            statusCode: 400,
          });
      }
      if (callerMustAsk(ctx?.caller) && args.operation === "update") {
        const bareField = args.updates
          ? args.updates.reduce<"startAt" | "endAt" | null>(
              (found, update) =>
                found ??
                findBareTimedField({
                  ...args,
                  ...update,
                  timeZone: update.timeZone ?? args.timeZone,
                }),
              null,
            )
          : findBareTimedField(args);
        if (bareField) refuseBareTime(bareField);
      }
    }
    if (args.operation === "create" && isAgentCaller(ctx?.caller)) {
      fail(
        "Not saved: use create-event when the person gave the clock time or explicitly asked to add the event to their calendar. Otherwise call navigate with draft, including the guest email, so the person can review and Save.",
        { errorCode: "calendar_create_action_required", statusCode: 400 },
      );
    }
    if (args.startAt !== undefined && args.endAt !== undefined) {
      assertValidEventTimeRange(args.startAt, args.endAt);
    }
    const immediateSaveConsent =
      args.operation === "update" &&
      calendarHasImmediateSaveConsent(ctx?.threadId);
    if (
      ctx &&
      !immediateSaveConsent &&
      calendarWriteUsesDraft("manage-event", ctx) &&
      (args.operation === "delete" ||
        args.operation === "restore" ||
        (args.sendUpdates ?? "none") !== "none" ||
        args.updates?.some(
          ({ sendUpdates }) =>
            sendUpdates !== undefined && sendUpdates !== "none",
        ) ||
        (await manageWriteNeedsReview(args, ctx)))
    ) {
      const first = args.updates?.[0];
      const eventId = first?.eventId ?? args.eventIds?.[0] ?? args.eventId;
      if (!eventId) {
        fail("Calendar could not identify the event to draft.", {
          errorCode: "calendar_draft_event_unavailable",
          statusCode: 400,
        });
      }
      const stored =
        batchSnapshots.get(eventId) ??
        (await readStoredCalendarEvent(ownerEmail, eventId));
      const entry = normalizeEventTimes({ ...args, ...first });
      const preview = calendarEventDraftPreview(stored, entry);
      assertValidEventTimeRange(preview.startAt, preview.endAt);
      const response = entry.selfResponseStatus ?? entry.selfResponse;
      const verb =
        response === "declined"
          ? "Decline"
          : response === "accepted"
            ? "Accept"
            : response === "tentative"
              ? "Reply maybe to"
              : args.operation === "delete"
                ? "Delete"
                : args.operation === "restore"
                  ? "Restore"
                  : isMoveEntry(args.operation, entry)
                    ? "Move"
                    : "Update";
      const subject =
        batchSize > 1 ? `${batchSize} events` : `“${preview.title}”`;
      const summary =
        batchSize > 1 || isMoveEntry(args.operation, entry)
          ? await buildManageEventApprovalNotice(args, ctx)
          : calendarDraftReviewSummary(`${verb} ${subject}.`, entry);
      return stageCalendarDraft({
        ownerEmail,
        ctx,
        write: { action: "manage-event", args },
        preview,
        summary: summary ?? `${verb} ${subject}.`,
        message: `I drafted the change to ${subject}. Say yes or click Save in Calendar to confirm.`,
      });
    }
    const { updates: _updatesForAnnouncement, ...announcementArgs } = args;
    const announce = (result?: unknown) =>
      announceCalendarEventChange({
        action: "manage-event",
        ownerEmail,
        args: announcementArgs,
        requestSource: ctx?.requestHeaders?.get("x-request-source"),
        result,
      });
    const { queued, result, previous } = await withCallerOrgContext(
      ownerEmail,
      async () => {
        const requestedEventId = args.eventId;
        const moving =
          isAgentCaller(ctx?.caller) &&
          args.operation === "update" &&
          !args.recurrenceScope &&
          (args.calendarId !== undefined ||
            args.startAt !== undefined ||
            args.endAt !== undefined ||
            args.timeZone !== undefined ||
            args.allDay !== undefined);
        let previous: Awaited<ReturnType<typeof getCalendarEvent>> | null =
          null;
        if (moving && requestedEventId) {
          try {
            const eventId = await canonicalEventId(
              ownerEmail,
              requestedEventId,
            );
            previous = eventId.startsWith("gcal_event_")
              ? await getGoogleCalendarEventOrNull({ eventId })
              : await getCalendarEvent({ ownerEmail, eventId });
          } catch (err) {
            console.warn(
              "[calendar-2] failed to snapshot event before update for undo receipt",
              err,
            );
          }
        }
        const queuedResult = args.updates
          ? null
          : await (() => {
              const { updates: _updates, ...writeArgs } = args;
              return queueCalendarEventOperation(
                writeArgs as Parameters<typeof queueCalendarEventOperation>[0],
                ownerEmail,
                ctx?.requestHeaders?.get("X-Provider-Mutation-Id"),
              );
            })();
        if (queuedResult && "_providerWrite" in queuedResult) {
          return { queued: queuedResult, result: null, previous: null };
        }
        const operationResult =
          queuedResult ??
          (args.operation === "create" && args.clientMutationId
            ? await runWithCalendarProviderWriteKey(args.clientMutationId, () =>
                runOperation(args, ownerEmail),
              )
            : await runOperation(args, ownerEmail));
        return { queued: null, result: operationResult, previous };
      },
    );
    if (queued) {
      await announce();
      return queued;
    }
    await announce(result);
    if (
      isAgentCaller(ctx?.caller) &&
      (args.operation === "create" || args.operation === "update")
    ) {
      await writeAppStateForCurrentTab(
        AGENT_EVENT_EDIT_KEY,
        agentEventEdit(
          [
            args.eventId,
            result && typeof result === "object" && "id" in result
              ? String(result.id)
              : undefined,
          ],
          Date.now(),
        ),
      );
    }
    if (
      isAgentCaller(ctx?.caller) &&
      (args.operation === "create" ||
        (args.operation === "update" &&
          (args.startAt !== undefined ||
            args.endAt !== undefined ||
            args.allDay !== undefined)))
    ) {
      await showWrittenEvent(result, ownerEmail);
    }
    const response =
      typeof result === "object" &&
      "id" in result &&
      typeof result.id === "string"
        ? withAppEncodedRecurringParent(
            result as typeof result & { id: string },
          )
        : result;
    if (
      isBatch &&
      typeof response === "object" &&
      "results" in response &&
      Array.isArray(response.results)
    ) {
      const displayTimeZone = await resolveDisplayTimeZone(ownerEmail);
      const movedEventIds = new Set(
        (args.updates ?? [])
          .filter((update) => isMoveEntry(args.operation, update))
          .map((update) => update.eventId),
      );
      const locationUpdatedEventIds = new Set(
        (args.updates ?? [])
          .filter((update) => update.location !== undefined)
          .map((update) => update.eventId),
      );
      const summary = buildBatchOutcomeSummary(
        args.operation,
        response.results as ReadonlyArray<{
          eventId: string;
          ok: boolean;
          result?: unknown;
          error?: { message?: string };
        }>,
        batchSnapshots,
        displayTimeZone,
        movedEventIds,
        locationUpdatedEventIds,
      );
      return { summary, ...response };
    }
    if (args.operation === "create") {
      const receipt = createdCalendarEventReceipt(response, args.timeZone);
      return withCreatedCalendarEventReceipt(ownerEmail, response, receipt);
    }
    if (
      !previous ||
      typeof response !== "object" ||
      !("startAt" in response) ||
      !("calendarId" in response) ||
      typeof response.id !== "string"
    )
      return response;
    const calendarChanged = response.calendarId !== previous.calendarId;
    if (
      !calendarChanged &&
      response.startAt === previous.startAt &&
      response.endAt === previous.endAt &&
      response.allDay === previous.allDay
    )
      return response;
    const eventTitle =
      "title" in response &&
      typeof response.title === "string" &&
      response.title.trim()
        ? response.title.trim()
        : null;
    const receiptLabel = eventTitle ? `Moved "${eventTitle}"` : "Updated event";
    return {
      ...response,
      receipt: actionReceipt(receiptLabel, {
        action: "manage-event",
        args: {
          operation: "update",
          eventId: response.id,
          sendUpdates: args.sendUpdates ?? "none",
          ...(calendarChanged
            ? { calendarId: previous.calendarId }
            : {
                startAt: previous.startAt,
                endAt: previous.endAt,
                allDay: previous.allDay,
              }),
        },
      }),
    };
  },
});
