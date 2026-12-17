import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import { useCalendarPopoverAlignOffset } from "@/lib/calendar-popover-position";

type EventPopoverState = { eventId: string; anchor: HTMLElement };

/**
 * The event chip is painted inside its lane so its trailing edge clears the column rule, but the
 * popover anchors to the lane, not the painted chip. Rebuild the lane rect from the same custom
 * properties the grid uses.
 */
export function calendarEventLaneRect(anchor: HTMLElement): DOMRect {
  const bounds = anchor.getBoundingClientRect();
  if (!anchor.classList.contains("calendar-event")) return bounds;
  const style = getComputedStyle(anchor);
  const inset = (property: string) => {
    const value = Number.parseFloat(style.getPropertyValue(property));
    return Number.isFinite(value) ? value : 0;
  };
  const start = inset("--calendar-event-inline-start-inset");
  const end = inset("--calendar-event-inline-end-inset");
  if (start === 0 && end === 0) return bounds;
  return new DOMRect(
    bounds.x - start,
    bounds.y,
    bounds.width + start + end,
    bounds.height,
  );
}

export function useCalendarEventPopoverAnchor({
  eventPopover,
  eventPopoverRef,
  setEventPopover,
  popoverEvent,
  pendingDeleteEventId,
  selectedEventId,
}: {
  eventPopover: EventPopoverState | null;
  eventPopoverRef: RefObject<EventPopoverState | null>;
  setEventPopover: Dispatch<SetStateAction<EventPopoverState | null>>;
  popoverEvent: unknown;
  pendingDeleteEventId: string | null;
  selectedEventId: string | undefined;
}) {
  const eventPopoverAlignOffset = useCalendarPopoverAlignOffset(
    Boolean(eventPopover && popoverEvent),
    eventPopover?.anchor ?? null,
    "calendar-event-popover",
  );
  const [settlePass, setSettlePass] = useState(0);
  const settleFrameRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(settleFrameRef.current), []);
  const eventPopoverAnchorRef = useMemo(() => {
    const anchor = eventPopover?.anchor;
    if (!anchor) return null;
    return {
      current: {
        getBoundingClientRect: () => {
          const bounds = calendarEventLaneRect(anchor);
          return new DOMRect(
            bounds.x,
            bounds.y + eventPopoverAlignOffset,
            bounds.width,
            bounds.height,
          );
        },
      },
    };
  }, [eventPopover?.anchor, eventPopoverAlignOffset, settlePass]);
  useLayoutEffect(() => {
    if (
      pendingDeleteEventId !== null ||
      !eventPopover ||
      eventPopover.anchor.isConnected ||
      eventPopover.eventId !== selectedEventId
    ) {
      return;
    }

    const eventAnchor =
      document.querySelector<HTMLElement>(
        '.calendar-event[data-selected="true"]',
      ) ??
      Array.from(
        document.querySelectorAll<HTMLElement>(
          ".calendar-month-event[data-event-id]",
        ),
      ).find((element) => element.dataset.eventId === eventPopover.eventId);

    if (!eventAnchor) return;
    const restoredPopover = { ...eventPopover, anchor: eventAnchor };
    eventPopoverRef.current = restoredPopover;
    setEventPopover(restoredPopover);
    cancelAnimationFrame(settleFrameRef.current);
    settleFrameRef.current = requestAnimationFrame(() => {
      settleFrameRef.current = requestAnimationFrame(() =>
        setSettlePass((pass) => pass + 1),
      );
    });
  });
  return eventPopoverAnchorRef;
}
