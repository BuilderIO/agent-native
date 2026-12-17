import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { FALLBACK_READER_LOCALE } from "@agent-native/toolkit/app/shared/reader-locale";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconMenu2,
  IconRefresh,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { CalendarListEntry } from "../../../shared/mail-calendar-events";
import { useSurfaceHidden } from "../../hooks/use-surface-hidden";
import { MailHousePart } from "../../house/mail-house";
import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import {
  primaryMailTimeZone,
  secondaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import { formatCalendarHourLabel } from "./calendar-hour-label";
import { assignTimedEventCascade } from "./calendar-week-layout";
import { MailCircularLoader } from "./mail-loading";

export interface LocalCalendarRecurrence {
  interval: number;
  endsOn: string | null;
}

export interface LocalCalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location?: string;
  /** Conferencing URL supplied by the provider, separate from the location text. */
  meetingUrl?: string;
  /** Provider-declared all-day flag; absent for events that infer it from duration. */
  allDay?: boolean;
  /** The viewer declined this event; shown only when declined events are on. */
  declined?: boolean;
  /** The viewer owns this event, so it can be edited or deleted. */
  canModify?: boolean;
  /** Provider event type when not an ordinary event; such events are read-only. */
  eventType?: string;
  /** iCalUID used to answer the invite; present for provider events. */
  iCalUid?: string;
  /** The event is part of a recurring series the provider expands. */
  recurring?: boolean;
  /** The viewer's own answer; present only when the viewer is an attendee. */
  myResponse?: "needsAction" | "accepted" | "tentative" | "declined";
  /** Which account's calendar holds the event. */
  accountEmail?: string;
  calendarId?: string;
  backgroundColor?: string;
  recurrence?: LocalCalendarRecurrence | null;
  /** IANA timezone the series' wall-clock recurrences belong to. */
  timeZone?: string | null;
  /** Wall-clock recurrence origin when it differs from `startsAt`. */
  recurrenceAnchorStartAt?: string | null;
  /**
   * Which occurrence of a recurring event this row is, used to tell expanded
   * occurrences of one stored series apart. Absent or zero for one-off and
   * provider events.
   */
  occurrenceIndex?: number;
}

export interface CalendarConnectionState {
  status: "connected" | "not_connected" | "needs_reauth" | "partial_grant";
  onConnect: () => void;
  /** Connected accounts whose events could not be read for this day. */
  failedAccounts?: readonly string[];
}

export interface CalendarSurfaceProps {
  sidebar?: boolean;
  /** Local calendar date in YYYY-MM-DD form. */
  date: string;
  events: readonly LocalCalendarEvent[];
  onDateChange: (date: string) => void;
  isLoading?: boolean;
  error?: boolean;
  /** The provider is paused: say so, and offer no retry that cannot clear it. */
  paused?: boolean;
  onRetry?: () => void;
  connection?: CalendarConnectionState;
  calendars?: readonly CalendarListEntry[];
  /** The reader's locale for the zone label. */
  locale?: string;
  /** Resolves false when the write failed and was rolled back. */
  onUpdateEvent?: (
    event: LocalCalendarEvent,
    edit: { title: string; startsAt: string; endsAt: string },
  ) => Promise<boolean>;
  onDeleteEvent?: (event: LocalCalendarEvent) => Promise<boolean>;
  onOpenFolders?: (() => void) | undefined;
  /** Answers an event invite; `scope` only matters for recurring events. */
  onRespondToEvent?: (
    event: LocalCalendarEvent,
    response: "accepted" | "tentative" | "declined",
    scope: "this" | "all",
  ) => Promise<boolean>;
}

const HOUR_BLOCK_PX = 44;
function startAtMorning(grid: HTMLDivElement | null) {
  if (grid) grid.scrollTop = HOUR_BLOCK_PX * 6.5;
}
const AXIS_WIDTH_PX = 64;
const GRID_RIGHT_GUTTER_PX = 31;

/** Calendar-chip palette, cycled by stable hash of the event id. */
const EVENT_COLORS = [
  "#76b393",
  "#7a9cc6",
  "#a58bc9",
  "#d19a66",
  "#c97b84",
  "#6bb3b0",
] as const;

const NOW_LINE_COLOR = "#f67b7b";

function parseLocalDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined)
    throw new Error(`Invalid calendar date: ${date}`);
  return new Date(year, month - 1, day, 12);
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function moveDate(value: string, days: number) {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** Day-agenda keyboard transitions: "-" previous day, "=" next day, "t" today. */
export function getCalendarKeyboardTransition(date: string, key: string) {
  if (key === "-") return moveDate(date, -1);
  if (key === "=") return moveDate(date, 1);
  if (key.toLowerCase() === "t") return dateKey(new Date());
  return null;
}

export function colorForEvent(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index++) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return EVENT_COLORS[Math.abs(hash) % EVENT_COLORS.length];
}

const MAX_ZONE_PART_FORMATTER_CACHE = 32;
const zonePartFormatters = new Map<string, Intl.DateTimeFormat>();

function getZonePartFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = zonePartFormatters.get(timeZone);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  if (zonePartFormatters.size >= MAX_ZONE_PART_FORMATTER_CACHE) {
    zonePartFormatters.clear();
  }
  zonePartFormatters.set(timeZone, formatter);
  return formatter;
}

function zoneParts(instant: Date, timeZone: string) {
  const parts = getZonePartFormatter(timeZone).formatToParts(instant);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = zoneParts(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - instant.getTime();
}

function zoneWallClockInstant(date: string, timeZone: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined)
    throw new Error(`Invalid calendar date: ${date}`);
  const wallClockAsUtc = Date.UTC(year, month - 1, day);
  const offset = zoneOffsetMs(new Date(wallClockAsUtc), timeZone);
  return new Date(wallClockAsUtc - offset);
}

export function calendarDayBounds(
  date: string,
  timeZone: string | undefined,
): { start: Date; end: Date } {
  if (timeZone) {
    return {
      start: zoneWallClockInstant(date, timeZone),
      end: zoneWallClockInstant(moveDate(date, 1), timeZone),
    };
  }
  const anchor = parseLocalDate(date);
  const start = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate(),
  );
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
  );
  return { start, end };
}

export function calendarDateKey(date: Date, timeZone: string | undefined) {
  if (!timeZone) return dateKey(date);
  const parts = zoneParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(
    parts.day,
  ).padStart(2, "0")}`;
}

export function minutesIntoDay(
  value: string,
  dayStart: Date,
  dayEnd: Date,
  timeZone?: string,
) {
  const time = new Date(value).getTime();
  if (time <= dayStart.getTime()) return 0;
  // End-exclusive: an event ending at the next local midnight fills the day
  // to exactly 24h. Wall-clock minutes keep DST days aligned with the hour rows.
  if (time >= dayEnd.getTime()) return 24 * 60;
  if (!timeZone) {
    const date = new Date(time);
    return date.getHours() * 60 + date.getMinutes();
  }
  const parts = zoneParts(new Date(time), timeZone);
  return parts.hour * 60 + parts.minute;
}

/** Whether the event overlaps the local day [dayStart, dayEnd). */
export function overlapsDay(
  event: LocalCalendarEvent,
  dayStart: Date,
  dayEnd: Date,
) {
  const start = new Date(event.startsAt).getTime();
  const end = new Date(event.endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  if (end <= start)
    return start >= dayStart.getTime() && start < dayEnd.getTime();
  return start < dayEnd.getTime() && end > dayStart.getTime();
}

export function isAllDayEvent(event: LocalCalendarEvent) {
  if (event.allDay !== undefined) return event.allDay;
  const start = new Date(event.startsAt).getTime();
  const end = new Date(event.endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return end - start >= 23 * 60 * 60 * 1000 || end === start;
}

/** Detect a conferencing URL in a location string and label the provider. */
export function getJoinLink(location: string | undefined) {
  if (!location) return null;
  const match = /https?:\/\/[^\s]+/.exec(location);
  if (!match) return null;
  const url = match[0];
  const host = /^https?:\/\/([^/\s]+)/.exec(url)?.[1]?.toLowerCase() ?? "";
  if (host.includes("meet.google.com")) return { url, provider: "meet" };
  if (host.includes("zoom.us")) return { url, provider: "zoom" };
  if (host.includes("teams.microsoft.com") || host.includes("teams.live.com"))
    return { url, provider: "teams" };
  if (host.includes("webex.com")) return { url, provider: "webex" };
  return { url, provider: "link" };
}

const MAX_SHORT_TZ_FORMATTER_CACHE = 32;
const shortTimeZoneFormatters = new Map<string, Intl.DateTimeFormat>();

function getShortTimeZoneFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  const existing = shortTimeZoneFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZoneName: "short",
    ...(timeZone ? { timeZone } : {}),
  });
  if (shortTimeZoneFormatters.size >= MAX_SHORT_TZ_FORMATTER_CACHE) {
    shortTimeZoneFormatters.clear();
  }
  shortTimeZoneFormatters.set(key, formatter);
  return formatter;
}

export function shortTimeZone(
  locale: string,
  timeZone?: string,
  at: Date = new Date(),
) {
  try {
    const parts = getShortTimeZoneFormatter(locale, timeZone).formatToParts(at);
    return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
}

type DateFormatter = ReturnType<typeof useFormatters>["formatDate"];

function formatChipTime(
  value: string,
  formatDate: DateFormatter,
  timeZone?: string,
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDate(date, {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  })
    .replace(/\s?(AM|PM|am|pm)\.?/u, "")
    .trim();
}

function EventChip({
  event,
  height,
  formatDate,
  timeZone,
  joinLabel,
  untitledLabel,
}: {
  event: LocalCalendarEvent;
  height?: number | undefined;
  formatDate: DateFormatter;
  timeZone?: string | undefined;
  joinLabel: string;
  untitledLabel: string;
}) {
  const pending = height !== undefined && event.myResponse === "needsAction";
  const color =
    height !== undefined && event.backgroundColor
      ? event.backgroundColor
      : colorForEvent(event.id);
  const join = getJoinLink(event.meetingUrl ?? event.location);
  const compact = height !== undefined && height < 40 && !join;
  const time = isAllDayEvent(event)
    ? ""
    : `${formatChipTime(event.startsAt, formatDate, timeZone)} – ${formatChipTime(event.endsAt, formatDate, timeZone)}`;
  return (
    <div
      data-testid={`calendar-event-${event.id}`}
      className={`flex overflow-hidden rounded-[4px] px-[5px] text-[13px] font-bold leading-4 text-[color:var(--mail-calendar-chip-text)] ${height === undefined ? "min-h-[23px] flex-col justify-center py-[4px]" : compact ? "items-center gap-1" : "flex-col py-[4px]"}`}
      style={{
        height: join ? undefined : height,
        ...(pending
          ? { color, boxShadow: `inset 0 0 0 1px ${color}` }
          : { backgroundColor: color }),
      }}
    >
      <div className="truncate">{event.title || untitledLabel}</div>
      {time ? (
        <div className="truncate text-[12px] font-normal">{time}</div>
      ) : null}
      {join ? (
        <a
          href={join.url}
          target="_blank"
          rel="noreferrer"
          className="mt-0.5 inline-flex w-fit items-center rounded-[3px] bg-black/25 px-1.5 py-0.5 text-[11px] font-medium leading-3 text-white/95 hover:bg-black/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/70"
        >
          {joinLabel}
        </a>
      ) : null}
    </div>
  );
}

export function CalendarSurface({
  date,
  events,
  onDateChange,
  isLoading = false,
  sidebar = false,
  error = false,
  paused = false,
  onRetry,
  connection,
  locale = FALLBACK_READER_LOCALE,
  onOpenFolders,
}: CalendarSurfaceProps) {
  const t = useT();
  const { formatDate } = useFormatters();
  const mailSettings = useMailSettings();
  const primaryTimeZone = primaryMailTimeZone(mailSettings);
  const secondaryTimeZone = secondaryMailTimeZone(mailSettings);
  const panelRef = useRef<HTMLElement | null>(null);
  const [now, setNow] = useState(() => new Date());
  const surfaceHidden = useSurfaceHidden();
  const [slowRead, setSlowRead] = useState(false);
  useEffect(() => {
    if (!sidebar || !isLoading) return;
    const timer = window.setTimeout(() => setSlowRead(true), 200);
    return () => {
      window.clearTimeout(timer);
      setSlowRead(false);
    };
  }, [sidebar, isLoading]);

  useEffect(() => {
    if (surfaceHidden) return;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [surfaceHidden]);

  useEffect(() => {
    function handleCalendarShortcut(
      event: KeyboardEvent,
      info: KeyDispatchInfo,
    ) {
      if (
        info.overlayOpen ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }
      const panel = panelRef.current;
      if (
        panel?.ownerDocument.querySelector(
          '[data-calendar-navigation-scope="week"]',
        ) &&
        !(target instanceof Node && panel.contains(target))
      ) {
        return;
      }
      const next = getCalendarKeyboardTransition(date, event.key);
      if (!next || next === date) return;
      event.preventDefault();
      onDateChange(next);
    }
    return registerKeyHandler(handleCalendarShortcut);
  }, [date, onDateChange]);

  const dayWindow = useMemo(
    () => calendarDayBounds(date, primaryTimeZone),
    [date, primaryTimeZone],
  );
  const dayStart = dayWindow.start;
  const dayEnd = dayWindow.end;
  const dayEvents = useMemo(
    () =>
      events
        .filter((event) => overlapsDay(event, dayStart, dayEnd))
        .sort(
          (left, right) =>
            new Date(left.startsAt).getTime() -
            new Date(right.startsAt).getTime(),
        ),
    [events, dayStart, dayEnd],
  );
  const allDayEvents = dayEvents.filter(isAllDayEvent);
  const timedEvents = dayEvents.filter((event) => !isAllDayEvent(event));
  const cascade = assignTimedEventCascade(
    timedEvents.map((event) => ({
      start: minutesIntoDay(event.startsAt, dayStart, dayEnd, primaryTimeZone),
      end: minutesIntoDay(event.endsAt, dayStart, dayEnd, primaryTimeZone),
    })),
  );

  const anchor = parseLocalDate(date);
  const isThisYear = anchor.getFullYear() === now.getFullYear();
  const dateLabel = formatDate(anchor, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(isThisYear ? {} : { year: "numeric" }),
  });

  const isToday = date === calendarDateKey(now, primaryTimeZone);
  const nowMinutes = primaryTimeZone
    ? minutesIntoDay(now.toISOString(), dayStart, dayEnd, primaryTimeZone)
    : now.getHours() * 60 + now.getMinutes();

  const surface = (
    <section
      ref={panelRef}
      aria-label={t("mail.calendar.calendar")}
      className={`mail-calendar-panel flex min-h-0 min-w-0 flex-1 flex-col bg-background ${sidebar ? "relative" : ""}`}
      style={
        sidebar
          ? { backgroundColor: "var(--mail-contact-panel-surface)" }
          : undefined
      }
    >
      <header
        className={`flex h-[80px] shrink-0 items-center px-[30px] max-md:px-3 ${sidebar ? "gap-3 py-6" : "justify-between pb-6 pt-8"}`}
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
          <h1
            className={`mail-calendar-title truncate text-[17px] font-normal leading-6 text-foreground/85 ${sidebar ? "" : "font-serif"}`}
          >
            {dateLabel}
          </h1>
        </div>
        <div
          className={`flex shrink-0 items-center ${sidebar ? "text-muted-foreground" : "text-foreground/85"}`}
        >
          <button
            type="button"
            aria-label={t("mail.calendar.previousDayLabel")}
            title={t("mail.calendar.previousDay")}
            onClick={() => onDateChange(moveDate(date, -1))}
            className="inline-flex h-6 items-center justify-center px-[7px] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <IconChevronLeft aria-hidden="true" className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={t("mail.calendar.nextDayLabel")}
            title={t("mail.calendar.nextDay")}
            onClick={() => onDateChange(moveDate(date, 1))}
            className="inline-flex h-6 items-center justify-center px-[7px] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <IconChevronRight aria-hidden="true" className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={t("mail.calendar.today")}
            title={t("mail.calendar.today")}
            onClick={() =>
              onDateChange(calendarDateKey(new Date(), primaryTimeZone))
            }
            className="inline-flex h-6 items-center justify-center px-[7px] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <IconRefresh aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      </header>

      {connection &&
      connection.status !== "connected" &&
      !paused &&
      !dayEvents.length ? (
        <div
          data-testid="calendar-connect-state"
          className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center"
        >
          <IconCalendar
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
          <p className="max-w-[260px] text-[13px] leading-5 text-muted-foreground">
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
            className="h-8 rounded-sm px-3 text-[13px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {connection.status !== "not_connected"
              ? t("mail.calendar.reconnect")
              : t("mail.calendar.connect")}
          </Button>
        </div>
      ) : isLoading && (!sidebar || slowRead) ? (
        <div
          aria-label={t("mail.calendar.loading")}
          className="flex flex-1 items-center justify-center"
        >
          <MailCircularLoader size="medium" />
        </div>
      ) : error && !paused && !dayEvents.length ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 text-center">
          <p className="text-[12px] text-muted-foreground">
            {t("mail.calendar.loadError")}
          </p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.calendar.tryAgain")}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {paused ? (
            <div
              role="status"
              data-calendar-paused
              className="flex shrink-0 flex-col gap-0.5 px-[30px] pb-2 text-[12px]"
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
              className="flex shrink-0 items-center justify-between gap-3 px-[30px] pb-2 text-[12px] text-muted-foreground"
            >
              <span>{t("mail.calendar.loadError")}</span>
              {onRetry ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onRetry}
                  className="h-6 rounded-sm px-2 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {t("mail.calendar.tryAgain")}
                </Button>
              ) : null}
            </div>
          ) : null}
          {connection && connection.status !== "connected" ? (
            <div
              role="status"
              className="flex shrink-0 items-center justify-between gap-3 px-[30px] pb-2 text-[12px] text-muted-foreground"
            >
              <span>{t("mail.calendar.googleNotConnected")}</span>
              <Button
                type="button"
                variant="ghost"
                onClick={connection.onConnect}
                className="h-6 rounded-sm px-2 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {connection.status !== "not_connected"
                  ? t("mail.calendar.reconnect")
                  : t("mail.calendar.connect")}
              </Button>
            </div>
          ) : null}
          {connection?.failedAccounts?.length ? (
            <div
              role="status"
              className="flex shrink-0 items-center justify-between gap-3 px-[30px] pb-2 text-[12px] text-muted-foreground"
            >
              <span>
                {t("mail.calendar.partialLoad", {
                  accounts: connection.failedAccounts.join(", "),
                })}
              </span>
              {onRetry ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onRetry}
                  className="h-6 rounded-sm px-2 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {t("mail.calendar.tryAgain")}
                </Button>
              ) : null}
            </div>
          ) : null}
          <div
            data-testid="calendar-day-timezone"
            className={`shrink-0 text-[11px] leading-4 text-muted-foreground/70 ${sidebar ? "absolute top-[80px] z-10 w-[58px] py-1 pr-1 text-right bg-inherit" : "pb-1 text-right"}`}
            style={
              sidebar
                ? undefined
                : {
                    paddingLeft: AXIS_WIDTH_PX,
                    paddingRight: GRID_RIGHT_GUTTER_PX,
                  }
            }
          >
            {[
              shortTimeZone(locale, primaryTimeZone, anchor),
              secondaryTimeZone
                ? shortTimeZone(locale, secondaryTimeZone, anchor)
                : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
          {allDayEvents.length ? (
            <div
              className="flex shrink-0 flex-col gap-[3px] border-b border-border/40 pb-2"
              style={{
                paddingLeft: AXIS_WIDTH_PX,
                paddingRight: GRID_RIGHT_GUTTER_PX,
              }}
            >
              {allDayEvents.map((event) => (
                <EventChip
                  key={event.id}
                  event={event}
                  formatDate={formatDate}
                  timeZone={primaryTimeZone}
                  joinLabel={t("mail.calendar.join")}
                  untitledLabel={t("mail.calendar.untitled")}
                />
              ))}
            </div>
          ) : null}

          <div
            ref={sidebar ? startAtMorning : undefined}
            className="mail-calendar-grid relative min-h-0 flex-1 overflow-y-auto"
          >
            <div className="relative" style={{ height: 24 * HOUR_BLOCK_PX }}>
              {Array.from({ length: 24 }, (_, hour) => (
                <div
                  key={hour}
                  className="relative"
                  style={{ height: HOUR_BLOCK_PX }}
                >
                  <div
                    className={`absolute inset-y-0 border-t ${sidebar ? "border-foreground/15 bg-[var(--mail-calendar-grid)]" : "border-border/25"}`}
                    style={{
                      left: AXIS_WIDTH_PX,
                      right: GRID_RIGHT_GUTTER_PX,
                    }}
                  />
                  {hour > 0 ? (
                    <span
                      className={`absolute -top-[6px] left-0 text-right text-[13px] leading-3 tracking-[0.065px] ${sidebar ? "w-14 text-muted-foreground" : "w-[52px] text-muted-foreground/60"}`}
                    >
                      {formatCalendarHourLabel(
                        formatDate(new Date(Date.UTC(2026, 0, 1, hour)), {
                          hour: "numeric",
                          timeZone: "UTC",
                        }),
                      )}
                    </span>
                  ) : null}
                </div>
              ))}

              <div
                className="absolute inset-y-0"
                style={{ left: AXIS_WIDTH_PX, right: GRID_RIGHT_GUTTER_PX }}
              >
                {timedEvents.map((event, index) => {
                  const startMinutes = minutesIntoDay(
                    event.startsAt,
                    dayStart,
                    dayEnd,
                    primaryTimeZone,
                  );
                  const endMinutes = Math.max(
                    minutesIntoDay(
                      event.endsAt,
                      dayStart,
                      dayEnd,
                      primaryTimeZone,
                    ),
                    startMinutes + 15,
                  );
                  const placed = cascade[index];
                  if (!placed) return null;
                  const height = Math.max(
                    ((endMinutes - startMinutes) / 60) * HOUR_BLOCK_PX,
                    23,
                  );
                  return (
                    <div
                      key={event.id}
                      data-testid={`calendar-day-event-placement-${event.id}`}
                      data-cascade-level={placed.level}
                      className="absolute"
                      style={{
                        left: `${placed.xOffset}%`,
                        width: `${placed.width}%`,
                        zIndex: 1 + placed.level,
                        top: (startMinutes / 60) * HOUR_BLOCK_PX,
                        height,
                        padding: sidebar ? "1px 6px 2px 2px" : undefined,
                      }}
                    >
                      <EventChip
                        height={sidebar ? height - 3 : undefined}
                        event={event}
                        formatDate={formatDate}
                        timeZone={primaryTimeZone}
                        joinLabel={t("mail.calendar.join")}
                        untitledLabel={t("mail.calendar.untitled")}
                      />
                    </div>
                  );
                })}
              </div>

              {isToday ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute"
                  style={{
                    left: AXIS_WIDTH_PX,
                    right: 0,
                    top: (nowMinutes / 60) * HOUR_BLOCK_PX - 1,
                  }}
                >
                  <div
                    className="h-[2px] w-full"
                    style={{ backgroundColor: NOW_LINE_COLOR }}
                  />
                  <span
                    className="absolute -top-[6px] right-full mr-[6px] whitespace-nowrap text-[11px] font-medium leading-3"
                    style={{ color: NOW_LINE_COLOR }}
                  >
                    {formatDate(now, {
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: primaryTimeZone,
                    })}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
  return <MailHousePart name="MailInspector">{surface}</MailHousePart>;
}
