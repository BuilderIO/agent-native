import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";

import { CalendarGrid, timeGridContentOffset } from "@/components/CalendarGrid";
import { dateKey } from "@/lib/calendar-dates";
import { attachCalendarPhoneSwipe } from "@/lib/calendar-phone-swipe";
import {
  isCalendarMobilePortraitViewport,
  isCalendarWideTouchPaneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";

type CalendarGridProps = ComponentProps<typeof CalendarGrid>;
type CalendarPhonePage = { date: Date; days: Date[] };
type PhonePaging = {
  pages: readonly [CalendarPhonePage, CalendarPhonePage, CalendarPhonePage];
  events: readonly [CalendarGridProps["events"], CalendarGridProps["events"]];
  onNavigate: (date: Date) => Promise<boolean>;
};

type CalendarStudioGridProps = Omit<
  CalendarGridProps,
  "events" | "loading" | "selectedEventId" | "onMoveEvent"
> & {
  referenceTheme: boolean;
  events: CalendarGridProps["events"];
  loading: boolean;
  selectedEventId: CalendarGridProps["selectedEventId"];
  onMoveEvent: CalendarGridProps["onMoveEvent"];
  phonePaging?: PhonePaging | undefined;
  previewReady?: boolean;
};

export function CalendarStudioGrid({
  events,
  loading,
  selectedEventId,
  onMoveEvent,
  phonePaging,
  referenceTheme,
  previewReady = true,
  ...gridProps
}: CalendarStudioGridProps) {
  const [view, setView] = useState({ mode: gridProps.mode, switched: false });
  if (view.mode !== gridProps.mode)
    setView({ mode: gridProps.mode, switched: true });
  const commonProps = { ...gridProps, viewSwitched: view.switched };
  const mobile = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarMobilePortraitViewport,
    () => false,
  );
  const wideTouchPane = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarWideTouchPaneViewport,
    () => false,
  );
  const singleDayMonthSchedule = referenceTheme && wideTouchPane;
  if (phonePaging) {
    return (
      <CalendarPhoneGrid
        key={commonProps.mode}
        paging={phonePaging}
        previewReady={previewReady}
        grid={{
          ...commonProps,
          events: loading ? [] : events,
          loading,
          selectedEventId: loading ? undefined : selectedEventId,
          onMoveEvent: loading ? undefined : onMoveEvent,
        }}
      />
    );
  }
  return loading ? (
    <CalendarGrid {...commonProps} events={[]} loading />
  ) : (
    <CalendarGrid
      {...commonProps}
      events={events}
      {...(selectedEventId !== undefined ? { selectedEventId } : {})}
      loading={false}
      {...(onMoveEvent ? { onMoveEvent } : {})}
      mobileMonthSchedule={
        mobile && commonProps.mode === "month" ? (
          <CalendarGrid
            {...commonProps}
            mode={singleDayMonthSchedule ? "day" : "week"}
            alignDateToStart
            decorativeDayHeaders
            events={referenceTheme && !singleDayMonthSchedule ? [] : events}
            selectedEventId={selectedEventId}
            loading={false}
            canCreateEvent={false}
            canMoveEvent={() => false}
            onCreateAt={() => {}}
            onCreateAtInTimeZone={undefined}
            onAddTimeZone={undefined}
            renderAddTimeZoneControl={null}
            renderTimeZoneHeader={undefined}
          />
        ) : undefined
      }
    />
  );
}

function CalendarPhoneGrid({
  grid,
  paging,
  previewReady,
}: {
  grid: CalendarGridProps;
  paging: PhonePaging;
  previewReady: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<ReturnType<typeof attachCalendarPhoneSwipe>>(null);
  const pagingRef = useRef(paging);
  const [zoom, setZoom] = useState<{
    density: CalendarGridProps["densityZoomLevel"];
    height: number;
  } | null>(null);
  const [previous, current, next] = paging.pages;
  const keyFor = (page: CalendarPhonePage) =>
    dateKey(page.days[0] ?? page.date);
  const pageKey = keyFor(current);
  const [previewsMounted, setPreviewsMounted] = useState(false);
  useEffect(() => {
    if (!previewReady || previewsMounted) return;
    return scheduleAfterPaint(() => {
      startTransition(() => setPreviewsMounted(true));
    });
  }, [previewReady, previewsMounted]);
  const syncScroll = () => {
    const previews = trackRef.current?.querySelectorAll<HTMLElement>(
      "[data-calendar-swipe-pane][inert] .calendar-grid-scroll",
    );
    if (!previews?.length) return;
    const current = trackRef.current?.querySelector<HTMLElement>(
      '[data-calendar-swipe-pane="current"] .calendar-grid-scroll',
    );
    if (!current) return;
    const timeOffset = current.scrollTop - timeGridContentOffset(current);
    const positions = Array.from(previews, (preview) => ({
      preview,
      scrollTop: timeOffset + timeGridContentOffset(preview),
    }));
    for (const { preview, scrollTop } of positions) {
      preview.scrollTop = scrollTop;
    }
  };
  useLayoutEffect(() => {
    pagingRef.current = paging;
  });
  useLayoutEffect(() => {
    if (previewsMounted) syncScroll();
  }, [pageKey, previewsMounted, zoom]);
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const gesture = attachCalendarPhoneSwipe(
      viewport,
      track,
      () => {
        if (!track.querySelector('[data-calendar-swipe-pane="next"]')) {
          return false;
        }
        syncScroll();
        return true;
      },
      (direction) => {
        const { onNavigate, pages } = pagingRef.current;
        return onNavigate(pages[direction < 0 ? 0 : 2].date);
      },
    );
    gestureRef.current = gesture;
    return () => {
      gestureRef.current = null;
      gesture.destroy();
    };
  }, []);
  useLayoutEffect(() => {
    gestureRef.current?.reset();
  }, [pageKey]);

  const panes = [
    { slot: "current", page: current, events: grid.events },
    { slot: "previous", page: previous, events: paging.events[0] },
    { slot: "next", page: next, events: paging.events[1] },
  ];
  const hourHeight =
    zoom && zoom.density === grid.densityZoomLevel ? zoom.height : null;

  return (
    <div className="calendar-phone-swipe" ref={viewportRef}>
      <div className="calendar-phone-swipe-track" ref={trackRef}>
        {panes.map(({ slot, page, events }) => {
          const active = slot === "current";
          if (!active && !previewsMounted) return null;
          return (
            <div
              key={keyFor(page)}
              data-calendar-swipe-pane={slot}
              inert={!active}
            >
              <CalendarGrid
                {...grid}
                date={page.date}
                events={events}
                selectedEventId={active ? grid.selectedEventId : undefined}
                eventPopoverId={active ? grid.eventPopoverId : undefined}
                restoredGroupSelection={
                  active ? grid.restoredGroupSelection : null
                }
                timeZoneLabelRef={active ? grid.timeZoneLabelRef : undefined}
                phoneSwipe={{
                  days: page.days,
                  preview: !active,
                  hourHeight,
                  onZoom: (height) =>
                    setZoom({ density: grid.densityZoomLevel, height }),
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
