import { sonnerToast } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarEvent } from "@shared/types";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  pickSeriesNeighbor,
  seriesBounds,
  seriesSearchRanges,
  type SeriesDirection,
} from "@/components/calendar-series-navigation";

import "./CalendarTimeCombobox.css";

import { Button as HouseAction } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { ButtonBase } from "@/components/ui/button";
import {
  callInteractiveAction,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

interface CalendarSeriesArrowsProps {
  event: CalendarEvent;
  previousLabel: string;
  nextLabel: string;
  failedLabel: string;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function CalendarSeriesArrows({
  event,
  previousLabel,
  nextLabel,
  failedLabel,
  onSelectEvent,
}: CalendarSeriesArrowsProps) {
  const [exhausted, setExhausted] = useState<Record<SeriesDirection, boolean>>({
    previous: false,
    next: false,
  });
  const house = useIsHouseSkin();
  const Arrow = house ? HouseAction : ButtonBase;
  const [busy, setBusy] = useState(false);
  const currentEventId = useRef(event.id);
  currentEventId.current = event.id;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const sessionEmail = useSession().session?.email ?? null;
  const series = useActionQuery(
    "get-event-series",
    { eventId: event.id },
    {
      enabled: sessionEmail !== null,
      queryKeyScope: [sessionEmail],
      staleTime: 30_000,
    },
  );
  const bounds =
    series.data?.recurrence &&
    series.data.startAt &&
    !series.data.exceptionsTruncated
      ? seriesBounds(
          series.data.recurrence,
          series.data.startAt,
          event.startAt,
          event.startTimeZone,
          series.data.exceptions,
        )
      : null;

  useEffect(() => {
    setExhausted({ previous: false, next: false });
    setBusy(false);
  }, [event.id]);

  const go = async (direction: SeriesDirection) => {
    if (busy || (direction === "previous" ? bounds?.first : bounds?.last))
      return;
    const startedFor = event.id;
    const superseded = () =>
      !mountedRef.current || currentEventId.current !== startedFor;
    setBusy(true);
    try {
      let neighbor: CalendarEvent | null = null;
      const isGoogle = event.provider === "google_calendar";
      const ranges = seriesSearchRanges(event, direction);
      for (const range of isGoogle ? ranges.slice(0, 1) : ranges) {
        const payload = await callInteractiveAction<{
          events: CalendarEvent[];
        }>("list-events", range, { method: "GET" });
        if (superseded()) return;
        neighbor = pickSeriesNeighbor(payload.events, event, direction);
        if (neighbor) break;
      }
      if (!neighbor && isGoogle) {
        const payload = await callInteractiveAction<{
          event: CalendarEvent | null;
        }>(
          "get-adjacent-event-instance",
          {
            eventId: event.id,
            direction: direction === "next" ? "after" : "before",
          },
          { method: "GET" },
        );
        neighbor = payload.event;
      }
      if (superseded()) return;
      if (neighbor) onSelectEvent(neighbor);
      else setExhausted((current) => ({ ...current, [direction]: true }));
    } catch {
      if (!superseded()) sonnerToast.error(failedLabel);
    } finally {
      if (!superseded()) setBusy(false);
    }
  };

  const arrow = (direction: SeriesDirection, label: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Arrow
          type="button"
          variant="ghost"
          size={house ? "icon-xs" : "icon-sm"}
          className="calendar-event-editor-series-arrow"
          aria-label={label}
          disabled={
            exhausted[direction] ||
            busy ||
            (direction === "previous" ? bounds?.first : bounds?.last) === true
          }
          onMouseDown={(press) => press.preventDefault()}
          onClick={(click) => {
            click.stopPropagation();
            void go(direction);
          }}
        >
          {direction === "previous" ? (
            <IconChevronLeft size={16} stroke={1.5} aria-hidden="true" />
          ) : (
            <IconChevronRight size={16} stroke={1.5} aria-hidden="true" />
          )}
        </Arrow>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="calendar-event-editor-series-arrows">
      {arrow("previous", previousLabel)}
      {arrow("next", nextLabel)}
    </div>
  );
}
