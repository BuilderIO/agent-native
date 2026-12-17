import { useT } from "@agent-native/core/client/i18n";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/base-ui/collapsible";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import { googleEventColorForId } from "@shared/event-colors";
import type { CalendarEvent } from "@shared/types";
import { IconChevronDown } from "@tabler/icons-react";
import type { CSSProperties, ReactNode } from "react";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { formatCalendarGridEventTime } from "@/components/views/calendar-grid-event-time";
import {
  calendarViewEventHexColor,
  deduplicateCalendarViewEvents,
} from "@/components/views/calendar-view-events";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import { timedEventDisplayEndAt } from "@/lib/calendar-event-schedule";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";

import { Button } from "./forms";

export function RailDisclosure({
  title,
  children,
  action,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <Collapsible className="calendar-rail-disclosure" defaultOpen={defaultOpen}>
      <div className="calendar-rail-disclosure-header">
        <h3>
          <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
            <span>{title}</span>
            <IconChevronDown size={14} aria-hidden="true" />
          </CollapsibleTrigger>
        </h3>
        {action}
      </div>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  );
}

// Use the visible grid data and the same display zone, clock, and selection
// handler as Calendar. This list never fetches a second copy of the day.
export function CalendarDayPlan({
  events,
  day,
  now,
  timeZone,
  hourCycle,
  primaryCalendarId,
  onSelect,
}: {
  events: CalendarEvent[];
  day: string;
  now: Date;
  timeZone: string;
  hourCycle: CalendarHourCycle | undefined;
  primaryCalendarId: string | undefined;
  onSelect: (event: CalendarEvent) => void;
}) {
  const t = useT();
  const today = dateKeyAtTimeZone(now, timeZone);
  const items = deduplicateCalendarViewEvents(
    events.filter((event) => {
      if (
        !event.calendarVisible ||
        event.allDay ||
        event.holdGroupId ||
        event.recurrence?.length ||
        event.status === "cancelled" ||
        isCalendarEventDeclinedByCurrentUser(event)
      )
        return false;
      const start = Date.parse(event.startAt);
      const end = timedEventDisplayEndAt(event);
      return (
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        dateKeyAtTimeZone(start, timeZone) === day &&
        (today !== day || end > now.getTime())
      );
    }),
    primaryCalendarId,
  ).sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const firstItem = items[0];
  if (!firstItem) return null;
  const date = new Intl.DateTimeFormat(calendarPreferredLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(new Date(firstItem.startAt));
  return (
    <section className="calendar-day-plan">
      <h2>
        {today === day ? (
          <>
            {t("calendarStudio.today")}
            <span>{date}</span>
          </>
        ) : (
          date
        )}
      </h2>
      <ol>
        {items.map((event) => {
          const start = new Date(event.startAt);
          const end = new Date(timedEventDisplayEndAt(event));
          const color =
            event.provider === "google_calendar"
              ? googleEventColorForId(event.colorId)
              : undefined;
          const accent =
            color?.background ??
            calendarViewEventHexColor(event) ??
            `hsl(var(--calendar-${event.calendarColor},var(--calendar-blue)))`;
          const title = event.title || t("calendarStudio.untitledEvent");
          return (
            <li key={event.id}>
              <Button
                variant="ghost"
                type="button"
                className="calendar-plan-item"
                data-plan-event-id={event.id}
                style={{ "--event-accent": accent } as CSSProperties}
                data-current={(start <= now && now < end) || undefined}
                onClick={() => onSelect(event)}
              >
                <span className="calendar-plan-title" data-user-content>
                  {title}
                </span>
                <span className="calendar-plan-time">
                  {formatCalendarGridEventTime(
                    start,
                    end,
                    timeZone,
                    hourCycle,
                    !!event.endTimeUnspecified,
                  )}
                </span>
              </Button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
