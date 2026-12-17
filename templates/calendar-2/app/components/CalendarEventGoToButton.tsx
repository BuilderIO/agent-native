import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import type { CalendarEvent } from "@shared/types";
import { IconFocusCentered } from "@tabler/icons-react";
import { useInRouterContext, useLocation, useNavigate } from "react-router";

import { Button } from "@/components/house/forms";
import {
  calendarGoToEventHref,
  eventDateKeyInTimeZone,
  isCalendarEventInVisibleRange,
  visibleDateRangeForLocation,
} from "@/lib/calendar-event-in-view";

function GoToEventActionButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  const label = t("calendarStudio.goToEvent");
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            className="calendar-icon-button calendar-event-editor-header-goto"
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
          >
            <IconFocusCentered size={15} aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function RouterDockedGoToEventButton({
  event,
  timeZone,
  weekStartsOn,
  hiddenWeekdays,
}: {
  event: CalendarEvent;
  timeZone?: string | undefined;
  weekStartsOn?: CalendarWeekStartsOn | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const resolvedTimeZone =
    timeZone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const range = visibleDateRangeForLocation(
    location.pathname,
    location.search,
    weekStartsOn ?? 0,
    undefined,
    hiddenWeekdays ?? [],
  );
  if (!range || isCalendarEventInVisibleRange(event, range, resolvedTimeZone)) {
    return null;
  }
  const targetDateKey = eventDateKeyInTimeZone(event, resolvedTimeZone);
  if (!targetDateKey) return null;
  return (
    <GoToEventActionButton
      onClick={() => {
        void navigate(
          calendarGoToEventHref(
            location.pathname,
            location.search,
            targetDateKey,
          ),
          { state: location.state },
        );
      }}
    />
  );
}

export function EventHeaderGoToButton({
  event,
  onGoToEvent,
  timeZone,
  weekStartsOn,
  hiddenWeekdays,
}: {
  event?: CalendarEvent | null | undefined;
  onGoToEvent?: (() => void) | undefined;
  timeZone?: string | undefined;
  weekStartsOn?: CalendarWeekStartsOn | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
}) {
  const inRouter = useInRouterContext();
  if (onGoToEvent) {
    return <GoToEventActionButton onClick={onGoToEvent} />;
  }
  if (!event || !inRouter) return null;
  return (
    <RouterDockedGoToEventButton
      event={event}
      timeZone={timeZone}
      weekStartsOn={weekStartsOn}
      hiddenWeekdays={hiddenWeekdays}
    />
  );
}
