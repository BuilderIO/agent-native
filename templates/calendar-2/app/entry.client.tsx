import {
  appBasePath,
  configureClientRouterBasename,
} from "@agent-native/core/client/api-path";
import { installRouteChunkRecovery } from "@agent-native/core/client/route-chunk-recovery";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

import { preloadCalendarAgentPanel } from "./components/calendars/LazyCalendarAgentPanel";
import { preloadCalendarEventEditorSurface } from "./components/calendars/LazyCalendarEventEditor";
import { preloadCalendarStudioSettingsSurface } from "./components/calendars/LazyCalendarStudioSettingsSurface";
import { preloadCalendarStudio } from "./components/LazyCalendarStudio";
import { preloadCalendarSettings } from "./components/settings/calendar-settings-prefetch";
import { preloadCalendarProfileSettingsEntry } from "./components/settings/LazyCalendarProfileSettingsEntry";
import {
  isCalendarGridEntryPath,
  isCalendarSettingsEntryPath,
} from "./lib/calendar-location-state";
import { isCalendarPhoneWidthViewport } from "./lib/calendar-phone-viewport";
import { scheduleWarmAfterInteraction } from "./lib/defer-surface-warm";

installRouteChunkRecovery();
if (configureClientRouterBasename()) {
  const basePath = appBasePath();
  if (isCalendarGridEntryPath(window.location.pathname, basePath)) {
    const directEventLink =
      window.location.pathname.slice(basePath.length).startsWith("/event/") ||
      new URLSearchParams(window.location.search).has("eventId");
    const warmEventEditor = () => {
      if (!isCalendarPhoneWidthViewport() || directEventLink) {
        void preloadCalendarEventEditorSurface().catch(() => undefined);
      }
    };
    const warmAgentPanel = () => {
      void preloadCalendarAgentPanel().catch(() => undefined);
    };
    const warmSpeculativeSurfaces = () => {
      warmAgentPanel();
      if (!isCalendarPhoneWidthViewport() || directEventLink) {
        void preloadCalendarStudioSettingsSurface().catch(() => undefined);
      }
    };
    if (directEventLink) {
      void preloadCalendarStudio().catch(() => undefined);
      warmEventEditor();
      warmSpeculativeSurfaces();
    } else {
      // The calendar grid is the first screen. Warming the chat, settings and
      // editor graphs at document start makes a cold load fetch them ahead of
      // the grid and delays `main.calendar-main`; start them after it lands.
      void preloadCalendarStudio()
        .then(() => {
          warmEventEditor();
          if (typeof requestIdleCallback === "function") {
            requestIdleCallback(warmAgentPanel, { timeout: 1_000 });
          } else {
            setTimeout(warmAgentPanel, 0);
          }
          const warmOnIntent = () => warmAgentPanel();
          for (const eventName of [
            "pointerdown",
            "keydown",
            "wheel",
            "touchstart",
          ]) {
            document.addEventListener(eventName, warmOnIntent, {
              once: true,
              capture: true,
            });
          }
          scheduleWarmAfterInteraction(warmSpeculativeSurfaces);
        })
        .catch(() => undefined);
    }
  } else if (isCalendarSettingsEntryPath(window.location.pathname, basePath)) {
    // Settings is a third lazy chunk behind the studio and its surface, so a
    // deep link gets its shell in parallel instead of after the dialog opens.
    void preloadCalendarSettings().catch(() => undefined);
    if (
      /\/settings\/(?:calendar-profile|profile)\/?$/.test(
        window.location.pathname,
      )
    ) {
      // The standalone profile dialog renders its own surface without the studio
      // shell, so the studio chunk only competes with the profile chunk the
      // avatar needs on a cold reload.
      void preloadCalendarProfileSettingsEntry().catch(() => undefined);
    } else {
      void preloadCalendarStudio().catch(() => undefined);
    }
  }
}

const logRootError =
  (kind: string) =>
  (error: unknown, info: { componentStack?: string | undefined }) =>
    console.error(`[calendar-2 ${kind}]`, error, info.componentStack);

hydrateRoot(document, <HydratedRouter useTransitions={false} />, {
  onUncaughtError: logRootError("uncaught"),
  onCaughtError: logRootError("caught"),
});
