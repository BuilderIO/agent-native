import type { CSSProperties } from "react";

import type { CalendarViewEvent } from "@/components/views/calendar-view-events";
import { calendarDayEventPaintStyle } from "@/lib/calendar-day-event-paint";

export function CalendarDayPaintLayers({
  showRibbon,
  additionalCopies = [],
}: {
  showRibbon: boolean;
  additionalCopies?: readonly CalendarViewEvent[];
}) {
  return (
    <div className="calendar-day-event-background" aria-hidden="true">
      {showRibbon ? (
        <div className="calendar-day-event-ribbon">
          <div className="calendar-day-event-ribbon-segment" />
        </div>
      ) : null}
      {additionalCopies.map((copy, index) => {
        const paint = calendarDayEventPaintStyle(copy);
        return (
          <div
            key={`${copy.connectionId ?? ""}:${copy.calendarId}`}
            className="calendar-day-event-copy-ribbon"
            style={
              {
                left: `${(index + 1) * 5}px`,
                "--calendar-day-copy-ribbon-light":
                  paint["--calendar-day-dim-ribbon-light"],
                "--calendar-day-copy-ribbon-dark":
                  paint["--calendar-day-dim-ribbon-dark"],
              } as CSSProperties
            }
          />
        );
      })}
      <div className="calendar-day-event-highlight" />
    </div>
  );
}
