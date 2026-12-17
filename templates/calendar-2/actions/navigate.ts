import {
  createCustomView,
  customViewReceipt,
  customViewInputSchema,
  customViewItemIds,
} from "@agent-native/toolkit/app/house/custom-views";
import { defineAction, fail } from "@agent-native/core/action";
import {
  navigationIntentSchema,
  readAppState,
  readAppStateForCurrentTab,
  navigateAfterWrite,
  evaluateAgentNavigation,
  AgentNavigationRefusedError,
} from "@agent-native/core/application-state";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import {
  getRequestContext,
  resolveAppRuntimeUrl,
  toAbsoluteOpenUrl,
} from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { CALENDAR_SETTINGS_PAGE_IDS } from "../app/components/settings/calendar-settings-paths.js";
import { calendarCustomViews } from "../server/calendar-custom-views.js";
import {
  listCalendarPayload,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { resolveDisplayTimeZone } from "../server/display-time-zone.js";
import { resolveShortEventRef } from "../server/event-short-ref.js";
import { getSchedulingLink } from "../server/scheduling-link-store.js";
import {
  AGENT_EVENT_EDIT_KEY,
  agentEditHoldsEventView,
} from "../shared/agent-event-edit.js";
import { CALENDAR_LAB_DEFINITIONS } from "../shared/calendar-labs.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import {
  calendarDateSchema,
  calendarVisibleRange,
  eventDateInTimeZone,
} from "../shared/calendar-visible-range.js";
import { calendarYearPath } from "../shared/calendar-year.js";
import { CALENDAR_COLORS, CALENDAR_VIEW_MODES } from "../shared/types.js";
import type { CalendarEvent } from "../shared/types.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";
import getCalendarEvent from "./get-calendar-event.js";

export { calendarVisibleRange };

export type { CalendarViewMode } from "../shared/types.js";
export const calendarViewModeSchema = z.enum(CALENDAR_VIEW_MODES);

const MAX_DRAFT_ATTENDEES = 25;

const draftInstantSchema = z.string().datetime({ offset: true });

const draftSchema = z
  .object({
    title: z.string().max(500).optional().describe("Draft event title."),
    startAt: z
      .string()
      .describe(
        "Start as an ISO 8601 instant with offset, for example 2026-11-17T15:00:00-08:00; for allDay, the first day as YYYY-MM-DD.",
      ),
    endAt: z
      .string()
      .describe(
        "End as an ISO 8601 instant with offset, after startAt; for allDay, the day after the last day as YYYY-MM-DD (exclusive, the same value as view-screen openEditor.endAt and create-event), or startAt itself for one day.",
      ),
    allDay: z.boolean().optional().describe("Open an all-day draft."),
    attendees: z
      .array(z.string().email())
      .max(MAX_DRAFT_ATTENDEES)
      .optional()
      .describe(
        "Guest email addresses to prefill; nothing is sent. Omit when no email is known; never invent an address or block opening the draft.",
      ),
    location: z.string().max(500).optional().describe("Draft location."),
    description: z
      .string()
      .max(5000)
      .optional()
      .describe("Draft description as plain text."),
    calendarId: z
      .string()
      .min(1)
      .optional()
      .describe("Calendar to create into; omitted for the default calendar."),
  })
  .superRefine((draft, ctx) => {
    if (draft.allDay) {
      const start = calendarDateSchema.safeParse(draft.startAt);
      const end = calendarDateSchema.safeParse(draft.endAt);
      if (!start.success || !end.success) {
        ctx.addIssue({
          code: "custom",
          path: [start.success ? "endAt" : "startAt"],
          message: "An all-day draft needs startAt and endAt as YYYY-MM-DD.",
        });
      } else if (draft.endAt < draft.startAt) {
        ctx.addIssue({
          code: "custom",
          path: ["endAt"],
          message: "endAt must not be before startAt.",
        });
      }
      return;
    }
    const start = draftInstantSchema.safeParse(draft.startAt);
    const end = draftInstantSchema.safeParse(draft.endAt);
    if (!start.success || !end.success) {
      ctx.addIssue({
        code: "custom",
        path: [start.success ? "endAt" : "startAt"],
        message: "startAt and endAt must be ISO 8601 instants with an offset.",
      });
    } else if (Date.parse(draft.endAt) <= Date.parse(draft.startAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "endAt must be after startAt.",
      });
    }
  });

const settingsPageSchema = z.enum(
  Object.values(CALENDAR_SETTINGS_PAGE_IDS) as [string, ...string[]],
);

export default defineAction({
  description:
    'Agent-only: no browser control. For a curated set of events, read their exact IDs with list-events, then pass customView: { title, sections: [{ label, itemIds }] }. The lens highlights events on the calendar for 24 hours and leaves selection alone. For optional or skippable meetings, include recorded all-hands, optional check-ins, and routine internal 1:1s that can be declined or rescheduled, even without an optional flag. Put every candidate ID in one customView and name each meeting in the reply. Link the view and any named events using openUrl and items[].url. Report missingIds as unavailable. Use date and calendarViewMode to choose the opening grid when needed. Navigate Calendar to a date, switch among day, week, month, or 1–31-day views, open Scheduling, open a settings page, show search results for a query, overlay teammate calendars with meetWith or teammateOverlays, travel the grid to another display zone with travelTimeZone, or select an event (any event id: keeps the current view and date when already in the visible range, or moves to its date in the current view when outside it) or saved scheduling link (pass intent open when the user explicitly asks to open an event or switch view: an explicit date, calendarViewMode and eventId are then honored even right after the agent edited that event), or open a new unsaved draft event in the editor (draft; saves nothing). meetWith takes one teammate email or several; pass null to hide every unpinned overlay. teammateOverlays adds or updates overlay rows for visibility (the eye button), color (the row swatch), and pinned (kept when meetWith null hides the rest); view-screen navigation.teammateOverlays lists the current rows. travelTimeZone temporarily overrides the grid display zone, like the week header Travel to time zone command, and null returns home to the saved display zone. Open a draft whenever the user asks to book, schedule, follow up or set up time with someone and does not give the clock time (a day such as "next Tuesday" alone is not a time): pick a free slot with suggest-meeting-times or list-events (30 minutes unless told otherwise), prefill a title and the guest emails ("them", "her" or "him" is the person on the screen or named earlier in the chat: use that person\'s email), and tell the user the draft is open to review and Save. If contact lookup finds no email or is unavailable, still open the unsaved draft without attendees before asking the user for the email; never guess an address or make the missing email a prerequisite. Confirm the editor is open with view-screen openEditor before saying the draft is open; a requested navigation alone is not proof. Each such request opens its own draft: an earlier event or draft in the conversation does not satisfy a new request. Do not call this after create-event or manage-event: they already reveal and select the saved event. For an event the agent just edited, the current view mode always stays and the date changes only when the event is off screen. This is how the agent drives the view after view-screen reports it. When selecting an event without a date, pass the browser time zone from view-screen.',
  schema: z.object({
    customView: customViewInputSchema.optional(),
    date: calendarDateSchema
      .optional()
      .describe(
        "Calendar date to show in YYYY-MM-DD form; omitted to keep the current date.",
      ),
    calendarViewMode: calendarViewModeSchema
      .optional()
      .describe(
        'Calendar layout: "day", "week", "month", or "days-1" through "days-31"; omit to keep the current layout. Selecting an event without a date preserves the current layout unless intent or navigationMode is "open", which shows the event on its local date in the requested layout.',
      ),
    eventId: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Pass null to clear the selected event, like Escape or a click on empty grid space. Otherwise the event id to select; when date is omitted, keeps the current view and date if the event is already in the visible range, and moves to its date (keeping the current view mode) only when outside the visible range.",
      ),
    selectedEventIds: z
      .array(z.string().min(1))
      .nullable()
      .optional()
      .describe(
        "Event ids to multi-select on the grid; pass an empty array or null to clear the selection. view-screen's navigation.selectedEventIds reports the current set back.",
      ),
    meetWith: z
      .union([z.string().email(), z.array(z.string().email()).min(1).max(15)])
      .nullable()
      .optional()
      .describe(
        "Teammate email or emails whose calendars to overlay; enters the sidebar Meet with flow with those people so their events show over the calendar. Pass null to hide every unpinned teammate overlay; navigation.teammateOverlayEmails and navigation.teammateOverlays from view-screen list what is showing.",
      ),
    teammateOverlays: z
      .array(
        z.object({
          email: z.string().email(),
          visible: z.boolean().optional(),
          color: z.enum(CALENDAR_COLORS).optional(),
          pinned: z.boolean().optional(),
        }),
      )
      .nullable()
      .optional()
      .describe(
        "Add or update the sidebar teammate overlay rows named by view-screen navigation.teammateOverlays: visible toggles the eye, color sets the row color, pinned keeps the row when meetWith null hides the rest. An empty list hides every unpinned overlay.",
      ),
    travelTimeZone: z
      .string()
      .refine(isKnownTimeZone)
      .nullable()
      .optional()
      .describe(
        "IANA time zone to travel the grid to temporarily, like the week header Travel to time zone command; it becomes displayTimeZone with source travel. Pass null to return home to the saved display zone.",
      ),
    timeZone: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Browser IANA time zone from view-screen, required when selecting an event without a date.",
      ),
    draft: draftSchema
      .optional()
      .describe(
        "Open this new event in the editor, unsaved, at its own date in the calendar display zone; the user saves it. Cannot combine with date, eventId, panel, settingsPage, or searchQuery.",
      ),
    panel: z
      .enum(["scheduling"])
      .nullable()
      .optional()
      .describe('Open the "scheduling" side panel, or pass null to close it.'),
    schedulingLinkId: z
      .string()
      .min(1)
      .nullable()
      .optional()
      .describe("Saved scheduling link to select in the Scheduling panel."),
    settingsPage: settingsPageSchema
      .optional()
      .describe(
        'Open a settings page by id. Use "calendar-accounts" without settingsItemId to open Calendar accounts.',
      ),
    settingsItemId: z
      .string()
      .min(1)
      .optional()
      .describe(
        'The account or workspace settings ID for "calendar-account" or "calendar-workspace", as reported by view-screen in navigation.settingsItemId. For an account email without a confirmed ID, use "calendar-accounts" without an item.',
      ),
    searchQuery: z
      .string()
      .optional()
      .describe(
        "Open the search screen showing results for this query; an empty string opens it with no query.",
      ),
    intent: navigationIntentSchema,
    navigationMode: z.enum(["open", "reveal", "keep"]).optional(),
    screen: z
      .enum(["calendar", "event", "year"])
      .optional()
      .describe(
        "Open the calendar, an event, or the year overview. Pass params.year to open a particular year.",
      ),
    params: z
      .object({
        eventId: z.string().min(1).optional(),
        year: z.number().int().min(1000).max(9999).optional(),
      })
      .strict()
      .optional(),
  }),
  http: false,
  mcpTool: true,
  retrySafe: (args) => args.customView === undefined,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (rawInput, ctx) => {
    if (rawInput.customView) {
      const {
        customView,
        date,
        calendarViewMode,
        timeZone,
        intent,
        navigationMode,
        ...otherTargets
      } = rawInput;
      if (Object.keys(otherTargets).length > 0) {
        fail("Pass customView with only date, calendarViewMode, or timeZone.", {
          errorCode: "invalid_navigation",
        });
      }
      const ownerEmail = requireUserEmail(ctx?.userEmail);
      const view = createCustomView("calendar-2", customView, "highlight");
      const ids = customViewItemIds(view);
      const events = new Map<string, CalendarEvent>();
      for (let offset = 0; offset < ids.length; offset += 6) {
        const requested = ids.slice(offset, offset + 6);
        const found = await Promise.all(
          requested.map((eventId) => getCalendarEvent.run({ eventId }, ctx)),
        );
        for (const [index, result] of found.entries()) {
          const id = requested[index];
          if (id && result.event?.calendarVisible) events.set(id, result.event);
        }
      }
      const zone =
        timeZone ?? (await resolveDisplayTimeZone(ownerEmail)) ?? "UTC";
      const first = [...events.values()]
        .sort(
          (a, b) =>
            Number(a.allDay) - Number(b.allDay) ||
            Date.parse(a.startAt) - Date.parse(b.startAt),
        )
        .shift();
      const params = new URLSearchParams({
        cv: view.id,
        view: calendarViewMode ?? "week",
      });
      const openingDate =
        date ?? (first ? eventDateInTimeZone(first, zone) : undefined);
      if (openingDate) params.set("date", openingDate);
      const path = `/home?${params}`;
      const origin =
        getRequestContext()?.requestOrigin ?? resolveAppRuntimeUrl();
      await calendarCustomViews.create({
        ...view,
        sections: view.sections.map((section) => ({
          ...section,
          itemIds: section.itemIds.flatMap((id) => {
            const event = events.get(id);
            return event ? [event.id] : [];
          }),
        })),
      });
      await navigateAfterWrite(
        { customViewPath: path },
        {
          ctx,
          intent,
          navigationMode: navigationMode ?? intent ?? "reveal",
          isNavigateAction: true,
        },
      );
      return {
        viewId: view.id,
        path,
        openUrl: toAbsoluteOpenUrl(path, origin),
        items: [...events].map(([id, event]) => {
          const query = new URLSearchParams(params);
          query.set("date", eventDateInTimeZone(event, zone));
          return {
            id,
            url: toAbsoluteOpenUrl(
              `/event/${encodeURIComponent(event.id)}?${query}`,
              origin,
            ),
          };
        }),
        missingIds: ids.filter((id) => !events.has(id)),
        receipt: customViewReceipt(view),
        expiresAt: view.expiresAt,
      };
    }
    if (
      rawInput.screen &&
      (rawInput.date ||
        rawInput.calendarViewMode ||
        rawInput.eventId !== undefined ||
        rawInput.draft ||
        rawInput.panel !== undefined ||
        rawInput.schedulingLinkId !== undefined ||
        rawInput.settingsPage ||
        rawInput.searchQuery !== undefined ||
        rawInput.meetWith !== undefined ||
        rawInput.travelTimeZone !== undefined ||
        rawInput.teammateOverlays !== undefined)
    ) {
      fail("Pass a screen or another target, not both.", {
        errorCode: "invalid_navigation",
      });
    }
    if (rawInput.settingsItemId && !rawInput.settingsPage) {
      fail("Set settingsPage when passing settingsItemId.", {
        errorCode: "invalid_navigation",
      });
    }
    const { settingsPage, settingsItemId } = rawInput;
    const accountSelectionUnavailable =
      settingsItemId !== undefined &&
      (settingsPage === CALENDAR_SETTINGS_PAGE_IDS.accounts ||
        (settingsPage === CALENDAR_SETTINGS_PAGE_IDS.account &&
          z
            .string()
            .email()
            .safeParse(settingsItemId.replace(/^provider:/, "").trim())
            .success));
    if (rawInput.params && !rawInput.screen)
      fail("params requires a screen.", { errorCode: "invalid_navigation" });
    if (
      rawInput.screen === "event" &&
      (!rawInput.params?.eventId || rawInput.eventId)
    )
      fail("The event screen requires params.eventId and no eventId field.", {
        errorCode: "invalid_navigation",
      });
    if (
      rawInput.screen === "event" &&
      [".", "..", "create"].includes(rawInput.params?.eventId ?? "")
    )
      fail("The event screen requires a valid event ID.", {
        errorCode: "invalid_navigation",
      });
    if (rawInput.params?.year && rawInput.screen !== "year")
      fail("Set screen to year when passing params.year.", {
        errorCode: "invalid_navigation",
      });
    if (rawInput.screen !== "event" && rawInput.params?.eventId)
      fail("The calendar screen takes no parameters.", {
        errorCode: "invalid_navigation",
      });
    const resolveRef = async (id: string) =>
      id.startsWith("cev_")
        ? resolveShortEventRef(requireUserEmail(ctx?.userEmail), id)
        : id;
    const requestedEventId =
      rawInput.screen === "event" ? rawInput.params?.eventId : rawInput.eventId;
    const input = {
      ...rawInput,
      ...(accountSelectionUnavailable
        ? {
            settingsPage: CALENDAR_SETTINGS_PAGE_IDS.accounts,
            settingsItemId: undefined,
          }
        : {}),
      eventId: requestedEventId
        ? await resolveRef(requestedEventId)
        : requestedEventId,
      selectedEventIds: rawInput.selectedEventIds
        ? await Promise.all(rawInput.selectedEventIds.map(resolveRef))
        : rawInput.selectedEventIds,
    };
    const args =
      input.intent !== "open" &&
      input.navigationMode !== "open" &&
      agentEditHoldsEventView(
        await readAppStateForCurrentTab(AGENT_EVENT_EDIT_KEY),
        input.eventId ?? undefined,
        Date.now(),
      )
        ? { ...input, date: undefined, calendarViewMode: undefined }
        : input;
    if (
      !args.screen &&
      !args.settingsPage &&
      args.searchQuery === undefined &&
      !args.date &&
      !args.calendarViewMode &&
      args.eventId === undefined &&
      args.selectedEventIds === undefined &&
      !args.draft &&
      args.meetWith === undefined &&
      args.travelTimeZone === undefined &&
      args.teammateOverlays === undefined &&
      args.panel === undefined &&
      args.schedulingLinkId === undefined
    ) {
      fail(
        "Provide a date, calendarViewMode, eventId, meetWith, travelTimeZone, teammateOverlays, draft, panel, settingsPage, or searchQuery to navigate.",
        { errorCode: "invalid_navigation" },
      );
    }
    if (
      args.draft &&
      (args.date ||
        args.eventId !== undefined ||
        args.panel !== undefined ||
        args.schedulingLinkId !== undefined ||
        args.settingsPage ||
        args.searchQuery !== undefined)
    ) {
      fail(
        "A draft opens at its own date; pass only draft and optionally calendarViewMode.",
        { errorCode: "invalid_navigation" },
      );
    }
    if (args.schedulingLinkId && args.panel !== "scheduling") {
      fail('Set panel to "scheduling" when passing schedulingLinkId.', {
        errorCode: "invalid_navigation",
      });
    }
    if (args.panel === "scheduling" || args.schedulingLinkId) {
      await assertLabEnabled(CALENDAR_LAB_DEFINITIONS.schedulingLinks, ctx);
    }
    if (args.schedulingLinkId) {
      const link = await getSchedulingLink(
        requireUserEmail(ctx?.userEmail),
        args.schedulingLinkId,
      );
      if (!link) {
        fail("schedulingLinkId does not match a saved scheduling link.", {
          errorCode: "scheduling_link_not_found",
          statusCode: 404,
        });
      }
    }
    let date = args.date;
    const opensEventView = Boolean(
      args.calendarViewMode &&
      (args.intent === "open" || args.navigationMode === "open"),
    );
    const selectsEventInPlace =
      Boolean(args.eventId) && !args.date && !opensEventView;
    const navigation = await readAppState("navigation");
    const currentNavigation =
      navigation && typeof navigation === "object"
        ? (navigation as Record<string, unknown>)
        : {};
    const currentDate =
      typeof currentNavigation.date === "string"
        ? currentNavigation.date
        : undefined;
    const currentMode =
      calendarViewModeSchema.safeParse(currentNavigation.calendarViewMode)
        .data ?? "week";

    if (args.eventId && !date) {
      const timeZone =
        typeof currentNavigation.timeZone === "string" &&
        currentNavigation.timeZone
          ? currentNavigation.timeZone
          : args.timeZone;
      if (!timeZone) {
        fail(
          "Pass timeZone (the browser time zone from view-screen) when selecting an eventId without a date.",
          { errorCode: "time_zone_required" },
        );
      }
      let event: CalendarEvent | undefined;
      let foundInCurrentRange = false;
      let hiddenInRange = false;
      let unreadable = false;
      if (currentDate) {
        const ownerEmail = requireUserEmail(ctx?.userEmail);
        const settings = parseCalendarViewSettings(
          await getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
        );
        const payload = await withCallerOrgContext(ownerEmail, () =>
          listCalendarPayload({
            ownerEmail,
            caller: "navigate",
            ...calendarVisibleRange({
              date: currentDate,
              calendarViewMode: currentMode,
              timeZone,
              weekStartsOn: settings.weekStartsOn,
            }),
          }),
        );
        const inRange = payload.events.find(
          (candidate) => candidate.id === args.eventId,
        );
        event = inRange?.calendarVisible ? inRange : undefined;
        foundInCurrentRange = Boolean(event);
        hiddenInRange = Boolean(inRange) && !event;
        unreadable = Boolean(payload.eventReadIssues?.unreadableEvents);
      }
      if (!event && !hiddenInRange) {
        // Outside the loaded range: resolve by id, then the view moves to its date.
        const found = await getCalendarEvent.run(
          { eventId: args.eventId },
          ctx,
        );
        if (found.event && found.event.calendarVisible !== false) {
          event = found.event;
        }
      }
      if (!event && unreadable) {
        fail(
          "Cannot determine whether the selected event is available because some calendar events could not be read.",
          { errorCode: "calendar_events_unreadable", statusCode: 502 },
        );
      }
      if (!event) {
        fail("eventId does not match a visible calendar event.", {
          errorCode: "event_not_found",
          statusCode: 404,
        });
      }
      if (!foundInCurrentRange || opensEventView) {
        date = eventDateInTimeZone(event, timeZone);
      }
    }
    const command = {
      ...(args.screen === "year"
        ? {
            path: calendarYearPath(
              args.params?.year ?? new Date().getFullYear(),
            ),
          }
        : {}),
      ...(args.screen === "event" && args.eventId
        ? { path: `/event/${encodeURIComponent(args.eventId)}` }
        : {}),
      ...(args.draft ? { draft: args.draft } : {}),
      ...(args.settingsPage ? { settingsPage: args.settingsPage } : {}),
      ...(args.settingsPage && args.settingsItemId
        ? { settingsItemId: args.settingsItemId }
        : {}),
      ...(args.eventId === null ? { eventId: null } : {}),
      ...(args.searchQuery !== undefined
        ? { searchQuery: args.searchQuery }
        : {}),
      ...(args.meetWith !== undefined ? { meetWith: args.meetWith } : {}),
      ...(args.travelTimeZone !== undefined
        ? { travelTimeZone: args.travelTimeZone }
        : {}),
      ...(args.teammateOverlays !== undefined
        ? { teammateOverlays: args.teammateOverlays }
        : {}),
      ...(date ? { date } : {}),
      ...(args.calendarViewMode && !selectsEventInPlace
        ? { calendarViewMode: args.calendarViewMode }
        : {}),
      ...(args.eventId && (!args.date || args.intent === "open")
        ? { eventId: args.eventId }
        : {}),
      ...(args.selectedEventIds !== undefined
        ? { selectedEventIds: args.selectedEventIds }
        : {}),
      ...(args.panel !== undefined ? { panel: args.panel } : {}),
      ...(args.schedulingLinkId !== undefined
        ? { schedulingLinkId: args.schedulingLinkId }
        : {}),
      ...(args.panel === null && args.schedulingLinkId === undefined
        ? { schedulingLinkId: null }
        : {}),
      ...(args.eventId && currentNavigation.panel === "scheduling"
        ? { panel: null, schedulingLinkId: null }
        : {}),
    };
    const effectiveMode =
      args.navigationMode ?? args.intent ?? (args.draft ? "reveal" : undefined);
    const refusal = evaluateAgentNavigation(command, {
      ctx,
      intent: effectiveMode,
      isNavigateAction: true,
    });
    if (refusal) {
      if (refusal.reason === "read-only-action")
        throw new AgentNavigationRefusedError(refusal.message, {
          reason: refusal.reason,
        });
      return {
        navigated: false,
        status: "kept" as const,
        reason: refusal.reason,
        tabId: null,
      };
    }
    const result = await navigateAfterWrite(command, {
      ctx,
      intent: args.intent,
      navigationMode: effectiveMode ?? "reveal",
      isNavigateAction: true,
    });
    if (args.travelTimeZone !== undefined && result.navigated && result.tabId) {
      const deadline = Date.now() + 2_500;
      while (Date.now() < deadline) {
        const navigation = await readAppStateForCurrentTab("navigation");
        const applied =
          navigation && typeof navigation === "object"
            ? ((navigation as Record<string, unknown>).travelTimeZone ?? null)
            : null;
        if (applied === args.travelTimeZone) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    return result.navigated
      ? {
          navigated: false,
          status: "requested" as const,
          ...command,
          ...(args.settingsPage === CALENDAR_SETTINGS_PAGE_IDS.accounts ||
          args.settingsPage === CALENDAR_SETTINGS_PAGE_IDS.account
            ? { nextRequiredAction: "view-screen" as const }
            : {}),
          ...(accountSelectionUnavailable
            ? { accountSelection: "unavailable" as const }
            : {}),
          ...(result.writeId ? { writeId: result.writeId } : {}),
          ...(result.tabId ? { tabId: result.tabId } : {}),
        }
      : {
          navigated: false,
          status: "kept" as const,
          reason: result.reason,
          tabId: result.tabId,
        };
  },
});
