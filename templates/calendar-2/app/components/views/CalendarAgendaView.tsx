import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent } from "@shared/types";
import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";

import { CalendarDayEventAttention } from "@/components/calendars/CalendarDayEventAttention";
import {
  CalendarEventContextMenu,
  CalendarEventContextMenuProvider,
  type CalendarEventContextMenuProps,
} from "@/components/context-menu/CalendarEventContextMenu";
import { ButtonBase } from "@/components/ui/button";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale, parseDateKey } from "@/lib/calendar-dates";
import { createCalendarEventActivationHandlers } from "@/lib/calendar-event-activation";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";

import { formatAgendaDayHeading } from "./calendar-agenda-date";
import {
  formatAgendaEventDuration,
  formatAgendaEventTime,
  getAgendaEventDuration,
  getAgendaEventSelfResponse,
} from "./calendar-agenda-event-format";
import { compareCalendarAgendaEvents } from "./calendar-agenda-order";
import {
  calendarAgendaEventColorStyle,
  deduplicateCalendarViewEvents,
  type CalendarViewEvent,
} from "./calendar-view-events";

import "./CalendarAgendaView.css";

/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-US";

export interface CalendarAgendaViewProps {
  events: CalendarViewEvent[];
  primaryCalendarId?: string | undefined;
  loading: boolean;
  timeZone: string;
  format24HourTime?: boolean | undefined;
  now?: Date | undefined;
  error?: string | null | undefined;
  retryLabel?: string | undefined;
  onRetry?: (() => void) | undefined;
  loadingMore?: boolean | undefined;
  hasMore?: boolean | undefined;
  loadMoreLabel?: string | undefined;
  loadingMoreLabel?: string | undefined;
  selectedEventId?: string | undefined;
  eventPopoverId?: string | undefined;
  onOpenEventPopover: (event: CalendarEvent, anchor: HTMLElement) => void;
  onOpenEventEditor?:
    | ((event: CalendarEvent, anchor: HTMLElement) => void)
    | undefined;
  onDoubleClickEvent?:
    | ((event: CalendarEvent, anchor: HTMLElement) => void)
    | undefined;
  onToggleSelection?: ((event: CalendarEvent) => void) | undefined;
  onLoadMore?: (() => void) | undefined;
  eventContextMenuProps?:
    | Omit<CalendarEventContextMenuProps, "children" | "event">
    | undefined;
}

const AGENDA_SKELETON_STRENGTHS = [0.5, 0.4, 0.3, 0.2] as const;
const AGENDA_CLOCK_REFRESH_MS = 60_000;

export function CalendarAgendaView({
  events,
  primaryCalendarId,
  loading,
  timeZone,
  format24HourTime = false,
  now: suppliedNow,
  error,
  retryLabel,
  onRetry,
  loadingMore = false,
  hasMore = false,
  loadMoreLabel,
  loadingMoreLabel,
  selectedEventId,
  eventPopoverId,
  onOpenEventPopover,
  onOpenEventEditor: suppliedOpenEventEditor,
  onDoubleClickEvent,
  onToggleSelection,
  onLoadMore,
  eventContextMenuProps,
}: CalendarAgendaViewProps) {
  const onOpenEventEditor = suppliedOpenEventEditor ?? onDoubleClickEvent;
  const locale = calendarPreferredLocale();
  const t = useT();
  const agendaId = useId();
  const [clockNow, setClockNow] = useState(() => new Date());
  const loadMoreInFlightRef = useRef(false);
  const now = suppliedNow ?? clockNow;

  useEffect(() => {
    loadMoreInFlightRef.current = loadingMore;
  }, [loadingMore]);

  useEffect(() => {
    if (suppliedNow) return;

    const nowMs = Date.now();
    const nextMinuteMs =
      Math.floor(nowMs / AGENDA_CLOCK_REFRESH_MS + 1) * AGENDA_CLOCK_REFRESH_MS;
    const nextEventEndMs = events.reduce((nextRefreshMs, event) => {
      if (!event.startAt) return nextRefreshMs;

      const startMs = Date.parse(event.startAt);
      const endMs = event.endTimeUnspecified
        ? startMs + 30 * AGENDA_CLOCK_REFRESH_MS
        : Date.parse(event.endAt);
      return Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > nowMs
        ? Math.min(nextRefreshMs, endMs)
        : nextRefreshMs;
    }, nextMinuteMs);
    const timeout = window.setTimeout(
      () => setClockNow(new Date()),
      Math.max(1, nextEventEndMs - nowMs),
    );

    return () => window.clearTimeout(timeout);
  }, [events, suppliedNow, clockNow]);

  const currentDay = dayKeyInTimeZone(now, timeZone);

  if (loading) {
    return (
      <div className="calendar-agenda-scroll" aria-busy="true">
        <div
          className="calendar-agenda calendar-agenda-loading"
          role="status"
          aria-label={t("calendarStudio.loadingEvents")}
        >
          {AGENDA_SKELETON_STRENGTHS.map((strength, index) => (
            <div
              className="calendar-agenda-event-skeleton"
              key={index}
              style={
                {
                  "--calendar-agenda-skeleton-strength": strength,
                  animationDelay: `${index * 80}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>
    );
  }

  if (error != null) {
    return (
      <div className="calendar-agenda-scroll">
        <div
          className="calendar-agenda-state calendar-agenda-error"
          role="alert"
        >
          <p className="calendar-agenda-error-text">{error}</p>
          {onRetry ? (
            <ButtonBase
              className="calendar-agenda-retry"
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRetry}
            >
              {retryLabel ??
                t("calendarStudio.retry", { defaultValue: "Try again" })}
            </ButtonBase>
          ) : null}
        </div>
      </div>
    );
  }

  const groups = groupUpcomingEvents(
    deduplicateCalendarViewEvents(events, primaryCalendarId),
    now,
    timeZone,
    primaryCalendarId,
  );
  const requestMore = () => {
    if (loadingMore || loadMoreInFlightRef.current) return;
    loadMoreInFlightRef.current = true;
    onLoadMore?.();
    setTimeout(() => {
      loadMoreInFlightRef.current = false;
    }, 0);
  };
  const loadMoreButton =
    hasMore && onLoadMore && loadMoreLabel ? (
      <ButtonBase
        className="calendar-agenda-load-more"
        type="button"
        variant="secondary"
        size="default"
        onClick={requestMore}
        disabled={loadingMore}
      >
        {loadingMore ? loadingMoreLabel || loadMoreLabel : loadMoreLabel}
      </ButtonBase>
    ) : null;

  if (groups.length === 0) {
    return (
      <div className="calendar-agenda-scroll">
        <div className="calendar-agenda">
          <div className="calendar-agenda-state">
            {t("calendarStudio.noUpcoming")}
          </div>
        </div>
      </div>
    );
  }

  return (
    <CalendarEventContextMenuProvider selectedEventId={selectedEventId}>
      <div className="calendar-agenda-scroll">
        <div className="calendar-agenda">
          {groups.map((group) => {
            const today = group.dateKey === currentDay;
            const headingId = `${agendaId}-${group.dateKey}`;
            return (
              <section
                className="calendar-agenda-day"
                key={group.dateKey}
                aria-labelledby={headingId}
                data-today={today}
              >
                <div className="calendar-agenda-day-heading">
                  <h2 id={headingId}>
                    {today
                      ? t("calendarStudio.today")
                      : formatAgendaDayHeading(group.dateKey, locale)}
                  </h2>
                  {today ? (
                    <span
                      className="calendar-agenda-date-number"
                      aria-hidden="true"
                    >
                      {group.dateKey.slice(-2).replace(/^0/, "")}
                    </span>
                  ) : null}
                </div>
                <ul className="calendar-agenda-events">
                  {group.events.map((event) => (
                    <li className="calendar-agenda-event-row" key={event.id}>
                      <AgendaEvent
                        event={event}
                        timeZone={timeZone}
                        format24HourTime={format24HourTime}
                        locale={locale}
                        ended={agendaEventEnded(event, now)}
                        selected={event.id === selectedEventId}
                        popoverOpen={event.id === eventPopoverId}
                        onOpenEventPopover={onOpenEventPopover}
                        onOpenEventEditor={onOpenEventEditor}
                        onToggleSelection={onToggleSelection}
                        eventContextMenuProps={eventContextMenuProps}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {loadMoreButton}
        </div>
      </div>
    </CalendarEventContextMenuProvider>
  );
}

function AgendaEvent({
  event,
  timeZone,
  format24HourTime,
  locale,
  ended,
  selected,
  popoverOpen,
  onOpenEventPopover,
  onOpenEventEditor,
  onToggleSelection,
  eventContextMenuProps,
}: {
  event: CalendarEvent;
  timeZone: string;
  format24HourTime: boolean;
  locale: string;
  ended: boolean;
  selected: boolean;
  popoverOpen: boolean;
  onOpenEventPopover: CalendarAgendaViewProps["onOpenEventPopover"];
  onOpenEventEditor?: CalendarAgendaViewProps["onOpenEventEditor"];
  onToggleSelection?: CalendarAgendaViewProps["onToggleSelection"];
  eventContextMenuProps: CalendarAgendaViewProps["eventContextMenuProps"];
}) {
  const t = useT();
  const activation = createCalendarEventActivationHandlers(event, {
    onOpenPopover: onOpenEventPopover,
    ...(onOpenEventEditor ? { onOpenEditor: onOpenEventEditor } : {}),
  });
  const duration = getAgendaEventDuration(event);
  const colorStyle = calendarAgendaEventColorStyle(event) as CSSProperties;
  const chipStatus = isCalendarEventDeclinedByCurrentUser(event)
    ? "declined"
    : undefined;

  function handleClick(click: MouseEvent<HTMLButtonElement>) {
    if (click.detail > 1) {
      click.stopPropagation();
      return;
    }
    if (onToggleSelection) {
      click.stopPropagation();
      onToggleSelection(event);
      return;
    }
    activation.onClick(click);
  }

  const eventButton = (
    <ButtonBase
      className="calendar-agenda-event"
      type="button"
      variant="ghost"
      size="default"
      style={colorStyle}
      data-color={event.calendarColor}
      data-chip-status={chipStatus}
      data-ended={ended || undefined}
      data-response={getAgendaEventSelfResponse(event)}
      data-selected={selected}
      data-popover-open={popoverOpen}
      onClick={handleClick}
      onDoubleClick={onOpenEventEditor ? activation.onDoubleClick : undefined}
      aria-haspopup={onToggleSelection ? undefined : "dialog"}
      aria-expanded={onToggleSelection ? undefined : popoverOpen}
      aria-controls={onToggleSelection ? undefined : "calendar-event-popover"}
      aria-pressed={onToggleSelection ? selected : undefined}
    >
      <span className="calendar-agenda-event-color" aria-hidden="true" />
      <span className="calendar-agenda-event-copy">
        <span className="calendar-agenda-event-title">
          <CalendarDayEventAttention event={event} />
          {event.title}
        </span>
        <span className="calendar-agenda-event-meta">
          <span>
            {event.allDay
              ? t("calendarStudio.allDay")
              : formatAgendaEventTime(
                  event,
                  timeZone,
                  format24HourTime,
                  locale,
                )}
          </span>
          {duration ? (
            <span className="calendar-agenda-event-duration">
              {formatAgendaEventDuration(duration, locale)}
            </span>
          ) : null}
        </span>
      </span>
    </ButtonBase>
  );

  return eventContextMenuProps ? (
    <CalendarEventContextMenu event={event} {...eventContextMenuProps}>
      {eventButton}
    </CalendarEventContextMenu>
  ) : (
    eventButton
  );
}

function groupUpcomingEvents(
  events: CalendarEvent[],
  now: Date,
  timeZone: string,
  primaryCalendarId?: string | undefined,
) {
  const nowMs = now.getTime();
  const today = dayKeyInTimeZone(now, timeZone);
  const groups = new Map<string, CalendarEvent[]>();
  const uniqueEvents = new Map<
    string,
    { event: CalendarEvent; dateKey: string }
  >();

  for (const event of events) {
    const status: string | undefined = event.status;
    if (
      !event.startAt ||
      status === "cancelled" ||
      status === "cancelling" ||
      event.recurrence?.length
    ) {
      continue;
    }
    const startMs = Date.parse(event.startAt);
    const endMs = event.endTimeUnspecified
      ? startMs + 30 * 60_000
      : Date.parse(event.endAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      continue;
    }
    const eventDate =
      event.allDay && event.startDate && parseDateKey(event.startDate)
        ? event.startDate
        : dayKeyInTimeZone(new Date(startMs), timeZone);
    const endedBeforeToday =
      event.allDay && event.endDate && parseDateKey(event.endDate)
        ? event.endDate <= today
        : dayKeyInTimeZone(new Date(endMs - 1), timeZone) < today;
    if (endedBeforeToday) {
      continue;
    }
    uniqueEvents.set(event.id, { event, dateKey: eventDate });
  }

  const ordered = [...uniqueEvents.values()].sort((left, right) =>
    compareCalendarAgendaEvents(left.event, right.event, {
      primaryCalendarId,
    }),
  );

  for (const item of ordered) {
    const event = item.event;
    const startMs = Date.parse(event.startAt);
    const dateKey = event.allDay
      ? item.dateKey < today
        ? today
        : item.dateKey
      : startMs < nowMs
        ? today
        : item.dateKey;
    const dayEvents = groups.get(dateKey) ?? [];
    dayEvents.push(event);
    groups.set(dateKey, dayEvents);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, dayEvents]) => ({ dateKey, events: dayEvents }));
}

function agendaEventEnded(event: CalendarEvent, now: Date): boolean {
  if (event.allDay) return false;
  const startMs = Date.parse(event.startAt);
  const endMs = event.endTimeUnspecified
    ? startMs + 30 * 60_000
    : Date.parse(event.endAt);
  return Number.isFinite(endMs) && endMs < now.getTime();
}

function dayKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = cachedDateTimeFormat(DAY_KEY_LOCALE, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Could not determine the agenda date.");
  }
  return `${year}-${month}-${day}`;
}
