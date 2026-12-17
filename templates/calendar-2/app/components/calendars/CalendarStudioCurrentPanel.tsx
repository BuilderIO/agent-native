import { Skeleton } from "@/components/ui/skeleton";
import type { CalendarEvent } from "@shared/types";
import { lazy, Suspense, type ComponentProps, type ReactNode } from "react";

import type { DetailsPanel as DetailsPanelType } from "@/components/CalendarEventSurfaces";
import type { CalendarEventEditorProps } from "@/components/calendars/LazyCalendarEventEditor";
import { LazyCalendarEventEditor } from "@/components/calendars/LazyCalendarEventEditor";
import { LazyCalendarEventDetailsPanel } from "@/components/calendars/LazyCalendarEventSurfaces";
import { LazyCalendarSchedulingPanelContainer } from "@/components/calendars/LazyCalendarSchedulingPanel";
import { CalendarSearchResults } from "@/components/search/CalendarSearchResults";
import { TabsContent } from "@/components/ui/tabs";

const CalendarHoldPanel = lazy(() =>
  import("@/components/calendars/CalendarHoldPanel").then(
    ({ CalendarHoldPanel }) => ({ default: CalendarHoldPanel }),
  ),
);

export type CurrentSchedulingProps = ComponentProps<
  typeof LazyCalendarSchedulingPanelContainer
>;
export type CurrentSearchProps = ComponentProps<typeof CalendarSearchResults>;
export type CurrentEditorProps = CalendarEventEditorProps;
export type CurrentDetailsProps = ComponentProps<typeof DetailsPanelType>;

type CalendarStudioCurrentPanelProps = {
  scheduling: (() => CurrentSchedulingProps) | null;
  search: (() => CurrentSearchProps) | null;
  createPreview?: ReactNode;
  editor: (() => CurrentEditorProps) | null;
  /** The selected availability hold, which has no event editor or details of its own. */
  hold?: CalendarEvent | null | undefined;
  details: (() => CurrentDetailsProps) | null;
  lookup?: ReactNode;
};

export function CalendarStudioCurrentPanel({
  scheduling,
  search,
  createPreview,
  editor,
  hold,
  details,
  lookup,
}: CalendarStudioCurrentPanelProps) {
  return (
    <TabsContent
      value="current"
      forceMount
      className={`calendar-details${search && !scheduling ? " calendar-details-search" : ""}`}
    >
      {scheduling ? (
        <Suspense fallback={<Skeleton className="m-3 h-24" />}>
          <LazyCalendarSchedulingPanelContainer {...scheduling()} />
        </Suspense>
      ) : search ? (
        <CalendarSearchResults {...search()} />
      ) : editor ? (
        <LazyCalendarEventEditor {...editor()} />
      ) : createPreview ? (
        createPreview
      ) : hold ? (
        <Suspense fallback={<Skeleton className="m-3 h-24" />}>
          <CalendarHoldPanel event={hold} />
        </Suspense>
      ) : lookup ? (
        lookup
      ) : details ? (
        <LazyCalendarEventDetailsPanel {...details()} />
      ) : null}
    </TabsContent>
  );
}
