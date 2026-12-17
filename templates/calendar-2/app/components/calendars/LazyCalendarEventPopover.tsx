import { Suspense, type ComponentProps } from "react";

import type { CalendarEventPopoverHeader as CalendarEventPopoverHeaderType } from "@/components/CalendarEventPopoverHeader";
import { registerCalendarEventSurfacePreload } from "@/components/calendars/calendar-event-surface-preload";
import type { CalendarEventPopoverSurface as CalendarEventPopoverSurfaceType } from "@/components/calendars/CalendarEventPopoverSurface";
import { preloadableLazy } from "@/components/calendars/preloadable-lazy";

export type CalendarEventPopoverSurfaceProps = ComponentProps<
  typeof CalendarEventPopoverSurfaceType
>;
export type CalendarEventPopoverHeaderProps = ComponentProps<
  typeof CalendarEventPopoverHeaderType
>;

/**
 * The event popover surface, its header and the popover drag engine are only
 * rendered after the user opens an event (a create/edit popover or a selected
 * event's details card). They are never part of the default calendar screen, so
 * the shell loads them on demand. Keeping them out of the eager `/home` graph
 * removes the whole popover block (surface + header + drag engine) from the
 * first route chunk. Both wrappers render `null` while their chunk loads: a
 * popover is an open-on-interaction overlay, not a first-paint pane, so there
 * is no pane to hold with a skeleton (the initial shell skeleton from round 18
 * already covers the first screen).
 */
const {
  Component: CalendarEventPopoverSurface,
  preload: preloadCalendarEventPopoverSurface,
} = preloadableLazy(() =>
  import("@/components/calendars/CalendarEventPopoverSurface").then(
    (module) => module.CalendarEventPopoverSurface,
  ),
);

const {
  Component: CalendarEventPopoverHeader,
  preload: preloadCalendarEventPopoverHeader,
} = preloadableLazy(() =>
  import("@/components/CalendarEventPopoverHeader").then(
    (module) => module.CalendarEventPopoverHeader,
  ),
);
registerCalendarEventSurfacePreload(preloadCalendarEventPopoverSurface);
registerCalendarEventSurfacePreload(preloadCalendarEventPopoverHeader);

export function LazyCalendarEventPopoverSurface(
  props: CalendarEventPopoverSurfaceProps,
) {
  return (
    <Suspense fallback={null}>
      <CalendarEventPopoverSurface {...props} />
    </Suspense>
  );
}

export function LazyCalendarEventPopoverHeader(
  props: CalendarEventPopoverHeaderProps,
) {
  return (
    <Suspense fallback={null}>
      <CalendarEventPopoverHeader {...props} />
    </Suspense>
  );
}
