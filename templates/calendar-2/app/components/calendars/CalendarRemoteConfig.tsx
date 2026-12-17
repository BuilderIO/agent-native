import { useT } from "@agent-native/core/client/i18n";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { useActionQuery } from "@/lib/calendar-action-hooks";
import {
  calendarRemoteConfigStore,
  calendarWebUpdateState,
  DEFAULT_CALENDAR_REMOTE_CONFIG,
  parseCalendarRemoteConfig,
  readCalendarWebVersion,
  type CalendarRemoteConfig,
  type CalendarRemoteConfigStore,
  type CalendarWebUpdateState,
} from "@/lib/calendar-remote-config";

export const CALENDAR_WEB_CONFIG_ACTION = "get-calendar-web-config";

/**
 * How often an open tab re-reads the remote config. The window is about
 * discovering a later minimum-version increase or interval change without a
 * reload; react-query also refetches on reconnect and when the tab regains
 * focus.
 */
export const CALENDAR_WEB_CONFIG_POLL_MS = 5 * 60_000;

export type CalendarRemoteConfigLoadState = {
  status: "pending" | "success" | "error";
  loaded: boolean;
  /** The read failure, when the last poll failed and no fresh value landed. */
  error: unknown;
  /** The validated config the shell should use (last loaded, else defaults). */
  config: CalendarRemoteConfig;
};

/**
 * Read the current remote config from the external store and derive the build
 * update state. Read-only: it never fetches.
 */
export function useCalendarRemoteConfig(
  store: CalendarRemoteConfigStore = calendarRemoteConfigStore,
  currentVersion: number = readCalendarWebVersion(),
): CalendarWebUpdateState & { config: CalendarRemoteConfig } {
  const config = useSyncExternalStore(
    store.subscribe,
    store.get,
    () => DEFAULT_CALENDAR_REMOTE_CONFIG,
  );
  const update = useMemo(
    () => calendarWebUpdateState(currentVersion, config),
    [currentVersion, config],
  );
  return { config, ...update };
}

/**
 * Fetch the remote config through the shared action query and keep the store in
 * sync. Polls on `pollIntervalMs`, refetches on reconnect and focus, and
 * retries transient failures; a failed poll leaves the last valid config in
 * place and surfaces `error`, which is distinct from a successfully loaded
 * default.
 */
export function useCalendarRemoteConfigLoader(
  options: {
    store?: CalendarRemoteConfigStore;
    pollIntervalMs?: number;
    enabled?: boolean;
  } = {},
): CalendarRemoteConfigLoadState {
  const {
    store = calendarRemoteConfigStore,
    pollIntervalMs = CALENDAR_WEB_CONFIG_POLL_MS,
    enabled = true,
  } = options;
  const query = useActionQuery<CalendarRemoteConfig>(
    CALENDAR_WEB_CONFIG_ACTION,
    {},
    {
      enabled,
      staleTime: pollIntervalMs,
      refetchInterval: pollIntervalMs,
      refetchOnReconnect: true,
      retry: 3,
    },
  );
  const config = useMemo(
    () => (query.data ? parseCalendarRemoteConfig(query.data) : store.get()),
    [query.data, store],
  );
  useEffect(() => {
    if (query.data) store.set(parseCalendarRemoteConfig(query.data));
  }, [query.data, store]);
  return {
    status: query.status,
    loaded: Boolean(query.data),
    error: query.error ?? null,
    config,
  };
}

/**
 * A display-only update notice. An outdated build shows an assertive alert; a
 * config that marks the update required stays visible until the user reloads.
 * The component is inert while the running build is current.
 */
export function CalendarUpdateRequiredBanner({
  store = calendarRemoteConfigStore,
  currentVersion,
}: {
  store?: CalendarRemoteConfigStore;
  currentVersion?: number;
} = {}) {
  const t = useT();
  const { outdated, forceUpdate } = useCalendarRemoteConfig(
    store,
    currentVersion ?? readCalendarWebVersion(),
  );
  if (!outdated) return null;
  return (
    <div
      aria-live="assertive"
      className={`calendar-update-banner${
        forceUpdate ? " calendar-update-banner-forced" : ""
      }`}
      role="alert"
    >
      <IconAlertTriangle aria-hidden="true" size={16} />
      <p className="calendar-update-banner-text">
        <strong className="calendar-update-banner-title">
          {t(
            forceUpdate
              ? "calendarStudio.updateRequiredTitle"
              : "calendarStudio.updateAvailableTitle",
          )}
        </strong>
        <span>
          {t(
            forceUpdate
              ? "calendarStudio.updateRequiredMessage"
              : "calendarStudio.updateAvailableMessage",
          )}
        </span>
      </p>
      <Button
        // app-req-ignore: loading a newer app build needs a document reload.
        onClick={() => window.location.reload()}
        size="sm"
        type="button"
        variant="outline"
      >
        {t("calendarStudio.updateReload")}
      </Button>
    </div>
  );
}

const INTERACTION_GUARD_EVENTS = [
  "keydown",
  "keypress",
  "keyup",
  "click",
  "dblclick",
  "auxclick",
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "touchstart",
  "touchend",
  "contextmenu",
  "submit",
] as const;

export function CalendarUpdateRequiredScreen({
  store = calendarRemoteConfigStore,
  currentVersion,
}: {
  store?: CalendarRemoteConfigStore;
  currentVersion?: number;
} = {}) {
  const t = useT();
  const { forceUpdate } = useCalendarRemoteConfig(
    store,
    currentVersion ?? readCalendarWebVersion(),
  );
  const surfaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!forceUpdate) return;
    const surface = surfaceRef.current;
    const guard = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && surface?.contains(target)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    for (const type of INTERACTION_GUARD_EVENTS) {
      document.addEventListener(type, guard, true);
    }
    return () => {
      for (const type of INTERACTION_GUARD_EVENTS) {
        document.removeEventListener(type, guard, true);
      }
    };
  }, [forceUpdate]);

  useEffect(() => {
    if (!forceUpdate) return;
    surfaceRef.current?.querySelector("button")?.focus();
  }, [forceUpdate]);

  if (!forceUpdate) return null;
  return (
    <div
      aria-describedby="calendar-update-required-message"
      aria-labelledby="calendar-update-required-title"
      aria-modal="true"
      className="calendar-update-blocker"
      ref={surfaceRef}
      role="alertdialog"
    >
      <div className="calendar-update-blocker-card">
        <IconAlertTriangle aria-hidden="true" size={28} />
        <h1
          className="calendar-update-blocker-title"
          id="calendar-update-required-title"
        >
          {t("calendarStudio.updateRequiredTitle")}
        </h1>
        <p
          className="calendar-update-blocker-message"
          id="calendar-update-required-message"
        >
          {t("calendarStudio.updateRequiredMessage")}
        </p>
        <Button
          // app-req-ignore: loading a newer app build needs a document reload.
          onClick={() => window.location.reload()}
          size="sm"
          type="button"
        >
          {t("calendarStudio.updateReload")}
        </Button>
      </div>
    </div>
  );
}
