import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import { GOOGLE_EVENT_COLORS } from "@shared/event-colors";
import type { CalendarEvent } from "@shared/types";
import {
  IconAlertTriangleFilled,
  IconFocusCentered,
  IconRectangle,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties, PointerEvent, UIEvent } from "react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/house/PointerMenu";
import { Button, ButtonBase } from "@/components/ui/button";
import {
  cachedDateTimeFormat,
  cachedRelativeTimeFormat,
} from "@/lib/cached-intl";
import { dropEnglishWeekdayComma } from "@/lib/calendar-date-label";
import {
  dateKey,
  formatDateLabel,
  parseDateKey,
  calendarPreferredLocale,
} from "@/lib/calendar-dates";

import {
  formatAgendaEventDuration,
  getAgendaEventDuration,
} from "../views/calendar-agenda-event-format";
import { calendarViewEventHexColor } from "../views/calendar-view-events";
import type { CalendarViewEvent } from "../views/calendar-view-events";
import { searchCalendarPalette } from "./calendar-search-palette";
import {
  currentSearchScrollGeneration,
  rememberSearchResultsScroll,
  savedSearchResultsScrollTop,
} from "./useCalendarSearchInput";

import "./calendar-search-results.css";

/** Parts read back as numbers or joined into a key, so the format must not follow the reader's locale. */
const DATE_PARTS_LOCALE = "en-US";
/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-CA";

export interface CalendarSearchResultsLabels {
  heading: (query: string) => string;
  error: string;
  retry?: string;
  loading: string;
  moreAvailable: string;
  limitReached: string;
  empty: string;
  today: string;
  noUpcoming: string;
  allDay: string;
  untitled?: string;
  duration: (minutes: number) => string;
  selectEvent?: string;
  selectEventAndNavigate?: string;
  personDeclined?: (name: string) => string;
  everyoneDeclined?: string;
  roomDeclined?: string;
}

export interface CalendarSearchResultsProps {
  query: string;
  events: CalendarViewEvent[];
  loading: boolean;
  error: boolean;
  timeZone?: string;
  hourCycle?: CalendarHourCycle;
  labels: CalendarSearchResultsLabels;
  onSelect: (event: CalendarEvent) => void;
  onSelectAndNavigate?: (event: CalendarEvent) => void;
  hasMore?: boolean;
  limitReached?: boolean;
  incomplete?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  page?: boolean;
}

export type SearchResultAction = "select" | "navigate";

function SearchLoadingIndicator({ label }: { label: string }) {
  return (
    <span className="calendar-search-loading" aria-hidden="true">
      {label}
    </span>
  );
}

export function isSearchResultPast(endAt: string, now: number): boolean {
  return Date.parse(endAt) < now;
}

export function isAllDaySearchResultPast(endDate: string, todayKey: string) {
  return endDate <= todayKey;
}

export function searchResultAttentionReason(
  event: CalendarEvent,
  labels?: Pick<
    CalendarSearchResultsLabels,
    "personDeclined" | "everyoneDeclined" | "roomDeclined"
  >,
): string | null {
  const attendees = event.attendees ?? [];
  const others = attendees.filter(
    (attendee) => !attendee.self && !attendee.resource,
  );
  if (
    others.length &&
    others.every((attendee) => attendee.responseStatus === "declined")
  ) {
    // shortcut: attendee names omit contact overrides until search receives resolved contacts.
    if (others.length !== 1)
      return labels?.everyoneDeclined ?? "Everyone else declined";
    const name = others[0]!.displayName || others[0]!.email;
    return labels?.personDeclined?.(name) ?? `${name} declined`;
  }
  const owned =
    event.organizerSelf ||
    attendees.some((attendee) => attendee.organizer && attendee.self) ||
    event.eventType === "outOfOffice" ||
    event.eventType === "focusTime";
  return owned &&
    attendees.some(
      (attendee) => attendee.resource && attendee.responseStatus === "declined",
    )
    ? (labels?.roomDeclined ?? "Room declined")
    : null;
}

function searchResultColorStyle(event: CalendarViewEvent) {
  const palette = event.providerCalendarColor
    ? searchCalendarPalette(event.providerCalendarColor)
    : null;
  if (palette) {
    return {
      "--search-calendar-light-primary": palette.lightPrimary,
      "--search-calendar-light-secondary": palette.lightSecondary,
      "--search-calendar-dark-primary": palette.darkPrimary,
      "--search-calendar-dark-secondary": palette.darkSecondary,
    } as CSSProperties;
  }
  const color = calendarViewEventHexColor(event);
  return color
    ? ({ "--calendar-search-event-color": color } as CSSProperties)
    : undefined;
}

export function searchResultActionForClick(
  altKey: boolean,
  canNavigate: boolean,
): SearchResultAction {
  return altKey && canNavigate ? "navigate" : "select";
}

export function dispatchSearchResultAction(
  action: SearchResultAction,
  event: CalendarEvent,
  handlers: {
    onSelect: (event: CalendarEvent) => void;
    onSelectAndNavigate?: ((event: CalendarEvent) => void) | undefined;
  },
) {
  if (action === "navigate") {
    handlers.onSelectAndNavigate?.(event);
    return;
  }
  handlers.onSelect(event);
}

export function shouldLoadMoreSearchResults(args: {
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
  hasMore: boolean;
  loading: boolean;
  requestPending: boolean;
}) {
  return (
    args.hasMore &&
    !args.loading &&
    !args.requestPending &&
    args.scrollHeight - args.clientHeight - args.scrollTop <= args.clientHeight
  );
}

export const SEARCH_RESULTS_OVERSCAN = 5;

interface SearchResultVirtualRow {
  key: string;
  height: number;
  type: "date" | "event" | "today" | "terminal";
  text?: string;
  terminalType?: "loading" | "empty" | "no-upcoming";
}

interface SearchResultVirtualGroup {
  key: string;
  heading: string;
  headingId: string;
  isToday: boolean;
  startIndex: number;
  eventStartIndex: number;
  endIndex: number;
  events: CalendarViewEvent[];
}

function getSearchResultOffsets(rowHeights: number[]) {
  const offsets = new Array<number>(rowHeights.length + 1);
  offsets[0] = 0;
  for (let index = 0; index < rowHeights.length; index += 1) {
    offsets[index + 1] = offsets[index]! + rowHeights[index]!;
  }
  return offsets;
}

const SEARCH_RESULTS_SCROLLBAR_MIN_THUMB = 36;

export type SearchResultsScrollbarGeometry = {
  thumbHeight: number;
  thumbTop: number;
};

export function searchResultsScrollbarGeometry(
  contentHeight: number,
  viewportHeight: number,
  scrollTop: number,
): SearchResultsScrollbarGeometry | null {
  if (
    !Number.isFinite(contentHeight) ||
    !Number.isFinite(viewportHeight) ||
    viewportHeight <= 0 ||
    contentHeight <= viewportHeight + 1
  ) {
    return null;
  }
  const thumbHeight = Math.max(
    SEARCH_RESULTS_SCROLLBAR_MIN_THUMB,
    Math.round((viewportHeight * viewportHeight) / contentHeight),
  );
  const maxThumbTop = viewportHeight - thumbHeight;
  const maxScrollTop = contentHeight - viewportHeight;
  const clampedScrollTop = Math.min(Math.max(scrollTop, 0), maxScrollTop);
  return {
    thumbHeight,
    thumbTop:
      maxScrollTop > 0
        ? Math.round(maxThumbTop * (clampedScrollTop / maxScrollTop))
        : 0,
  };
}

export function getSearchResultsVirtualWindow(
  rowHeights: number[],
  scrollTop: number,
  viewportHeight: number,
  overscan = SEARCH_RESULTS_OVERSCAN,
) {
  const offsets = getSearchResultOffsets(rowHeights);
  return getSearchResultsVirtualWindowFromOffsets(
    offsets,
    scrollTop,
    viewportHeight,
    overscan,
  );
}

function getSearchResultsVirtualWindowFromOffsets(
  offsets: number[],
  scrollTop: number,
  viewportHeight: number,
  overscan = SEARCH_RESULTS_OVERSCAN,
) {
  const count = offsets.length - 1;
  if (count === 0) {
    return { startIndex: 0, endIndex: 0, offsets, totalHeight: 0 };
  }

  if (viewportHeight <= 0) {
    return {
      startIndex: 0,
      endIndex: Math.min(count, overscan * 2 + 1),
      offsets,
      totalHeight: offsets[count]!,
    };
  }

  const top = Math.max(0, scrollTop);
  const bottom = top + viewportHeight;
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (offsets[middle + 1]! <= top) low = middle + 1;
    else high = middle;
  }
  const firstVisible = low;

  low = firstVisible;
  high = count;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (offsets[middle]! < bottom) low = middle + 1;
    else high = middle;
  }

  return {
    startIndex: Math.max(0, firstVisible - overscan),
    endIndex: Math.min(count, low + overscan),
    offsets,
    totalHeight: offsets[count]!,
  };
}

export function getSearchResultsAnchorAdjustment(
  previousRows: Array<{ key: string; height: number }>,
  nextRows: Array<{ key: string; height: number }>,
  scrollTop: number,
) {
  if (previousRows.length === 0 || nextRows.length === 0) return 0;

  const previousOffsets = getSearchResultOffsets(
    previousRows.map((row) => row.height),
  );
  const nextOffsets = getSearchResultOffsets(nextRows.map((row) => row.height));
  const nextIndexByKey = new Map(
    nextRows.map((row, index) => [row.key, index] as const),
  );

  let anchorIndex = 0;
  while (
    anchorIndex < previousRows.length - 1 &&
    previousOffsets[anchorIndex + 1]! <= scrollTop
  ) {
    anchorIndex += 1;
  }

  const nextAnchorIndex = nextIndexByKey.get(previousRows[anchorIndex]!.key);
  if (nextAnchorIndex === undefined) return 0;
  return nextOffsets[nextAnchorIndex]! - previousOffsets[anchorIndex]!;
}

function getInitialSearchAnchorIndex(
  rows: SearchResultVirtualRow[],
  groups: SearchResultVirtualGroup[],
  todayKey: string,
) {
  const todayGroup = groups.find((group) => group.isToday);
  if (todayGroup) return todayGroup.startIndex;

  const todayMarkerIndex = rows.findIndex(
    (row) => row.key === `today-gap-${todayKey}`,
  );
  if (todayMarkerIndex >= 0) return todayMarkerIndex;

  return groups.find((group) => group.key > todayKey)?.startIndex ?? null;
}

function getEventStartDate(event: CalendarEvent, timeZone?: string): Date {
  if (event.allDay) {
    const start = new Date(event.startAt);
    const allDayDate = parseDateKey(
      event.startDate ??
        dateKeyInTimeZone(start, timeZone ?? event.startTimeZone),
    );
    if (allDayDate) return allDayDate;
  }
  const start = new Date(event.startAt);
  const eventTimeZone = timeZone ?? event.startTimeZone;
  if (!eventTimeZone) return start;

  const parts = cachedDateTimeFormat(DATE_PARTS_LOCALE, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: eventTimeZone,
  }).formatToParts(start);
  const dateParts = new Map(parts.map((part) => [part.type, part.value]));
  return new Date(
    Number(dateParts.get("year")),
    Number(dateParts.get("month")) - 1,
    Number(dateParts.get("day")),
  );
}

function dateKeyInTimeZone(date: Date, timeZone?: string): string {
  if (!timeZone) return dateKey(date);
  const parts = cachedDateTimeFormat(DAY_KEY_LOCALE, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

function groupEventsByDate(events: CalendarViewEvent[], timeZone?: string) {
  const groups = new Map<string, { date: Date; events: CalendarViewEvent[] }>();
  const seen = new Set<string>();
  const visibleEvents = events
    .filter((event) => {
      const startAt = event.startAt;
      const endAt = event.endAt;
      const status: string | undefined = event.status;
      return (
        typeof startAt === "string" &&
        startAt.length > 0 &&
        Number.isFinite(Date.parse(startAt)) &&
        typeof endAt === "string" &&
        endAt.length > 0 &&
        Number.isFinite(Date.parse(endAt)) &&
        event.accessRole !== "freeBusyReader" &&
        status !== "cancelled" &&
        status !== "cancelling"
      );
    })
    .sort((left, right) => Date.parse(left.startAt) - Date.parse(right.startAt))
    .filter((event) => {
      const key = event.providerEventId ?? event.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  for (const event of visibleEvents) {
    const date = getEventStartDate(event, timeZone);
    if (!Number.isFinite(date.getTime())) continue;
    const key = dateKey(date);
    const group = groups.get(key) ?? { date, events: [] };
    group.events.push(event);
    groups.set(key, group);
  }

  return [...groups.values()];
}

export function formatSearchDateHeading(
  date: Date,
  currentDate = new Date(),
  today = "Today",
  locale?: string,
): string {
  if (dateKey(date) === dateKey(currentDate)) return today;
  const tomorrow = new Date(currentDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dateKey(date) === dateKey(tomorrow)) {
    const label = cachedRelativeTimeFormat(locale, {
      numeric: "auto",
    }).format(1, "day");
    return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
  }
  return dropEnglishWeekdayComma(
    formatDateLabel(date, {
      weekday: "short",
      month: "short",
      day: "numeric",
      ...(date.getFullYear() !== currentDate.getFullYear()
        ? { year: "numeric" }
        : {}),
    }),
    calendarPreferredLocale(),
  );
}

function formatTimeWithParts(
  date: Date,
  timeZone?: string,
  hourCycle?: CalendarHourCycle,
) {
  const minute = cachedDateTimeFormat(DATE_PARTS_LOCALE, {
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  })
    .formatToParts(date)
    .find((part) => part.type === "minute")?.value;
  const formatter = cachedDateTimeFormat(calendarPreferredLocale(), {
    hour: "numeric",
    ...(hourCycle ? { hourCycle } : {}),
    ...(Number(minute) === 0 && hourCycle !== "h23" && hourCycle !== "h24"
      ? {}
      : { minute: "2-digit" }),
    ...(timeZone ? { timeZone } : {}),
  });
  const parts = formatter.formatToParts(date);
  const dayPeriod = parts.find((part) => part.type === "dayPeriod")?.value;
  const lastValuePart = [...parts]
    .reverse()
    .find((part) => part.type !== "literal");

  return {
    formatted: parts
      .map((part, index) =>
        part.type === "literal" && parts[index + 1]?.type === "dayPeriod"
          ? "\u2009"
          : part.value,
      )
      .join(""),
    withoutDayPeriod: parts
      .filter((part) => part.type !== "dayPeriod")
      .map((part) => part.value)
      .join("")
      .trim(),
    dayPeriod,
    dayPeriodIsSuffix: lastValuePart?.type === "dayPeriod",
  };
}

function formatEventTimeRange(
  event: CalendarEvent,
  timeZone?: string,
  hourCycle?: CalendarHourCycle,
) {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end.getTime() < start.getTime()
  ) {
    return null;
  }

  const eventTimeZone = timeZone ?? event.startTimeZone;
  const startTime = formatTimeWithParts(start, eventTimeZone, hourCycle);
  const endTime = formatTimeWithParts(
    end,
    timeZone ?? event.endTimeZone ?? event.startTimeZone,
    hourCycle,
  );
  if (
    startTime.dayPeriod &&
    startTime.dayPeriod === endTime.dayPeriod &&
    startTime.dayPeriodIsSuffix
  ) {
    return `${startTime.withoutDayPeriod}\u200a–\u200a${endTime.formatted}`;
  }
  return `${startTime.formatted}\u200a–\u200a${endTime.formatted}`;
}

function getEventDurationMinutes(event: CalendarEvent) {
  if (event.allDay) return null;
  const duration =
    (new Date(event.endAt).getTime() - new Date(event.startAt).getTime()) /
    60_000;
  if (!Number.isFinite(duration) || duration < 0) return null;
  return Math.trunc(duration);
}

export function CalendarSearchResults({
  query,
  events,
  loading,
  error,
  timeZone,
  hourCycle,
  labels,
  onSelect,
  onSelectAndNavigate,
  hasMore = false,
  limitReached = false,
  incomplete = false,
  loadingMore = false,
  onLoadMore,
  onRetry,
  page = false,
}: CalendarSearchResultsProps) {
  const eventRowHeight = page ? 72 : 56;
  const locale = calendarPreferredLocale();
  const heading = labels.heading(query);
  const groups = useMemo(
    () => groupEventsByDate(events, timeZone),
    [events, timeZone],
  );
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const todayKey = dateKeyInTimeZone(new Date(now), timeZone);
  const surfaceRef = useRef<HTMLElement>(null);
  const previousVirtualRows = useRef<{
    query: string;
    rows: SearchResultVirtualRow[];
  }>({ query, rows: [] });
  const [contextTargetId, setContextTargetId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ scrollTop: 0, height: 0 });
  const measuredViewport = useRef(viewport);
  const updateViewport = useCallback((surface: HTMLElement) => {
    const current = measuredViewport.current;
    const scrollTop = surface.scrollTop;
    const height = surface.clientHeight;
    if (current.scrollTop === scrollTop && current.height === height) return;
    const next = { scrollTop, height };
    measuredViewport.current = next;
    setViewport(next);
  }, []);
  const scrollbarDrag = useRef<{
    pointerId: number;
    startY: number;
    startScrollTop: number;
  } | null>(null);
  const handleScrollbarPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const surface = surfaceRef.current;
      if (!surface) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      scrollbarDrag.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        startScrollTop: surface.scrollTop,
      };
    },
    [],
  );
  const handleScrollbarPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const drag = scrollbarDrag.current;
      const surface = surfaceRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !surface) return;
      const thumbHeight = searchResultsScrollbarGeometry(
        surface.scrollHeight,
        surface.clientHeight,
        surface.scrollTop,
      )?.thumbHeight;
      if (thumbHeight === undefined) return;
      const maxThumbTop = surface.clientHeight - thumbHeight;
      const maxScrollTop = surface.scrollHeight - surface.clientHeight;
      if (maxThumbTop <= 0 || maxScrollTop <= 0) return;
      surface.scrollTop =
        drag.startScrollTop +
        ((event.clientY - drag.startY) * maxScrollTop) / maxThumbTop;
    },
    [],
  );
  const handleScrollbarPointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (scrollbarDrag.current?.pointerId !== event.pointerId) return;
      scrollbarDrag.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );
  const requestPending = useRef(false);
  // A touch release that already opened a result; the click that follows it must not open it twice.
  const touchOpenedAt = useRef(0);
  const touchStart = useRef<{ x: number; y: number; moved: boolean } | null>(
    null,
  );
  const previousQuery = useRef(query);
  const scrollGeneration = useRef(currentSearchScrollGeneration());
  const previousEventCount = useRef(events.length);
  const previousLoadingMore = useRef(loadingMore);
  const restorationQuery = useRef<string | null>(null);
  const initialPositionQuery = useRef<string | null>(null);
  const pendingScrollRestore = useRef<{
    query: string;
    scrollTop: number;
  } | null>(null);
  const todayGroupIndex = groups.findIndex(
    (group) => dateKey(group.date) === todayKey,
  );
  const firstFutureGroupIndex = groups.findIndex(
    (group) => dateKey(group.date) > todayKey,
  );
  const showTodayGap = firstFutureGroupIndex > 0 && todayGroupIndex === -1;
  const lastGroupIsBeforeToday =
    groups.length > 0 && dateKey(groups[groups.length - 1]!.date) < todayKey;
  const virtualContent = useMemo(() => {
    const rows: SearchResultVirtualRow[] = [];
    const virtualGroups: SearchResultVirtualGroup[] = [];

    if (!loading && (!error || groups.length > 0)) {
      groups.forEach((group, index) => {
        const key = dateKey(group.date);
        const isToday = key === todayKey;

        if (!page && showTodayGap && index === firstFutureGroupIndex) {
          rows.push({
            key: `today-gap-${todayKey}`,
            height: 32,
            type: "today",
            text: labels.today,
          });
        }

        const heading = formatSearchDateHeading(
          group.date,
          parseDateKey(todayKey) ?? new Date(),
          labels.today,
          locale,
        );
        const headingId = `calendar-search-date-${key}`;
        const startIndex = rows.length;
        rows.push({
          key: `date-${key}`,
          height: 38,
          type: "date",
          ...(page ? { height: rows.length === 0 ? 34 : 44 } : {}),
        });
        const eventStartIndex = rows.length;
        group.events.forEach((event) => {
          rows.push({
            key: `event-${event.id}`,
            height: eventRowHeight,
            type: "event",
          });
        });
        virtualGroups.push({
          key,
          heading,
          headingId,
          isToday,
          startIndex,
          eventStartIndex,
          endIndex: rows.length,
          events: group.events,
        });
      });

      if (lastGroupIsBeforeToday && !error && !limitReached && !incomplete) {
        rows.push({
          key: `today-after-${todayKey}`,
          height: 38,
          type: "today",
          text: labels.today,
        });
        rows.push({
          key: "no-upcoming",
          height: 28,
          type: "terminal",
          terminalType: "no-upcoming",
          text: labels.noUpcoming,
        });
      }

      if (hasMore || loadingMore) {
        rows.push({
          key: "loading-more",
          height: 28,
          type: "terminal",
          terminalType: "loading",
          text: labels.loading,
        });
      }
    }

    return { rows, groups: virtualGroups };
  }, [
    error,
    eventRowHeight,
    page,
    firstFutureGroupIndex,
    events.length,
    groups,
    hasMore,
    labels.loading,
    limitReached,
    incomplete,
    labels.noUpcoming,
    labels.today,
    lastGroupIsBeforeToday,
    locale,
    loading,
    loadingMore,
    showTodayGap,
    todayKey,
  ]);
  const rowHeights = useMemo(
    () => virtualContent.rows.map((row) => row.height),
    [virtualContent.rows],
  );
  const rowOffsets = useMemo(
    () => getSearchResultOffsets(rowHeights),
    [rowHeights],
  );
  const scrollbarGeometry = searchResultsScrollbarGeometry(
    rowOffsets.length > 0 ? (rowOffsets[rowOffsets.length - 1] ?? 0) : 0,
    viewport.height,
    viewport.scrollTop,
  );
  const virtualWindow = useMemo(
    () =>
      getSearchResultsVirtualWindowFromOffsets(
        rowOffsets,
        viewport.scrollTop,
        viewport.height,
      ),
    [rowOffsets, viewport.height, viewport.scrollTop],
  );

  const maybeLoadMore = useCallback(() => {
    const surface = surfaceRef.current;
    if (!surface || !onLoadMore) return;
    if (
      !shouldLoadMoreSearchResults({
        scrollHeight: surface.scrollHeight,
        clientHeight: surface.clientHeight,
        scrollTop: surface.scrollTop,
        hasMore,
        loading: loading || loadingMore,
        requestPending: requestPending.current,
      })
    )
      return;

    requestPending.current = true;
    onLoadMore();
  }, [hasMore, loading, loadingMore, onLoadMore]);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    updateViewport(surface);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => updateViewport(surface));
    observer.observe(surface);
    return () => observer.disconnect();
  }, [updateViewport]);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    const queryChanged = previousQuery.current !== query;
    if (queryChanged) {
      previousQuery.current = query;
      scrollGeneration.current = currentSearchScrollGeneration();
      requestPending.current = false;
      setContextTargetId(null);
    }
    const generation = scrollGeneration.current;
    if (restorationQuery.current !== query) {
      restorationQuery.current = query;
      const savedScrollTop = savedSearchResultsScrollTop(query);
      pendingScrollRestore.current =
        savedScrollTop === undefined
          ? null
          : { query, scrollTop: savedScrollTop };
      initialPositionQuery.current =
        savedScrollTop === undefined ? query : null;
      if (queryChanged && savedScrollTop === undefined) surface.scrollTop = 0;
    }

    const previousRows = previousVirtualRows.current;
    if (!queryChanged && previousRows.query === query) {
      const adjustment = getSearchResultsAnchorAdjustment(
        previousRows.rows,
        virtualContent.rows,
        surface.scrollTop,
      );
      if (adjustment !== 0) surface.scrollTop += adjustment;
    }
    previousVirtualRows.current = { query, rows: virtualContent.rows };

    if (loadingMore) {
      previousLoadingMore.current = true;
    } else if (
      previousLoadingMore.current ||
      previousEventCount.current !== events.length
    ) {
      requestPending.current = false;
      previousLoadingMore.current = false;
      previousEventCount.current = events.length;
    }

    if (
      initialPositionQuery.current === query &&
      !loading &&
      !loadingMore &&
      !error
    ) {
      const anchorIndex = getInitialSearchAnchorIndex(
        virtualContent.rows,
        virtualContent.groups,
        todayKey,
      );
      if (anchorIndex !== null) {
        surface.scrollTop = rowOffsets[anchorIndex] ?? 0;
        initialPositionQuery.current = null;
      }
    }

    const pendingRestore = pendingScrollRestore.current;
    if (!loading && !loadingMore && !error && pendingRestore?.query === query) {
      surface.scrollTop = pendingRestore.scrollTop;
      if (surface.scrollTop >= pendingRestore.scrollTop) {
        pendingScrollRestore.current = null;
        rememberSearchResultsScroll(query, surface.scrollTop, generation);
      } else if (hasMore && onLoadMore && !requestPending.current) {
        requestPending.current = true;
        onLoadMore();
      } else if (!hasMore || !onLoadMore) {
        pendingScrollRestore.current = null;
        rememberSearchResultsScroll(query, surface.scrollTop, generation);
      }
    }

    updateViewport(surface);

    if (
      surface.clientHeight > 0 &&
      surface.scrollHeight <= surface.clientHeight
    ) {
      maybeLoadMore();
    }

    return () => {
      // Clear already discarded this search. Reading scrollTop here forces layout
      // while React is removing the previous results.
      if (generation !== currentSearchScrollGeneration()) return;
      const pending = pendingScrollRestore.current;
      rememberSearchResultsScroll(
        query,
        pending?.query === query ? pending.scrollTop : surface.scrollTop,
        generation,
      );
    };
  }, [
    error,
    events.length,
    hasMore,
    loading,
    loadingMore,
    maybeLoadMore,
    onLoadMore,
    query,
    rowOffsets,
    todayKey,
    updateViewport,
    virtualContent.groups,
    virtualContent.rows,
  ]);

  const scrollFrameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollFrameRef.current !== null) {
        cancelAnimationFrame(scrollFrameRef.current);
        scrollFrameRef.current = null;
      }
    };
  }, []);

  const handleScroll = useCallback(
    (_event: UIEvent<HTMLElement>) => {
      if (scrollFrameRef.current !== null) return;
      scrollFrameRef.current = requestAnimationFrame(() => {
        scrollFrameRef.current = null;
        const surface = surfaceRef.current;
        if (!surface) return;
        rememberSearchResultsScroll(
          query,
          surface.scrollTop,
          scrollGeneration.current,
        );
        updateViewport(surface);
        maybeLoadMore();
      });
    },
    [maybeLoadMore, query, updateViewport],
  );
  const firstVisibleIndexByGroup = new Map(
    virtualContent.groups
      .filter(
        (group) =>
          group.endIndex > virtualWindow.startIndex &&
          group.startIndex < virtualWindow.endIndex,
      )
      .map(
        (group) =>
          [
            Math.max(group.startIndex, virtualWindow.startIndex),
            group,
          ] as const,
      ),
  );

  return (
    <section
      aria-busy={loading || loadingMore}
      aria-label={heading}
      className="calendar-search-results-surface"
      onScroll={handleScroll}
      ref={surfaceRef}
    >
      <div className="calendar-search-results-scrollbar-layer">
        {scrollbarGeometry ? (
          <div
            className="calendar-search-results-scrollbar-thumb"
            aria-hidden="true"
            onPointerDown={handleScrollbarPointerDown}
            onPointerMove={handleScrollbarPointerMove}
            onPointerUp={handleScrollbarPointerUp}
            onPointerCancel={handleScrollbarPointerUp}
            style={{
              height: scrollbarGeometry.thumbHeight,
              transform: `translateY(${scrollbarGeometry.thumbTop}px)`,
            }}
          />
        ) : null}
      </div>
      <div className="calendar-search-results-inner">
        {(limitReached || incomplete) && !loading && !error ? (
          <div className="calendar-search-results-state" role="status">
            {labels.limitReached}
          </div>
        ) : null}
        {error ? (
          <div className="calendar-search-results-state" role="alert">
            {labels.error}
            {onRetry && labels.retry ? (
              <Button type="button" variant="ghost" onClick={onRetry}>
                {labels.retry}
              </Button>
            ) : null}
          </div>
        ) : null}
        {loading ? (
          <div className="calendar-search-results-state-slot">
            <div
              className="calendar-search-results-state"
              role="status"
              aria-label={labels.loading}
            >
              <SearchLoadingIndicator label={labels.loading} />
            </div>
          </div>
        ) : null}
        {!loading &&
        !error &&
        !incomplete &&
        !limitReached &&
        groups.length === 0 &&
        !hasMore ? (
          <div className="calendar-search-results-state-slot">
            <div
              className="calendar-search-results-state calendar-search-results-empty"
              role="status"
            >
              <div className="calendar-search-state-text">{labels.empty}</div>
            </div>
          </div>
        ) : null}
        {!loading && virtualContent.rows.length > 0 ? (
          <div
            className="calendar-search-virtual-content"
            style={{
              height: `${virtualWindow.totalHeight}px`,
              position: "relative",
            }}
          >
            {virtualContent.rows
              .slice(virtualWindow.startIndex, virtualWindow.endIndex)
              .map((row, offset) => {
                const rowIndex = virtualWindow.startIndex + offset;
                const group = firstVisibleIndexByGroup.get(rowIndex);
                if (group) {
                  const groupOffset = virtualWindow.offsets[group.startIndex]!;
                  const groupHeight =
                    virtualWindow.offsets[group.endIndex]! - groupOffset;
                  const firstEventIndex = Math.max(
                    0,
                    virtualWindow.startIndex - group.eventStartIndex,
                  );
                  const lastEventIndex = Math.min(
                    group.events.length,
                    virtualWindow.endIndex - group.eventStartIndex,
                  );

                  return (
                    <section
                      className="calendar-search-date-group"
                      key={group.key}
                      aria-labelledby={group.headingId}
                      data-search-virtual-index={group.startIndex}
                      style={{
                        position: "absolute",
                        insetInline: 0,
                        top: groupOffset,
                        height: groupHeight,
                      }}
                    >
                      <h2
                        className="calendar-search-date-heading"
                        data-today={group.isToday || undefined}
                        id={group.headingId}
                      >
                        <span>{group.heading}</span>
                      </h2>
                      <ul
                        className="calendar-search-results-list"
                        style={{
                          position: "absolute",
                          insetInline: 0,
                          top:
                            virtualWindow.offsets[group.eventStartIndex]! -
                            groupOffset,
                          height: group.events.length * eventRowHeight,
                        }}
                      >
                        {group.events
                          .slice(firstEventIndex, lastEventIndex)
                          .map((event, visibleIndex) => {
                            const eventIndex = firstEventIndex + visibleIndex;
                            const resultRowIndex =
                              group.eventStartIndex + eventIndex;
                            const duration = getEventDurationMinutes(event);
                            const eventColor = GOOGLE_EVENT_COLORS.find(
                              (color) => color.id === event.colorId,
                            );
                            const attentionReason = searchResultAttentionReason(
                              event,
                              labels,
                            );
                            const displayTitle = event.titleMissing
                              ? (labels.untitled ?? "Event title")
                              : event.title;
                            const allDayDuration = event.allDay
                              ? getAgendaEventDuration(event)
                              : null;

                            return (
                              <li
                                key={event.id}
                                data-search-virtual-index={resultRowIndex}
                                style={{
                                  boxSizing: "border-box",
                                  position: "absolute",
                                  insetInline: 0,
                                  top: eventIndex * eventRowHeight,
                                  height: eventRowHeight,
                                }}
                              >
                                <ContextMenu
                                  open={contextTargetId === event.id}
                                  onOpenChange={(open) =>
                                    setContextTargetId((current) => {
                                      if (open) return event.id;
                                      return current === event.id
                                        ? null
                                        : current;
                                    })
                                  }
                                >
                                  <ContextMenuTrigger asChild>
                                    <ButtonBase
                                      className="calendar-search-result calendar-search-results-row"
                                      type="button"
                                      variant="ghost"
                                      size="default"
                                      data-context-menu-selected={
                                        contextTargetId === event.id
                                          ? "true"
                                          : undefined
                                      }
                                      data-past={
                                        (event.allDay &&
                                        event.endDate &&
                                        parseDateKey(event.endDate)
                                          ? isAllDaySearchResultPast(
                                              event.endDate,
                                              todayKey,
                                            )
                                          : isSearchResultPast(
                                              event.endAt,
                                              now,
                                            )) || undefined
                                      }
                                      // The input's keyboard closing as the finger lifts moves the row and the
                                      // browser drops the click; the release still reaches the pressed row.
                                      onPointerDown={(pointerEvent) => {
                                        if (
                                          pointerEvent.pointerType === "touch"
                                        ) {
                                          touchStart.current = {
                                            x: pointerEvent.clientX,
                                            y: pointerEvent.clientY,
                                            moved: false,
                                          };
                                          return;
                                        }
                                        if (pointerEvent.button !== 0) return;
                                        // A results re-render can detach the row between press and release, and the
                                        // browser then drops the click; the press itself still lands on the row.
                                        touchOpenedAt.current = Date.now();
                                        dispatchSearchResultAction(
                                          searchResultActionForClick(
                                            pointerEvent.altKey,
                                            Boolean(onSelectAndNavigate),
                                          ),
                                          event,
                                          { onSelect, onSelectAndNavigate },
                                        );
                                      }}
                                      onPointerMove={(pointerEvent) => {
                                        const start = touchStart.current;
                                        if (
                                          pointerEvent.pointerType ===
                                            "touch" &&
                                          start &&
                                          Math.hypot(
                                            pointerEvent.clientX - start.x,
                                            pointerEvent.clientY - start.y,
                                          ) > 10
                                        ) {
                                          start.moved = true;
                                        }
                                      }}
                                      onPointerCancel={() => {
                                        touchStart.current = null;
                                      }}
                                      onPointerUp={(pointerEvent) => {
                                        if (
                                          pointerEvent.pointerType !== "touch"
                                        )
                                          return;
                                        const start = touchStart.current;
                                        touchStart.current = null;
                                        if (!start || start.moved) return;
                                        touchOpenedAt.current = Date.now();
                                        dispatchSearchResultAction(
                                          "select",
                                          event,
                                          { onSelect, onSelectAndNavigate },
                                        );
                                      }}
                                      onClick={(clickEvent) => {
                                        if (
                                          Date.now() - touchOpenedAt.current <
                                          600
                                        ) {
                                          touchOpenedAt.current = 0;
                                          return;
                                        }
                                        dispatchSearchResultAction(
                                          searchResultActionForClick(
                                            clickEvent.altKey,
                                            Boolean(onSelectAndNavigate),
                                          ),
                                          event,
                                          {
                                            onSelect,
                                            onSelectAndNavigate,
                                          },
                                        );
                                      }}
                                      onKeyDown={(keyEvent) => {
                                        if (keyEvent.key === " ") {
                                          keyEvent.stopPropagation();
                                          return;
                                        }
                                        if (
                                          !labels.selectEvent ||
                                          keyEvent.key !== "F10"
                                        ) {
                                          return;
                                        }
                                        const bounds =
                                          keyEvent.currentTarget.getBoundingClientRect();
                                        keyEvent.preventDefault();
                                        keyEvent.currentTarget.dispatchEvent(
                                          new MouseEvent("contextmenu", {
                                            bubbles: true,
                                            cancelable: true,
                                            button: 2,
                                            clientX: bounds.left,
                                            clientY: bounds.bottom,
                                          }),
                                        );
                                      }}
                                    >
                                      <span
                                        className="calendar-search-result-markers"
                                        aria-hidden="true"
                                      >
                                        <span
                                          className="calendar-color-dot calendar-search-result-marker"
                                          data-color={event.calendarColor}
                                          data-response-status={
                                            event.responseStatus
                                          }
                                          style={searchResultColorStyle(event)}
                                        />
                                        {eventColor ? (
                                          <span
                                            className="calendar-search-result-marker"
                                            data-event-color={eventColor.id}
                                            data-response-status={
                                              event.responseStatus
                                            }
                                          />
                                        ) : null}
                                      </span>
                                      <span className="calendar-search-result-main">
                                        <span className="calendar-search-result-title">
                                          {attentionReason ? (
                                            <span
                                              className="calendar-search-result-attention"
                                              title={attentionReason}
                                              aria-label={attentionReason}
                                            >
                                              <IconAlertTriangleFilled
                                                size={10}
                                                style={{
                                                  width: 10,
                                                  height: 10,
                                                  color: "inherit",
                                                }}
                                                aria-hidden="true"
                                              />
                                            </span>
                                          ) : null}
                                          <strong
                                            data-user-content
                                            title={
                                              event.titleMissing
                                                ? undefined
                                                : displayTitle
                                            }
                                            data-untitled={
                                              event.titleMissing || undefined
                                            }
                                          >
                                            {displayTitle}
                                          </strong>
                                        </span>
                                        <span className="calendar-search-result-schedule">
                                          {event.allDay
                                            ? labels.allDay === "All day"
                                              ? "All-day"
                                              : labels.allDay
                                            : formatEventTimeRange(
                                                event,
                                                timeZone,
                                                hourCycle,
                                              )}
                                          {duration !== null ? (
                                            <span className="calendar-search-result-duration">
                                              {formatAgendaEventDuration(
                                                {
                                                  unit: "minutes",
                                                  amount: duration,
                                                },
                                                locale,
                                              )}
                                            </span>
                                          ) : allDayDuration?.unit ===
                                            "days" ? (
                                            <span className="calendar-search-result-duration">
                                              {formatAgendaEventDuration(
                                                allDayDuration,
                                                locale,
                                              )}
                                            </span>
                                          ) : null}
                                        </span>
                                      </span>
                                    </ButtonBase>
                                  </ContextMenuTrigger>
                                  {labels.selectEvent ? (
                                    <ContextMenuContent>
                                      <ContextMenuItem
                                        onSelect={() =>
                                          dispatchSearchResultAction(
                                            "select",
                                            event,
                                            {
                                              onSelect,
                                              onSelectAndNavigate,
                                            },
                                          )
                                        }
                                      >
                                        <IconRectangle
                                          size={15}
                                          aria-hidden="true"
                                        />
                                        {labels.selectEvent}
                                      </ContextMenuItem>
                                      {labels.selectEventAndNavigate &&
                                      onSelectAndNavigate ? (
                                        <ContextMenuItem
                                          onSelect={() =>
                                            dispatchSearchResultAction(
                                              "navigate",
                                              event,
                                              {
                                                onSelect,
                                                onSelectAndNavigate,
                                              },
                                            )
                                          }
                                        >
                                          <IconFocusCentered
                                            size={15}
                                            aria-hidden="true"
                                          />
                                          {labels.selectEventAndNavigate}
                                        </ContextMenuItem>
                                      ) : null}
                                    </ContextMenuContent>
                                  ) : null}
                                </ContextMenu>
                              </li>
                            );
                          })}
                      </ul>
                    </section>
                  );
                }
                if (row.type === "today") {
                  return (
                    <div
                      className={
                        row.key.startsWith("today-gap-")
                          ? "calendar-search-date-heading calendar-search-date-heading-standalone"
                          : "calendar-search-date-heading"
                      }
                      data-today="true"
                      data-search-virtual-index={rowIndex}
                      key={row.key}
                      style={{
                        position: "absolute",
                        insetInline: 0,
                        top: virtualWindow.offsets[rowIndex],
                      }}
                    >
                      <span>{row.text}</span>
                    </div>
                  );
                }
                if (row.type === "terminal") {
                  return row.terminalType === "no-upcoming" ? (
                    <div
                      className="calendar-search-results-no-upcoming"
                      data-search-virtual-index={rowIndex}
                      key={row.key}
                      style={{
                        position: "absolute",
                        insetInline: 0,
                        top: virtualWindow.offsets[rowIndex],
                      }}
                    >
                      <div className="calendar-search-state-text">
                        {row.text}
                      </div>
                    </div>
                  ) : (
                    <div
                      className="calendar-search-results-state"
                      data-search-virtual-index={rowIndex}
                      key={row.key}
                      role={loadingMore ? "status" : undefined}
                      aria-label={loadingMore ? labels.loading : undefined}
                      style={{
                        position: "absolute",
                        insetInline: 0,
                        top: virtualWindow.offsets[rowIndex],
                        height: row.height,
                        boxSizing: "border-box",
                      }}
                    >
                      <SearchLoadingIndicator label={labels.loading} />
                    </div>
                  );
                }
                return null;
              })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
