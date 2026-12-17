import { useEffect } from "react";

import { preloadCalendarStudioSettingsSurface } from "@/components/calendars/LazyCalendarStudioSettingsSurface";

export function preloadCalendarSettings(): Promise<void> {
  return Promise.allSettled([
    preloadCalendarStudioSettingsSurface(),
    import("@/components/settings/CalendarSettingsPages").then((module) => {
      module.preloadCalendarSettingsShell();
    }),
  ]).then(() => undefined);
}

export function useCalendarSettingsPrefetch(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const preload = () => {
      void preloadCalendarSettings();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(id);
  }, [enabled]);
}
