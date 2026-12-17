import { randomUUID } from "node:crypto";

import {
  DEFAULT_TOOL_RESULT_CHARS,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  listCalendarPayload,
  requireUserEmail,
  resolveSavedDefaultCalendar,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  localTimeFields,
  resolveDisplayTimeZone,
} from "../server/display-time-zone.js";
import { withAppEncodedRecurringParent } from "../server/event-id-format.js";
import { withShortEventRef } from "../server/event-short-ref.js";
import {
  inventorySnapshotKey,
  readInventorySnapshot,
  writeInventorySnapshot,
} from "../server/list-events-inventory-cache.js";
import {
  decodeInventoryCursorRange,
  INVENTORY_EVENT_LIMIT,
  INVENTORY_MAX_PAGE_SIZE,
  NOT_CONNECTED,
  pageInventory,
  prepareInventory,
} from "../server/list-events-inventory.js";
import { summarizeEvents } from "../server/list-events-summary.js";
import { withPendingCalendarWrites } from "../server/pending-calendar-writes.js";
import { isAgentCaller } from "../shared/agent-caller.js";
import { recognizeCalendarEventConferenceLinks } from "../shared/conference-links.js";
import { CALENDAR_VIEW_MODES } from "../shared/types.js";
import { parseStrictTimestampMs } from "../shared/zoned-wall-time.js";

const timestampSchema = z.string().min(1).optional();

function normalizeBoundary(value: string | undefined, field: string) {
  if (!value) return undefined;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00.000Z`
    : value;
  const ms = parseStrictTimestampMs(normalized);
  if (!Number.isFinite(ms)) {
    fail(`${field} must be a real calendar date or ISO timestamp.`, {
      errorCode: "calendar_range_invalid",
      statusCode: 400,
    });
  }
  return new Date(ms).toISOString();
}

export default defineAction({
  description:
    'List local calendars and events plus Google calendars granted to Calendar for an ISO date range. For optional or skippable reviews, evaluate practical flexibility across the full range. Include recorded all-hands, optional or reschedulable check-ins, and routine internal 1:1s that can be declined or rescheduled, even when no attendee is flagged optional or the word optional is absent. Exclude external and customer calls, interviews and hiring meetings, board and launch reviews, and team standups. For a question about several days (this week, next week, a month), make one call covering the whole range, never one call per day. An agent call that omits format gets compact JSON text: per event id (pass it as eventId to any event action), title, weekday, start/end with the display zone offset (all-day end dates are exclusive), organizer (or organizerSelf:true when the user organizes it), canEdit:false when the user cannot change it, the user\'s response (left out when they organize it and accepted), optional:true when your own attendance is optional, guestCount (everyone invited, including the user), guests (up to 5 names by response, those who have not accepted first), guestsCapped:true when more guests are not named, guestsHidden:true when the organizer hides the guest list, attendeesOmitted:true when the list is incomplete, recurring ("occurrence" for one date of a series, "series" for the whole series), eventType, blockedOn (keys of calendars the event is blocked on), and a description without links cut to 160 characters. calendar is the key of an entry in calendars, which has the calendarId to pass, and primary:true marks the user\'s default calendar, which new events and scheduling links use unless another is given. complete:true means it is the whole range; when false, read note, continueFrom, and eventReadIssues. Use compact details to find meetings to skip, move, or prepare for. If you need another guest\'s optional flag, attendee emails, or more of the agenda to decide, use format "calendar" for the relevant range or get-calendar-event for a single event. To change only the time of one event the user names, call manage-event once with no extra read. Read events in full first (format "calendar" for that day, or get-calendar-event for one) before cancelling and recreating, changing guests, description, or links, answering with a note, or changing several events at once. Never move a meeting someone else organizes: ask or decline. format "summary" drops organizer, guests, and descriptions; format "calendar" returns every field and is several times larger. A compact result too long for the tool-result limit becomes the summary when that covers more events. Use get-calendar-event for one event\'s whole description, guest emails, or links. Provider request failures remain action errors; unreadable event records are omitted and counted, while malformed conference details leave the event available and are counted separately in eventReadIssues.',
  schema: z.object({
    from: timestampSchema.describe("Inclusive ISO timestamp or date"),
    to: timestampSchema.describe("Exclusive ISO timestamp or date"),
    connectionId: z
      .string()
      .nullish()
      .describe("Optional Google Calendar workspace connection to list"),
    format: z
      .enum(["calendar", "inventory", "summary"])
      .nullish()
      .describe(
        "Omit for the agent default: compact events with organizer, guest responses, your own optional attendance, and a short description. calendar returns every field of every event and is large, so pass it only when a field the default leaves out is needed across many events; summary returns a schedule outline without organizer, guests, or descriptions; inventory returns one page of events as compact JSON text, with per-account coverage and complete flags",
      ),
    showView: z
      .enum(CALENDAR_VIEW_MODES)
      .nullish()
      .describe(
        "Deprecated no-op: list-events is read-only and cannot move the view. Call navigate with calendarViewMode and date in parallel instead.",
      ),
    cursor: z
      .string()
      .min(1)
      .nullish()
      .describe("Continuation cursor from a previous inventory page"),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(INVENTORY_MAX_PAGE_SIZE)
      .nullish()
      .describe(
        "Inventory page size, default 100; a page also ends early at about 28,000 serialized characters",
      ),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const connectionId = args.connectionId ?? undefined;
    const format = args.format ?? undefined;
    const cursor = args.cursor ?? undefined;
    const pageSize = args.pageSize ?? undefined;
    const from = normalizeBoundary(args.from, "from");
    const to = normalizeBoundary(args.to, "to");
    if (from && to && Date.parse(to) <= Date.parse(from)) {
      fail("The end of the range must be after its start.", {
        errorCode: "calendar_range_invalid",
        statusCode: 400,
      });
    }
    const inventory = format === "inventory";
    if (!inventory && (cursor || pageSize)) {
      fail('cursor and pageSize require format "inventory".', {
        errorCode: "calendar_range_invalid",
        statusCode: 400,
      });
    }
    const cursorRange = inventory
      ? decodeInventoryCursorRange(cursor)
      : { offset: 0 };
    const inventoryFrom = from ?? cursorRange.from ?? new Date().toISOString();
    const inventoryTo = to ?? cursorRange.to;
    if (inventory) {
      if (!inventoryTo) {
        fail('format "inventory" requires to.', {
          errorCode: "calendar_range_invalid",
          statusCode: 400,
        });
      }
      if (Date.parse(inventoryTo) <= Date.parse(inventoryFrom)) {
        fail("The end of the range must be after its start.", {
          errorCode: "calendar_range_invalid",
          statusCode: 400,
        });
      }
    }
    if (!from && !to && !cursor) {
      fail(
        "Give a date range to list: provide from and/or to (an ISO timestamp or a date).",
        { errorCode: "calendar_range_required", statusCode: 400 },
      );
    }
    const requestSource =
      ctx?.requestHeaders?.get("x-request-source") ||
      ctx?.requestHeaders?.get("x-agent-native-browser-tab") ||
      undefined;
    const read = (preferStored = false) =>
      listCalendarPayload({
        ownerEmail,
        ...(preferStored ? { preferStored: true } : {}),
        ...(!preferStored && !inventory ? { staleWhileRevalidate: true } : {}),
        from: inventory ? inventoryFrom : from,
        to: inventory ? inventoryTo : to,
        connectionId,
        // The attribution read needs the action, not just "list-events": the inventory page is
        // the agent/export path and the calendar form is the view load.
        caller: inventory ? "list-events-inventory" : "view-load",
        ...(requestSource ? { requestSource } : {}),
        ...(inventory
          ? { limit: INVENTORY_EVENT_LIMIT, allowMissingScopes: true }
          : from && to
            ? { limit: 5_000 }
            : {}),
      });
    const agentCall =
      ctx?.maxResultChars !== undefined || isAgentCaller(ctx?.caller);
    const agentRead = format === "summary" || agentCall;
    if (inventory && inventoryTo) {
      const offset = cursorRange.offset;
      const snapshotId = cursorRange.snapshotId ?? randomUUID();
      const { prepared, diagnostics } = await withCallerOrgContext(
        ownerEmail,
        async (scope) => {
          const key = inventorySnapshotKey({
            snapshotId,
            ownerEmail,
            orgId: getRequestOrgId(),
            connectionId,
            from: inventoryFrom,
            to: inventoryTo,
          });
          const cached = cursor ? readInventorySnapshot(key) : undefined;
          if (cached) return { prepared: cached, diagnostics: undefined };
          let payload: Awaited<ReturnType<typeof read>>;
          try {
            payload = await read();
          } catch (error) {
            if (
              !(error instanceof Error) ||
              !("errorCode" in error) ||
              error.errorCode !== "MISSING_SCOPES"
            )
              throw error;
            const prepared = prepareInventory({
              ownerEmail,
              payload: { calendars: [], events: [] },
              from: inventoryFrom,
              to: inventoryTo,
            });
            return {
              prepared: {
                ...prepared,
                accounts: [],
                sourceCoverage: [
                  {
                    source: "google" as const,
                    id: "google_calendar",
                    status: "error" as const,
                    error: {
                      code: "MISSING_SCOPES",
                      message:
                        "Calendar account requires additional permissions. Reconnect account.",
                      retryable: false,
                    },
                  },
                ],
                coverageComplete: false,
              },
              diagnostics: undefined,
            };
          }
          const prepared = prepareInventory({
            ownerEmail,
            payload,
            from: inventoryFrom,
            to: inventoryTo,
          });
          writeInventorySnapshot(key, prepared);
          return {
            prepared,
            diagnostics: {
              org: scope.orgResolved ? "present" : "absent",
              connectionsMatched: new Set(
                payload.calendars.flatMap((c) =>
                  c.connectionId ? [c.connectionId] : [],
                ),
              ).size,
              googleStatus: payload.googleCalendar?.status ?? "unknown",
            },
          };
        },
      );
      if (
        diagnostics &&
        prepared.sourceCoverage.some((s) => s.error?.code === NOT_CONNECTED)
      ) {
        console.warn(
          JSON.stringify({
            event: "calendar.list_events_inventory.not_connected",
            user: ownerEmail,
            ...diagnostics,
          }),
        );
      }
      // Compact text, not an object: the agent tool path indents object results
      // before capping them. Typed as the calendar payload so
      // useActionQuery("list-events") keeps its shape; the HTTP route parses the
      // text back into an object for plain callers.
      const zone = await resolveDisplayTimeZone(ownerEmail);
      const page = pageInventory(
        {
          ...prepared,
          items: prepared.items.map(({ item, ...rest }) => ({
            ...rest,
            item: withShortEventRef(ownerEmail, item),
          })),
        },
        offset,
        pageSize ?? 100,
        zone,
        inventoryFrom,
        inventoryTo,
        snapshotId,
      );
      return JSON.stringify(page) as never;
    }
    const zonePromise = agentRead
      ? resolveDisplayTimeZone(ownerEmail)
      : Promise.resolve(null);
    zonePromise.catch(() => undefined);
    const [payload, displayTimeZone] = await Promise.all([
      withCallerOrgContext(ownerEmail, async () => {
        const fresh = await read(agentRead);
        const pending = await withPendingCalendarWrites(
          ownerEmail,
          fresh.events,
        );
        return {
          ...fresh,
          events: pending.events,
          ...(pending.truncated
            ? {
                eventReadIssues: {
                  ...fresh.eventReadIssues,
                  pendingWritesTruncated: true as const,
                },
              }
            : {}),
        };
      }),
      zonePromise,
    ]);
    let unreadableConferenceLinks = 0;
    const events = payload.events.map((event) => {
      let conferenceLinks: NonNullable<
        (typeof payload.events)[number]["conferenceLinks"]
      >;
      try {
        conferenceLinks = recognizeCalendarEventConferenceLinks(event);
      } catch {
        conferenceLinks = [];
        unreadableConferenceLinks++;
      }
      return {
        ...(agentRead ? withShortEventRef(ownerEmail, event) : event),
        ...(agentRead ? withAppEncodedRecurringParent(event) : {}),
        conferenceLinks,
        ...localTimeFields(event, displayTimeZone),
      };
    });
    const eventReadIssues = {
      ...payload.eventReadIssues,
      ...(unreadableConferenceLinks > 0 ? { unreadableConferenceLinks } : {}),
    };
    const result = {
      ...payload,
      events,
      ...(Object.keys(eventReadIssues).length > 0 ? { eventReadIssues } : {}),
      range: { from: from ?? null, to: to ?? null },
      ...(displayTimeZone ? { displayTimeZone } : {}),
    };
    const compact = agentCall && format === undefined;
    if (format === "summary" || compact) {
      const savedDefaultCalendarId = await withCallerOrgContext(
        ownerEmail,
        () => resolveSavedDefaultCalendar(ownerEmail),
      );
      // Text, typed as the calendar payload so useActionQuery keeps its shape.
      return summarizeEvents({
        payload: result,
        from: result.range.from,
        to: result.range.to,
        maxChars: ctx?.maxResultChars ?? DEFAULT_TOOL_RESULT_CHARS,
        displayTimeZone,
        defaultCalendarId: savedDefaultCalendarId,
        allowDayDigest: format === "summary",
        compact,
      }) as never;
    }
    return result;
  },
});
