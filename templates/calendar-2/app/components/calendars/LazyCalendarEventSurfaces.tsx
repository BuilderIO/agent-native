import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import type { CalendarEvent } from "@shared/types";
import { lazy, Suspense, type ComponentProps } from "react";

import {
  DetailsPanel,
  type EventPopoverHeader as EventPopoverHeaderType,
} from "@/components/CalendarEventSurfaces";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

export type CalendarEventDetailsPanelProps = ComponentProps<
  typeof DetailsPanel
>;
export type CalendarEventPopoverHeaderProps = ComponentProps<
  typeof EventPopoverHeaderType
>;

export function CalendarEventDetailsPanelSkeleton() {
  const t = useT();
  return (
    <div
      className="calendar-details-content calendar-event-details-skeleton"
      role="status"
      aria-live="polite"
      aria-label={t("calendarStudio.preparingEventDetails")}
    >
      <div
        className="calendar-event-details-skeleton-header"
        aria-hidden="true"
      >
        <Skeleton className="calendar-event-details-skeleton-kind" />
        <Skeleton className="calendar-event-details-skeleton-actions" />
      </div>
      <Skeleton
        className="calendar-event-details-skeleton-title"
        aria-hidden="true"
      />
      <Skeleton
        className="calendar-event-details-skeleton-row"
        aria-hidden="true"
      />
      <Skeleton
        className="calendar-event-details-skeleton-row is-short"
        aria-hidden="true"
      />
      <Skeleton
        className="calendar-event-details-skeleton-description"
        aria-hidden="true"
      />
    </div>
  );
}

export function CalendarEventDetailsFallback({
  event,
  hourCycle,
  displayTimeZone,
}: {
  event: CalendarEvent;
  hourCycle?: "h12" | "h23" | "h24" | undefined;
  displayTimeZone?: string | null | undefined;
}) {
  const t = useT();
  const zone = displayTimeZone ?? undefined;
  const time = cachedDateTimeFormat(calendarPreferredLocale(), {
    hour: "numeric",
    minute: "2-digit",
    ...(zone ? { timeZone: zone } : {}),
    ...(hourCycle ? { hourCycle } : {}),
  });
  // A fallback that throws is worse than no time line: an event whose dates are missing or unparseable
  // must still paint its title (a RangeError here would take the whole panel down on the click).
  const startDate = new Date(event.startAt);
  const endDate = new Date(event.endAt);
  const hasTimes =
    !event.allDay &&
    !Number.isNaN(startDate.getTime()) &&
    !Number.isNaN(endDate.getTime());
  const when = hasTimes
    ? `${time.format(startDate)} – ${time.format(endDate)}`
    : "";
  return (
    <div className="calendar-details-content calendar-event-details-fallback">
      <div className="calendar-panel-row calendar-event-details-fallback-title">
        <span className="calendar-panel-row-value">
          {event.title || t("calendarStudio.newEvent")}
        </span>
      </div>
      {when ? (
        <section className="calendar-panel-row calendar-event-when-row">
          <span className="calendar-panel-row-field">
            <span className="calendar-panel-row-value">{when}</span>
          </span>
        </section>
      ) : null}
    </div>
  );
}

export function LazyCalendarEventDetailsPanel(
  props: CalendarEventDetailsPanelProps,
) {
  return <DetailsPanel {...props} />;
}

/**
 * The popover header lives in the same module as the details panel, so it is
 * exposed here as a lazy entry as well. Keeping the re-export lazy means the
 * shell never statically reaches the heavy event surfaces module.
 */
const EventPopoverHeader = lazy(() =>
  import("@/components/CalendarEventSurfaces").then((module) => ({
    default: module.EventPopoverHeader,
  })),
);

export function LazyEventPopoverHeader(props: CalendarEventPopoverHeaderProps) {
  return (
    <Suspense fallback={null}>
      <EventPopoverHeader {...props} />
    </Suspense>
  );
}
