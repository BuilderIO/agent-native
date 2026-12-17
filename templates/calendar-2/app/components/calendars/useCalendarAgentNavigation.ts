import { customViewIdSchema } from "@agent-native/toolkit/app/house/custom-views";
import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import { setClientAppState } from "@agent-native/core/client/hooks";
import {
  useAgentRouteState,
  type AgentRouteLocation,
} from "@agent-native/core/client/navigation";
import type {
  CalendarAgentDraft,
  CalendarDraftReviewRef,
} from "@shared/calendar-agent-draft";
export type { CalendarAgentDraft } from "@shared/calendar-agent-draft";
import type { OpenEditorState } from "@shared/calendar-open-editor";
import type { PendingChangeState } from "@shared/calendar-pending-changes";
import { calendarYearFromPath } from "@shared/calendar-year";
import type { CalendarEvent } from "@shared/types";
import { useEffect, useMemo, useRef, type RefObject } from "react";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import {
  calendarSettingsItemIdForPath,
  calendarSettingsPageIdForPath,
  calendarSettingsPagePath,
} from "@/components/settings/calendar-settings-paths";
import {
  requestAgentSelectedEventIds,
  requestAgentTeammateOverlayClear,
  requestAgentTeammateOverlays,
  requestAgentTravelTimeZone,
  useCalendarAgentUiState,
  type AgentTeammateOverlay,
} from "@/lib/calendar-agent-ui-state";
import {
  isCalendarViewMode,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import { calendarLabs } from "@/lib/calendar-labs";
import {
  calendarDatePath,
  readCalendarLocation,
  withCalendarViewParams,
} from "@/lib/calendar-location-state";
import { calendarSearchHref } from "@/lib/calendar-search-navigation";

function eventIdFromPathname(pathname: string): string | null {
  const match = /^\/event\/([^/]+)\/?$/.exec(pathname);
  if (!match?.[1] || match[1] === "create") return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function useCalendarAgentNavigation({
  locationPathname,
  locationSearch,
  openDraft,
  openDraftReview,
  closeDrafts,
  openEditor,
  pendingChanges,
  pendingDeleteEventIds,
  events,
  displayTimeZone,
  travelTimeZone,
  publishStateRef,
}: {
  locationPathname: string;
  locationSearch: string;
  /** Opens an agent's unsaved draft in the editor; the studio owns the editor. */
  openDraft: RefObject<(request: CalendarAgentDraftRequest) => void>;
  openDraftReview?: RefObject<
    (review: CalendarDraftReviewRef, view?: CalendarViewMode) => void
  >;
  closeDrafts?: RefObject<(ids: string[]) => void>;
  /** The open editor's current values, published so the agent never reads a stale saved copy. */
  openEditor: OpenEditorState | null;
  /** Drags and resizes awaiting confirmation; published so the agent reports their times, not the saved ones. */
  pendingChanges: PendingChangeState[];
  pendingDeleteEventIds: ReadonlySet<string>;
  events: readonly Pick<CalendarEvent, "id">[];
  displayTimeZone: string;
  travelTimeZone: string | null;
  /**
 * Before a user action that moves the page, the router holds the new location
 * until its loaders settle, so the mirrored navigation state would still name
 * the previous screen. This writable ref receives a publisher for the
 * destination so the shell can record the new selection the moment it is
 * chosen.
 */
  publishStateRef?: RefObject<((href: string) => void) | null>;
}) {
  const { selectedEventIds, teammateOverlayEmails, teammateOverlays } =
    useCalendarAgentUiState();
  const stagedDeletionIds = useMemo(
    () => [...pendingDeleteEventIds],
    [pendingDeleteEventIds],
  );
  const visibleSelectionIds = useMemo(
    () => selectedEventIds.filter((id) => !pendingDeleteEventIds.has(id)),
    [selectedEventIds, pendingDeleteEventIds],
  );
  const buildNavigationState = (
    location: AgentRouteLocation,
  ): CalendarNavigationState => {
    const params = new URLSearchParams(location.search);
    const resolved = readCalendarLocation(location.pathname, location.search);
    const customViewId = customViewIdSchema.safeParse(params.get("cv")).data;
    const schedulingLinkId = params.get("schedulingLinkId");
    const settingsPage = calendarSettingsPageIdForPath(location.pathname);
    const settingsItemId = calendarSettingsItemIdForPath(location.pathname);
    const onSearch = /\/search\/?$/.test(location.pathname);
    const year = calendarYearFromPath(location.pathname);
    const pathEventId = eventIdFromPathname(location.pathname);
    const eventId = params.get("eventId") || pathEventId;
    const date =
      resolved.date ?? dateKeyAtTimeZone(new Date(), displayTimeZone);
    return {
      view: "calendar",
      routePathname: location.pathname,
      screen:
        year !== null
          ? "year"
          : settingsPage
            ? "settings"
            : onSearch
              ? "search"
              : pathEventId
                ? "event"
                : "calendar",
      ...(settingsPage ? { settingsPage } : {}),
      ...(year !== null ? { year } : {}),
      ...(settingsItemId ? { settingsItemId } : {}),
      ...(onSearch ? { searchQuery: params.get("q") ?? "" } : {}),
      calendarViewMode: normalizeViewMode(resolved.view),
      ...(date ? { date } : {}),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(travelTimeZone ? { travelTimeZone } : {}),
      ...(customViewId ? { customViewId } : {}),
      ...(openEditor && !pendingDeleteEventIds.has(openEditor.eventId ?? "")
        ? { openEditor }
        : {}),
      ...(pendingChanges.length ? { pendingChanges } : {}),
      ...(stagedDeletionIds.length
        ? { pendingDeleteEventIds: stagedDeletionIds }
        : {}),
      ...(eventId && !pendingDeleteEventIds.has(eventId) ? { eventId } : {}),
      ...(visibleSelectionIds.length
        ? { selectedEventIds: visibleSelectionIds }
        : {}),
      ...(teammateOverlayEmails.length ? { teammateOverlayEmails } : {}),
      ...(teammateOverlays.length ? { teammateOverlays } : {}),
      ...(calendarLabs.schedulingLinks && params.get("panel") === "scheduling"
        ? {
            panel: "scheduling" as const,
            ...(schedulingLinkId ? { schedulingLinkId } : {}),
          }
        : {}),
    };
  };
  const buildNavigationStateRef = useRef(buildNavigationState);
  buildNavigationStateRef.current = buildNavigationState;
  useEffect(() => {
    if (!publishStateRef) return;
    const browserTabId = getBrowserTabId();
    publishStateRef.current = (href) => {
      const base =
        typeof window === "undefined"
          ? "http://calendar.local"
          : window.location.origin;
      const destination = new URL(href, base);
      const state = {
        ...buildNavigationStateRef.current({
          pathname: destination.pathname,
          search: destination.search,
          hash: destination.hash,
          searchParams: destination.searchParams,
          location: {
            pathname: destination.pathname,
            search: destination.search,
            hash: destination.hash,
            state: null,
            key: "preview",
          },
        }),
        publishedAhead: true as const,
      };
      void setClientAppState(`navigation:${browserTabId}`, state, {
        requestSource: browserTabId,
        keepalive: true,
        ownRequest: true,
      }).catch(() => {
        // The normal route sync still publishes the destination after navigation.
        console.warn("Calendar could not publish the upcoming route.");
      });
    };
    return () => {
      publishStateRef.current = null;
    };
  }, [publishStateRef]);
  useAgentRouteState<CalendarNavigationState, CalendarNavigationCommand>({
    getNavigationState: buildNavigationState,
    // Typing into the editor changes this on every keystroke; the write waits for a pause.
    writeDebounceMs: 300,
    // request-storm-allow: bounded command-channel poll for active tabs so external agent navigate completes under 2 s (sync poll backs off to 3.75 s while idle).
    refetchInterval: 750,
    getCommandPath: (command) => {
      if (command.customViewPath) return command.customViewPath;
      if (command.path && calendarYearFromPath(command.path) !== null)
        return command.path;
      if (command.selectedEventIds !== undefined) {
        requestAgentSelectedEventIds(command.selectedEventIds ?? []);
      }
      if (command.meetWith === null) requestAgentTeammateOverlayClear();
      if (command.teammateOverlays !== undefined) {
        requestAgentTeammateOverlays({
          overlays: command.teammateOverlays ?? [],
        });
      }
      if (command.travelTimeZone !== undefined) {
        requestAgentTravelTimeZone(command.travelTimeZone ?? null);
      }
      if (command.closedDraftIds) {
        closeDrafts?.current(command.closedDraftIds);
        return null;
      }
      if (command.draftReview) {
        openDraftReview?.current(command.draftReview, command.calendarViewMode);
        return null;
      }
      if (command.draft) {
        // A draft opens the editor, which moves the address to the create page itself at the
        // draft's day. A second navigation from here would race it and put the old date back.
        openDraft.current({
          draft: command.draft,
          view: command.calendarViewMode,
        });
        return null;
      }
      const resolved = readCalendarLocation(locationPathname, locationSearch);
      if (command.settingsPage) {
        return calendarSettingsPagePath(
          command.settingsPage,
          command.settingsItemId,
        );
      }
      if (command.searchQuery !== undefined) {
        return calendarSearchHref(
          withCalendarViewParams(locationSearch, resolved),
          command.searchQuery,
        );
      }
      const next = new URLSearchParams(locationSearch);
      if (locationPathname === "/search") next.delete("q");
      if (Array.isArray(command.meetWith)) {
        next.delete("meetWith");
        for (const email of command.meetWith) next.append("meetWith", email);
      } else if (command.meetWith) {
        next.set("meetWith", command.meetWith);
      }
      if (command.date) {
        next.set("date", command.date);
        next.delete("eventId");
      }
      if (command.calendarViewMode) next.set("view", command.calendarViewMode);
      if (command.eventId === null) next.delete("eventId");
      if (command.eventId) {
        next.set("eventId", command.eventId);
        next.delete("panel");
        next.delete("schedulingLinkId");
      }
      if (command.panel === null) {
        next.delete("panel");
        next.delete("schedulingLinkId");
      } else if (command.panel === "scheduling") {
        if (calendarLabs.schedulingLinks) {
          next.set("panel", command.panel);
          next.delete("eventId");
        } else {
          next.delete("panel");
          next.delete("schedulingLinkId");
        }
      } else if (command.panel) {
        next.set("panel", command.panel);
        next.delete("eventId");
      }
      if (command.schedulingLinkId === null) {
        next.delete("schedulingLinkId");
      } else if (command.schedulingLinkId) {
        if (calendarLabs.schedulingLinks) {
          next.set("schedulingLinkId", command.schedulingLinkId);
          if (!command.panel) next.set("panel", "scheduling");
        } else {
          next.delete("panel");
          next.delete("schedulingLinkId");
        }
      }
      const eventPath = command.eventId
        ? `/event/${encodeURIComponent(command.eventId)}`
        : null;
      const eventIsInCurrentRange = events.some(
        (event) => event.id === command.eventId,
      );
      if (
        command.eventId &&
        (command.path === eventPath ||
          (!command.date && !eventIsInCurrentRange))
      ) {
        next.delete("eventId");
        const targetDate =
          command.date ?? (eventIsInCurrentRange ? resolved.date : null);
        const targetView = command.calendarViewMode ?? resolved.view;
        if (targetDate) next.set("date", targetDate);
        else next.delete("date");
        if (targetView) next.set("view", targetView);
        const query = next.toString();
        const path = command.path === eventPath ? command.path : eventPath;
        if (!path) throw new Error("Event navigation path is missing");
        return `${path}${query ? `?${query}` : ""}`;
      }
      if (
        eventPath &&
        command.eventId &&
        !command.date &&
        eventIsInCurrentRange &&
        (resolved.view === "month" || resolved.view?.startsWith("days-"))
      ) {
        next.delete("eventId");
        next.set(
          "date",
          resolved.date ?? dateKeyAtTimeZone(new Date(), displayTimeZone),
        );
        next.set("view", resolved.view);
        const query = next.toString();
        return `${eventPath}${query ? `?${query}` : ""}`;
      }
      if (resolved.fromPath) {
        const targetView = command.calendarViewMode ?? resolved.view ?? "week";
        const targetDate =
          command.date ??
          resolved.date ??
          dateKeyAtTimeZone(new Date(), displayTimeZone);
        const pathHref = calendarDatePath(targetView, targetDate);
        if (pathHref) {
          next.delete("view");
          next.delete("date");
          const query = next.toString();
          return `${pathHref}${query ? `?${query}` : ""}`;
        }
      }
      const query = next.toString();
      return `/${query ? `?${query}` : ""}`;
    },
  });
}

export function normalizeViewMode(value: string | null): CalendarViewMode {
  return isCalendarViewMode(value) ? value : "week";
}

interface CalendarNavigationState {
  view: "calendar";
  routePathname: string;
  screen: "calendar" | "event" | "search" | "settings" | "year";
  year?: number;
  /**
 * Set on the destination state a user action publishes before the router
 * commits it, so a fast agent read can tell a fresh selection from a stale
 * page the user actually left.
 */
  publishedAhead?: true;
  settingsPage?: string;
  settingsItemId?: string;
  searchQuery?: string;
  calendarViewMode: CalendarViewMode;
  date?: string;
  timeZone: string;
  travelTimeZone?: string;
  eventId?: string;
  selectedEventIds?: readonly string[];
  customViewId?: string;
  teammateOverlayEmails?: readonly string[];
  teammateOverlays?: readonly AgentTeammateOverlay[];
  panel?: "scheduling";
  schedulingLinkId?: string;
  openEditor?: OpenEditorState;
  pendingChanges?: PendingChangeState[];
  pendingDeleteEventIds?: readonly string[];
}

export interface CalendarAgentDraftRequest {
  draft: CalendarAgentDraft;
  view: CalendarViewMode | undefined;
}

interface CalendarNavigationCommand {
  path?: string;
  customViewPath?: string;
  draft?: CalendarAgentDraft;
  draftReview?: CalendarDraftReviewRef;
  closedDraftIds?: string[];
  settingsPage?: string;
  settingsItemId?: string;
  searchQuery?: string;
  date?: string;
  calendarViewMode?: CalendarViewMode;
  eventId?: string | null;
  selectedEventIds?: string[] | null;
  timeZone?: string;
  travelTimeZone?: string | null;
  panel?: "scheduling" | null;
  schedulingLinkId?: string | null;
  meetWith?: string | string[] | null;
  teammateOverlays?: Array<{
    email: string;
    visible?: boolean;
    color?: AgentTeammateOverlay["color"];
    pinned?: boolean;
  }> | null;
}
