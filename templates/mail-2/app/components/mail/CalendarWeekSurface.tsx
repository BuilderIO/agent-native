import {
  readClientAppState,
  setClientAppState,
} from "@agent-native/core/client/application-state";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { FALLBACK_READER_LOCALE } from "@agent-native/toolkit/app/shared/reader-locale";
import {
  IconChevronLeft,
  IconChevronRight,
  IconMenu2,
  IconSettings,
} from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BookingPage } from "../../../shared/booking-pages";
import type { CalendarAvailabilitySlot } from "../../../shared/calendar-find-time";
import { MailHousePart } from "../../house/mail-house";
import { TAB_ID } from "../../lib/tab-id";
import {
  primaryMailTimeZone,
  secondaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import {
  addCalendarDays,
  calendarWeekDates,
  type CalendarWeekStartsOn,
} from "./calendar-week";
import {
  assignTimedEventCascade,
  weekDayMinPx,
  weekGridLayout,
} from "./calendar-week-layout";
import { CalendarMeetWith } from "./CalendarMeetWith";
import { CalendarMiniMonth, CalendarRailSections } from "./CalendarSideRail";
import {
  calendarDateKey,
  calendarDayBounds,
  colorForEvent,
  getJoinLink,
  isAllDayEvent,
  minutesIntoDay,
  overlapsDay,
  shortTimeZone,
  type CalendarSurfaceProps,
  type LocalCalendarEvent,
} from "./CalendarSurface";
import { MailCircularLoader } from "./mail-loading";
import { FOCUS_MEET_WITH_EVENT } from "./mail-workflow-keyboard";
import { MailFooterActions } from "./MailFooterActions";
import { MailFooterTooltip } from "./MailFooterTooltip";
import { useCalendarMeetWithState } from "./use-calendar-meet-with-state";
import { useCalendarSelectionSync } from "./use-calendar-selection-sync";
import { useCalendarVisibility } from "./use-calendar-visibility";
import { useFindTimeAvailability } from "./use-find-time-availability";

export interface CalendarWeekSurfaceProps extends Omit<
  CalendarSurfaceProps,
  "date" | "onDateChange"
> {
  date: string;
  weekStartsOn: CalendarWeekStartsOn;
  selectionScope: string;
  onDateChange: (date: string) => void;
  /** Opens the settings pane from the sidebar footer's gear. */
  onOpenSettings?: (() => void) | undefined;
  bookingPages?: readonly BookingPage[];
  onAddBookingPage?: (() => void) | undefined;
  onEditBookingPage?: ((page: BookingPage) => void) | undefined;
  onCopyBookingPageLink?: ((page: BookingPage) => void) | undefined;
  onDeleteBookingPage?: ((page: BookingPage) => void) | undefined;
}

const HOUR_BLOCK_PX = 44;

type RsvpResponse = "accepted" | "tentative" | "declined";

const RSVP_CHOICES: ReadonlyArray<{ response: RsvpResponse; label: string }> = [
  { response: "accepted", label: "mail.thread.rsvpAnswerYes" },
  { response: "tentative", label: "mail.thread.rsvpAnswerMaybe" },
  { response: "declined", label: "mail.thread.rsvpAnswerNo" },
];

function localDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 12);
}

function scrollCurrentDayIntoView(container: HTMLElement | null) {
  const currentDay = container?.querySelector<HTMLElement>(
    '[data-current-day="true"]',
  );
  if (!container || !currentDay) return;

  const containerRect = container.getBoundingClientRect();
  const currentDayRect = currentDay.getBoundingClientRect();
  const viewportLeft = containerRect.left + container.clientLeft;
  const viewportRight = viewportLeft + container.clientWidth;
  if (currentDayRect.left < viewportLeft) {
    container.scrollLeft -= viewportLeft - currentDayRect.left;
  } else if (currentDayRect.right > viewportRight) {
    container.scrollLeft += currentDayRect.right - viewportRight;
  }
}

function toInputValue(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function eventTime(event: LocalCalendarEvent, formatter: Intl.DateTimeFormat) {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  return `${formatter.format(start)} – ${formatter.format(end)}`;
}

function timeOffset(
  startsAt: string,
  endsAt: string,
  start: Date,
  end: Date,
  timeZone?: string,
) {
  const clippedStart = new Date(
    Math.max(Date.parse(startsAt), start.getTime()),
  ).toISOString();
  const clippedEnd = new Date(
    Math.min(Date.parse(endsAt), end.getTime()),
  ).toISOString();
  const startMinute = minutesIntoDay(clippedStart, start, end, timeZone);
  const endMinute = minutesIntoDay(clippedEnd, start, end, timeZone);
  const top = (startMinute / 60) * HOUR_BLOCK_PX;
  const height = Math.max(
    24,
    ((Math.max(startMinute + 30, endMinute) - startMinute) / 60) *
      HOUR_BLOCK_PX,
  );
  return {
    top,
    height,
  };
}

function eventOffset(
  event: LocalCalendarEvent,
  start: Date,
  end: Date,
  timeZone?: string,
) {
  return timeOffset(event.startsAt, event.endsAt, start, end, timeZone);
}

function slotOverlapsDay(
  slot: CalendarAvailabilitySlot,
  start: Date,
  end: Date,
) {
  const slotStart = Date.parse(slot.start);
  const slotEnd = Date.parse(slot.end);
  return (
    Number.isFinite(slotStart) &&
    Number.isFinite(slotEnd) &&
    slotStart < end.getTime() &&
    slotEnd > start.getTime()
  );
}

function slotLabel(
  slot: CalendarAvailabilitySlot,
  formatDate: ReturnType<typeof useFormatters>["formatDate"],
  timeZone?: string,
) {
  const formatTime = (value: string) =>
    formatDate(new Date(value), {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    });
  return `${formatTime(slot.start)} – ${formatTime(slot.end)}`;
}

function CalendarWeekEvent({
  event,
  date,
  allDay,
  timeFormatter,
  onSelect,
}: {
  event: LocalCalendarEvent;
  date: string;
  allDay: boolean;
  timeFormatter: Intl.DateTimeFormat;
  onSelect: () => void;
}) {
  const t = useT();
  const label = event.title || t("mail.calendar.untitled");
  const eventTimeLabel = allDay
    ? t("mail.calendar.allDay")
    : eventTime(event, timeFormatter);
  const minutes = allDay
    ? Number.POSITIVE_INFINITY
    : (Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000;
  // title and time share one nowrap line, under half an hour the type shrinks.
  // Longer cards wrap the title and clamp to the lines that fit the card, with
  // the time on its own line, so a narrow overlapped card never cuts the title
  // down to one letter while the time stays whole.
  const sub30 = minutes < 30;
  const sameLine = minutes < 60;
  const lines = allDay
    ? 1
    : Math.max(
        Math.round((Math.max(24, (minutes / 60) * HOUR_BLOCK_PX) - 8) / 14),
        1,
      );
  return (
    <button
      type="button"
      data-testid={`calendar-week-event-${event.id}-${date}${event.occurrenceIndex ? `-${event.occurrenceIndex}` : ""}`}
      aria-label={`${label}, ${eventTimeLabel}`}
      onClick={onSelect}
      className={`flex w-full overflow-hidden rounded-[4px] border-0 px-[5px] text-left text-white/90 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        allDay ? "min-h-6" : "h-full"
      } ${
        sameLine
          ? `items-center ${sub30 ? "py-0 text-[9px] leading-[11px]" : "py-[3px] text-[11px] leading-[14px]"}`
          : "items-start py-1 text-[11px] leading-[14px]"
      }`}
      data-declined={event.declined || undefined}
      style={{
        backgroundColor: event.backgroundColor ?? colorForEvent(event.id),
        ...(event.declined ? { opacity: 0.55 } : {}),
      }}
    >
      <div
        data-testid="calendar-week-event-text"
        data-lines={sameLine ? undefined : lines}
        className={`min-w-0 w-full overflow-hidden text-ellipsis ${
          sameLine ? "whitespace-nowrap" : "whitespace-pre-line break-words"
        }`}
        style={
          sameLine
            ? undefined
            : {
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: lines,
              }
        }
      >
        <span className={`font-semibold ${sameLine ? "mr-[3px]" : ""}`}>
          {label}
        </span>
        {!allDay ? (
          <span className={`font-normal ${sameLine ? "" : "block"}`}>
            {eventTimeLabel}
          </span>
        ) : null}
      </div>
    </button>
  );
}

export function CalendarWeekSurface({
  date,
  weekStartsOn,
  selectionScope,
  events,
  onDateChange,
  isLoading,
  error,
  paused = false,
  onRetry,
  connection,
  calendars = [],
  locale = FALLBACK_READER_LOCALE,
  onUpdateEvent,
  onDeleteEvent,
  onRespondToEvent,
  onOpenFolders,
  onOpenSettings,
  bookingPages = [],
  onAddBookingPage,
  onEditBookingPage,
  onCopyBookingPageLink,
  onDeleteBookingPage,
}: CalendarWeekSurfaceProps) {
  const t = useT();
  const { formatDate } = useFormatters();
  const [selectedEvent, setSelectedEvent] = useState<{
    eventId: string;
    occurrenceIndex: number;
    scope: string;
  } | null>(null);
  const updateSelectedEvent = useCallback((next: typeof selectedEvent) => {
    setSelectedEvent(next);
    void readClientAppState<Record<string, unknown>>(`navigation:${TAB_ID}`)
      .then((navigation) => {
        if (
          !navigation ||
          navigation.destination !== "calendar" ||
          navigation.calendarView !== "week"
        ) {
          throw new Error("Current calendar navigation state is unavailable.");
        }
        return setClientAppState(
          `navigation:${TAB_ID}`,
          {
            ...navigation,
            selectedEvent: next
              ? {
                  eventId: next.eventId,
                  occurrenceIndex: next.occurrenceIndex,
                }
              : null,
          },
          { requestSource: TAB_ID },
        );
      })
      .catch((error: unknown) => {
        console.error("Failed to sync selected Mail calendar event.", error);
      });
  }, []);
  const [rsvpPrompt, setRsvpPrompt] = useState<{
    event: LocalCalendarEvent;
    response: RsvpResponse;
  } | null>(null);
  const [rsvpScope, setRsvpScope] = useState<"this" | "all">("this");
  useCalendarSelectionSync(selectedEvent);
  const meetWith = useCalendarMeetWithState();
  const requestMeetWithFocus = meetWith.requestInputFocus;
  useEffect(() => {
    // The palette closes before this runs; focus after it has released the page.
    const onFocus = () => window.setTimeout(requestMeetWithFocus, 0);
    window.addEventListener(FOCUS_MEET_WITH_EVENT, onFocus);
    return () => window.removeEventListener(FOCUS_MEET_WITH_EVENT, onFocus);
  }, [requestMeetWithFocus]);
  const mailSettings = useMailSettings();
  const { showWeekends, showDeclinedEvents } = mailSettings;
  const primaryTimeZone = primaryMailTimeZone(mailSettings);
  const secondaryTimeZone = secondaryMailTimeZone(mailSettings);
  const eventTimeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        timeZone: primaryTimeZone,
      }),
    [locale, primaryTimeZone],
  );
  const weekDays = useMemo(
    () => calendarWeekDates(date, weekStartsOn),
    [date, weekStartsOn],
  );
  const days = useMemo(
    () =>
      showWeekends
        ? weekDays
        : weekDays.filter((day) => {
            const weekday = localDate(day).getDay();
            return weekday !== 0 && weekday !== 6;
          }),
    [weekDays, showWeekends],
  );
  const columnCount = days.length;
  const weekStart = weekDays[0] ?? date;
  const weekEnd = weekDays[6] ?? date;
  const startDate = localDate(weekStart);
  const endDate = localDate(weekEnd);
  const findTimeActive = meetWith.findTimeDuration !== null;
  const weekGridScrollRef = useRef<HTMLDivElement>(null);
  const findTimeWindow = useMemo(
    () => ({
      timeMin: calendarDayBounds(
        weekStart,
        primaryTimeZone,
      ).start.toISOString(),
      timeMax: calendarDayBounds(weekEnd, primaryTimeZone).end.toISOString(),
    }),
    [weekStart, weekEnd, primaryTimeZone],
  );
  const availability = useFindTimeAvailability({
    attendees: meetWith.attendees,
    meetingDuration: meetWith.findTimeDuration,
    timeMin: findTimeWindow.timeMin,
    timeMax: findTimeWindow.timeMax,
    enabled: findTimeActive,
    queryKeyScope: [selectionScope],
  });
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  useEffect(() => {
    if (!findTimeActive) setSelectedSlot(null);
  }, [findTimeActive]);
  const dateLabel = `${formatDate(startDate, { month: "short", day: "numeric" })} – ${formatDate(endDate, { month: "short", day: "numeric", year: "numeric" })}`;
  const todayKey = calendarDateKey(new Date(), primaryTimeZone);
  const timeLabels = useMemo(
    () =>
      Array.from({ length: 24 }, (_, hour) =>
        formatDate(new Date(Date.UTC(2026, 0, 1, hour)), {
          hour: "numeric",
          timeZone: "UTC",
        }),
      ),
    [formatDate],
  );
  const { hiddenCalendarIds, toggleCalendarVisibility } =
    useCalendarVisibility();
  const visibleEvents = useMemo(
    () =>
      events.filter((e) => {
        if (!showDeclinedEvents && e.declined) return false;
        if (e.calendarId && hiddenCalendarIds.has(e.calendarId)) return false;
        return true;
      }),
    [events, showDeclinedEvents, hiddenCalendarIds],
  );
  const timezoneLabel = useMemo(
    () => shortTimeZone(locale, primaryTimeZone, startDate),
    [locale, primaryTimeZone, startDate],
  );
  const secondaryTimezoneLabel = useMemo(
    () =>
      secondaryTimeZone
        ? shortTimeZone(locale, secondaryTimeZone, startDate)
        : "",
    [locale, secondaryTimeZone, startDate],
  );
  const dayLayouts = useMemo(
    () =>
      days.map((day) => {
        const bounds = calendarDayBounds(day, primaryTimeZone);
        const timedEvents = visibleEvents
          .filter(
            (event) =>
              !isAllDayEvent(event) &&
              overlapsDay(event, bounds.start, bounds.end),
          )
          .sort(
            (left, right) =>
              Date.parse(left.startsAt) - Date.parse(right.startsAt),
          );
        const offsets = timedEvents.map((event) =>
          eventOffset(event, bounds.start, bounds.end, primaryTimeZone),
        );
        const cascade = assignTimedEventCascade(
          offsets.map(({ top, height }) => ({
            start: (top / HOUR_BLOCK_PX) * 60,
            end: ((top + height) / HOUR_BLOCK_PX) * 60,
          })),
        );
        return { day, bounds, timedEvents, offsets, cascade };
      }),
    [days, visibleEvents, primaryTimeZone],
  );
  const { minWidth: gridMinWidth, ...gridColumns } = weekGridLayout(
    columnCount,
    dayLayouts.map(({ cascade }) => weekDayMinPx(cascade)),
  );
  const hasEvents = useMemo(
    () =>
      days.some((day) => {
        const bounds = calendarDayBounds(day, primaryTimeZone);
        return visibleEvents.some((event) =>
          overlapsDay(event, bounds.start, bounds.end),
        );
      }),
    [days, visibleEvents, primaryTimeZone],
  );
  useEffect(() => {
    if (date === todayKey) scrollCurrentDayIntoView(weekGridScrollRef.current);
  }, [connection?.status, date, days, hasEvents, isLoading, todayKey]);
  const allDayBars = useMemo(() => {
    const spans = visibleEvents
      .filter(isAllDayEvent)
      .map((event) => {
        const indexes = days.flatMap((day, index) => {
          const bounds = calendarDayBounds(day, primaryTimeZone);
          return overlapsDay(event, bounds.start, bounds.end) ? [index] : [];
        });
        const startIndex = indexes[0];
        const endIndex = indexes[indexes.length - 1];
        return startIndex === undefined || endIndex === undefined
          ? null
          : { event, startIndex, endIndex };
      })
      .filter((span) => span !== null)
      .sort(
        (left, right) =>
          left.startIndex - right.startIndex ||
          right.endIndex - left.endIndex ||
          Date.parse(left.event.startsAt) - Date.parse(right.event.startsAt),
      );
    const rowEnds: number[] = [];
    return spans.map((span) => {
      let row = rowEnds.findIndex((end) => end < span.startIndex);
      if (row === -1) row = rowEnds.length;
      rowEnds[row] = span.endIndex;
      return { ...span, row };
    });
  }, [visibleEvents, days, primaryTimeZone]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const currentSelectedEvent =
    selectedEvent?.scope === selectionScope
      ? (visibleEvents.find(
          (event) =>
            event.id === selectedEvent.eventId &&
            (event.occurrenceIndex ?? 0) === selectedEvent.occurrenceIndex,
        ) ?? null)
      : null;
  useEffect(() => {
    if (selectedEvent && !currentSelectedEvent) updateSelectedEvent(null);
  }, [currentSelectedEvent, selectedEvent, updateSelectedEvent]);
  const detailsJoinLink = currentSelectedEvent
    ? getJoinLink(
        currentSelectedEvent.meetingUrl ?? currentSelectedEvent.location,
      )
    : null;
  const [editDraft, setEditDraft] = useState<{
    title: string;
    startsAt: string;
    endsAt: string;
  } | null>(null);
  useEffect(() => {
    setEditDraft(null);
  }, [selectedEvent?.eventId, selectedEvent?.occurrenceIndex]);
  const canEdit = Boolean(
    currentSelectedEvent?.canModify && onUpdateEvent && onDeleteEvent,
  );
  const draftValid =
    editDraft !== null &&
    editDraft.title.trim() !== "" &&
    (currentSelectedEvent && isAllDayEvent(currentSelectedEvent)
      ? true
      : Date.parse(editDraft.endsAt) > Date.parse(editDraft.startsAt));
  const closeDetails = () => {
    updateSelectedEvent(null);
    setEditDraft(null);
  };
  const changeDate = (next: string) => {
    updateSelectedEvent(null);
    onDateChange(next);
  };

  const surface = (
    <section
      aria-label={`${t("mail.calendar.calendar")} ${t("mail.calendar.week")}`}
      className="mail-calendar-panel flex min-h-0 min-w-0 flex-1 bg-background"
      data-testid="calendar-week-surface"
      data-calendar-navigation-scope="week"
      tabIndex={-1}
      onPointerDown={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest(
            'a, button, input, select, textarea, [contenteditable="true"], [role="button"], [tabindex]:not([tabindex="-1"])',
          )
        )
          return;
        event.currentTarget.focus({ preventScroll: true });
      }}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header
          data-calendar-week-heading
          className="flex min-h-[80px] shrink-0 items-center justify-between gap-4 px-[30px] pb-5 pt-7 max-md:px-3"
        >
          <div className="flex min-w-0 items-center gap-2">
            {onOpenFolders ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("mail.navigation.switchFolders")}
                title={t("mail.navigation.switchFolders")}
                onClick={onOpenFolders}
                data-calendar-nav-button
                className="size-11 shrink-0 rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:hidden"
              >
                <IconMenu2 aria-hidden="true" className="size-4" />
              </Button>
            ) : null}
            <h1 className="mail-calendar-title whitespace-normal font-serif text-[17px] font-normal leading-6 text-foreground/85">
              {dateLabel}
            </h1>
          </div>
          <nav
            aria-label={t("mail.calendar.viewLabel")}
            className="flex shrink-0 items-center text-foreground/85"
          >
            <Button
              type="button"
              variant="ghost"
              aria-label={t("mail.calendar.previousWeek")}
              title={t("mail.calendar.previousWeek")}
              onClick={() => changeDate(addCalendarDays(date, -7))}
              className="size-7 rounded-sm p-0 focus-visible:ring-1 focus-visible:ring-ring"
            >
              <IconChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                changeDate(todayKey);
                scrollCurrentDayIntoView(weekGridScrollRef.current);
              }}
              className="h-7 rounded-sm px-2 text-[12px] focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.calendar.today")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-label={t("mail.calendar.nextWeek")}
              title={t("mail.calendar.nextWeek")}
              onClick={() => changeDate(addCalendarDays(date, 7))}
              className="size-7 rounded-sm p-0 focus-visible:ring-1 focus-visible:ring-ring"
            >
              <IconChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </nav>
        </header>

        {error && !paused && !hasEvents ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="text-[12px] text-muted-foreground">
              {t("mail.calendar.loadError")}
            </p>
            {onRetry ? (
              <Button type="button" variant="ghost" onClick={onRetry}>
                {t("mail.calendar.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : connection &&
          connection.status !== "connected" &&
          !paused &&
          !hasEvents ? (
          <div
            data-testid="calendar-week-connect-state"
            className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center"
          >
            <p className="max-w-[300px] text-[13px] leading-5 text-muted-foreground">
              {connection.status === "partial_grant"
                ? t("mail.calendar.partialGrantPrompt")
                : connection.status === "needs_reauth"
                  ? t("mail.calendar.reconnectPrompt")
                  : t("mail.calendar.connectPrompt")}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={connection.onConnect}
            >
              {connection.status === "not_connected"
                ? t("mail.calendar.connect")
                : t("mail.calendar.reconnect")}
            </Button>
          </div>
        ) : isLoading ? (
          <div
            className="flex min-h-0 flex-1 items-center justify-center"
            role="status"
          >
            <MailCircularLoader size="medium" />
          </div>
        ) : (
          <div
            className="min-h-0 flex-1 overflow-auto px-3 pb-4"
            data-testid="calendar-week-grid-scroll"
            ref={weekGridScrollRef}
          >
            {paused ? (
              <div
                role="status"
                data-calendar-paused
                className="flex flex-col gap-0.5 px-3 pb-2 text-[12px]"
              >
                <span className="text-foreground">
                  {t("mail.calendar.providerPausedTitle")}
                </span>
                <span className="text-muted-foreground">
                  {t("mail.calendar.providerPausedBody")}
                </span>
              </div>
            ) : error ? (
              <div
                role="status"
                className="flex items-center gap-2 px-3 pb-2 text-[12px] text-muted-foreground"
              >
                <span>{t("mail.calendar.loadError")}</span>
                {onRetry ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-6 px-2 text-[12px]"
                    onClick={onRetry}
                  >
                    {t("mail.calendar.tryAgain")}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {connection && connection.status !== "connected" ? (
              <div
                role="status"
                data-testid="calendar-week-connect-banner"
                className="flex items-center justify-between gap-3 px-3 pb-2 text-[12px] text-muted-foreground"
              >
                <span>{t("mail.calendar.googleNotConnected")}</span>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-6 px-2 text-[12px]"
                  onClick={connection.onConnect}
                >
                  {connection.status === "not_connected"
                    ? t("mail.calendar.connect")
                    : t("mail.calendar.reconnect")}
                </Button>
              </div>
            ) : null}
            {connection?.failedAccounts?.length ? (
              <div
                role="status"
                className="px-3 pb-2 text-[12px] text-muted-foreground"
              >
                {t("mail.calendar.partialLoad", {
                  accounts: connection.failedAccounts.join(", "),
                })}
              </div>
            ) : null}
            {findTimeActive ? (
              <div
                role="status"
                data-testid="calendar-find-time-status"
                className="flex flex-wrap items-center gap-2 px-3 pb-2 text-[12px] text-muted-foreground"
              >
                {availability.isLoading ? (
                  <span>{t("mail.calendar.findTimeLoading")}</span>
                ) : availability.isError ||
                  availability.status === "unavailable" ? (
                  <>
                    <span>{t("mail.calendar.loadError")}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-6 px-2 text-[12px]"
                      onClick={availability.refetch}
                    >
                      {t("mail.calendar.tryAgain")}
                    </Button>
                  </>
                ) : availability.status === "not_connected" ||
                  availability.status === "needs_reauth" ||
                  availability.status === "partial_grant" ? (
                  <>
                    <span>{t("mail.calendar.connectPrompt")}</span>
                    {connection ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-6 px-2 text-[12px]"
                        onClick={connection.onConnect}
                      >
                        {availability.status === "not_connected"
                          ? t("mail.calendar.connect")
                          : t("mail.calendar.reconnect")}
                      </Button>
                    ) : null}
                  </>
                ) : availability.slots.length === 0 ? (
                  <span>{t("mail.calendar.findTimeNoAvailability")}</span>
                ) : null}
                {availability.unavailableAttendees.length > 0 ? (
                  <span>
                    {t("mail.calendar.partialLoad", {
                      accounts: availability.unavailableAttendees.join(", "),
                    })}
                  </span>
                ) : null}
              </div>
            ) : null}
            <div style={{ minWidth: gridMinWidth }}>
              <div
                className="grid border-b border-border/70"
                style={gridColumns}
              >
                <div
                  className="SYWCalendar-timezones flex items-end justify-end pb-2 pr-[6px] pl-2"
                  data-testid="calendar-week-timezone"
                >
                  {secondaryTimezoneLabel ? (
                    <span className="SYWCalendar-timezone-text mr-2 text-right text-[11px] leading-none text-muted-foreground">
                      {secondaryTimezoneLabel}
                    </span>
                  ) : null}
                  {onOpenSettings ? (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="SYWCalendar-timezone-text text-right text-[11px] leading-none text-muted-foreground hover:text-foreground outline-none focus-visible:underline"
                    >
                      {timezoneLabel}
                    </button>
                  ) : (
                    <span className="SYWCalendar-timezone-text text-right text-[11px] leading-none text-muted-foreground">
                      {timezoneLabel}
                    </span>
                  )}
                </div>
                {days.map((day) => {
                  const parsed = localDate(day);
                  const isCurrentDay = day === todayKey;
                  const isFocusedDay = day === date;
                  return (
                    <div
                      key={day}
                      data-current-day={isCurrentDay || undefined}
                      data-focused-day={isFocusedDay || undefined}
                      className={`flex h-[54px] flex-col justify-center border-l border-border/60 px-2 ${isCurrentDay ? "bg-accent/45" : isFocusedDay ? "bg-primary/5 ring-1 ring-inset ring-primary/20" : ""}`}
                    >
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {formatDate(parsed, { weekday: "short" })}
                      </span>
                      <span
                        className={`text-[13px] ${isCurrentDay ? "font-semibold text-primary" : "text-foreground"}`}
                      >
                        {formatDate(parsed, { month: "short", day: "numeric" })}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div
                className="grid border-b border-border/60"
                style={gridColumns}
              >
                <div className="flex min-h-8 items-center justify-end pr-2 text-[10px] text-muted-foreground">
                  {t("mail.calendar.allDay")}
                </div>
                <div
                  className="relative"
                  style={{ gridColumn: `span ${columnCount}` }}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 grid"
                    style={{
                      gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                    }}
                  >
                    {days.map((day) => (
                      <div key={day} className="border-l border-border/60" />
                    ))}
                  </div>
                  <div
                    className="relative grid min-h-8 content-start gap-y-1 p-1"
                    style={{
                      gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                    }}
                  >
                    {allDayBars.map(({ event, startIndex, endIndex, row }) => (
                      <div
                        key={`${event.id}-${event.occurrenceIndex ?? 0}`}
                        data-testid={`calendar-week-allday-bar-${event.id}`}
                        data-span-start={startIndex}
                        data-span-end={endIndex}
                        className="min-w-0"
                        style={{
                          gridColumn: `${startIndex + 1} / ${endIndex + 2}`,
                          gridRow: row + 1,
                        }}
                      >
                        <CalendarWeekEvent
                          event={event}
                          date={days[startIndex] ?? date}
                          allDay
                          timeFormatter={eventTimeFormatter}
                          onSelect={() =>
                            updateSelectedEvent({
                              eventId: event.id,
                              occurrenceIndex: event.occurrenceIndex ?? 0,
                              scope: selectionScope,
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid" style={gridColumns}>
                <div
                  className="relative"
                  style={{ height: HOUR_BLOCK_PX * 24 }}
                  aria-hidden="true"
                >
                  {timeLabels.map((label, hour) => (
                    <span
                      key={hour}
                      data-testid={`calendar-week-hour-label-${hour}`}
                      className="absolute right-2 -translate-y-1/2 text-[10px] leading-none text-muted-foreground"
                      style={{ top: hour * HOUR_BLOCK_PX }}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                {dayLayouts.map(
                  ({ day, bounds, timedEvents, offsets, cascade }) => {
                    return (
                      <div
                        key={day}
                        data-testid={`calendar-week-time-column-${day}`}
                        className="relative border-l border-border/60 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_43px,hsl(var(--border)/0.6)_43px,hsl(var(--border)/0.6)_44px)]"
                        style={{ height: HOUR_BLOCK_PX * 24 }}
                      >
                        {day === todayKey ? (
                          <div
                            aria-hidden="true"
                            data-testid="calendar-week-now-line"
                            className="pointer-events-none absolute inset-x-0 z-[3] h-[2px] bg-destructive/70"
                            style={{
                              top:
                                (minutesIntoDay(
                                  now.toISOString(),
                                  bounds.start,
                                  bounds.end,
                                  primaryTimeZone,
                                ) /
                                  60) *
                                  HOUR_BLOCK_PX -
                                1,
                            }}
                          />
                        ) : null}
                        {timedEvents.map((event, index) => {
                          const offset = offsets[index];
                          const placed = cascade[index];
                          if (!offset || !placed) return null;
                          return (
                            <div
                              key={`${day}-${event.id}-${event.occurrenceIndex ?? 0}`}
                              data-testid={`calendar-week-event-placement-${event.id}-${day}${event.occurrenceIndex ? `-${event.occurrenceIndex}` : ""}`}
                              data-cascade-level={placed.level}
                              className="absolute z-[1] overflow-hidden"
                              style={{
                                top: offset.top,
                                height: offset.height,
                                left: `calc(${placed.xOffset}% + 1px)`,
                                width: `calc(${placed.width}% - 2px)`,
                                zIndex: 1 + placed.level,
                              }}
                            >
                              <CalendarWeekEvent
                                event={event}
                                date={day}
                                allDay={false}
                                timeFormatter={eventTimeFormatter}
                                onSelect={() =>
                                  updateSelectedEvent({
                                    eventId: event.id,
                                    occurrenceIndex: event.occurrenceIndex ?? 0,
                                    scope: selectionScope,
                                  })
                                }
                              />
                            </div>
                          );
                        })}
                        {findTimeActive
                          ? availability.slots
                              .filter((slot) =>
                                slotOverlapsDay(slot, bounds.start, bounds.end),
                              )
                              .map((slot) => {
                                const offset = timeOffset(
                                  slot.start,
                                  slot.end,
                                  bounds.start,
                                  bounds.end,
                                  primaryTimeZone,
                                );
                                const selected = selectedSlot === slot.start;
                                return (
                                  <button
                                    key={slot.start}
                                    type="button"
                                    data-testid={`calendar-week-find-time-slot-${slot.start}`}
                                    data-selected={selected || undefined}
                                    aria-pressed={selected}
                                    aria-label={slotLabel(
                                      slot,
                                      formatDate,
                                      primaryTimeZone,
                                    )}
                                    onClick={() => setSelectedSlot(slot.start)}
                                    className={`findTimeMeetWith absolute left-0.5 right-0.5 z-[2] overflow-hidden rounded-[4px] px-1 py-0.5 text-left text-[10px] leading-[13px] text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                      selected
                                        ? "border border-primary bg-primary/20"
                                        : "border border-dashed border-primary/50 bg-primary/10"
                                    }`}
                                    style={{
                                      top: offset.top,
                                      height: offset.height,
                                    }}
                                  >
                                    <span className="w-full truncate">
                                      {slotLabel(
                                        slot,
                                        formatDate,
                                        primaryTimeZone,
                                      )}
                                    </span>
                                  </button>
                                );
                              })
                          : null}
                      </div>
                    );
                  },
                )}
              </div>
              {!hasEvents ? (
                <p className="py-4 text-center text-[12px] text-muted-foreground">
                  {t("mail.calendar.noEvents")}
                </p>
              ) : null}
            </div>
          </div>
        )}
      </div>
      <div
        className="SeeYourWeekPage-sidebar flex w-[240px] shrink-0 flex-col border-l border-border/60 max-md:hidden"
        data-testid="calendar-side-rail"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
          <CalendarMiniMonth
            date={date}
            today={todayKey}
            weekStartsOn={weekStartsOn}
            onSelect={onDateChange}
          />
          <CalendarMeetWith
            embedded
            attendees={meetWith.attendees}
            findTimeDuration={meetWith.findTimeDuration}
            syncError={meetWith.syncError}
            onAttendeesChange={meetWith.setAttendees}
            onFindTimeChange={meetWith.setFindTime}
            focusInputSignal={meetWith.focusInputSignal}
          />
          <CalendarRailSections
            bookingPages={bookingPages}
            onAddBookingPage={onAddBookingPage}
            onEditBookingPage={onEditBookingPage}
            onCopyBookingPageLink={onCopyBookingPageLink}
            onDeleteBookingPage={onDeleteBookingPage}
            calendars={calendars}
            hiddenCalendarIds={hiddenCalendarIds}
            onToggleCalendar={toggleCalendarVisibility}
            onAddCalendarAccount={
              connection && connection.status !== "connected"
                ? connection.onConnect
                : undefined
            }
          />
        </div>
        <div
          data-testid="calendar-sidebar-footer"
          className="flex h-[66px] shrink-0 items-center justify-end border-t border-border/60 px-4"
        >
          <MailFooterActions
            destination="calendar"
            trailing={
              onOpenSettings ? (
                <MailFooterTooltip content={t("mail.footer.settings")}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("mail.footer.settings")}
                    className="size-8"
                    onClick={onOpenSettings}
                  >
                    <IconSettings aria-hidden="true" className="size-4" />
                  </Button>
                </MailFooterTooltip>
              ) : null
            }
          />
        </div>
      </div>

      <Dialog
        open={Boolean(currentSelectedEvent)}
        onOpenChange={(open) => {
          if (!open) closeDetails();
        }}
      >
        <DialogContent className="max-w-md">
          {currentSelectedEvent ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {currentSelectedEvent.title || t("mail.calendar.untitled")}
                </DialogTitle>
                <DialogDescription>
                  {formatDate(new Date(currentSelectedEvent.startsAt), {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {" · "}
                  {isAllDayEvent(currentSelectedEvent)
                    ? t("mail.calendar.allDay")
                    : eventTime(currentSelectedEvent, eventTimeFormatter)}
                </DialogDescription>
              </DialogHeader>
              {currentSelectedEvent.location ? (
                <p className="text-sm text-muted-foreground">
                  {t("mail.calendar.location")}: {currentSelectedEvent.location}
                </p>
              ) : null}
              {detailsJoinLink ? (
                <a
                  className="text-sm text-primary underline underline-offset-4"
                  href={detailsJoinLink.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("mail.calendar.join")}
                </a>
              ) : null}
              {onRespondToEvent &&
              currentSelectedEvent.iCalUid &&
              currentSelectedEvent.myResponse ? (
                <div className="flex gap-2" role="group">
                  {RSVP_CHOICES.map(({ response, label }) => (
                    <Button
                      key={response}
                      type="button"
                      size="sm"
                      variant={
                        currentSelectedEvent.myResponse === response
                          ? "secondary"
                          : "ghost"
                      }
                      aria-pressed={
                        currentSelectedEvent.myResponse === response
                      }
                      data-rsvp-response={response}
                      onClick={() => {
                        const target = currentSelectedEvent;
                        if (!target.recurring) {
                          closeDetails();
                          void onRespondToEvent(target, response, "this");
                          return;
                        }
                        setRsvpScope("this");
                        setRsvpPrompt({ event: target, response });
                      }}
                    >
                      {t(label)}
                    </Button>
                  ))}
                </div>
              ) : null}
              {editDraft && currentSelectedEvent ? (
                <form
                  className="flex flex-col gap-3"
                  data-testid="calendar-event-edit-form"
                  onSubmit={(submitEvent) => {
                    submitEvent.preventDefault();
                    if (!draftValid || !onUpdateEvent) return;
                    const target = currentSelectedEvent;
                    const draft = {
                      title: editDraft.title.trim(),
                      startsAt: target.startsAt,
                      endsAt: target.endsAt,
                      ...(isAllDayEvent(target)
                        ? {}
                        : {
                            startsAt: new Date(
                              editDraft.startsAt,
                            ).toISOString(),
                            endsAt: new Date(editDraft.endsAt).toISOString(),
                          }),
                    };
                    closeDetails();
                    void onUpdateEvent(target, draft);
                  }}
                >
                  <Input
                    aria-label={t("mail.calendar.event")}
                    autoFocus
                    value={editDraft.title}
                    maxLength={250}
                    placeholder={t("mail.calendar.eventTitlePlaceholder")}
                    onChange={(changeEvent) =>
                      setEditDraft({
                        ...editDraft,
                        title: changeEvent.target.value,
                      })
                    }
                  />
                  {isAllDayEvent(currentSelectedEvent) ? null : (
                    <>
                      <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                        {t("mail.calendar.starts")}
                        <Input
                          type="datetime-local"
                          value={editDraft.startsAt}
                          onChange={(changeEvent) =>
                            setEditDraft({
                              ...editDraft,
                              startsAt: changeEvent.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                        {t("mail.calendar.eventEnds")}
                        <Input
                          type="datetime-local"
                          value={editDraft.endsAt}
                          onChange={(changeEvent) =>
                            setEditDraft({
                              ...editDraft,
                              endsAt: changeEvent.target.value,
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setEditDraft(null)}
                    >
                      {t("mail.calendar.cancel")}
                    </Button>
                    <Button type="submit" disabled={!draftValid}>
                      {t("mail.calendar.save")}
                    </Button>
                  </div>
                </form>
              ) : canEdit ? (
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setEditDraft({
                        title: currentSelectedEvent.title,
                        startsAt: toInputValue(currentSelectedEvent.startsAt),
                        endsAt: toInputValue(currentSelectedEvent.endsAt),
                      })
                    }
                  >
                    {t("mail.calendar.editEvent")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      const target = currentSelectedEvent;
                      closeDetails();
                      void onDeleteEvent?.(target);
                    }}
                  >
                    {t("mail.calendar.deleteEvent")}
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rsvpPrompt)}
        onOpenChange={(open) => {
          if (!open) setRsvpPrompt(null);
        }}
      >
        <DialogContent className="max-w-sm" data-testid="rsvp-scope-dialog">
          {rsvpPrompt ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t("mail.calendar.rsvpRecurringTitle", {
                    answer: t(
                      RSVP_CHOICES.find(
                        (choice) => choice.response === rsvpPrompt.response,
                      )!.label,
                    ),
                  })}
                </DialogTitle>
              </DialogHeader>
              <RadioGroup
                value={rsvpScope}
                onValueChange={(value) =>
                  setRsvpScope(value === "all" ? "all" : "this")
                }
              >
                {(["this", "all"] as const).map((scope) => (
                  <label
                    key={scope}
                    className="flex items-center gap-2 text-sm"
                  >
                    <RadioGroupItem value={scope} data-rsvp-scope={scope} />
                    {t(
                      scope === "this"
                        ? "mail.calendar.rsvpThisEvent"
                        : "mail.calendar.rsvpAllEvents",
                    )}
                  </label>
                ))}
              </RadioGroup>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRsvpPrompt(null)}
                >
                  {t("mail.calendar.cancel")}
                </Button>
                <Button
                  type="button"
                  data-testid="rsvp-scope-confirm"
                  onClick={() => {
                    const { event, response } = rsvpPrompt;
                    setRsvpPrompt(null);
                    closeDetails();
                    void onRespondToEvent?.(event, response, rsvpScope);
                  }}
                >
                  {t("mail.calendar.rsvpConfirm")}
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
  return <MailHousePart name="MailInspector">{surface}</MailHousePart>;
}
