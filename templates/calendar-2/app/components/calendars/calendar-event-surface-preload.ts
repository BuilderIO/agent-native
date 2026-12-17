import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import { useEffect } from "react";

/**
 * Warms the on-demand event surfaces (floating panel, its header, the details
 * panel and the editor) so the first click on an event paints at once. Cold,
 * the floating panel rendered nothing until its chunk arrived, the editor
 * chunk was only requested after that, and each lazy reveal was then held by
 * React's fallback throttle. Each lazy wrapper registers its own preload when
 * its module loads, so this module never reaches the heavy surfaces itself.
 */
const preloads = new Set<() => Promise<unknown>>();
export function registerCalendarEventSurfacePreload(
  preload: () => Promise<unknown>,
): void {
  preloads.add(preload);
}

export function preloadCalendarEventSurfaces(): Promise<unknown> {
  return Promise.all([...preloads].map((preload) => preload()));
}

const INTENT_EVENTS = ["pointerover", "pointerdown", "focusin", "keydown"];

export function useCalendarEventSurfacePreload(gridReady: boolean): void {
  useEffect(() => {
    if (!gridReady) return;
    return scheduleAfterPaint(() => {
      preloadCalendarEventSurfaces().catch(() => undefined);
    });
  }, [gridReady]);

  useEffect(() => {
    const onIntent = () => {
      for (const name of INTENT_EVENTS)
        document.removeEventListener(name, onIntent, true);
      preloadCalendarEventSurfaces().catch(() => undefined);
    };
    for (const name of INTENT_EVENTS)
      document.addEventListener(name, onIntent, true);
    return () => {
      for (const name of INTENT_EVENTS)
        document.removeEventListener(name, onIntent, true);
    };
  }, []);
}
