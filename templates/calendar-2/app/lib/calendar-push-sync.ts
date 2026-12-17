import type { QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";

import type { CalendarSource } from "../../shared/types.js";
import {
  invalidateForegroundActionQueries,
  useActionMutation,
} from "./calendar-action-hooks.js";
import {
  eventReadAffectedByChange,
  eventReadViewOf,
  isCalendarEventRead,
  type SyncEventLike,
} from "./calendar-event-read-invalidation.js";
import { CALENDAR_EVENT_WINDOW_STALE_MS } from "./calendar-event-window.js";

/**
 * Client half of Google push sync (server/google-push-channels.ts).
 *
 * After the first event read, the open calendar asks the server to open push channels for its
 * visible Google calendars. A change notice then arrives as a `calendar-push` sync event on the
 * shared transport (useDbSync) and the visible window re-reads. While every channel is healthy the
 * focus refetch and the periodic fallback relax to 30 minutes; without
 * push (local dev, a failed registration) the timing is exactly what it was before.
 */

/** Fallback interval while push is healthy: a periodic re-read in case a notice is lost. */
export const PUSH_HEALTHY_FALLBACK_MS = 30 * 60 * 1000;
/** Retry a failed or partial registration after this long. */
export const PUSH_RETRY_MS = 60 * 60 * 1000;
/** Never re-check sooner than this, whatever the server asks. */
export const PUSH_UNAVAILABLE_POLL_MS = 60 * 1000;
const PUSH_MIN_RECHECK_MS = 5 * 60 * 1000;
/** Re-check at least this often, so a channel lost server-side is noticed. */
const PUSH_MAX_RECHECK_MS = 6 * 60 * 60 * 1000;

export interface EnsurePushResult {
  state: "unavailable" | "active" | "partial" | "failed";
  healthy: boolean;
  nextCheckAt: number | null;
}

export function calendarEventReadTiming(
  pushHealthy: boolean,
  pushUnavailable = false,
): {
  staleMs: number;
  refetchIntervalMs: number | false;
} {
  if (pushHealthy)
    return {
      staleMs: PUSH_HEALTHY_FALLBACK_MS,
      refetchIntervalMs: PUSH_HEALTHY_FALLBACK_MS,
    };
  return {
    staleMs: CALENDAR_EVENT_WINDOW_STALE_MS,
    refetchIntervalMs: pushUnavailable
      ? PUSH_UNAVAILABLE_POLL_MS
      : PUSH_HEALTHY_FALLBACK_MS,
  };
}

export function calendarPushUnavailable(input: {
  configLoaded: boolean;
  pushConfigured: boolean;
  pushHealthy: boolean;
  registrationFailed: boolean;
}): boolean {
  if (input.pushHealthy || !input.configLoaded) return false;
  return !input.pushConfigured || input.registrationFailed;
}

/** How long until the next ensure call, or null for never (this deploy cannot receive push). */
export function nextPushEnsureDelay(
  result: EnsurePushResult | null,
  now: number,
): number | null {
  if (!result) return PUSH_RETRY_MS;
  if (result.state === "unavailable") return null;
  if (result.state !== "active" || result.nextCheckAt === null)
    return PUSH_RETRY_MS;
  return Math.min(
    PUSH_MAX_RECHECK_MS,
    Math.max(PUSH_MIN_RECHECK_MS, result.nextCheckAt - now),
  );
}

/** The Google calendars whose events the view reads: the ones a push channel should watch. */
export function pushWatchedCalendarIds(
  calendars: readonly Pick<CalendarSource, "id" | "provider" | "visible">[],
): string[] {
  return calendars
    .filter(
      (calendar) =>
        calendar.visible &&
        calendar.provider === "google_calendar" &&
        calendar.id.startsWith("gcal_calendar_"),
    )
    .map((calendar) => calendar.id)
    .sort();
}

/**
 * Re-read the owner's event windows after a change notice. Only windows a mounted view is showing
 * refetch; every other cached window is marked stale and re-reads when it is next shown.
 */
export function refreshCalendarEventReads(
  queryClient: QueryClient,
  sessionEmail: string,
  /** The changes being answered. A window the changes provably cannot reach keeps its rows. */
  changes?: readonly SyncEventLike[],
  options?: { keepInFlight?: boolean },
): Promise<void> {
  return invalidateForegroundActionQueries(
    queryClient,
    {
      predicate: (query) =>
        (isCalendarEventRead(query.queryKey)
          ? !changes ||
            eventReadAffectedByChange(changes, eventReadViewOf(query))
          : query.queryKey[1] === "get-calendar-event" ||
            query.queryKey[1] === "get-event-series") &&
        query.queryKey[3] === sessionEmail,
      refetchType: "active",
    },
    true,
    { cancelRefetch: !changes && !options?.keepInFlight },
  );
}

export function useCalendarPushChannels(input: {
  enabled: boolean;
  calendarIds: readonly string[];
  onHealthChange: (healthy: boolean) => void;
  onRegistrationFailedChange?: (failed: boolean) => void;
}): void {
  const ensure = useActionMutation("ensure-calendar-push-channels", {
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
  });
  const ensureRef = useRef(ensure.mutateAsync);
  ensureRef.current = ensure.mutateAsync;
  const healthRef = useRef(input.onHealthChange);
  healthRef.current = input.onHealthChange;
  const failedRef = useRef(input.onRegistrationFailedChange);
  failedRef.current = input.onRegistrationFailedChange;
  const key = useMemo(() => input.calendarIds.join("\n"), [input.calendarIds]);

  useEffect(() => {
    if (!input.enabled || !key) {
      healthRef.current(false);
      failedRef.current?.(false);
      return;
    }
    const calendarIds = key.split("\n");
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let waitingForVisible = false;
    const run = async () => {
      // Registration is the person's own provider call; a hidden tab waits until it is shown.
      if (typeof document !== "undefined" && document.hidden) {
        waitingForVisible = true;
        return;
      }
      let result: EnsurePushResult | null = null;
      try {
        result = (await ensureRef.current({
          calendarIds,
        })) as EnsurePushResult;
      } catch {
        result = null;
      }
      if (cancelled) return;
      healthRef.current(result?.healthy === true);
      failedRef.current?.(result?.healthy !== true);
      const delay = nextPushEnsureDelay(result, Date.now());
      if (delay !== null) timer = setTimeout(() => void run(), delay);
    };
    const onVisible = () => {
      if (!waitingForVisible || document.hidden) return;
      waitingForVisible = false;
      void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    void run();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [input.enabled, key]);
}
