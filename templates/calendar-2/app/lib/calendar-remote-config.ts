/**
 * Client-side remote-config plumbing for the Calendar web app.
 *
 * The validated shape and the pure comparison/parse helpers live in
 * `shared/calendar-remote-config.ts` so the server action and the client agree
 * on one contract. This module adds the client-only pieces: the built-in
 * release version and the small external store the shell reads synchronously
 * while the action query owns fetching and polling.
 */

export {
  calendarWebUpdateState,
  CALENDAR_REMOTE_CONFIG_ENV,
  DEFAULT_CALENDAR_REMOTE_CONFIG,
  parseCalendarRemoteConfig,
  readCalendarRemoteConfigFromEnv,
} from "@shared/calendar-remote-config";
export type {
  CalendarMinimumWebVersion,
  CalendarRemoteConfig,
  CalendarRemoteConfigEnv,
  CalendarWebUpdateState,
} from "@shared/calendar-remote-config";

import {
  DEFAULT_CALENDAR_REMOTE_CONFIG,
  type CalendarRemoteConfig,
} from "@shared/calendar-remote-config";

declare const __CALENDAR_WEB_VERSION__: number | undefined;

/**
 * The running build's web version timestamp, injected at build time by
 * `vite.config.ts` from the release environment. The `globalThis` fallback
 * keeps unit tests and non-built hosts working; a host that never sets either
 * reports `0`, so a default config never forces a reload.
 */
export function readCalendarWebVersion(): number {
  if (
    typeof __CALENDAR_WEB_VERSION__ === "number" &&
    Number.isFinite(__CALENDAR_WEB_VERSION__)
  ) {
    return __CALENDAR_WEB_VERSION__;
  }
  const raw = (globalThis as { __CALENDAR_WEB_VERSION__?: unknown })
    .__CALENDAR_WEB_VERSION__;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
}

export interface CalendarRemoteConfigStore {
  get(): CalendarRemoteConfig;
  set(config: CalendarRemoteConfig): void;
  subscribe(listener: () => void): () => void;
}

export function createCalendarRemoteConfigStore(
  initial: CalendarRemoteConfig = DEFAULT_CALENDAR_REMOTE_CONFIG,
): CalendarRemoteConfigStore {
  let config = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => config,
    set: (next) => {
      config = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const calendarRemoteConfigStore = createCalendarRemoteConfigStore();
