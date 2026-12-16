import { useT } from "@agent-native/core/client/i18n";
import { startWorkspaceProviderOAuth } from "@agent-native/core/client/integrations";
import { FALLBACK_READER_LOCALE } from "@agent-native/toolkit/app/shared/reader-locale";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { expandRecurringEvents } from "../../../shared/local-calendar-recurrence";
import {
  CALENDAR_CONNECT_SCOPES,
  type CalendarEvent,
} from "../../../shared/mail-calendar-events";
import { actionErrorCode } from "../../lib/mail-action-hooks";
import {
  callAction,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { stripMailSearchQueryFromPath } from "../../lib/mail-search-query";
import { isViewerQueryKeyScopeReady } from "../../lib/viewer-query-scope";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { calendarWeekWindow, type CalendarWeekStartsOn } from "./calendar-week";
import type {
  CalendarSurfaceProps,
  LocalCalendarEvent,
} from "./CalendarSurface";
import { calendarDayBounds } from "./CalendarSurface";

type NewLocalCalendarEvent = {
  title: string;
  startsAt: string;
  endsAt: string;
  location?: string;
  description?: string;
  recurrence?: { interval: number; endsOn: string | null } | null;
};

export interface CalendarEventEdit {
  title: string;
  startsAt: string;
  endsAt: string;
}

/** Pending edits shown at once and rolled back if the write fails. */
type EventOverride = { deleted?: true } & Partial<CalendarEventEdit>;

const LOCAL_EVENT_ID = /^local-cal-/;

function isBrowserOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function calendarDayWindow(date: string, timeZone?: string) {
  const bounds = calendarDayBounds(date, timeZone);
  return {
    timeMin: bounds.start.toISOString(),
    timeMax: bounds.end.toISOString(),
  };
}

function localMidnight(dateOnly: string) {
  const [year, month, day] = dateOnly.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined)
    throw new Error(`Invalid calendar date: ${dateOnly}`);
  return new Date(year, month - 1, day).toISOString();
}

function toLocalCalendarEvents(
  events: readonly CalendarEvent[] = [],
): LocalCalendarEvent[] {
  return events.map((event) => ({
    id: event.id,
    title: event.title,
    startsAt: event.allDay ? localMidnight(event.startAt) : event.startAt,
    endsAt: event.allDay ? localMidnight(event.endAt) : event.endAt,
    allDay: event.allDay,
    ...(event.declined ? { declined: true } : {}),
    ...(event.canModify ? { canModify: true } : {}),
    ...(event.eventType ? { eventType: event.eventType } : {}),
    ...(event.iCalUid ? { iCalUid: event.iCalUid } : {}),
    ...(event.recurring ? { recurring: true } : {}),
    ...(event.myResponse ? { myResponse: event.myResponse } : {}),
    accountEmail: event.accountEmail,
    ...(event.calendarId ? { calendarId: event.calendarId } : {}),
    ...(event.backgroundColor
      ? { backgroundColor: event.backgroundColor }
      : {}),
    ...(event.location ? { location: event.location } : {}),
    ...(event.meetingUrl ? { meetingUrl: event.meetingUrl } : {}),
  }));
}

function localOccurrencesInWindow(
  localEvents: readonly LocalCalendarEvent[],
  timeMin: string,
  timeMax: string,
): LocalCalendarEvent[] {
  return expandRecurringEvents(
    localEvents,
    new Date(timeMin),
    new Date(timeMax),
  ).map((occurrence) => ({
    ...occurrence.event,
    startsAt: occurrence.startsAt,
    endsAt: occurrence.endsAt,
    occurrenceIndex: occurrence.occurrenceIndex,
  }));
}

/** A provider pause is a wait, not a failure: the surface says so and offers no retry. */
export function isCalendarPaused(error: unknown): boolean {
  const code = actionErrorCode(error);
  // Three pause codes reach this surface: the Mail-side Calendar read refuses
  // with `calendar_paused`, the shared Gmail gate with `gmail_paused`, and the
  // core Google Calendar gate with `google_calendar_paused`. Missing the third
  // turned a paused Calendar destination into "Calendar couldn't be loaded."
  return (
    code === "calendar_paused" ||
    code === "gmail_paused" ||
    code === "google_calendar_paused"
  );
}

export function isOfflineRsvpError(error: unknown): boolean {
  return (
    actionErrorCode(error) === "network_error" ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  );
}

export function useWorkspaceCalendar(
  destination: "mail" | "calendar",
  viewerQueryKeyScope: string[],
  calendarDate: string,
  activePanel?: string,
  calendarView: "day" | "week" = "day",
  weekStartsOn: CalendarWeekStartsOn = "sunday",
  locale: string = FALLBACK_READER_LOCALE,
) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const [calendarNotice, setCalendarNotice] = useState("");
  const [calendarUndoEventId, setCalendarUndoEventId] = useState<string | null>(
    null,
  );
  const mailSettings = useMailSettings();
  const { showDeclinedEvents } = mailSettings;
  const primaryTimeZone = primaryMailTimeZone(mailSettings);
  const [overrides, setOverrides] = useState<Record<string, EventOverride>>({});
  // Writes already refetch the calendar queries; a confirmed edit stays shown
  // until fresh data lands so the event does not jump back in between.
  const [settledIds, setSettledIds] = useState<readonly string[]>([]);
  const declinedParams = showDeclinedEvents
    ? ({ includeDeclined: true } as const)
    : {};
  const enabled =
    (destination === "calendar" || activePanel === "calendar") &&
    isViewerQueryKeyScopeReady(viewerQueryKeyScope);
  const localCalendarQuery = useActionQuery(
    "list-local-calendar-events",
    {},
    { enabled, queryKeyScope: viewerQueryKeyScope },
  );
  const dayWindow = useMemo(
    () => ({
      ...calendarDayWindow(calendarDate, primaryTimeZone),
      ...declinedParams,
    }),
    [calendarDate, primaryTimeZone, showDeclinedEvents],
  );
  const weekWindow = useMemo(
    () => ({
      ...calendarWeekWindow(calendarDate, weekStartsOn, primaryTimeZone),
      ...declinedParams,
    }),
    [calendarDate, weekStartsOn, primaryTimeZone, showDeclinedEvents],
  );
  const dayQueryEnabled =
    enabled &&
    (destination !== "calendar" ||
      calendarView === "day" ||
      activePanel === "calendar");
  const weekQueryEnabled =
    enabled && destination === "calendar" && calendarView === "week";
  const dayProviderQuery = useActionQuery("list-calendar-events", dayWindow, {
    enabled: dayQueryEnabled,
    queryKeyScope: viewerQueryKeyScope,
  });
  const weekProviderQuery = useActionQuery("list-calendar-events", weekWindow, {
    enabled: weekQueryEnabled,
    queryKeyScope: viewerQueryKeyScope,
  });

  const localCalendarMutation = useActionMutation(
    "manage-local-calendar-event",
  );
  const providerEventMutation = useActionMutation("manage-calendar-event");
  const createLocalCalendarEvent = useCallback(
    async (event: NewLocalCalendarEvent) => {
      setCalendarNotice("");
      setCalendarUndoEventId(null);
      const result = await localCalendarMutation.mutateAsync({
        operation: "create",
        title: event.title,
        startAt: event.startsAt,
        endAt: event.endsAt,
        ...(event.location ? { location: event.location } : {}),
        ...(event.description ? { description: event.description } : {}),
        ...(event.recurrence ? { recurrence: event.recurrence } : {}),
      });
      const created = result as
        | { event?: { id?: string } | undefined }
        | null
        | undefined;
      setCalendarNotice(t("mail.calendar.eventSavedLocally"));
      setCalendarUndoEventId(created?.event?.id ?? null);
      return true;
    },
    [localCalendarMutation, t],
  );
  const undoCalendarCreate = useCallback(async () => {
    const id = calendarUndoEventId;
    if (!id) return;
    setCalendarUndoEventId(null);
    setCalendarNotice("");
    try {
      await localCalendarMutation.mutateAsync({ operation: "delete", id });
      setCalendarNotice(t("mail.compose.schedulingUndone"));
    } catch (error) {
      setCalendarUndoEventId(id);
      setCalendarNotice(
        actionErrorCode(error) === "calendar_write_needs_reauth"
          ? t("mail.calendar.eventWriteNeedsReauth")
          : t("mail.calendar.deleteEventError"),
      );
    }
  }, [calendarUndoEventId, localCalendarMutation, t]);
  const writeCalendarEvent = useCallback(
    async (
      event: LocalCalendarEvent,
      operation: "update" | "delete",
      edit: CalendarEventEdit | null,
    ) => {
      setCalendarNotice("");
      const local = LOCAL_EVENT_ID.test(event.id);
      // A recurring series moves as a whole on the server, so only its title is
      // shown early; the rest follows the refetch.
      const shown: EventOverride =
        operation === "delete"
          ? { deleted: true }
          : local && event.recurrence
            ? { title: edit!.title }
            : edit!;
      setOverrides((current) => ({ ...current, [event.id]: shown }));
      try {
        const patch =
          operation === "update"
            ? {
                title: edit!.title,
                startAt: edit!.startsAt,
                endAt: edit!.endsAt,
              }
            : {};
        if (local) {
          await localCalendarMutation.mutateAsync({
            operation,
            id: event.id,
            ...patch,
          });
        } else {
          await providerEventMutation.mutateAsync({
            operation,
            id: event.id,
            ...patch,
          });
        }
        setSettledIds((current) => [...current, event.id]);
        return true;
      } catch (error) {
        setOverrides(({ [event.id]: _rolledBack, ...rest }) => rest);
        setCalendarNotice(
          actionErrorCode(error) === "calendar_write_needs_reauth"
            ? t("mail.calendar.eventWriteNeedsReauth")
            : t(
                operation === "delete"
                  ? "mail.calendar.deleteEventError"
                  : "mail.calendar.updateEventError",
              ),
        );
        return false;
      }
    },
    [localCalendarMutation, providerEventMutation, t],
  );
  const updateCalendarEvent = useCallback(
    (event: LocalCalendarEvent, edit: CalendarEventEdit) =>
      writeCalendarEvent(event, "update", edit),
    [writeCalendarEvent],
  );
  const deleteCalendarEvent = useCallback(
    (event: LocalCalendarEvent) => writeCalendarEvent(event, "delete", null),
    [writeCalendarEvent],
  );
  const respondToInviteMutation = useActionMutation(
    "respond-to-calendar-invite",
  );
  const respondToCalendarEvent = useCallback(
    async (
      event: LocalCalendarEvent,
      response: "accepted" | "tentative" | "declined",
      scope: "this" | "all",
    ) => {
      if (!event.iCalUid || !event.accountEmail) return false;
      if (isBrowserOffline()) {
        setCalendarNotice(t("mail.calendar.rsvpOffline"));
        return false;
      }
      setCalendarNotice("");
      try {
        await respondToInviteMutation.mutateAsync({
          accountEmail: event.accountEmail,
          uid: event.iCalUid,
          response,
          scope,
          ...(event.recurring ? { occurrenceStart: event.startsAt } : {}),
        });
      } catch (error) {
        const code = actionErrorCode(error);
        setCalendarNotice(
          isOfflineRsvpError(error)
            ? t("mail.calendar.rsvpOffline")
            : code === "calendar_write_not_granted"
              ? t("mail.calendar.eventWriteNeedsReauth")
              : t("mail.calendar.rsvpError"),
        );
        return false;
      }
      if (dayQueryEnabled) void dayProviderQuery.refetch();
      if (weekQueryEnabled) void weekProviderQuery.refetch();
      return true;
    },
    [
      respondToInviteMutation,
      dayQueryEnabled,
      weekQueryEnabled,
      dayProviderQuery,
      weekProviderQuery,
      t,
    ],
  );
  const applyOverrides = useCallback(
    (events: LocalCalendarEvent[]) =>
      events.flatMap((event) => {
        const override = overrides[event.id];
        if (!override) return [event];
        if (override.deleted) return [];
        return [{ ...event, ...override }];
      }),
    [overrides],
  );
  const freshness = [
    dayProviderQuery.dataUpdatedAt,
    weekProviderQuery.dataUpdatedAt,
    localCalendarQuery.dataUpdatedAt,
  ].join(":");
  useEffect(() => {
    if (settledIds.length === 0) return;
    const settled = new Set(settledIds);
    setOverrides((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id]) => !settled.has(id)),
      ),
    );
    setSettledIds([]);
  }, [freshness]);
  const clearCalendarNotice = useCallback(() => {
    setCalendarNotice("");
    setCalendarUndoEventId(null);
  }, []);
  // A save notice describes the save that just happened on the surface it
  // happened on. Leaving it set makes it reappear later, attached to an
  // unrelated day or view, so it is cleared whenever the calendar moves.
  useEffect(() => {
    setCalendarNotice("");
    setCalendarUndoEventId(null);
  }, [destination, calendarDate, calendarView]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("calendarConnectError") !== "1") return;
    params.delete("calendarConnectError");
    setCalendarNotice(t("mail.calendar.loadError"));
    void navigate(
      {
        pathname: location.pathname,
        search: params.size > 0 ? `?${params.toString()}` : "",
        hash: location.hash,
      },
      { replace: true },
    );
  }, [location.hash, location.pathname, location.search, navigate, t]);
  const connectCalendar = useCallback(async () => {
    let configured = false;
    try {
      const availability = await callAction(
        "get-calendar-oauth-availability",
        {},
        { method: "GET" },
      );
      configured = availability.configured === true;
    } catch {
      configured = false;
    }
    if (!configured) {
      setCalendarNotice(t("mail.calendar.loadError"));
      return;
    }
    startWorkspaceProviderOAuth("google_calendar", {
      appId: "mail-2",
      returnPath: stripMailSearchQueryFromPath(
        `${globalThis.location.pathname}${globalThis.location.search}`,
      ),
      // Calendar data is private to the member who authorized the connection.
      scope: "user",
      requestedScopes: CALENDAR_CONNECT_SCOPES,
    });
  }, [t]);

  const providerEvents = useMemo(
    () => toLocalCalendarEvents(dayProviderQuery.data?.events),
    [dayProviderQuery.data?.events],
  );
  const weekProviderEvents = useMemo(
    () => toLocalCalendarEvents(weekProviderQuery.data?.events),
    [weekProviderQuery.data?.events],
  );
  const localEvents = useMemo<LocalCalendarEvent[]>(
    () =>
      (localCalendarQuery.data?.events ?? []).map((event) => ({
        id: event.id,
        title: event.title,
        startsAt: event.startAt,
        endsAt: event.endAt,
        canModify: true,
        ...(event.location ? { location: event.location } : {}),
        ...(event.recurrence ? { recurrence: event.recurrence } : {}),
        ...(event.timeZone ? { timeZone: event.timeZone } : {}),
        ...(event.recurrenceAnchorStartAt
          ? { recurrenceAnchorStartAt: event.recurrenceAnchorStartAt }
          : {}),
      })),
    [localCalendarQuery.data?.events],
  );
  const dayLocalEvents = useMemo(
    () =>
      localOccurrencesInWindow(
        localEvents,
        dayWindow.timeMin,
        dayWindow.timeMax,
      ),
    [localEvents, dayWindow],
  );
  const weekLocalEvents = useMemo(
    () =>
      localOccurrencesInWindow(
        localEvents,
        weekWindow.timeMin,
        weekWindow.timeMax,
      ),
    [localEvents, weekWindow],
  );
  const dayEvents = useMemo(
    () => applyOverrides([...providerEvents, ...dayLocalEvents]),
    [applyOverrides, providerEvents, dayLocalEvents],
  );
  const weekEvents = useMemo(
    () => applyOverrides([...weekProviderEvents, ...weekLocalEvents]),
    [applyOverrides, weekProviderEvents, weekLocalEvents],
  );

  // A refetch refused after a successful read (a background refresh under the
  // foreground-only provider pause) leaves the loaded answer standing: showing
  // "paused" or "couldn't load" over it contradicts the events on screen.
  const calendarSurface: Omit<CalendarSurfaceProps, "date" | "onDateChange"> = {
    locale,
    events: dayEvents,
    ...(dayProviderQuery.data?.calendars
      ? { calendars: dayProviderQuery.data.calendars }
      : {}),
    isLoading:
      (dayQueryEnabled &&
        dayProviderQuery.isPending &&
        !dayProviderQuery.data) ||
      (enabled && localCalendarQuery.isPending && !localCalendarQuery.data),
    error:
      (dayQueryEnabled && dayProviderQuery.isError && !dayProviderQuery.data) ||
      (enabled && localCalendarQuery.isError && !localCalendarQuery.data),
    paused:
      (dayQueryEnabled &&
        !dayProviderQuery.data &&
        isCalendarPaused(dayProviderQuery.error)) ||
      (enabled &&
        !localCalendarQuery.data &&
        isCalendarPaused(localCalendarQuery.error)),
    onRetry: () => {
      if (dayQueryEnabled) void dayProviderQuery.refetch();
      void localCalendarQuery.refetch();
    },
    ...(dayProviderQuery.data
      ? {
          connection: {
            status: dayProviderQuery.data.status,
            failedAccounts: dayProviderQuery.data.failedAccounts,
            onConnect: connectCalendar,
          },
        }
      : {}),
  };
  const calendarWeekSurface = {
    locale,
    events: weekEvents,
    ...(weekProviderQuery.data?.calendars
      ? { calendars: weekProviderQuery.data.calendars }
      : {}),
    onUpdateEvent: updateCalendarEvent,
    onDeleteEvent: deleteCalendarEvent,
    onRespondToEvent: respondToCalendarEvent,
    selectionScope: JSON.stringify(viewerQueryKeyScope),
    isLoading:
      (weekQueryEnabled &&
        weekProviderQuery.isPending &&
        !weekProviderQuery.data) ||
      (enabled && localCalendarQuery.isPending && !localCalendarQuery.data),
    error:
      (weekQueryEnabled &&
        weekProviderQuery.isError &&
        !weekProviderQuery.data) ||
      (enabled && localCalendarQuery.isError && !localCalendarQuery.data),
    paused:
      (weekQueryEnabled &&
        !weekProviderQuery.data &&
        isCalendarPaused(weekProviderQuery.error)) ||
      (enabled &&
        !localCalendarQuery.data &&
        isCalendarPaused(localCalendarQuery.error)),
    onRetry: () => {
      if (weekQueryEnabled) void weekProviderQuery.refetch();
      void localCalendarQuery.refetch();
    },
    ...(weekProviderQuery.data
      ? {
          connection: {
            status: weekProviderQuery.data.status,
            failedAccounts: weekProviderQuery.data.failedAccounts,
            onConnect: connectCalendar,
          },
        }
      : {}),
  } satisfies Omit<CalendarSurfaceProps, "date" | "onDateChange"> & {
    selectionScope: string;
  };
  return {
    calendarSurface,
    calendarWeekSurface,
    calendarNotice,
    calendarUndoEventId,
    clearCalendarNotice,
    createLocalCalendarEvent,
    undoCalendarCreate,
  };
}
