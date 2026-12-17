import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import { preloadCalendarAgentPanel } from "@/components/calendars/LazyCalendarAgentPanel";
import { preloadCalendarSchedulingPanelSurface } from "@/components/calendars/LazyCalendarSchedulingPanel";
import { CalendarInitialSkeleton } from "@/components/views/CalendarInitialSkeleton";
import { importWithRetry } from "@/lib/import-with-retry";
import {
  loadWithSingleReload,
  releaseStudioChunkReload,
} from "@/lib/single-chunk-reload";

type StudioModule = typeof import("@/components/CalendarStudio");
let studioModule: StudioModule | undefined;
let studioImport: Promise<StudioModule> | undefined;

export function preloadCalendarStudio(): Promise<StudioModule> {
  studioImport ??= import("@/components/CalendarStudio").then(
    (module) => (studioModule = module),
    (error: unknown) => {
      studioImport = undefined;
      throw error;
    },
  );
  return studioImport;
}

const CalendarStudio = lazy(() =>
  loadWithSingleReload(() => importWithRetry(preloadCalendarStudio)).then(
    (module) => {
      studioModule = module;
      calendarStudioLoaded = true;
      return { default: module.CalendarStudio };
    },
  ),
);

let calendarStudioLoaded = false;

export function hasCalendarStudioLoaded(): boolean {
  return calendarStudioLoaded;
}

export function LazyCalendarStudio({
  suppressSettingsSurface = false,
  loading: loadingOverride,
}: {
  suppressSettingsSurface?: boolean;
  loading?: ReactNode;
} = {}) {
  const loading = loadingOverride ?? <CalendarInitialSkeleton />;
  const modsOn = useModsOn();
  const [Studio, setStudio] = useState<
    StudioModule["CalendarStudio"] | typeof CalendarStudio | undefined
  >();
  useEffect(() => {
    const loaded = studioModule?.CalendarStudio;
    if (loaded) {
      calendarStudioLoaded = true;
      releaseStudioChunkReload();
    }
    setStudio(() => loaded ?? CalendarStudio);
  }, []);
  useEffect(() => {
    let cancelled = false;
    let release: (() => void) | undefined;
    const loadSpeculativePanels = () => {
      if (cancelled) return;
      preloadCalendarSchedulingPanelSurface();
      if (modsOn) void preloadCalendarAgentPanel().catch(() => undefined);
    };
    // The scheduling panel is two lazy chunks behind one click in the sidebar;
    // a deep link that opens it needs them immediately.
    if (
      new URLSearchParams(window.location.search).get("panel") === "scheduling"
    ) {
      loadSpeculativePanels();
      return () => {
        cancelled = true;
      };
    }
    // Starting both panel chunks beside the shell chunk made every cold
    // document load (a refresh, a shared event link) fetch them before the
    // grid painted. Wait for the shell chunk, then let the browser go idle.
    void preloadCalendarStudio()
      .then(() => {
        if (cancelled) return;
        release = scheduleAfterPaint(loadSpeculativePanels);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      release?.();
    };
  }, [modsOn]);
  if (!Studio) return loading;
  return (
    <LazyChunkErrorBoundary
      fallback={
        <div className="flex min-h-svh items-center justify-center p-6">
          <LazyChunkRetryFallback />
        </div>
      }
    >
      <Suspense fallback={loading}>
        <Studio suppressSettingsSurface={suppressSettingsSurface} />
      </Suspense>
    </LazyChunkErrorBoundary>
  );
}
