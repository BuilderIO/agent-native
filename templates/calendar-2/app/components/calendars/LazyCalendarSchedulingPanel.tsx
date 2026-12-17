import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense, type ComponentProps } from "react";

import { preloadableLazy } from "@/components/calendars/preloadable-lazy";
import type { CalendarSchedulingPanel as CalendarSchedulingPanelType } from "@/components/CalendarSchedulingPanel";

import "./LazyCalendarSchedulingPanel.css";

export type CalendarSchedulingPanelProps = ComponentProps<
  typeof CalendarSchedulingPanelType
>;

/**
 * The scheduling panel (and its availability draft pane) is only reachable from
 * the "current" details rail, never the default calendar screen, so the shell
 * loads it on demand. Keeping the panel and its CSS out of the eager `/home`
 * graph removes a large app-side block from the first route chunk. The fallback
 * matches the panel header + list/detail layout instead of leaving the rail
 * blank while the chunk loads.
 */
const {
  Component: CalendarSchedulingPanel,
  preload: preloadCalendarSchedulingPanel,
} = preloadableLazy(() =>
  import("@/components/CalendarSchedulingPanel").then(
    (module) => module.CalendarSchedulingPanel,
  ),
);

const {
  Component: LazyCalendarSchedulingPanelContainer,
  preload: preloadCalendarSchedulingPanelContainer,
} = preloadableLazy(() =>
  import("@/components/CalendarSchedulingPanelContainer").then(
    ({ CalendarSchedulingPanelContainer }) => CalendarSchedulingPanelContainer,
  ),
);

export {
  LazyCalendarSchedulingPanelContainer,
  preloadCalendarSchedulingPanel,
  preloadCalendarSchedulingPanelContainer,
};

/**
 * The panel is two sequential lazy chunks. A cold "Create one-off link" click
 * waited for both to download, so warm them before the create button is used.
 */
export function preloadCalendarSchedulingPanelSurface(): void {
  void preloadCalendarSchedulingPanelContainer().catch(() => undefined);
  void preloadCalendarSchedulingPanel().catch(() => undefined);
}

export function CalendarSchedulingPanelSkeleton() {
  const t = useT();
  return (
    <section
      className="calendar-scheduling calendar-scheduling-skeleton"
      role="status"
      aria-live="polite"
      aria-label={t("calendarStudio.scheduling.loading")}
    >
      <header className="calendar-scheduling-header">
        <div className="calendar-scheduling-heading-row">
          <Skeleton className="calendar-scheduling-skeleton-icon" />
          <Skeleton className="calendar-scheduling-skeleton-title" />
          <Skeleton className="calendar-scheduling-skeleton-create" />
        </div>
      </header>
      <div className="calendar-scheduling-layout" aria-hidden="true">
        <div className="calendar-scheduling-list">
          <Skeleton className="calendar-scheduling-skeleton-row" />
          <Skeleton className="calendar-scheduling-skeleton-row" />
          <Skeleton className="calendar-scheduling-skeleton-row" />
        </div>
        <div className="calendar-scheduling-detail">
          <Skeleton className="calendar-scheduling-skeleton-heading" />
          <Skeleton className="calendar-scheduling-skeleton-line" />
          <Skeleton className="calendar-scheduling-skeleton-line is-short" />
          <Skeleton className="calendar-scheduling-skeleton-block" />
        </div>
      </div>
    </section>
  );
}

export function LazyCalendarSchedulingPanel(
  props: CalendarSchedulingPanelProps,
) {
  return (
    <Suspense fallback={<CalendarSchedulingPanelSkeleton />}>
      <CalendarSchedulingPanel {...props} />
    </Suspense>
  );
}
