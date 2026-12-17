import { defineAction, fail } from "@agent-native/core/action";
import { readAppState } from "@agent-native/core/application-state";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { calendarSettingsPageIdForPath } from "../app/components/settings/calendar-settings-paths.js";
import { HOLD_EVENT_ID_PREFIX } from "../app/lib/calendar-hold-events.js";
import { readCalendarLocation } from "../app/lib/calendar-location-state.js";
import {
  canonicalEventId,
  getCalendarEvent,
  listCalendarPayload,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  formatVisibleRangeLabel,
  localTimeFields,
  travelTimeZone,
} from "../server/display-time-zone.js";
import {
  resolveShortEventRef,
  withShortEventRef,
} from "../server/event-short-ref.js";
import {
  getGoogleCalendarEventOrNull,
  getGoogleMeetingBusySchedules,
} from "../server/google-calendar.js";
import { listHoldGroups } from "../server/hold-group-store.js";
import { visibleWeekDigest as buildVisibleWeekDigest } from "../server/list-events-summary.js";
import { getSchedulingLink } from "../server/scheduling-link-store.js";
import { eventHiddenByViewSettings } from "../server/view-hidden-events.js";
import {
  expandHoldGroupRanges,
  type CalendarHoldGroup,
} from "../shared/calendar-holds.js";
import { openEditorStateSchema } from "../shared/calendar-open-editor.js";
import {
  PENDING_CHANGES_MAX,
  pendingChangeStateSchema,
} from "../shared/calendar-pending-changes.js";
import { calendarTasksPage } from "../shared/calendar-tasks.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import { calendarDateSchema } from "../shared/calendar-visible-range.js";
import { calendarYearFromPath } from "../shared/calendar-year.js";
import { isSafeConferenceUrl } from "../shared/conference-links.js";
import { isCancelledEvent } from "../shared/event-status.js";
import type { CalendarEvent } from "../shared/types.js";
import { calendarViewModeSchema, calendarVisibleRange } from "./navigate.js";

const MAX_VISIBLE_EVENTS = 50;
const MAX_ATTENDEES = 25;
const MAX_ATTACHMENTS = 25;
const MAX_REMINDERS = 10;
const DESCRIPTION_EXCERPT_CHARS = 500;
const TEAMMATE_EVENT_ID_PREFIX = "teammate:";

function currentRouteNavigation(
  currentUrl: Record<string, unknown> | null,
): Record<string, unknown> | null {
  const pathname = currentUrl?.pathname;
  if (typeof pathname !== "string") return null;
  const year = calendarYearFromPath(pathname);
  if (year !== null) return { screen: "year", year, eventId: undefined };

  const eventPath = /^\/event\/([^/]+)\/?$/.exec(pathname);
  const isEventPage = Boolean(eventPath?.[1] && eventPath[1] !== "create");
  const isSearchPage = /^\/search\/?$/.test(pathname);
  const isSettingsPage = /^\/settings(?:\/|$)/.test(pathname);
  const isCalendarPage =
    pathname === "/" ||
    pathname === "/home" ||
    pathname === "/event/create" ||
    /^\/(?:week|day|month)(?:\/|$)/.test(pathname);
  if (!isEventPage && !isSearchPage && !isSettingsPage && !isCalendarPage)
    return null;

  const searchParams = currentUrl?.searchParams;
  const queryParams =
    searchParams && typeof searchParams === "object"
      ? (searchParams as Record<string, unknown>)
      : null;
  const queryEventId = queryParams?.eventId;
  let eventId =
    pathname !== "/event/create" &&
    typeof queryEventId === "string" &&
    queryEventId !== "<redacted>" &&
    queryEventId.length > 0
      ? queryEventId
      : undefined;
  if (isEventPage && eventPath?.[1]) {
    eventId = decodeURIComponent(eventPath[1]);
  }

  const querySearchQuery = queryParams?.q;
  const searchQuery =
    typeof querySearchQuery === "string" && querySearchQuery !== "<redacted>"
      ? querySearchQuery
      : "";

  const screen = isSettingsPage
    ? "settings"
    : isSearchPage
      ? "search"
      : isEventPage
        ? "event"
        : "calendar";
  const gridLocation = isCalendarPage
    ? readCalendarLocation(
        pathname,
        typeof currentUrl?.search === "string" ? currentUrl.search : "",
      )
    : null;
  const routeDate = isEventPage
    ? calendarDateSchema.safeParse(queryParams?.date)
    : gridLocation
      ? calendarDateSchema.safeParse(gridLocation.date)
      : null;
  const routeView = isEventPage
    ? calendarViewModeSchema.safeParse(queryParams?.view)
    : gridLocation?.view
      ? calendarViewModeSchema.safeParse(gridLocation.view)
      : null;
  const settingsPage = isSettingsPage
    ? calendarSettingsPageIdForPath(pathname)
    : null;
  return {
    screen,
    eventId,
    ...(isSearchPage ? { searchQuery } : {}),
    ...(settingsPage ? { settingsPage } : {}),
    ...(routeDate?.success ? { date: routeDate.data } : {}),
    ...(routeView?.success ? { calendarViewMode: routeView.data } : {}),
  };
}

function editorMatchesEvent(editor: unknown, eventId: string): boolean {
  return Boolean(
    editor &&
    typeof editor === "object" &&
    "eventId" in editor &&
    editor.eventId === eventId,
  );
}

function summarizeSelectedEvent(
  ownerEmail: string,
  event: CalendarEvent,
  displayTimeZone: string | null,
) {
  const description = event.description?.trim() ?? "";
  const videoEntryPointUri = event.conferenceData?.entryPoints?.find(
    (entry) =>
      entry.entryPointType === "video" &&
      typeof entry.uri === "string" &&
      isSafeConferenceUrl(entry.uri),
  )?.uri;
  const safeHangoutLink =
    event.hangoutLink && isSafeConferenceUrl(event.hangoutLink)
      ? event.hangoutLink
      : undefined;
  const safeRecognizedLink = event.conferenceLinks?.find((link) =>
    isSafeConferenceUrl(link.url),
  )?.url;
  const meetingLink =
    videoEntryPointUri || safeHangoutLink || safeRecognizedLink;
  const attendees = event.attendees?.slice(0, MAX_ATTENDEES).map((a) => ({
    email: a.email,
    name: a.displayName || undefined,
    responseStatus: a.responseStatus,
    optional: a.optional || undefined,
  }));
  const attachments = event.attachments
    ?.slice(0, MAX_ATTACHMENTS)
    .map((attachment) => ({
      title: attachment.title,
      url: attachment.url,
    }));
  return {
    id: event.id,
    shortRef: withShortEventRef(ownerEmail, event).shortRef,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    timeZone: event.startTimeZone || undefined,
    ...localTimeFields(event, displayTimeZone),
    calendar: event.calendarName,
    location: event.location || undefined,
    meetingLink: meetingLink || undefined,
    description: description
      ? description.slice(0, DESCRIPTION_EXCERPT_CHARS)
      : undefined,
    descriptionTruncated:
      description.length > DESCRIPTION_EXCERPT_CHARS ? true : undefined,
    attendees: attendees?.length ? attendees : undefined,
    attendeesTruncated:
      (event.attendees?.length ?? 0) > MAX_ATTENDEES ? true : undefined,
    attachments: attachments?.length ? attachments : undefined,
    attachmentsTruncated:
      (event.attachments?.length ?? 0) > MAX_ATTACHMENTS ? true : undefined,
    remindersUseDefault: event.remindersUseDefault,
    reminders: event.reminders?.length
      ? event.reminders.slice(0, MAX_REMINDERS)
      : undefined,
    transparency: event.transparency,
    visibility: event.visibility,
    recurrence: event.recurrence?.length ? event.recurrence : undefined,
    recurringEventId: event.recurringEventId || undefined,
    organizer:
      event.organizerSelf === true
        ? "you"
        : event.organizerDisplayName || event.organizerEmail || undefined,
    responseStatus: event.responseStatus,
    holdGroupId: event.holdGroupId ?? undefined,
    holdGroupTitle: event.holdGroupTitle ?? undefined,
  };
}

export default defineAction({
  description:
    "Agent-only: no browser control. Inspect the calendar's current view, selected date, and selected event. This is the read half of the agent's loop, and navigate is the write half. For an optional or skippable meeting review, read the requested range with list-events first. Check the meeting details for recorded all-hands, optional check-ins, and routine internal 1:1s that can be declined or rescheduled. Preserves day, week, month, and 1–31-day modes in the navigation summary. Returns the selected event's details (times with startLocal/endLocal wall-clock strings in the display time zone, which you should quote rather than convert from the UTC stamps; time zone, location, meeting link, 500-char description excerpt, attendees with responses, attachments (title/url), reminders, transparency, visibility, recurrence, organizer), visibleRange (the raw UTC range) and visibleRangeDisplay (the displayed range in words, e.g. Dec 13 – 19, 2026; quote it as the visible week start/end), googleCalendar (the Google connection status: anything but \"connected\" means an empty visibleEvents is not a free calendar, so say the calendar is not connected or could not be checked, never that it is clear), and visibleEvents (id/title/calendarId/calendar name/time, capped); selectedEventError is set when the read failed, and selectedEventHidden is true when the address names an event whose calendar is hidden (the panel stays open, so report it as hidden, not absent). Returns openEditor when an event editor is open: its live field values (eventId or null for a new draft, isDraft, dirty, calendarId, eventType, title, startAt, endAt, allDay, timeZone, location, attendee emails), which win over selectedEvent and the saved copy when dirty, so report these times, never the saved ones; for an all-day event startAt is the first date and endAt the exclusive day after the last, and navigate draft takes both unchanged; openEditorError is set when they could not be read. Returns pendingChanges: drags or resizes the user made on the grid that are not saved yet (eventId, title, originalStartAt/originalEndAt/originalAllDay, startAt/endAt/allDay, recurring, scope or null while the scope is unchosen; capped), where startAt/endAt win over the saved times in selectedEvent and visibleEvents, so when asked what the user just changed, report these pending times against the originals; an empty array means none are pending, and pendingChangesError (with pendingChanges null) means they could not be read, so say so rather than assuming none. Returns visibleWeekDigest (the visible week's events) with containsToday: when false the screen is on another week, so never use it for \"this week\"; when no browser tab's navigation state is readable, navigation and screen are null and navigationError says so, so report that the screen could not be read instead of assuming the calendar screen. navigation.selectedEventIds lists events multi-selected on the grid and navigation.teammateOverlayEmails the teammates whose calendars are overlaid, while navigation.teammateOverlays gives each overlay's email, visible (eye), color, and pinned state; a selected teammate overlay busy block is reported as selectedEvent resolved from the live free/busy read; visibleEvents leaves out declined events and hidden weekdays when the user's view settings hide them; a selected availability hold is reported as selectedEvent carrying holdGroupId/holdGroupTitle plus selectedHoldGroup with the group's duration, time zone, ranges, status and visibility; on an event page screen is \"event\" and navigation.date is present only when the address names it. Returns calendarClock (timeZone, today, tomorrow), the authoritative display-zone reference for relative dates even when the browser or runtime date differs. Returns displayTimeZone, the calendar's display time zone: interpret times the user says in it (not the browser zone in navigation.timeZone). displayTimeZoneSource is \"travel\" while the user has temporarily travelled the grid to another zone, which replaces the saved zone until they return home.",
  schema: z.object({}),
  outputSchema: z.object({}).passthrough(),
  http: { method: "POST" },
  mcpTool: true,
  readOnly: true,
  run: async (_args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const [storedNavigation, currentUrl, rawSettings] = await Promise.all([
      readAppState("navigation"),
      readAppState("__url__"),
      getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
    ]);
    const pathname = currentUrl?.pathname;
    const taskPage =
      typeof pathname === "string" ? calendarTasksPage(pathname) : null;
    if (taskPage) {
      return {
        screen: "tasks",
        navigation: {
          view: "calendar",
          screen: "tasks",
          taskPage,
          routePathname: pathname,
        },
      };
    }
    const storedNavigationRecord =
      storedNavigation && typeof storedNavigation === "object"
        ? (storedNavigation as Record<string, unknown>)
        : {};
    const settings = parseCalendarViewSettings(rawSettings);
    const primaryZone = settings.displayTimeZones.find(
      ({ role }) => role === "primary",
    );
    const browserZone =
      typeof storedNavigationRecord.timeZone === "string" &&
      storedNavigationRecord.timeZone
        ? storedNavigationRecord.timeZone
        : null;
    const travelZone = travelTimeZone(storedNavigationRecord);
    const displayTimeZone = travelZone
      ? { id: travelZone, source: "travel" as const }
      : primaryZone
        ? { id: primaryZone.id, source: "calendar-settings" as const }
        : browserZone
          ? { id: browserZone, source: "browser" as const }
          : null;
    const calendarClock = displayTimeZone
      ? (() => {
          const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: displayTimeZone.id,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(new Date());
          const nextDay = new Date(`${today}T12:00:00Z`);
          nextDay.setUTCDate(nextDay.getUTCDate() + 1);
          return {
            timeZone: displayTimeZone.id,
            today,
            tomorrow: nextDay.toISOString().slice(0, 10),
          };
        })()
      : null;
    const currentRoute = currentRouteNavigation(currentUrl);
    const storedNamesEvent =
      storedNavigation?.screen === "event" ||
      (typeof storedNavigation?.routePathname === "string" &&
        /^\/event\/(?!create\/?$)[^/]+\/?$/.test(
          storedNavigation.routePathname,
        ));
    // URLSync writes `__url__` as soon as the address changes, while the
    // navigation app state write is debounced; a URL that has opened an event
    // while the stored navigation is still on the calendar is the newer
    // selection, so read it instead of reporting the stale grid selection.
    const urlOpenedNewEvent =
      currentRoute?.screen === "event" && !storedNamesEvent;
    const storedRouteMatchesUrl =
      typeof storedNavigation?.routePathname !== "string" ||
      storedNavigation.routePathname === currentUrl?.pathname;
    // A selection the user just made publishes the destination navigation
    // before the router commits it. While that destination is ahead of the
    // URL, the stale URL is not the user leaving the page.
    const storedPublishedAhead =
      storedNavigation?.publishedAhead === true &&
      typeof storedNavigation.routePathname === "string" &&
      storedNavigation.routePathname !== currentUrl?.pathname;
    const urlLeftEvent =
      currentRoute?.screen === "calendar" &&
      storedNamesEvent &&
      !storedPublishedAhead &&
      typeof storedNavigation.routePathname === "string" &&
      storedNavigation.routePathname !== currentUrl?.pathname;
    // Both sides naming an event page is the one route mismatch where the
    // stored selection can be newer than the address snapshot: opening an
    // event publishes the selection before its address write lands (see
    // publishCalendarAgentUrl). Everywhere else the address write is immediate
    // while the navigation write is debounced, so the address is the newer
    // route and the read must not wait for that debounce.
    const storedEventSelectionAhead =
      storedNavigation?.screen === "event" && currentRoute?.screen === "event";
    const useCurrentRoute =
      storedRouteMatchesUrl ||
      urlOpenedNewEvent ||
      urlLeftEvent ||
      (currentRoute !== null &&
        !storedPublishedAhead &&
        !storedEventSelectionAhead);
    const routeMissesStoredSelection =
      useCurrentRoute &&
      !urlLeftEvent &&
      currentRoute?.screen === "calendar" &&
      typeof currentRoute.eventId !== "string" &&
      typeof storedNavigation?.eventId === "string" &&
      storedNavigation.eventId.length > 0;
    const navigation = storedNavigation
      ? {
          ...storedNavigation,
          ...(useCurrentRoute && typeof currentUrl?.pathname === "string"
            ? { routePathname: currentUrl.pathname }
            : {}),
          ...(routeMissesStoredSelection
            ? {}
            : useCurrentRoute
              ? (currentRoute ?? {})
              : {}),
          ...(urlLeftEvent && !currentRoute.date && calendarClock
            ? { date: calendarClock.today }
            : {}),
          ...(urlLeftEvent ? { openEditor: undefined } : {}),
          ...(useCurrentRoute &&
          typeof currentRoute?.eventId === "string" &&
          storedNavigation.openEditor !== undefined &&
          storedNavigation.openEditor !== null &&
          !editorMatchesEvent(storedNavigation.openEditor, currentRoute.eventId)
            ? { openEditor: undefined }
            : {}),
        }
      : currentRoute?.screen === "year"
        ? currentRoute
        : storedNavigation;
    const navigationRecord =
      navigation && typeof navigation === "object"
        ? (navigation as Record<string, unknown>)
        : {};
    const pendingDeleteEventIds = new Set(
      z
        .array(z.string().min(1))
        .default([])
        .parse(navigationRecord.pendingDeleteEventIds),
    );
    // Absent means no editor is open; present but malformed is reported, never read as absent.
    const openEditorRaw = navigationRecord.openEditor;
    const openEditorParse =
      openEditorRaw === undefined || openEditorRaw === null
        ? null
        : openEditorStateSchema.safeParse(openEditorRaw);
    // Same rule for pending drags and resizes: absent is an empty list, malformed is an error.
    const pendingChangesRaw = navigationRecord.pendingChanges;
    const pendingChangesParse =
      pendingChangesRaw === undefined || pendingChangesRaw === null
        ? null
        : z
            .array(pendingChangeStateSchema)
            .max(PENDING_CHANGES_MAX)
            .safeParse(pendingChangesRaw);
    const openEditor =
      openEditorParse?.success &&
      !pendingDeleteEventIds.has(openEditorParse.data.eventId ?? "")
        ? openEditorParse.data
        : null;
    const requestedSelectedId =
      typeof navigationRecord.eventId === "string" && navigationRecord.eventId
        ? navigationRecord.eventId
        : openEditor && !openEditor.isDraft
          ? (openEditor.eventId ?? "")
          : "";
    const selectedId = pendingDeleteEventIds.has(requestedSelectedId)
      ? ""
      : requestedSelectedId;
    const schedulingLinkId =
      navigationRecord.panel === "scheduling" &&
      typeof navigationRecord.schedulingLinkId === "string"
        ? navigationRecord.schedulingLinkId
        : "";
    const selectedSchedulingLink = schedulingLinkId
      ? await getSchedulingLink(ownerEmail, schedulingLinkId)
      : null;
    let visibleWeekDigest:
      | (NonNullable<ReturnType<typeof buildVisibleWeekDigest>> & {
          containsToday: boolean;
        })
      | null = null;
    let selectedEvent: CalendarEvent | null = null;
    let visibleEvents: CalendarEvent[] | null = null;
    let googleCalendar: string | null = null;
    let visibleRange: { from: string; to: string } | null = null;
    let selectedHoldGroup: CalendarHoldGroup | null = null;
    let selectedEventError: string | null = null;
    let matchedHiddenSelectedEvent = false;
    const onCalendar =
      !navigationRecord.screen ||
      navigationRecord.screen === "calendar" ||
      navigationRecord.screen === "search" ||
      navigationRecord.screen === "event";
    const rangeTimeZone = displayTimeZone?.id ?? browserZone;
    if (
      onCalendar &&
      typeof navigationRecord.date === "string" &&
      rangeTimeZone
    ) {
      const calendarViewMode =
        calendarViewModeSchema.safeParse(navigationRecord.calendarViewMode)
          .data ?? "week";
      visibleRange = calendarVisibleRange({
        date: navigationRecord.date,
        calendarViewMode,
        timeZone: rangeTimeZone,
        weekStartsOn: settings.weekStartsOn,
      });
      // One read of the visible range serves both the selection and the visible list.
      let payload: Awaited<ReturnType<typeof listCalendarPayload>> | null =
        null;
      try {
        payload = await withCallerOrgContext(ownerEmail, () =>
          listCalendarPayload({
            ownerEmail,
            caller: "view-screen",
            preferStored: true,
            ...visibleRange,
          }),
        );
      } catch (error) {
        selectedEventError = `Could not read the visible calendar events: ${
          error instanceof Error ? error.message : String(error)
        }`;
      }
      if (payload) {
        const screenEvents = payload.events.filter(
          (event) => !pendingDeleteEventIds.has(event.id),
        );
        const visibleInView = screenEvents.filter(
          (event) =>
            event.calendarVisible &&
            !eventHiddenByViewSettings(event, settings, rangeTimeZone),
        );
        if (
          calendarViewMode === "week" &&
          payload.coverage.complete &&
          !payload.eventReadIssues &&
          !payload.providerPaused &&
          Array.isArray(payload.calendars)
        ) {
          const digest = buildVisibleWeekDigest({
            payload: { ...payload, events: visibleInView },
            range: visibleRange,
            displayTimeZone: rangeTimeZone,
            maxChars: 8_000,
          });
          const now = Date.now();
          visibleWeekDigest = digest && {
            ...digest,
            containsToday:
              Date.parse(visibleRange.from) <= now &&
              now < Date.parse(visibleRange.to),
          };
        }
        visibleEvents = visibleInView;
        googleCalendar = payload.googleCalendar.status;
        const readRange = visibleRange;
        const matchedInPayload = selectedId
          ? screenEvents.find((event) => event.id === selectedId)
          : undefined;
        if (matchedInPayload) {
          if (matchedInPayload.calendarVisible) {
            selectedEvent = matchedInPayload;
          } else {
            matchedHiddenSelectedEvent = true;
          }
        }
        if (selectedId.startsWith(TEAMMATE_EVENT_ID_PREFIX) && !selectedEvent) {
          const body = selectedId.slice(TEAMMATE_EVENT_ID_PREFIX.length);
          const separator = body.indexOf(":");
          const overlayEmail =
            separator > 0 ? body.slice(0, separator).toLowerCase() : "";
          const overlayStart = separator > 0 ? body.slice(separator + 1) : "";
          const overlayEmails = Array.isArray(
            navigationRecord.teammateOverlayEmails,
          )
            ? navigationRecord.teammateOverlayEmails.filter(
                (email): email is string => typeof email === "string",
              )
            : [];
          const readCalendar = payload.calendars.find(
            (source) =>
              source.provider === "google_calendar" &&
              source.primary === true &&
              source.readOnly === false,
          );
          if (
            overlayEmail &&
            overlayStart &&
            readCalendar &&
            overlayEmails.some((email) => email.toLowerCase() === overlayEmail)
          ) {
            try {
              const busy = await withCallerOrgContext(ownerEmail, () =>
                getGoogleMeetingBusySchedules({
                  calendarId: readCalendar.id,
                  participants: [overlayEmail],
                  from: readRange.from,
                  to: readRange.to,
                }),
              );
              const participant = busy.participants.find(
                (entry) => entry.email.toLowerCase() === overlayEmail,
              );
              const block = participant?.busy.find(
                (candidate) => candidate.start === overlayStart,
              );
              if (block) {
                selectedEvent = {
                  id: selectedId,
                  calendarId: `${TEAMMATE_EVENT_ID_PREFIX}${overlayEmail}`,
                  title: overlayEmail,
                  startAt: block.start,
                  endAt: block.end,
                  allDay: false,
                  location: "",
                  description: "",
                  calendarName: overlayEmail,
                  calendarColor: "blue",
                  calendarVisible: true,
                  readOnly: true,
                  accessRole: "freeBusyReader",
                };
              }
            } catch (error) {
              selectedEventError = `Could not read the selected teammate calendar event: ${
                error instanceof Error ? error.message : String(error)
              }`;
            }
          }
        }
        if (
          selectedId &&
          !selectedEvent &&
          !matchedHiddenSelectedEvent &&
          payload.eventReadIssues?.unreadableEvents
        ) {
          fail(
            "Cannot determine whether the selected event is available because some calendar events could not be read.",
            { errorCode: "calendar_events_unreadable", statusCode: 502 },
          );
        }
      }
    }
    if (selectedId.startsWith(HOLD_EVENT_ID_PREFIX)) {
      const rest = selectedId.slice(HOLD_EVENT_ID_PREFIX.length);
      const separator = rest.indexOf("__");
      const groupId = separator >= 0 ? rest.slice(0, separator) : "";
      if (groupId) {
        try {
          const groups = await withCallerOrgContext(
            ownerEmail,
            () => listHoldGroups(ownerEmail),
            { preservePersonalScope: true },
          );
          const group = groups.find((candidate) => candidate.id === groupId);
          if (group) {
            selectedHoldGroup = group;
            const ranges = visibleRange
              ? expandHoldGroupRanges(group, visibleRange)
              : group.timeRanges;
            const range = ranges.find(
              (candidate) =>
                `${HOLD_EVENT_ID_PREFIX}${group.id}__${candidate.id}` ===
                selectedId,
            );
            if (range) {
              selectedEvent = {
                id: selectedId,
                calendarId: group.calendarId,
                title: group.title,
                startAt: range.startAt,
                endAt: range.endAt,
                allDay: false,
                location: "",
                description: "",
                calendarName: group.title,
                calendarColor: "blue",
                calendarVisible: true,
                readOnly: true,
                startTimeZone: group.timeZone,
                endTimeZone: group.timeZone,
                holdGroupId: group.id,
                holdGroupTitle: group.title,
              };
            }
          }
        } catch (error) {
          selectedEventError = `Could not read the selected availability hold: ${
            error instanceof Error ? error.message : String(error)
          }`;
        }
      }
    }
    if (
      selectedId &&
      !selectedEvent &&
      !matchedHiddenSelectedEvent &&
      !selectedEventError
    ) {
      try {
        const resolvedId = await canonicalEventId(
          ownerEmail,
          await resolveShortEventRef(ownerEmail, selectedId),
        );
        const rawEvent = pendingDeleteEventIds.has(resolvedId)
          ? null
          : resolvedId.startsWith("gcal_event_")
            ? await withCallerOrgContext(ownerEmail, () =>
                getGoogleCalendarEventOrNull({ eventId: resolvedId }),
              )
            : await getCalendarEvent({ ownerEmail, eventId: resolvedId });
        if (
          rawEvent &&
          !pendingDeleteEventIds.has(rawEvent.id) &&
          !isCancelledEvent(rawEvent)
        ) {
          if (rawEvent.calendarVisible !== false) selectedEvent = rawEvent;
          else matchedHiddenSelectedEvent = true;
        }
      } catch (error) {
        selectedEventError = `Could not read the selected calendar event: ${
          error instanceof Error ? error.message : String(error)
        }`;
      }
    }
    return {
      calendarClock,
      visibleWeekDigest,
      // The zone to interpret times the user says in; navigation.timeZone is only the browser's.
      displayTimeZone: displayTimeZone?.id ?? null,
      displayTimeZoneSource: displayTimeZone?.source ?? null,
      navigation,
      navigationError: navigation
        ? null
        : "No calendar navigation state is in context, so the current screen and selection cannot be read.",
      screen:
        navigation === null
          ? null
          : typeof navigationRecord.screen === "string"
            ? navigationRecord.screen
            : "calendar",
      settingsPage:
        typeof navigationRecord.settingsPage === "string"
          ? navigationRecord.settingsPage
          : null,
      searchQuery:
        typeof navigationRecord.searchQuery === "string"
          ? navigationRecord.searchQuery
          : null,
      openEditor,
      openEditorError:
        openEditorParse && !openEditorParse.success
          ? "The open editor's values could not be read."
          : null,
      pendingChanges: pendingChangesParse
        ? pendingChangesParse.success
          ? pendingChangesParse.data
          : null
        : [],
      pendingChangesError:
        pendingChangesParse && !pendingChangesParse.success
          ? "The pending drag or resize changes could not be read."
          : null,
      selectedEvent: selectedEvent
        ? summarizeSelectedEvent(
            ownerEmail,
            selectedEvent,
            displayTimeZone?.id ?? null,
          )
        : null,
      selectedEventError,
      selectedEventHidden: matchedHiddenSelectedEvent || undefined,
      selectedHoldGroup: selectedHoldGroup
        ? {
            id: selectedHoldGroup.id,
            title: selectedHoldGroup.title,
            durationMinutes: selectedHoldGroup.durationMinutes,
            isRecurringAvailability: selectedHoldGroup.isRecurringAvailability,
            weekdays: selectedHoldGroup.weekdays,
            timeZone: selectedHoldGroup.timeZone,
            timeRanges: selectedHoldGroup.timeRanges,
            status: selectedHoldGroup.status,
            calendarId: selectedHoldGroup.calendarId,
            visible: selectedHoldGroup.visible,
          }
        : null,
      visibleRange,
      visibleRangeDisplay:
        visibleRange && rangeTimeZone
          ? formatVisibleRangeLabel(
              visibleRange.from,
              visibleRange.to,
              rangeTimeZone,
            )
          : null,
      googleCalendar,
      visibleEvents: visibleEvents
        ? visibleEvents.slice(0, MAX_VISIBLE_EVENTS).map((event) => ({
            id: event.id,
            shortRef: withShortEventRef(ownerEmail, event).shortRef,
            title: event.title,
            calendarId: event.calendarId,
            calendar: event.calendarName,
            startAt: event.startAt,
            endAt: event.endAt,
            allDay: event.allDay,
            ...localTimeFields(event, displayTimeZone?.id ?? null),
          }))
        : null,
      visibleEventsTruncated: visibleEvents
        ? visibleEvents.length > MAX_VISIBLE_EVENTS
        : false,
      selectedSchedulingLink: selectedSchedulingLink
        ? {
            id: selectedSchedulingLink.id,
            title: selectedSchedulingLink.title,
            availabilityType: selectedSchedulingLink.availabilityType,
            durationMinutes: selectedSchedulingLink.durationMinutes,
            timeZone: selectedSchedulingLink.timeZone,
            oneOffStartAt: selectedSchedulingLink.oneOffStartAt,
            oneOffEndAt: selectedSchedulingLink.oneOffEndAt,
            weeklyAvailability: selectedSchedulingLink.weeklyAvailability,
            isActive: selectedSchedulingLink.isActive,
          }
        : null,
    };
  },
});
