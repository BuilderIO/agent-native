import { defineAction, defineActionErrors } from "@agent-native/core/action";
import {
  deleteAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { z } from "zod";

import {
  suggestFocusBlocks,
  suggestMeetingTimes,
} from "../app/lib/meeting-time-suggestions.js";
import {
  listCalendarEvents,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  formatLocalWallTime,
  resolveDisplayTimeZone,
} from "../server/display-time-zone.js";
import { decodeGoogleCalendarId } from "../server/google-calendar-contract.js";
import {
  getGoogleMeetingBusySchedules,
  resolveGoogleCalendarAlias,
} from "../server/google-calendar.js";
import { CALENDAR_FOCUS_BLOCKS } from "../shared/feature-flags.js";
import {
  SUGGESTED_SLOTS_KEY,
  SUGGESTED_SLOTS_MAX,
  buildSuggestedSlotsState,
} from "../shared/suggested-slots.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";
import getFeatureFlags from "./get-feature-flags.js";

const MAX_RANGE_MS = 31 * 24 * 60 * 60 * 1000;

const errors = defineActionErrors("invalid_range");

/** A local calendar has no free/busy provider: the owner's own timed events are the busy blocks, and other participants are unreadable. */
async function readLocalBusy(
  ownerEmail: string,
  range: { participants: string[]; from: string; to: string },
) {
  const events = await listCalendarEvents({
    ownerEmail,
    from: range.from,
    to: range.to,
    caller: "suggest-meeting-times",
  });
  const owner = ownerEmail.toLowerCase();
  return {
    participants: [
      {
        email: owner,
        unknown: false,
        busy: events
          .filter(
            (event) =>
              !event.allDay &&
              event.calendarVisible !== false &&
              event.status !== "cancelled" &&
              event.transparency !== "transparent" &&
              !event.attendees?.some(
                (attendee) =>
                  (attendee.self || attendee.email.toLowerCase() === owner) &&
                  attendee.responseStatus === "declined",
              ),
          )
          .map((event) => ({ start: event.startAt, end: event.endAt })),
      },
      ...range.participants
        .filter((email) => email.toLowerCase() !== owner)
        .map((email) => ({ email, unknown: true, busy: [] })),
    ],
  };
}

export default defineAction({
  description:
    'Find free meeting slots. Use this whenever the user asks for open or free times ("three free 30-minute slots on Friday", "when am I free on Thursday afternoon?"): pass durationMinutes and the day as from/to, and the ranked slots appear on the user\'s calendar to click open as a draft, so do not list times in prose alone. When the question targets a specific day, also call navigate({ intent: "open", calendarViewMode: "day", date }) in parallel so that day\'s full grid is visible unobstructed beside the chat panel. Also reads participant busy blocks for a bounded range. calendarId is any calendar id from list-events (local or Google); participants may be empty.',
  schema: z
    .object({
      calendarId: z
        .string()
        .min(1)
        .optional()
        .describe(
          "Optional calendar id used for the query. With participants, omitting the id uses the connected Google primary calendar when it can be resolved. A local calendar reads the signed-in user's visible events.",
        ),
      participants: z
        .array(z.string().email())
        .max(49)
        .default([])
        .describe(
          "Optional participant email addresses whose busy blocks should be read.",
        ),
      from: z
        .string()
        .datetime({ offset: true })
        .describe("Inclusive ISO start timestamp for the range."),
      to: z
        .string()
        .datetime({ offset: true })
        .describe(
          "Exclusive ISO end timestamp for the range, at most 31 days after the start.",
        ),
      durationMinutes: z
        .number()
        .int()
        .min(5)
        .max(480)
        .optional()
        .describe(
          "Meeting length in minutes. When given, the best free slots are ranked and shown on the user's calendar to click open as a draft; also returned as suggestedSlots.",
        ),
      count: z
        .number()
        .int()
        .min(1)
        .max(SUGGESTED_SLOTS_MAX)
        .optional()
        .describe(
          `How many slots the user asked for ("three free slots" is 3). The calendar shows exactly this many, so offer the same number in your reply. Defaults to ${SUGGESTED_SLOTS_MAX}.`,
        ),
      purpose: z
        .enum(["meeting", "focus"])
        .optional()
        .describe(
          'Optional suggestion mode. Use "focus" to rank non-overlapping weekday focus-time blocks with meeting buffers for draft review; defaults to "meeting".',
        ),
      title: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .optional()
        .describe(
          "Optional draft title carried into the suggested-slots bar when a slot is clicked.",
        ),
      timeZone: z
        .string()
        .trim()
        .refine(isKnownTimeZone, { message: "Unknown IANA time zone." })
        .optional()
        .describe(
          "Optional IANA time zone for working-hours ranking when display time zone is not stored yet.",
        ),
    })
    .refine((args) => Date.parse(args.from) < Date.parse(args.to), {
      message: "The range must end after it starts.",
      path: ["to"],
    })
    .refine(
      (args) =>
        Date.parse(args.to) - Date.parse(args.from) <= 31 * 24 * 60 * 60_000,
      { message: "The range can be at most 31 days.", path: ["to"] },
    ),
  errors,
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const {
      durationMinutes,
      count,
      calendarId,
      purpose,
      title,
      timeZone,
      ...range
    } = args;
    const fromMs = Date.parse(range.from);
    const toMs = Date.parse(range.to);
    if (toMs <= fromMs) {
      return errors.fail("`to` must be after `from`.", "invalid_range", {
        statusCode: 400,
      });
    }
    if (toMs - fromMs > MAX_RANGE_MS) {
      return errors.fail(
        "The range can span at most 31 days.",
        "invalid_range",
        {
          statusCode: 400,
        },
      );
    }
    let resolvedCalendarId: string | null = calendarId ?? null;
    const busy = await withCallerOrgContext(ownerEmail, async () => {
      const selectedCalendarId =
        calendarId ??
        (range.participants.length > 0 || purpose === "focus"
          ? await resolveGoogleCalendarAlias("primary", ownerEmail)
          : null);
      resolvedCalendarId = selectedCalendarId;
      return selectedCalendarId && decodeGoogleCalendarId(selectedCalendarId)
        ? getGoogleMeetingBusySchedules({
            ...range,
            calendarId: selectedCalendarId,
            calendarOwner: ownerEmail,
          })
        : readLocalBusy(ownerEmail, range);
    });
    const displayTimeZone =
      timeZone ?? (await resolveDisplayTimeZone(ownerEmail));
    // Wall-clock strings beside the UTC stamps, so a quoted busy block needs no offset arithmetic.
    const result = displayTimeZone
      ? {
          ...busy,
          displayTimeZone,
          participants: busy.participants.map((participant) => ({
            ...participant,
            busy: participant.busy.map((block) => {
              const startLocal = formatLocalWallTime(
                block.start,
                displayTimeZone,
              );
              const endLocal = formatLocalWallTime(block.end, displayTimeZone);
              return {
                ...block,
                ...(startLocal ? { startLocal } : {}),
                ...(endLocal ? { endLocal } : {}),
              };
            }),
          })),
        }
      : busy;
    if (durationMinutes === undefined) return result;

    if (purpose === "focus") {
      const flags = await getFeatureFlags.run({}, ctx);
      if (!flags[CALENDAR_FOCUS_BLOCKS.key])
        return { ...result, suggestedSlots: [] };
    }

    const slotOptions = {
      windows: [{ start: range.from, end: range.to }],
      durationMinutes,
      schedules: busy.participants,
      maxCount: count ?? SUGGESTED_SLOTS_MAX,
      ...(displayTimeZone
        ? { workingHours: { timeZone: displayTimeZone } }
        : {}),
    };
    const slots = (
      purpose === "focus"
        ? suggestFocusBlocks(slotOptions)
        : suggestMeetingTimes(slotOptions)
    ).filter(
      (slot) =>
        slot.hardConflictParticipants.length === 0 &&
        slot.unknownParticipants.length === 0,
    );
    if (slots.length > 0) {
      const draftTitle =
        title ?? (purpose === "focus" ? "Focus block" : undefined);
      // Not the tab-scoped writer: the bar reads this key with no tab suffix, so a `suggested-slots:<tab>` row is never seen.
      await writeAppState(SUGGESTED_SLOTS_KEY, {
        ...buildSuggestedSlotsState({
          query: {
            participants: range.participants,
            from: range.from,
            to: range.to,
            durationMinutes,
            ...(purpose ? { purpose } : {}),
            ...(draftTitle ? { title: draftTitle } : {}),
            ...(purpose === "focus" && resolvedCalendarId
              ? { calendarId: resolvedCalendarId }
              : {}),
          },
          slots,
        }),
      });
    } else {
      await deleteAppState(SUGGESTED_SLOTS_KEY);
    }
    return { ...result, suggestedSlots: slots };
  },
});
