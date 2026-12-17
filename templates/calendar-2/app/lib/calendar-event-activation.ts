import type { CalendarEvent } from "@shared/types";
import type { MouseEvent } from "react";

export function createCalendarEventActivationHandlers(
  event: CalendarEvent,
  callbacks: {
    onOpenPopover: (event: CalendarEvent, anchor: HTMLElement) => void;
    onOpenEditor?: (event: CalendarEvent, anchor: HTMLElement) => void;
  },
) {
  return {
    onClick: (click: MouseEvent<HTMLElement>) => {
      click.stopPropagation();
      if (click.detail > 1) return;
      callbacks.onOpenPopover(event, click.currentTarget);
    },
    onDoubleClick: (click: MouseEvent<HTMLElement>) => {
      click.stopPropagation();
      callbacks.onOpenEditor?.(event, click.currentTarget);
    },
  };
}
