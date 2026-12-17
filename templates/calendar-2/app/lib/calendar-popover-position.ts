import { useLayoutEffect, useState } from "react";

export function calendarPopoverAlignOffset(
  anchorTop: number,
  anchorHeight: number,
  popoverHeight: number,
  viewportHeight: number,
  padding = 8,
): number {
  const naturalTop = anchorTop + anchorHeight / 2 - popoverHeight / 2;
  const lastTop = Math.max(padding, viewportHeight - padding - popoverHeight);
  const top = Math.min(Math.max(naturalTop, padding), lastTop);
  return top - naturalTop;
}

export function useCalendarPopoverAlignOffset(
  open: boolean,
  anchor: HTMLElement | null,
  popoverId: string,
): number {
  const [alignOffset, setAlignOffset] = useState(0);

  useLayoutEffect(() => {
    if (!open || !anchor) {
      setAlignOffset(0);
      return;
    }

    let observer: ResizeObserver | null = null;
    let observedPopover: HTMLElement | null = null;
    let frame = 0;
    const update = () => {
      frame = 0;
      const popover = document.getElementById(popoverId);
      if (!popover || !anchor.isConnected) return;
      if (popover !== observedPopover) {
        observer?.disconnect();
        observedPopover = popover;
        observer = new ResizeObserver(scheduleUpdate);
        observer.observe(popover);
      }
      const anchorBounds = anchor.getBoundingClientRect();
      setAlignOffset(
        calendarPopoverAlignOffset(
          anchorBounds.top,
          anchorBounds.height,
          popover.offsetHeight,
          window.innerHeight,
        ),
      );
    };
    const scheduleUpdate = () => {
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    scheduleUpdate();
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("scroll", scheduleUpdate, true);

    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate, true);
      observer?.disconnect();
    };
  }, [anchor, open, popoverId]);

  return alignOffset;
}
