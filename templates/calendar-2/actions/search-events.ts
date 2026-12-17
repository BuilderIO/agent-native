import {
  DEFAULT_TOOL_RESULT_CHARS,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { z } from "zod";

import {
  listCalendarPayload,
  normalizeTimestamp,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  localTimeFields,
  resolveDisplayTimeZone,
} from "../server/display-time-zone.js";
import { withAppEncodedRecurringParent } from "../server/event-id-format.js";
import { withShortEventRef } from "../server/event-short-ref.js";
import type { CalendarEvent } from "../shared/types.js";

const MAX_RESULT_DESCRIPTION_CHARS = 280;
const RESULT_ENVELOPE_RESERVE = 1_500;

function clipSearchText(text: string, max: number) {
  if (text.length <= max) return text;
  const end = /[\ud800-\udbff]/.test(text[max - 2] ?? "") ? max - 2 : max - 1;
  return `${text.slice(0, end)}…`;
}

function searchResultEvent(
  ownerEmail: string,
  event: CalendarEvent,
  displayTimeZone: string | null,
): CalendarEvent {
  const mapped = {
    ...withShortEventRef(ownerEmail, event),
    ...withAppEncodedRecurringParent(event),
    ...localTimeFields(event, displayTimeZone),
  };
  return typeof mapped.description === "string" &&
    mapped.description.length > MAX_RESULT_DESCRIPTION_CHARS
    ? {
        ...mapped,
        description: clipSearchText(
          mapped.description,
          MAX_RESULT_DESCRIPTION_CHARS,
        ),
      }
    : mapped;
}

export default defineAction({
  description:
    "Search the signed-in user's local and connected Google Calendar events by title, location, or description. Add ISO from/to values to narrow the range or connectionId to search one Google account.",
  schema: z.object({
    query: z
      .string()
      .regex(/\S/, { error: "Invalid input" })
      .max(500, { error: "Search text is too long" })
      .describe("Words to find in an event"),
    offset: z
      .number()
      .int()
      .min(0)
      .max(4_950)
      .optional()
      .describe("Zero-based result offset for the next search page"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Maximum number of events to return in this page"),
    from: z.string().optional().describe("Optional inclusive ISO timestamp"),
    to: z.string().optional().describe("Optional exclusive ISO timestamp"),
    connectionId: z
      .string()
      .optional()
      .describe("Optional Google Calendar workspace connection to search"),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const from = args.from ? normalizeTimestamp(args.from, "from") : undefined;
    const to = args.to ? normalizeTimestamp(args.to, "to") : undefined;
    if (from && to && Date.parse(to) <= Date.parse(from)) {
      fail("The end of the search range must be after its start.", {
        errorCode: "calendar_input_invalid",
        statusCode: 400,
      });
    }
    const offset = args.offset ?? 0;
    const limit = args.limit ?? 50;
    const payload = await withCallerOrgContext(ownerEmail, () =>
      listCalendarPayload({
        ownerEmail,
        from,
        to,
        query: args.query,
        limit: Math.min(offset + limit + 1, 5_000),
        connectionId: args.connectionId,
        caller: "search",
      }),
    );
    const fetchedEvents = payload.events;
    const displayTimeZone = await resolveDisplayTimeZone(ownerEmail);
    const maxChars = ctx?.maxResultChars ?? DEFAULT_TOOL_RESULT_CHARS;
    const page = fetchedEvents
      .slice(offset, offset + limit)
      .map((event) => searchResultEvent(ownerEmail, event, displayTimeZone));
    const events: CalendarEvent[] = [];
    let used = RESULT_ENVELOPE_RESERVE;
    for (const event of page) {
      const size = JSON.stringify(event).length + 1;
      if (events.length > 0 && used + size > maxChars) break;
      events.push(event);
      used += size;
    }
    const pageTrimmed = events.length < page.length;
    const nextOffset = pageTrimmed ? offset + events.length : offset + limit;
    const canPage = nextOffset <= 4_950;
    const limitReached =
      !canPage &&
      (fetchedEvents.length > nextOffset || fetchedEvents.length === 5_000);
    const hasMore =
      canPage && (pageTrimmed || fetchedEvents.length > nextOffset);
    return {
      query: args.query,
      count: events.length,
      ...(displayTimeZone ? { displayTimeZone } : {}),
      events,
      hasMore,
      ...(hasMore ? { nextOffset } : {}),
      // incomplete: some events were unreadable, or the scan stopped at its cap; an empty answer
      // then means "not scanned", not "not found". Narrow from/to to scan the rest.
      ...(payload.eventReadIssues?.unreadableEvents ||
      ("searchIncomplete" in payload && payload.searchIncomplete)
        ? { incomplete: true }
        : {}),
      ...(limitReached ? { limitReached: true } : {}),
    };
  },
});
