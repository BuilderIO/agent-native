import { useLayoutEffect, useMemo, useState } from "react";

import { calendarEventLaneRect } from "@/components/calendars/useCalendarEventPopoverAnchor";
import { useCalendarPopoverAlignOffset } from "@/lib/calendar-popover-position";
import { CREATE_PLACEHOLDER_EVENT_ID } from "@/lib/create-placeholder-event";

const PLACEHOLDER_CHIP = [".calendar-event", ".calendar-month-event"]
  .map((chip) => `${chip}[data-event-id="${CREATE_PLACEHOLDER_EVENT_ID}"]`)
  .join(", ");

/** Finds the grid chip a new event holds and anchors its popover to it. */
export function useCreatePlaceholderAnchor(active: boolean) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!active) {
      if (anchor) setAnchor(null);
      return;
    }
    if (anchor?.isConnected) return;
    const next = document.querySelector<HTMLElement>(PLACEHOLDER_CHIP);
    if (next !== anchor) setAnchor(next);
  });
  const alignOffset = useCalendarPopoverAlignOffset(
    active && anchor !== null,
    anchor,
    "calendar-event-popover",
  );
  const anchorRef = useMemo(() => {
    // The slot can sit outside the rendered window; fall back to the grid.
    if (!anchor)
      return {
        current: {
          getBoundingClientRect: () => {
            const grid = document
              .querySelector(".calendar-grid-surface, .calendar-month-scroll")
              ?.getBoundingClientRect();
            return new DOMRect(
              (grid?.x ?? 0) + (grid?.width ?? 0) / 2,
              (grid?.y ?? 0) + (grid?.height ?? 0) / 2,
              0,
              0,
            );
          },
        },
      };
    return {
      current: {
        getBoundingClientRect: () => {
          const bounds = calendarEventLaneRect(anchor);
          return new DOMRect(
            bounds.x,
            bounds.y + alignOffset,
            bounds.width,
            bounds.height,
          );
        },
      },
    };
  }, [anchor, alignOffset]);
  return { anchor, anchorRef };
}
