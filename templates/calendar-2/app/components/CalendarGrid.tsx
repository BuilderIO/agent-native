import { pointState } from "@agent-native/toolkit/app/house/custom-view-ui";
import {
  ScheduleEventContent,
  ScheduleEventHint,
} from "@agent-native/toolkit/app/house/schedule";
import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  calendarHiddenWeekdays,
  type CalendarHourCycle,
  type CalendarWeekStartsOn,
} from "@shared/calendar-view-settings";
import {
  googleEventColorForId,
  type GoogleEventColorId,
} from "@shared/event-colors";
import type { CalendarEvent, CalendarEventBlockDetails } from "@shared/types";
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconExternalLink,
  IconPlus,
  IconX,
} from "@tabler/icons-react";

import "./CalendarGrid.css";
import "./views/CalendarMonthView.css";

import {
  cloneElement,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type HTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { calendarEventIsPast } from "@/components/calendar-event-past";
import {
  calendarDayKey,
  dateKeyAtTimeZone,
  formatCalendarDayLabel,
  formatCalendarDayLabelParts,
  formatZonedTime,
  wallTimeAt,
  zonedDayBounds,
  zonedDayEnd,
  zonedDayStart,
  zonedEventPlacement,
  zonedEventPlacementInDayBounds,
  zonedWallTimeToTimestamp,
} from "@/components/calendar-grid-time-zone";
import { calendarDayEventAttention } from "@/components/calendars/calendar-day-event-attention";
import {
  getDayTimeZoneRulerLayout,
  weekDayColumns,
} from "@/components/calendars/calendar-day-ruler-layout";
import { useCalendarDraftTitle } from "@/components/calendars/calendar-editor-snapshot";
import {
  calendarProposalLink,
  canGuestProposeNewTime,
} from "@/components/calendars/calendar-proposal-link";
import { CalendarDayClockLabel } from "@/components/calendars/CalendarDayClockLabel";
import { CalendarDayEventAttention } from "@/components/calendars/CalendarDayEventAttention";
import { CalendarDayPaintLayers } from "@/components/calendars/CalendarDayPaintLayers";
import {
  CalendarTimeZoneRulerTracks,
  type CalendarTimeZoneRulerHeaderRenderer,
} from "@/components/calendars/CalendarTimeZoneRulerTracks";
import {
  participantOverlayMenuProps,
  useParticipantOverlayControls,
} from "@/components/calendars/participant-overlay-context";
import {
  CalendarEventContextMenuProvider,
  CalendarEventOrHoldContextMenu,
  type CalendarEventBlockingDestination,
  type CalendarEventBlockScope,
  type CalendarEventContextResponse,
  type CalendarEventContextMenuProps,
} from "@/components/context-menu/CalendarEventContextMenu";
import { useConfirmation } from "@/components/house/dialogs";
import { useHousePart, useIsHouseSkin } from "@/components/house/kit";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/house/PointerMenu";
import { Button } from "@/components/ui/button";
import { formatCalendarGridEventTime } from "@/components/views/calendar-grid-event-time";
import {
  calendarPaletteNameForHex,
  calendarViewEventHexColor,
  calendarTimedEventsByDay,
  calendarWeekOverscanDays,
  deduplicateCalendarViewEvents,
  type CalendarViewEvent,
} from "@/components/views/calendar-view-events";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import {
  onAgentSelectedEventIds,
  publishAgentSelectedEventIds,
} from "@/lib/calendar-agent-ui-state";
import {
  moveAllDayDateRange,
  resizeAllDayDateRange,
} from "@/lib/calendar-all-day-move";
import { calendarEventChipStatus } from "@/lib/calendar-chip-status";
import {
  addDays,
  calendarDayCountFromViewMode,
  calendarPreferredLocale,
  is24HourCycle,
  dateKey,
  displayedDays,
  parseDateKey,
  shiftVisibleDay,
  shiftVisibleDays,
  type CalendarViewMode,
  visibleDays,
} from "@/lib/calendar-dates";
import { calendarDayEventHasStripedRibbon } from "@/lib/calendar-day-chip-status";
import { calendarDayContextPosition } from "@/lib/calendar-day-context-position";
import {
  calendarDayAdditionalCopies,
  calendarDayEventCopyGroups,
} from "@/lib/calendar-day-event-copies";
import { calendarDayEventPaintStyle } from "@/lib/calendar-day-event-paint";
import { dragActivates } from "@/lib/calendar-drag-activation";
import { createCalendarEventActivationHandlers } from "@/lib/calendar-event-activation";
import {
  allDayEventDateKeys,
  calendarEventOverlapsDay as overlapsDay,
} from "@/lib/calendar-event-day-overlap";
import {
  isDraggableCalendarEventId,
  writeCalendarEventDragData,
} from "@/lib/calendar-event-drag";
import { isCalendarEventMultiDay } from "@/lib/calendar-event-multiday";
import {
  calendarRevealScrollTop,
  calendarSheetRevealScrollTop,
} from "@/lib/calendar-event-reveal";
import { timedEventDisplayEndAt } from "@/lib/calendar-event-schedule";
import {
  calendarHourDensityBounds,
  calendarHourHeight,
  CALENDAR_DEFAULT_HOUR_HEIGHT,
  publishCalendarHourDensityBounds,
} from "@/lib/calendar-hour-density";
import {
  calendarHourViewportHeight,
  calendarInitialScrollDetail,
  calendarInitialScrollTop,
  calendarNowFollowScrollTop,
  isOutsideScroll,
  calendarStickyBands,
} from "@/lib/calendar-initial-scroll";
import { moveCalendarTimedEvent } from "@/lib/calendar-multiday-move";
import { msUntilNextMinute } from "@/lib/calendar-now-tick";
import {
  isCalendarPhoneViewport,
  isCalendarTabletShellViewport,
  isCalendarTouchMobilePortraitViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";
import { acceptsDragPointer } from "@/lib/calendar-pointer-activation";
import { refusedDragOffset } from "@/lib/calendar-refused-drag";
import {
  assignSharedIntervalLanes,
  type CalendarWeekday,
} from "@/lib/calendar-shared-interval-lanes";
import { layoutTimedEventOverlaps } from "@/lib/calendar-timed-event-layout";
import {
  createCalendarTouchHold,
  touchChipInteraction,
} from "@/lib/calendar-touch-hold";
import {
  attachCalendarTouchPaging,
  CALENDAR_TOUCH_SLOP,
} from "@/lib/calendar-touch-paging";
import { calendarIsoWeekNumber } from "@/lib/calendar-view-settings";
import {
  calendarMiniWeekdayLabels,
  calendarWeekdayLabelVariants,
  calendarWeekdayShortName,
  pickWeekdayLabelLength,
  type CalendarWeekdayLabelLength,
} from "@/lib/calendar-weekday-label";
import type { ConflictPreviewAlternative } from "@/lib/conflict-preview";
import { CREATE_PLACEHOLDER_EVENT_ID } from "@/lib/create-placeholder-event";
import { useEscapeCancelsDrag } from "@/lib/use-escape-cancels-drag";

type CalendarBlockingDestination = Pick<
  CalendarEventBlockingDestination,
  "id" | "name" | "color"
>;

export interface CalendarGridTimeZone {
  id: string;
  role: "primary" | "secondary";
}

interface CalendarCreateInTimeZoneRequest {
  date: Date;
  hour: number;
  allDay?: boolean | undefined;
  minute?: number | undefined;
  endMinute?: number | undefined;
  endDate?: Date | undefined;
  timeZoneId: string;
}

interface CalendarGridProps {
  mode: CalendarViewMode;
  mobileMonthSchedule?: ReactNode;
  decorativeDayHeaders?: boolean | undefined;
  showWeekends?: boolean | undefined;
  showWeekNumbers?: boolean | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
  showAllDaySection?: boolean | undefined;
  onToggleAllDaySection?: (() => void) | undefined;
  desktopHourHeight?: number | undefined;
  densityZoomLevel?: number | undefined;
  onAddTimeZone?: (() => void) | undefined;
  renderAddTimeZoneControl?: ReactNode;
  weekStartsOn?: CalendarWeekStartsOn | undefined;
  alignDateToStart?: boolean | undefined;
  firstWeekView?: boolean | undefined;
  hourCycle?: CalendarHourCycle | undefined;
  timeZones?: CalendarGridTimeZone[] | undefined;
  temporaryTimeZoneId?: string | null | undefined;
  timeZoneLabelRef?: RefObject<HTMLDivElement | null> | undefined;
  renderTimeZoneHeader?: CalendarTimeZoneRulerHeaderRenderer | undefined;
  date: Date;
  events: CalendarViewEvent[];
  primaryCalendarId?: string | undefined;
  selectedEventId?: string | undefined;
  focusEventIds?: ReadonlySet<string> | undefined;
  restoredGroupSelection?: string[] | null | undefined;
  onClearEventSelection?: (() => void) | undefined;
  onGroupSelectionChange?: ((ids: string[] | null) => void) | undefined;
  selectAllRequest?: number | undefined;
  eventPopoverId?: string | undefined;
  loading: boolean;
  focusRequest?: number | undefined;
  openingMinuteOfDay?: number | undefined;
  inlineTimeRange?: { startMinute: number; endMinute: number } | undefined;
  nowRevealRequest?: number | undefined;
  viewSwitched?: boolean | undefined;
  flashingDateKey?: string | null | undefined;
  onSelectDate: (date: Date) => void;
  onAllDayOverflow?: ((date: Date) => void) | undefined;
  onOpenEventPopover: (event: CalendarEvent, anchor: HTMLElement) => void;
  onDoubleClickEvent?:
    | ((event: CalendarEvent, anchor: HTMLElement) => void)
    | undefined;
  onRespondToEvent?:
    | ((event: CalendarEvent, response: CalendarEventContextResponse) => void)
    | undefined;
  onSetEventAvailability?:
    | ((event: CalendarEvent, transparency: "opaque" | "transparent") => void)
    | undefined;
  onSetEventColor?:
    | ((event: CalendarEvent, colorId: GoogleEventColorId | null) => void)
    | undefined;
  blockingDestinations?: CalendarBlockingDestination[] | undefined;
  onBlockOnCalendar?:
    | ((
        event: CalendarEvent,
        destinationCalendarId: string,
        scope: CalendarEventBlockScope,
        details: CalendarEventBlockDetails,
      ) => void)
    | undefined;
  onRemoveBlock?:
    | ((event: CalendarEvent, destinationCalendarId: string) => void)
    | undefined;
  onRemoveEvent?: ((event: CalendarEvent) => void) | undefined;
  clipboardActions?:
    | {
        canCopy: (event: CalendarEvent) => boolean;
        canCut: (event: CalendarEvent) => boolean;
        copy: (events: CalendarEvent[]) => void;
        cut: (events: CalendarEvent[]) => void;
        duplicate: (events: CalendarEvent[]) => void;
        copiedEventCount?: number | undefined;
        /** Copied count when the clipboard holds availability time ranges, else 0. */
        copiedHoldCount?: number | undefined;
        pasteAt?: ((date: Date, minute: number) => void) | undefined;
      }
    | undefined;
  onMoveEvent?:
    | ((
        event: CalendarEvent,
        startAt: string,
        endAt: string,
        allDay?: boolean,
      ) => void)
    | undefined;
  onResizeEvent?: (
    event: CalendarEvent,
    startAt: string,
    endAt: string,
    anchor: HTMLElement,
  ) => void;
  onPreviewEvent?:
    | ((event: CalendarEvent, startAt: string, endAt: string) => void)
    | undefined;
  onPrefetchEvent?: ((event: CalendarEvent) => void) | undefined;
  canMoveEvent?: ((event: CalendarEvent) => boolean) | undefined;
  canCreateEvent?: boolean | undefined;
  onCreateAt: (
    date: Date,
    hour: number,
    allDay?: boolean,
    minute?: number,
    endMinute?: number,
    endDate?: Date,
  ) => void;
  onCreateAtInTimeZone?:
    | ((request: CalendarCreateInTimeZoneRequest) => void)
    | undefined;
  conflictPreviewGhosts?: readonly ConflictPreviewAlternative[] | undefined;
  activeConflictPreviewId?: string | null | undefined;
  conflictPreviewEventTitle?: string | undefined;
  onSelectConflictPreview?:
    | ((option: ConflictPreviewAlternative) => void)
    | undefined;
  phoneSwipe?: {
    days: Date[];
    preview: boolean;
    hourHeight: number | null;
    onZoom: (height: number) => void;
  };
}

const FIRST_HOUR = 0;
const LAST_HOUR = 24;
const PHONE_VISIBLE_DAYS = 3;
const PHONE_NARROW_VISIBLE_DAYS = 1;
const FULL_WEEK_VISIBLE_DAYS = 7;
const PHONE_WEEK_DAY_WIDTH = 144;
const HOUR_HEIGHT = CALENDAR_DEFAULT_HOUR_HEIGHT;
const CHIP_TITLE_LINE_HEIGHT = 13;
const CHIP_VERTICAL_RESERVED = 16;
const INITIAL_SCROLL_RETRY_LIMIT = 30;
const EVENT_MOVE_STEP_MINUTES = 15;
function nearestZonedWallTime(
  day: string,
  minute: number,
  timeZone: string,
  reference: number,
) {
  const earlier = zonedWallTimeToTimestamp(day, minute, timeZone);
  const later = zonedWallTimeToTimestamp(
    day,
    minute,
    timeZone,
    0,
    0,
    earlier + 1,
  );
  return Math.abs(later - reference) < Math.abs(earlier - reference)
    ? later
    : earlier;
}

interface EmptyCellPointerCandidate {
  pointerId: number;
  touch: boolean;
  day: Date;
  startMinute: number;
  startX: number;
  startY: number;
  dragging: boolean;
  armed?: boolean;
  selecting?: boolean;
}

interface TimedEventDayRange {
  startAt: number;
  endAt: number;
  dayStartAt: number;
  dayEndAt: number;
  dayKey: string;
}

interface EventTimePointerCandidate extends TimedEventDayRange {
  pointerId: number;
  eventId: string;
  event: CalendarEvent;
  sourceColumn: HTMLElement;
  sourceElement: HTMLElement;
  interaction: "move" | "resize" | "resizeNorth";
  lastX: number;
  lastY: number;
  stepMinutes: number;
  startX: number;
  startY: number;
  dragging: boolean;
  nativeDrag?: boolean | undefined;
  touch?: boolean;
  armed?: boolean;
  refused: boolean;
  startScrollTop: number;
  captureElement: HTMLElement;
}

interface AllDayNativeDragHandle {
  onDrop: (clientX: number, clientY: number) => void;
  onEnd: () => void;
}

/**
 * Count of an event's attendees we can email: every attendee that is not the signed-in person, not
 * a room and has a usable address.
 */
function emailableAttendeeCount(event: CalendarEvent): number {
  return (
    event.attendees?.filter(
      (attendee) =>
        !attendee.self &&
        !attendee.resource &&
        typeof attendee.email === "string",
    ).length ?? 0
  );
}

import {
  calendarPlatformModifierHeld,
  calendarPlatformShortcutText,
} from "@/lib/calendar-keyboard-shortcuts";

export function timeGridContentOffset(scrollArea: HTMLElement): number {
  const grid = scrollArea.querySelector<HTMLElement>(".calendar-time-grid");
  if (!grid) return 0;
  return (
    grid.getBoundingClientRect().top -
    scrollArea.getBoundingClientRect().top +
    scrollArea.scrollTop
  );
}

function openEventSheetTop(scrollArea: HTMLElement): number | null {
  const scrollRect = scrollArea.getBoundingClientRect();
  if (scrollRect.width <= 0) return null;
  const surfaces = scrollArea.ownerDocument.querySelectorAll<HTMLElement>(
    "#calendar-event-popover[data-state='open'], .calendar-right-rail[data-event-editor-open='true']:not([data-mobile-open='false'])",
  );
  for (const surface of surfaces) {
    const rect = surface.getBoundingClientRect();
    if (rect.height <= 0) continue;
    if (rect.width < scrollRect.width - 2) continue;
    if (rect.top <= scrollRect.top || rect.top >= scrollRect.bottom) continue;
    return rect.top;
  }
  return null;
}

const REVEAL_CHIP_RETRY_LIMIT = 30;

// Scrolls the named timed chip into the hour viewport. Returns whether the chip is laid out, so a
// caller knows to try again when the event arrives later.
function revealEventChip(scrollArea: HTMLElement, eventId: string): boolean {
  const chip = scrollArea.querySelector<HTMLElement>(
    `.calendar-event[data-event-id="${CSS.escape(eventId)}"]`,
  );
  if (!chip) return false;
  const scrollRect = scrollArea.getBoundingClientRect();
  const chipRect = chip.getBoundingClientRect();
  const stickyHeight =
    scrollArea.clientHeight - calendarHourViewportHeight(scrollArea);
  const viewportTop = scrollRect.top + stickyHeight;
  const sheetTop = openEventSheetTop(scrollArea);
  if (sheetTop !== null && sheetTop > viewportTop) {
    const sheetReveal = calendarSheetRevealScrollTop({
      scrollTop: scrollArea.scrollTop,
      viewportTop,
      viewportBottom: Math.min(scrollRect.bottom, sheetTop),
      chipTop: chipRect.top,
      chipBottom: chipRect.bottom,
    });
    if (sheetReveal !== null) {
      scrollArea.scrollTop = sheetReveal;
      return chipRect.height > 0;
    }
  }
  const next = calendarRevealScrollTop({
    scrollTop: scrollArea.scrollTop,
    viewportTop,
    viewportBottom: scrollRect.top + scrollArea.clientHeight,
    chipTop: chipRect.top,
    chipBottom: chipRect.bottom,
  });
  if (next !== null) scrollArea.scrollTop = next;
  return chipRect.height > 0;
}

const DAY_COUNT_HEADER_WEEKDAY_MAX = 13;

function CalendarWeekdayName({
  name,
  length,
  bare = false,
}: {
  name: string;
  length: CalendarWeekdayLabelLength;
  bare?: boolean;
}) {
  const { full, two, one } = calendarWeekdayLabelVariants(name);
  if (bare && length === 3) return full;
  return (
    <span className="calendar-day-header-weekday">
      {length === 3 ? full : length === 2 ? two : one}
    </span>
  );
}

function calendarWeekdayLabelForLength(
  name: string,
  length: CalendarWeekdayLabelLength,
) {
  const { full, two, one } = calendarWeekdayLabelVariants(name);
  return length === 3 ? full : length === 2 ? two : one;
}

const OPEN_LAYER_SELECTOR =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], dialog[open], [role="dialog"]:not([data-state]), [role="alertdialog"]:not([data-state])';

const timedEventFill = (
  <div className="calendar-event-fill" aria-hidden="true" />
);
const timedEventSpacer = (
  <div className="calendar-event-spacer" aria-hidden="true" />
);

const TIMED_CHIP_REVEAL_INITIAL = 32;
const TIMED_CHIP_REVEAL_STEP = 80;

export function nextTimedChipRevealCount(
  current: number,
  total: number,
): number {
  return Math.min(total, current + TIMED_CHIP_REVEAL_STEP);
}

export function CalendarGrid({
  mode,
  mobileMonthSchedule,
  decorativeDayHeaders = false,
  showWeekends = true,
  showWeekNumbers = false,
  hiddenWeekdays = [],
  showAllDaySection = true,
  onToggleAllDaySection,
  desktopHourHeight = CALENDAR_DEFAULT_HOUR_HEIGHT,
  densityZoomLevel = 0,
  onAddTimeZone,
  renderAddTimeZoneControl,
  weekStartsOn = 0,
  alignDateToStart = false,
  firstWeekView = false,
  hourCycle,
  timeZones,
  timeZoneLabelRef,
  temporaryTimeZoneId,
  renderTimeZoneHeader,
  date,
  events,
  primaryCalendarId,
  focusEventIds,
  selectedEventId,
  restoredGroupSelection,
  onClearEventSelection,
  onGroupSelectionChange,
  selectAllRequest = 0,
  eventPopoverId,
  loading,
  focusRequest = 0,
  openingMinuteOfDay,
  inlineTimeRange,
  nowRevealRequest = 0,
  viewSwitched = false,
  flashingDateKey,
  onSelectDate,
  onAllDayOverflow,
  onOpenEventPopover,
  onDoubleClickEvent,
  onRespondToEvent,
  onSetEventColor,
  blockingDestinations,
  onBlockOnCalendar,
  onRemoveBlock,
  onRemoveEvent,
  clipboardActions,
  onMoveEvent,
  onResizeEvent,
  onPreviewEvent,
  onPrefetchEvent,
  canMoveEvent,
  canCreateEvent = true,
  onCreateAt,
  onCreateAtInTimeZone,
  conflictPreviewGhosts,
  activeConflictPreviewId,
  conflictPreviewEventTitle,
  onSelectConflictPreview,
  phoneSwipe,
}: CalendarGridProps) {
  const t = useT();
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  const isHouse = useIsHouseSkin();
  const houseGrid = useHousePart("calendar.grid");
  const houseHeader = useHousePart("calendar.header");
  const houseEvent = useHousePart("calendar.event");
  // The skin part object is rebuilt on every render, so the memoized chip
  // compares its rendered values instead of the object identity.
  const houseEventSignature = Object.values(houseEvent).join("|");
  const swipePreview = phoneSwipe?.preview ?? false;
  const trackedSwipe = phoneSwipe !== undefined;
  const mobileGridVariant =
    trackedSwipe && (mode === "week" || (!isHouse && mode !== "month"))
      ? "mobile"
      : "desktop";
  const mobileTimeGrid = mobileGridVariant === "mobile";
  const weekColumnVariant =
    mode === "week" || (!isHouse && mobileTimeGrid && mode !== "day")
      ? "week"
      : "day";
  const weekColumns = weekColumnVariant === "week";
  const participantOverlays = useParticipantOverlayControls();
  const [now, setNow] = useState(() => new Date());
  const [clockReady, setClockReady] = useState(false);
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    refreshNow();
    setClockReady(true);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshNow();
    };
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        refreshNow();
        schedule();
      }, msUntilNextMinute(Date.now()));
    };
    schedule();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", refreshNow);
    window.addEventListener("pageshow", refreshNow);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", refreshNow);
      window.removeEventListener("pageshow", refreshNow);
    };
  }, []);
  const browserTimeZone = resolveValidTimeZone(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const timeZone = resolveValidTimeZone(
    timeZones?.find((candidate) => candidate.role === "primary")?.id,
    browserTimeZone,
  );
  const validTimeZones = timeZones?.filter(
    (candidate) => resolveValidTimeZone(candidate.id, "") !== "",
  );
  const rulerTimeZones =
    validTimeZones?.length &&
    timeZones?.find((candidate) => candidate.role === "primary")?.id ===
      timeZone
      ? validTimeZones
      : [{ id: timeZone, role: "primary" as const }];
  const compactRuler = mobileTimeGrid && rulerTimeZones.length === 1;
  const [skinRulerGutter, setSkinRulerGutter] = useState<number>();
  const weekRuler = mode === "week" && rulerTimeZones.length === 1;
  const rulerGutter = isHouse ? undefined : skinRulerGutter;
  const houseMobileWeek = isHouse && mobileTimeGrid && mode === "week";
  const dayRulerLayout = getDayTimeZoneRulerLayout(
    rulerTimeZones.length,
    houseMobileWeek
      ? undefined
      : compactRuler
        ? (rulerGutter ?? 8)
        : weekRuler
          ? rulerGutter
          : undefined,
  );
  const rulerLeadingTrackWidth =
    rulerTimeZones.length === 1 ? `${dayRulerLayout.width}px` : "72px";
  const createAt: CalendarGridProps["onCreateAt"] = (
    targetDate,
    hour,
    allDay = false,
    minute = 0,
    endMinute,
    endDate,
  ) => {
    if (onCreateAtInTimeZone) {
      onCreateAtInTimeZone({
        date: targetDate,
        hour,
        allDay,
        minute,
        endMinute,
        endDate,
        timeZoneId: timeZone,
      });
      return;
    }
    if (endDate) {
      onCreateAt(targetDate, hour, allDay, minute, endMinute, endDate);
      return;
    }
    onCreateAt(targetDate, hour, allDay, minute, endMinute);
  };
  const allDayCreate = useRef<AllDayCreateCandidate | null>(null);
  const [allDayCreatePreview, setAllDayCreatePreview] = useState<{
    first: string;
    last: string;
  } | null>(null);
  const finishAllDayCreateRef = useRef<(first: Date, last: Date) => void>(
    () => {},
  );
  finishAllDayCreateRef.current = (first, last) =>
    createAt(first, 9, true, 0, undefined, last);
  useEscapeCancelsDrag(allDayCreate, () => setAllDayCreatePreview(null));
  useEffect(() => {
    if (swipePreview) return;
    const dayKeyAt = (clientX: number): string | null => {
      const cells = Array.from(
        allDayRowRef.current?.querySelectorAll<HTMLElement>(
          ".calendar-all-day-cell[data-day]",
        ) ?? [],
      ).filter((cell) => cell.getBoundingClientRect().width > 0);
      const first = cells[0];
      const last = cells[cells.length - 1];
      if (!first || !last) return null;
      if (clientX < first.getBoundingClientRect().left)
        return first.dataset.day ?? null;
      const hit = cells.find((cell) => {
        const bounds = cell.getBoundingClientRect();
        return clientX >= bounds.left && clientX < bounds.right;
      });
      return (hit ?? last).dataset.day ?? null;
    };
    const orderedRange = (
      candidate: AllDayCreateCandidate,
      clientX: number,
    ) => {
      const current = dayKeyAt(clientX);
      if (!current) return null;
      return candidate.dayKey <= current
        ? { first: candidate.dayKey, last: current }
        : { first: current, last: candidate.dayKey };
    };
    const onMove = (event: PointerEvent) => {
      const candidate = allDayCreate.current;
      if (!candidate || candidate.pointerId !== event.pointerId) return;
      if (
        !candidate.dragging &&
        dragActivates({
          startX: candidate.startX,
          startY: candidate.startY,
          x: event.clientX,
          y: event.clientY,
        })
      )
        candidate.dragging = true;
      if (!candidate.dragging) return;
      const range = orderedRange(candidate, event.clientX);
      setAllDayCreatePreview((previous) =>
        !range || range.first === range.last
          ? null
          : previous?.first === range.first && previous.last === range.last
            ? previous
            : range,
      );
    };
    const onUp = (event: PointerEvent) => {
      const candidate = allDayCreate.current;
      if (!candidate || candidate.pointerId !== event.pointerId) return;
      allDayCreate.current = null;
      setAllDayCreatePreview(null);
      if (!candidate.dragging) return;
      const range = orderedRange(candidate, event.clientX);
      const first = range && parseDateKey(range.first);
      const last = range && parseDateKey(range.last);
      if (!range || range.first === range.last || !first || !last) return;
      finishAllDayCreateRef.current(first, last);
    };
    const onCancel = (event: PointerEvent) => {
      if (allDayCreate.current?.pointerId !== event.pointerId) return;
      allDayCreate.current = null;
      setAllDayCreatePreview(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [swipePreview]);
  const [groupSelection, setGroupSelection] = useState<string[] | null>(
    restoredGroupSelection ?? null,
  );
  const groupSelectionAnchorIdRef = useRef<string | null>(
    selectedEventId ?? null,
  );
  const previousSelectedEventIdRef = useRef(selectedEventId);
  const onGroupSelectionChangeRef = useRef(onGroupSelectionChange);
  onGroupSelectionChangeRef.current = onGroupSelectionChange;
  useEffect(() => {
    if (restoredGroupSelection !== undefined)
      setGroupSelection(restoredGroupSelection);
  }, [restoredGroupSelection]);
  useEffect(() => {
    if (!swipePreview) onGroupSelectionChangeRef.current?.(groupSelection);
  }, [groupSelection, swipePreview]);
  useEffect(() => {
    if (previousSelectedEventIdRef.current && !selectedEventId) {
      groupSelectionAnchorIdRef.current = null;
    } else if (selectedEventId) {
      groupSelectionAnchorIdRef.current = selectedEventId;
    }
    previousSelectedEventIdRef.current = selectedEventId;
  }, [selectedEventId]);
  useEffect(() => {
    if (swipePreview) return;
    publishAgentSelectedEventIds(groupSelection);
    return () => publishAgentSelectedEventIds(null);
  }, [groupSelection, swipePreview]);
  useEffect(() => {
    if (swipePreview) return;
    return onAgentSelectedEventIds((ids) =>
      setGroupSelection(ids.length ? [...ids] : null),
    );
  }, [swipePreview]);
  useEffect(() => {
    if (!swipePreview) return () => onGroupSelectionChangeRef.current?.(null);
  }, [swipePreview]);
  const [dayColumnWidth, setDayColumnWidth] = useState(0);
  const [weekdayLabelLength, setWeekdayLabelLength] =
    useState<CalendarWeekdayLabelLength>(3);
  const gridSurfaceRef = useRef<HTMLDivElement>(null);
  const timeGridRef = useRef<HTMLDivElement>(null);
  const timeGridScrollRef = useRef<HTMLDivElement>(null);
  const rangeHeadRef = useRef<HTMLDivElement>(null);
  const allDayRowRef = useRef<HTMLDivElement>(null);
  const allDayNativeDragRef = useRef<AllDayNativeDragHandle | null>(null);
  const previousAllDayHeightRef = useRef<number | null>(null);
  const timeGridScrollTopRef = useRef<number | null>(null);
  const timeGridContentOffsetRef = useRef<number | null>(null);
  const timeGridTimeScrollRef = useRef<number | null>(null);
  const timeGridOffsetModeRef = useRef(mode);
  const timeGridUserScrollRef = useRef(false);
  const initialScrollAppliedRef = useRef(false);
  const userScrolledRef = useRef(false);
  const userScrolledBeforeMonthRef = useRef(false);
  const initialScrollTimeZoneRef = useRef(timeZone);

  const emptyCellPointer = useRef<EmptyCellPointerCandidate | null>(null);
  const emptyCellFrame = useRef<number | null>(null);
  const stopEmptyCellPreview = () => {
    if (emptyCellFrame.current !== null) {
      cancelAnimationFrame(emptyCellFrame.current);
      emptyCellFrame.current = null;
    }
  };
  useEffect(() => stopEmptyCellPreview, []);
  const [createPreview, setCreatePreview] =
    useState<EmptyCellCreateRange | null>(null);
  const [groupSelectionBox, setGroupSelectionBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const eventTimePointer = useRef<EventTimePointerCandidate | null>(null);
  const lastTimedEventClick = useRef<{
    event: CalendarEvent;
    sourceElement: HTMLElement;
    at: number;
    count: number;
    clickConsumed: boolean;
  } | null>(null);
  const [eventTimePreview, setEventTimePreview] = useState<{
    eventId: string;
    startAt: string;
    endAt: string;
  } | null>(null);
  const [refusedDrag, setRefusedDrag] = useState<{
    eventId: string;
    x: number;
    y: number;
    pointerX: number;
    pointerY: number;
  } | null>(null);
  const [proposeTimeEvent, setProposeTimeEvent] =
    useState<CalendarEvent | null>(null);
  const moveRefused = (event: CalendarEvent) =>
    !canChangeCalendarEvent(event) || canMoveEvent?.(event) === false;
  const eventTimeFrame = useRef<number | null>(null);
  const eventTimeRender = useRef<() => void>(() => {});
  const stopEventTimePreview = () => {
    if (eventTimeFrame.current !== null)
      cancelAnimationFrame(eventTimeFrame.current);
    eventTimeFrame.current = null;
    setEventTimePreview(null);
    setRefusedDrag(null);
  };
  const [touchHold] = useState(createCalendarTouchHold);
  const cancelEventTimeGesture = (candidate: EventTimePointerCandidate) => {
    eventTimePointer.current = null;
    touchHold.end(candidate.pointerId);
    stopEventTimePreview();
    onPreviewEvent?.(
      candidate.event,
      candidate.event.startAt,
      candidate.event.endAt,
    );
    if (candidate.captureElement.hasPointerCapture(candidate.pointerId))
      candidate.captureElement.releasePointerCapture(candidate.pointerId);
  };
  useEffect(
    () => () => {
      if (eventTimeFrame.current !== null)
        cancelAnimationFrame(eventTimeFrame.current);
    },
    [],
  );
  useEffect(() => {
    const surface = gridSurfaceRef.current;
    return surface ? touchHold.attach(surface) : undefined;
  }, [touchHold, mode]);
  const [isPhone, setIsPhone] = useState(
    () => typeof window !== "undefined" && isCalendarPhoneViewport(),
  );
  const [isTouchMobilePortrait, setIsTouchMobilePortrait] = useState(
    () =>
      typeof window !== "undefined" && isCalendarTouchMobilePortraitViewport(),
  );
  const [isTabletShell, setIsTabletShell] = useState(
    () => typeof window !== "undefined" && isCalendarTabletShellViewport(),
  );
  const [phoneAllDayOverflowDayKey, setPhoneAllDayOverflowDayKey] = useState<
    string | null
  >(null);
  const [touchHourHeight, setTouchHourHeight] = useState<number | null>(null);
  useEffect(() => setTouchHourHeight(null), [densityZoomLevel]);
  const pinchAnchorRef = useRef<{ hour: number; clientY: number } | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      setSkinRulerGutter(
        !isHouse && (compactRuler || weekRuler) && gridSurfaceRef.current
          ? Number.parseFloat(
              getComputedStyle(gridSurfaceRef.current).getPropertyValue(
                compactRuler
                  ? "--calendar-compact-ruler-gutter"
                  : "--calendar-week-ruler-gutter",
              ),
            ) || undefined
          : undefined,
      );
      setIsPhone(isCalendarPhoneViewport());
      setIsTouchMobilePortrait(isCalendarTouchMobilePortraitViewport());
      setIsTabletShell(isCalendarTabletShellViewport());
    };
    update();
    return subscribeCalendarViewport(update);
  }, [isHouse, compactRuler, weekRuler, mode]);
  const stickyPhoneBands = isPhone && mode !== "month";
  const bareRulerHeader =
    !isHouse && compactRuler && (isTabletShell || rulerGutter !== undefined);
  useEffect(() => {
    if (!stickyPhoneBands || swipePreview) setPhoneAllDayOverflowDayKey(null);
  }, [stickyPhoneBands, mode, swipePreview]);
  useEffect(() => {
    if (!phoneAllDayOverflowDayKey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhoneAllDayOverflowDayKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phoneAllDayOverflowDayKey]);
  const defaultHourHeight =
    isTouchMobilePortrait && mode !== "month"
      ? 100
      : isPhone || isTabletShell
        ? CALENDAR_DEFAULT_HOUR_HEIGHT
        : desktopHourHeight;
  const hourDensityLevel = densityZoomLevel;
  const [viewportHeight, setViewportHeight] = useState(0);
  const [phoneScrollWidth, setPhoneScrollWidth] = useState(0);
  const phoneViewportWidth =
    phoneScrollWidth || (typeof window !== "undefined" ? window.innerWidth : 0);
  const phoneVisibleDays = Math.min(
    calendarDayCountFromViewMode(mode) ?? FULL_WEEK_VISIBLE_DAYS,
    mobileTimeGrid && mode === "week"
      ? FULL_WEEK_VISIBLE_DAYS
      : phoneViewportWidth > 0 && phoneViewportWidth < 360
        ? PHONE_NARROW_VISIBLE_DAYS
        : isTabletShell
          ? FULL_WEEK_VISIBLE_DAYS
          : PHONE_VISIBLE_DAYS,
  );
  const availableDayWidth =
    (phoneScrollWidth - dayRulerLayout.width) / phoneVisibleDays;
  const phoneWeekReadableColumns = houseMobileWeek && phoneViewportWidth <= 700;
  const phoneDayWidth = Math.max(
    16,
    phoneWeekReadableColumns
      ? PHONE_WEEK_DAY_WIDTH
      : compactRuler && rulerGutter !== undefined
        ? availableDayWidth
        : Math.floor(availableDayWidth),
  );
  const phoneScrollsDayColumns = isPhone && mode !== "day" && mode !== "month";
  useLayoutEffect(() => {
    const scrollArea = timeGridScrollRef.current;
    if (mode === "month" || !scrollArea) return;
    const measure = () => {
      const nextHeight = calendarHourViewportHeight(scrollArea);
      publishCalendarHourDensityBounds(
        calendarHourDensityBounds(nextHeight, defaultHourHeight),
      );
      setViewportHeight((current) =>
        calendarHourHeight(hourDensityLevel, current, defaultHourHeight) ===
        calendarHourHeight(hourDensityLevel, nextHeight, defaultHourHeight)
          ? current
          : nextHeight,
      );
      if (phoneScrollsDayColumns) setPhoneScrollWidth(scrollArea.clientWidth);
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(scrollArea);
    for (const band of calendarStickyBands(scrollArea)) observer?.observe(band);
    return () => observer?.disconnect();
  }, [
    mode,
    loading,
    stickyPhoneBands,
    hourDensityLevel,
    defaultHourHeight,
    phoneScrollsDayColumns,
  ]);
  const hourHeight =
    phoneSwipe?.hourHeight ??
    touchHourHeight ??
    calendarHourHeight(hourDensityLevel, viewportHeight, defaultHourHeight);
  const previousHourHeightRef = useRef(hourHeight);
  // The opening scroll is scheduled for a frame after the effect that arms it, and the viewport
  // measurement lands in between: it must read the hour height as of the frame, not the render
  // that armed it (a stale first-render height made the target non-positive, so the week
  // opened at midnight).
  const hourHeightRef = useRef(hourHeight);
  hourHeightRef.current = hourHeight;
  useLayoutEffect(() => {
    const previous = previousHourHeightRef.current;
    previousHourHeightRef.current = hourHeight;
    const scrollArea = timeGridScrollRef.current;
    if (previous === hourHeight || !scrollArea) return;
    const anchor = pinchAnchorRef.current;
    const grid = scrollArea.querySelector<HTMLElement>(".calendar-time-grid");
    if (anchor && grid) {
      const contentTop =
        grid.getBoundingClientRect().top + scrollArea.scrollTop;
      scrollArea.scrollTop =
        anchor.hour * hourHeight + contentTop - anchor.clientY;
      pinchAnchorRef.current = null;
    } else {
      // Before the opening scroll lands there is no position to preserve.
      if (!initialScrollAppliedRef.current) return;
      scrollArea.scrollTop = (scrollArea.scrollTop / previous) * hourHeight;
    }
    timeGridScrollTopRef.current = scrollArea.scrollTop;
  }, [hourHeight, isPhone]);
  useEffect(() => {
    if (mode === "month" || swipePreview) return;
    return () => publishCalendarHourDensityBounds(null);
  }, [mode, swipePreview]);
  useLayoutEffect(() => {
    const row = allDayRowRef.current;
    const scroller = timeGridScrollRef.current;
    if (loading) return;
    if (!row || !scroller) {
      previousAllDayHeightRef.current = null;
      return;
    }
    const height = row.getBoundingClientRect().height;
    const previousHeight = previousAllDayHeightRef.current;
    previousAllDayHeightRef.current = height;
    if (previousHeight !== null && timeGridScrollTopRef.current !== null) {
      const heightChange = height - previousHeight;
      scroller.scrollTop += heightChange;
      timeGridScrollTopRef.current = scroller.scrollTop;
    }
  }, [showAllDaySection, loading, mode]);
  useLayoutEffect(() => {
    const scrollArea = timeGridScrollRef.current;
    if (!scrollArea) return;
    const nextOffset = stickyPhoneBands ? timeGridContentOffset(scrollArea) : 0;
    const previousOffset = timeGridContentOffsetRef.current;
    timeGridContentOffsetRef.current = nextOffset;
    const modeChanged = timeGridOffsetModeRef.current !== mode;
    timeGridOffsetModeRef.current = mode;
    if (modeChanged) {
      timeGridTimeScrollRef.current = null;
      return;
    }
    if (previousOffset === null || previousOffset === nextOffset) return;
    const timeScroll =
      timeGridTimeScrollRef.current ??
      (timeGridScrollTopRef.current ?? scrollArea.scrollTop) - previousOffset;
    scrollArea.scrollTop = timeScroll + nextOffset;
    timeGridTimeScrollRef.current = timeScroll;
    timeGridScrollTopRef.current = scrollArea.scrollTop;
  }, [stickyPhoneBands, mode]);
  useLayoutEffect(() => {
    if (mode !== "day") return;
    const scrollArea = timeGridScrollRef.current;
    if (!scrollArea) return;

    const updateDayColumnWidth = () => {
      const availableWidth = scrollArea.clientWidth - dayRulerLayout.width;
      const nextWidth = Math.max(16, Math.floor(availableWidth));
      setDayColumnWidth((currentWidth) =>
        currentWidth === nextWidth ? currentWidth : nextWidth,
      );
    };
    updateDayColumnWidth();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateDayColumnWidth);
    observer?.observe(scrollArea);
    window.addEventListener("resize", updateDayColumnWidth);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateDayColumnWidth);
    };
  }, [mode, dayRulerLayout.width]);
  // The header weekday follows the measured column, so a narrow pane or phone never overprints
  // neighbouring headers: 3, then 2, then 1 character.
  useLayoutEffect(() => {
    const cell = rangeHeadRef.current?.querySelector<HTMLElement>(
      ".calendar-day-header",
    );
    if (!cell) return;
    const update = () => {
      const width = cell.getBoundingClientRect().width;
      // An unmeasured (hidden or detached) column keeps the last label length.
      if (width <= 0) return;
      const reservedWidth =
        Number.parseFloat(
          getComputedStyle(cell).getPropertyValue(
            "--calendar-weekday-reserved-width",
          ),
        ) || 0;
      setWeekdayLabelLength(pickWeekdayLabelLength(width - reservedWidth));
    };
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(cell);
    return () => observer?.disconnect();
  }, [mode, loading, dayColumnWidth]);
  useLayoutEffect(() => {
    if (focusRequest === 0 || swipePreview) return;
    const surface = gridSurfaceRef.current;
    if (!surface || surface.getClientRects().length === 0) return;
    surface.focus({ preventScroll: true });
  }, [focusRequest]);
  // The opening scroll anchors on the current time; an event the URL names (or one an agent just
  // created and opened) can sit hours away from it, so it is revealed once the opening scroll has
  // settled and again whenever the named event first shows up in the data.
  const revealedEventIdRef = useRef<string | null>(null);
  const selectedEvent = selectedEventId
    ? events.find((event) => event.id === selectedEventId)
    : undefined;
  const selectedEventShown = Boolean(selectedEvent);
  const selectedEventRevealKey = selectedEvent
    ? `${selectedEvent.id}:${selectedEvent.startAt}`
    : null;
  const revealSelectedEventRef = useRef(() => {});
  const revealRetryRef = useRef(0);
  const revealChipRetryRef = useRef(0);
  revealSelectedEventRef.current = () => {
    const scrollArea = timeGridScrollRef.current;
    if (
      mode === "month" ||
      !scrollArea ||
      !selectedEventId ||
      selectedEventId === CREATE_PLACEHOLDER_EVENT_ID ||
      !selectedEventRevealKey ||
      revealedEventIdRef.current === selectedEventRevealKey ||
      !initialScrollAppliedRef.current
    )
      return;
    if (!revealEventChip(scrollArea, selectedEventId)) {
      if (revealChipRetryRef.current < REVEAL_CHIP_RETRY_LIMIT) {
        revealChipRetryRef.current += 1;
        requestAnimationFrame(() => revealSelectedEventRef.current());
      }
      return;
    }
    const sheetExpected =
      Boolean(eventPopoverId) &&
      (isPhone || isTabletShell || isTouchMobilePortrait);
    if (
      sheetExpected &&
      openEventSheetTop(scrollArea) === null &&
      revealRetryRef.current < 4
    ) {
      revealRetryRef.current += 1;
      requestAnimationFrame(() => revealSelectedEventRef.current());
      return;
    }
    revealRetryRef.current = 0;
    revealChipRetryRef.current = 0;
    revealedEventIdRef.current = selectedEventRevealKey;
    timeGridScrollTopRef.current = scrollArea.scrollTop;
  };
  useLayoutEffect(() => {
    revealRetryRef.current = 0;
    revealChipRetryRef.current = 0;
    revealSelectedEventRef.current();
  }, [
    selectedEventId,
    selectedEventRevealKey,
    selectedEventShown,
    mode,
    loading,
  ]);
  const focusHourRef = useRef<number | undefined>(undefined);
  const inlineStartMinute = inlineTimeRange?.startMinute;
  const previousModeRef = useRef(mode);
  useLayoutEffect(() => {
    const previousMode = previousModeRef.current;
    previousModeRef.current = mode;
    const scrollArea = timeGridScrollRef.current;
    if (!scrollArea) return;
    if (
      previousMode === "month" &&
      mode !== "month" &&
      !userScrolledBeforeMonthRef.current &&
      !isPhone &&
      !loading &&
      !swipePreview
    ) {
      const maxTop = Math.max(
        0,
        scrollArea.scrollHeight - scrollArea.clientHeight,
      );
      scrollArea.scrollTop = maxTop;
      timeGridScrollTopRef.current = scrollArea.scrollTop;
      timeGridTimeScrollRef.current =
        scrollArea.scrollTop -
        (stickyPhoneBands ? timeGridContentOffset(scrollArea) : 0);
      initialScrollAppliedRef.current = true;
      return;
    }
    if (loading) {
      const hourHeight = hourHeightRef.current;
      if (openingMinuteOfDay !== undefined && hourHeight > 0) {
        scrollArea.scrollTop = calendarInitialScrollTop({
          currentMinuteOfDay: openingMinuteOfDay,
          hourHeight,
          viewportHeight: calendarHourViewportHeight(scrollArea),
        });
      }
      return;
    }
    if (swipePreview) {
      initialScrollAppliedRef.current = true;
      timeGridScrollTopRef.current = scrollArea.scrollTop;
      return;
    }
    // A new primary zone moves the now line, so the saved position is stale: re-run the opening
    // anchor. Secondary zones are not in this dependency list and keep the user's scroll.
    if (initialScrollTimeZoneRef.current !== timeZone) {
      initialScrollTimeZoneRef.current = timeZone;
      timeGridScrollTopRef.current = null;
    }
    if (inlineStartMinute !== undefined) timeGridScrollTopRef.current = null;
    if (timeGridScrollTopRef.current !== null) {
      scrollArea.scrollTop = timeGridScrollTopRef.current;
      initialScrollAppliedRef.current = true;
      return;
    }
    let retryCount = 0;
    let frame: number | null = null;
    // Until the initial scroll has been applied, a scroll event is not the user's
    // choice: the browser emits one while the grid is still laying out, and recording
    // it would pin the grid at 0 forever (the week view then opened showing midnight
    // instead of the current time - measured on the served build, scrollTop 0 after
    // 28s). The scroll handler ignores events until this flips.
    initialScrollAppliedRef.current = false;
    const stopForUserScroll = () => {
      timeGridScrollTopRef.current = scrollArea.scrollTop;
      initialScrollAppliedRef.current = true;
      cleanup();
    };
    // A scroll to a position this effect did not set (a programmatic scrollIntoView, an
    // assistive-tech or automation scroll) is a choice too: letting the queued opening scroll
    // snap it back to the now line moves chips out from under a pointer that was just aimed at
    // them, so a press on a chip lands on the empty grid and starts a new event. The browser's
    // own layout-time scrolls only ever restate or clamp the position we assigned.
    let assignedScrollTop = scrollArea.scrollTop;
    let scrollCheckFrame: number | null = null;
    const onScroll = () => {
      if (!listenersActive) return;
      const top = scrollArea.scrollTop;
      const maxTop = scrollArea.scrollHeight - scrollArea.clientHeight;
      if (Math.abs(top - assignedScrollTop) > 1 && top < maxTop - 1) {
        userScrolledRef.current = true;
        userScrolledBeforeMonthRef.current = true;
        stopForUserScroll();
        return;
      }
      if (scrollCheckFrame !== null) return;
      scrollCheckFrame = requestAnimationFrame(() => {
        scrollCheckFrame = null;
        if (!listenersActive) return;
        const nextTop = scrollArea.scrollTop;
        const nextMaxTop = scrollArea.scrollHeight - scrollArea.clientHeight;
        if (
          Math.abs(nextTop - assignedScrollTop) <= 1 ||
          nextTop >= nextMaxTop - 1
        )
          return;
        userScrolledRef.current = true;
        userScrolledBeforeMonthRef.current = true;
        stopForUserScroll();
      });
    };
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY !== 0 && !event.ctrlKey && !event.metaKey)
        stopForUserScroll();
    };
    const onTouchStart = () => stopForUserScroll();
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary) return;
      stopForUserScroll();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      )
        return;
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        stopForUserScroll();
    };
    let listenersActive = true;
    let contentObserver: ResizeObserver | null = null;
    const cleanup = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      if (scrollCheckFrame !== null) cancelAnimationFrame(scrollCheckFrame);
      scrollCheckFrame = null;
      contentObserver?.disconnect();
      contentObserver = null;
      if (!listenersActive) return;
      listenersActive = false;
      scrollArea.removeEventListener("wheel", onWheel);
      scrollArea.removeEventListener("scroll", onScroll);
      scrollArea.removeEventListener("touchstart", onTouchStart);
      scrollArea.removeEventListener("pointerdown", onPointerDown);
      scrollArea.removeEventListener("keydown", onKeyDown);
    };
    scrollArea.addEventListener("wheel", onWheel, { passive: true });
    scrollArea.addEventListener("scroll", onScroll, { passive: true });
    scrollArea.addEventListener("touchstart", onTouchStart, { passive: true });
    scrollArea.addEventListener("pointerdown", onPointerDown);
    scrollArea.addEventListener("keydown", onKeyDown);
    const markInitialScroll = (state: string, detail?: string) => {
      if (scrollArea.dataset.initialScroll !== state)
        scrollArea.dataset.initialScroll = state;
      // The numbers the opening scroll used, so a measurement run can read the anchor, the band and
      // the hour height off the page instead of re-deriving them (see calendarInitialScrollDetail).
      if (scrollArea.dataset.initialScrollDetail === detail) return;
      if (detail === undefined) delete scrollArea.dataset.initialScrollDetail;
      else scrollArea.dataset.initialScrollDetail = detail;
    };
    markInitialScroll("pending");
    const applyInitialScroll = () => {
      frame = null;
      const currentWallTime = wallTimeAt(new Date(), timeZone);
      const currentMinuteOfDay =
        currentWallTime.hour * 60 + currentWallTime.minute;
      const hourHeight = hourHeightRef.current;
      const selectedKey = dateKey(date);
      const todayKeyForScroll = dateKeyAtTimeZone(new Date(), timeZone);
      const scrollStyle = getComputedStyle(scrollArea);
      const compactOpeningHour = Number.parseFloat(
        scrollStyle.getPropertyValue("--calendar-compact-opening-hour"),
      );
      const compactNowAnchor = Number.parseFloat(
        scrollStyle.getPropertyValue("--calendar-compact-now-anchor"),
      );
      const phoneNowInset = Number.parseFloat(
        scrollStyle.getPropertyValue("--calendar-phone-now-inset") || "10px",
      );
      const viewSwitchAnchor = Number.parseFloat(
        scrollStyle.getPropertyValue("--calendar-compact-switch-anchor"),
      );
      const reopenAtNow =
        viewSwitched && !isTabletShell && Number.isFinite(viewSwitchAnchor);
      const revealCurrentTime =
        (nowRevealRequest > 0 || reopenAtNow) &&
        selectedKey === todayKeyForScroll;
      const defaultWeekOpeningHour =
        isTabletShell || Number.isFinite(compactOpeningHour)
          ? compactOpeningHour
          : 5.75;
      const useWeekOpeningHour =
        mobileTimeGrid &&
        !revealCurrentTime &&
        openingMinuteOfDay === undefined &&
        (!isTabletShell || selectedKey !== todayKeyForScroll) &&
        Number.isFinite(defaultWeekOpeningHour);
      const todayWeekOpeningHour = Number.parseFloat(
        scrollStyle.getPropertyValue("--calendar-today-week-opening-hour"),
      );
      const useTodayWeekOpeningHour =
        firstWeekView &&
        mode === "week" &&
        isTabletShell &&
        !revealCurrentTime &&
        openingMinuteOfDay === undefined &&
        selectedKey === todayKeyForScroll &&
        Number.isFinite(todayWeekOpeningHour);
      const openingHour =
        focusHourRef.current ??
        (useWeekOpeningHour
          ? defaultWeekOpeningHour
          : useTodayWeekOpeningHour
            ? todayWeekOpeningHour
            : undefined);
      const targetScrollTop =
        inlineStartMinute !== undefined
          ? (inlineStartMinute / 60) * hourHeight
          : openingHour !== undefined
            ? openingHour * hourHeight
            : openingMinuteOfDay !== undefined
              ? calendarInitialScrollTop({
                  currentMinuteOfDay: openingMinuteOfDay,
                  hourHeight,
                  viewportHeight: calendarHourViewportHeight(scrollArea),
                })
              : mobileTimeGrid && isTabletShell
                ? calendarInitialScrollTop({
                    currentMinuteOfDay,
                    hourHeight,
                    viewportHeight: calendarHourViewportHeight(scrollArea),
                    viewportAnchor: compactNowAnchor,
                  })
                : isTouchMobilePortrait && !revealCurrentTime
                  ? selectedKey !== todayKeyForScroll
                    ? Math.round(11.5 * hourHeight)
                    : isPhone
                      ? Math.max(
                          0,
                          Math.round(
                            (currentMinuteOfDay / 60) * hourHeight -
                              phoneNowInset,
                          ),
                        )
                      : 50
                  : calendarInitialScrollTop({
                      currentMinuteOfDay,
                      hourHeight,
                      viewportHeight: calendarHourViewportHeight(scrollArea),
                      viewportAnchor: reopenAtNow
                        ? viewSwitchAnchor
                        : compactNowAnchor,
                    });
      scrollArea.scrollTop = targetScrollTop;
      const appliedScrollTop = scrollArea.scrollTop;
      assignedScrollTop = appliedScrollTop;
      const bandHeight =
        (scrollArea.parentElement
          ?.querySelector<HTMLElement>(".calendar-range-head")
          ?.getBoundingClientRect().height ?? 0) +
        (scrollArea.parentElement
          ?.querySelector<HTMLElement>(".calendar-all-day-row")
          ?.getBoundingClientRect().height ?? 0);
      const detail = calendarInitialScrollDetail({
        minuteOfDay: currentMinuteOfDay,
        hourHeight,
        viewportHeight: calendarHourViewportHeight(scrollArea),
        headerHeight: bandHeight,
        target: targetScrollTop,
        applied: appliedScrollTop,
      });
      // Two states look like "nothing to do" and are not: the hour height may not be
      // measured yet, which makes the target non-positive, and the content may still be
      // shorter than the viewport, where the browser clamps the target to 0. Both were
      // leaving the week grid at scrollTop 0 on the served build. Neither may be accepted
      // as success; the observer below re-arms the attempt when the grid grows.
      const hourHeightKnown = Number.isFinite(hourHeight) && hourHeight > 0;
      const contentCanScroll =
        scrollArea.scrollHeight > scrollArea.clientHeight + 1;
      if (!hourHeightKnown) {
        retryCount += 1;
        markInitialScroll("pending:no-hour-height");
        frame = requestAnimationFrame(applyInitialScroll);
        return;
      }
      // In a hidden tab no frame will ever come back, so a scrollable grid takes the position
      // the browser gave it instead of reporting "pending:clamped" forever. The observer still
      // re-arms when the content is too short to scroll at all.
      const hiddenCanSettle =
        contentCanScroll && document.visibilityState === "hidden";
      if (
        targetScrollTop <= 0 ||
        appliedScrollTop >= targetScrollTop - 1 ||
        hiddenCanSettle ||
        (contentCanScroll && retryCount >= INITIAL_SCROLL_RETRY_LIMIT)
      ) {
        timeGridScrollTopRef.current = appliedScrollTop;
        initialScrollAppliedRef.current = true;
        markInitialScroll(`applied:${Math.round(appliedScrollTop)}`, detail);
        cleanup();
        revealSelectedEventRef.current();
        return;
      }
      retryCount += 1;
      markInitialScroll(
        contentCanScroll ? "pending:clamped" : "pending:content-short",
        detail,
      );
      // A hidden tab never runs a frame; the ResizeObserver above re-arms the attempt when
      // the grid grows, and a frame left queued here would just sit unrun.
      if (document.visibilityState !== "hidden")
        frame = requestAnimationFrame(applyInitialScroll);
    };
    const scheduleInitialScroll = () => {
      if (document.visibilityState === "hidden") {
        frame = null;
        applyInitialScroll();
        return;
      }
      frame = requestAnimationFrame(applyInitialScroll);
    };
    // The grid's own content can grow after this effect runs (events load, the all-day band
    // re-measures). Watching it means a late layout still gets the initial position instead of
    // leaving the view at midnight.
    if (typeof ResizeObserver !== "undefined") {
      const content =
        scrollArea.querySelector(".calendar-time-grid") ??
        scrollArea.firstElementChild;
      if (content) {
        contentObserver = new ResizeObserver(() => {
          if (initialScrollAppliedRef.current) return;
          retryCount = 0;
          if (frame === null) scheduleInitialScroll();
        });
        contentObserver.observe(content);
      }
    }
    scheduleInitialScroll();
    return cleanup;
  }, [
    loading,
    mode,
    timeZone,
    swipePreview,
    inlineStartMinute,
    mobileTimeGrid,
    nowRevealRequest,
  ]);
  const suppressEventClick = useRef<{
    eventId: string;
    expiresAt: number;
  } | null>(null);
  const shouldSuppressEventClick = (eventId: string) => {
    const suppressed = suppressEventClick.current;
    suppressEventClick.current = null;
    return (
      suppressed?.eventId === eventId &&
      suppressed.expiresAt >= performance.now()
    );
  };
  const suppressClickForEvent = (eventId: string) => {
    suppressEventClick.current = {
      eventId,
      expiresAt: performance.now() + 500,
    };
  };
  const clearSuppressedEventClick = () => {
    suppressEventClick.current = null;
  };
  useEscapeCancelsDrag(eventTimePointer, (candidate) => {
    suppressClickForEvent(candidate.eventId);
    cancelEventTimeGesture(candidate);
  });
  useEscapeCancelsDrag(emptyCellPointer, () => {
    setCreatePreview(null);
    setGroupSelectionBox(null);
  });
  const dayCopyGroups =
    mode === "day" ? calendarDayEventCopyGroups(events) : null;
  const visibleEvents = useMemo(
    () =>
      deduplicateCalendarViewEvents(
        events
          .filter(
            (event) => event.calendarVisible && event.status !== "cancelled",
          )
          .map((event) =>
            event.id === eventTimePreview?.eventId
              ? {
                  ...event,
                  startAt: eventTimePreview.startAt,
                  endAt: eventTimePreview.endAt,
                }
              : event,
          ),
        primaryCalendarId,
      ),
    [events, eventTimePreview, primaryCalendarId],
  );
  const openEventPopoverFromGrid = (
    event: CalendarEvent,
    anchor: HTMLElement,
  ) => {
    groupSelectionAnchorIdRef.current = event.id;
    onOpenEventPopover(event, anchor);
  };
  const getTimedEventMenuProps = (eventId: string) => {
    const event = visibleEvents.find(
      (candidate) =>
        candidate.id === eventId &&
        !candidate.holdGroupId &&
        !isCalendarEventMultiDay(candidate),
    );
    if (!event) return null;
    return {
      event,
      children: <></>,
      ...clipboardMenuProps(event, events, groupSelection, clipboardActions),
      ...(onRespondToEvent === undefined
        ? {}
        : { onRespond: onRespondToEvent }),
      ...(onSetEventColor === undefined ? {} : { onSetEventColor }),
      calendarDefaultColorLabel: t("calendarStudio.useCalendarColor"),
      ...(onSetEventColor === undefined
        ? {}
        : {
            onUseCalendarColor: (target: CalendarEvent) =>
              onSetEventColor(target, null),
          }),
      blockingDestinations: blockingDestinationsForEvent(
        event,
        blockingDestinations,
      ),
      ...(onBlockOnCalendar === undefined ? {} : { onBlockOnCalendar }),
      ...(onRemoveBlock === undefined ? {} : { onRemoveBlock }),
      ...(onRemoveEvent === undefined ? {} : { onRemove: onRemoveEvent }),
      emailParticipantsLabel: t("calendarStudio.emailParticipants", {
        count: emailableAttendeeCount(event),
      }),
      emailParticipantsShortcut: t("calendarStudio.emailParticipantsShortcut"),
      ...participantOverlayMenuProps(participantOverlays, t, event),
    } satisfies CalendarEventContextMenuProps;
  };
  const selectEventWithModifier = (
    eventId: string,
    click: ReactMouseEvent<HTMLElement>,
  ) => {
    const modifier = click.metaKey || click.ctrlKey;
    if (!modifier && !click.shiftKey) return false;
    click.preventDefault();
    click.stopPropagation();
    if (click.shiftKey) {
      const anchorId =
        groupSelectionAnchorIdRef.current ??
        selectedEventId ??
        groupSelection?.[0];
      const orderedEvents = visibleEvents
        .filter((event) => !event.allDay)
        .sort(
          (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
        );
      const anchorIndex = orderedEvents.findIndex(
        (event) => event.id === anchorId,
      );
      const targetIndex = orderedEvents.findIndex(
        (event) => event.id === eventId,
      );
      if (anchorIndex < 0 || targetIndex < 0) {
        groupSelectionAnchorIdRef.current = eventId;
        setGroupSelection([eventId]);
      } else {
        setGroupSelection(
          orderedEvents
            .slice(
              Math.min(anchorIndex, targetIndex),
              Math.max(anchorIndex, targetIndex) + 1,
            )
            .map((event) => event.id),
        );
      }
      return true;
    }

    if (!groupSelectionAnchorIdRef.current) {
      groupSelectionAnchorIdRef.current =
        selectedEventId ?? groupSelection?.[0] ?? eventId;
    }
    setGroupSelection((current) => {
      const selected = current ?? (selectedEventId ? [selectedEventId] : []);
      return selected.includes(eventId)
        ? selected.filter((id) => id !== eventId)
        : [...selected, eventId];
    });
    return true;
  };
  // The effective hidden set is needed by the select-all effect below and by
  // the day/week layout after the month branch, so compute it before either.
  // `calendarHiddenWeekdays` folds the legacy weekend flag in and caps the set
  // so the view can never hide its last visible weekday.
  const hiddenWeekdaySet = new Set<number>(
    calendarHiddenWeekdays({
      showWeekends,
      hiddenWeekdays: [...hiddenWeekdays] as CalendarWeekday[],
    }),
  );
  // One select-all path for the grid's own ⌘A and the command menu. The menu
  // only requests it (`selectAllRequest`); this keeps the grid's actual selection
  // the single source of truth and reuses the same filtered, deduplicated and
  // hidden-weekday-aware projection for both triggers.
  const selectAllInViewRef = useRef<() => void>(() => {});
  selectAllInViewRef.current = () => {
    const periodDays =
      mode === "day"
        ? [date]
        : visibleDays(
            mode,
            date,
            weekStartsOn,
            alignDateToStart,
            showWeekends,
            hiddenWeekdays,
          );
    const displayedDays =
      mode === "day"
        ? periodDays
        : periodDays.filter((day) => !hiddenWeekdaySet.has(day.getDay()));
    setGroupSelection([
      ...new Set(
        visibleEvents
          .filter((item) =>
            displayedDays.some((day) => overlapsDay(item, day, timeZone)),
          )
          .map((item) => item.id),
      ),
    ]);
  };
  useEffect(() => {
    if (swipePreview) return;
    const onSelectAll = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        !calendarPlatformModifierHeld(event) ||
        event.key.toLowerCase() !== "a" ||
        document.querySelector(OPEN_LAYER_SELECTOR)
      )
        return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.isContentEditable ||
          active.closest('[contenteditable]:not([contenteditable="false"])') ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName))
      )
        return;
      event.preventDefault();
      selectAllInViewRef.current();
    };
    window.addEventListener("keydown", onSelectAll);
    return () => window.removeEventListener("keydown", onSelectAll);
  }, [swipePreview]);
  // Fire only when the counter changes so a re-render (for example the loading
  // placeholder swapping for the grid) does not re-run the selection.
  const handledSelectAllRequestRef = useRef(selectAllRequest);
  useEffect(() => {
    if (selectAllRequest === handledSelectAllRequestRef.current) return;
    handledSelectAllRequestRef.current = selectAllRequest;
    if (!swipePreview) selectAllInViewRef.current();
  }, [selectAllRequest]);
  const hasGroupSelection = groupSelection !== null;
  useEffect(() => {
    if (!hasGroupSelection || swipePreview) return;
    const onEscape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        document.activeElement !== document.body ||
        document.querySelector(
          `[data-calendar-event-editor], ${OPEN_LAYER_SELECTOR}`,
        )
      )
        return;
      event.preventDefault();
      setGroupSelection(null);
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [hasGroupSelection, swipePreview]);
  const hoverPoint = useRef<{ x: number; y: number } | null>(null);
  const toggleContext = useRef({ visibleEvents, selectedEventId });
  toggleContext.current = { visibleEvents, selectedEventId };
  useEffect(() => {
    if (swipePreview) return;
    const onPointerMove = (pointer: PointerEvent) => {
      if (pointer.pointerType === "mouse")
        hoverPoint.current = { x: pointer.clientX, y: pointer.clientY };
    };
    const onToggleHighlighted = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.key.toLowerCase() !== "x" ||
        !hoverPoint.current ||
        document.querySelector(OPEN_LAYER_SELECTOR)
      )
        return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.isContentEditable ||
          active.closest('[contenteditable]:not([contenteditable="false"])') ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName))
      )
        return;
      const hovered = document
        .elementsFromPoint(hoverPoint.current.x, hoverPoint.current.y)
        .map((element) =>
          element.closest<HTMLElement>(
            ".calendar-event[data-event-id], .calendar-month-event[data-event-id]",
          ),
        )
        .find((element) => element !== null);
      const eventId = hovered?.dataset.eventId;
      const { visibleEvents: shown, selectedEventId: focusedId } =
        toggleContext.current;
      if (!eventId || !shown.some((item) => item.id === eventId)) return;
      event.preventDefault();
      setGroupSelection((current) => {
        const selected = current ?? (focusedId ? [focusedId] : []);
        return selected.includes(eventId)
          ? selected.filter((id) => id !== eventId)
          : [...selected, eventId];
      });
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("keydown", onToggleHighlighted);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onToggleHighlighted);
    };
  }, [swipePreview]);
  const dateRange = visibleDays(
    mode,
    date,
    weekStartsOn,
    alignDateToStart,
    showWeekends,
    hiddenWeekdays,
  );
  const rangeDays =
    mode === "week"
      ? dateRange.filter((day) => !hiddenWeekdaySet.has(day.getDay()))
      : dateRange;
  const phonePageStart =
    mode === "week"
      ? (visibleDays(
          "day",
          date,
          weekStartsOn,
          false,
          showWeekends,
          hiddenWeekdays,
        )[0] ?? date)
      : (rangeDays[0] ?? date);
  const days =
    phoneSwipe?.days ??
    (isPhone && mode !== "day" && mode !== "month"
      ? Array.from(
          { length: Math.min(phoneVisibleDays, rangeDays.length) },
          (_, index) =>
            shiftVisibleDays(
              phonePageStart,
              index,
              showWeekends,
              hiddenWeekdays,
            ),
        )
      : rangeDays);
  const selectionRangeKey = [
    mode,
    dateKey(dateRange[0] ?? date),
    dateRange.length,
    showWeekends ? "weekends" : "weekdays",
    hiddenWeekdays.join(","),
  ].join(":");
  const selectionRangeKeyRef = useRef(selectionRangeKey);
  useEffect(() => {
    if (selectionRangeKeyRef.current === selectionRangeKey) return;
    selectionRangeKeyRef.current = selectionRangeKey;
    setGroupSelection(null);
  }, [selectionRangeKey]);
  const moveTimeGrid = (scrollArea: HTMLElement, top: number) => {
    scrollArea.scrollTop = top;
    timeGridScrollTopRef.current = scrollArea.scrollTop;
    timeGridTimeScrollRef.current = null;
  };
  const firstFocusedTimedEvent =
    focusEventIds && mode !== "month" && !swipePreview
      ? visibleEvents
          .filter(
            (event) =>
              focusEventIds.has(event.id) &&
              !isCalendarEventMultiDay(event) &&
              days.some(
                (day) =>
                  dateKey(day) ===
                  dateKeyAtTimeZone(new Date(event.startAt), timeZone),
              ),
          )
          .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0]
      : undefined;
  const focusHour = firstFocusedTimedEvent
    ? wallTimeAt(new Date(firstFocusedTimedEvent.startAt), timeZone).hour
    : undefined;
  focusHourRef.current = focusHour;
  useLayoutEffect(() => {
    const scrollArea = timeGridScrollRef.current;
    if (
      !scrollArea ||
      loading ||
      focusHour === undefined ||
      !initialScrollAppliedRef.current
    )
      return;
    moveTimeGrid(scrollArea, focusHour * hourHeightRef.current);
  }, [focusEventIds, focusHour, loading, selectionRangeKey]);
  const nowRevealRequestRef = useRef(nowRevealRequest);
  useLayoutEffect(() => {
    if (nowRevealRequestRef.current === nowRevealRequest) return;
    nowRevealRequestRef.current = nowRevealRequest;
    userScrolledRef.current = false;
    userScrolledBeforeMonthRef.current = false;
    const scrollArea = timeGridScrollRef.current;
    if (mode === "month" || !scrollArea || !initialScrollAppliedRef.current)
      return;
    const wallTime = wallTimeAt(new Date(), timeZone);
    const compactNowAnchor = Number.parseFloat(
      getComputedStyle(scrollArea).getPropertyValue(
        "--calendar-compact-now-anchor",
      ),
    );
    moveTimeGrid(
      scrollArea,
      calendarInitialScrollTop({
        currentMinuteOfDay: wallTime.hour * 60 + wallTime.minute,
        hourHeight: hourHeightRef.current,
        viewportHeight: calendarHourViewportHeight(scrollArea),
        viewportAnchor: isTabletShell ? Number.NaN : compactNowAnchor,
      }),
    );
  }, [nowRevealRequest]);
  const followedDateKey = dateKey(
    mode === "week" ? (phoneSwipe?.days[0] ?? date) : date,
  );
  useLayoutEffect(() => {
    userScrolledRef.current = false;
  }, [mode, followedDateKey, timeZone]);
  const followedNowRef = useRef({ now, timeZone });
  useLayoutEffect(() => {
    const previous = followedNowRef.current;
    followedNowRef.current = { now, timeZone };
    const scrollArea = timeGridScrollRef.current;
    if (
      previous.timeZone !== timeZone ||
      mode === "month" ||
      swipePreview ||
      loading ||
      !scrollArea ||
      !initialScrollAppliedRef.current ||
      eventTimePointer.current ||
      emptyCellPointer.current
    )
      return;
    const before = wallTimeAt(previous.now, timeZone);
    const current = wallTimeAt(now, timeZone);
    const todayKey = dateKeyAtTimeZone(now, timeZone);
    const newDay = dateKeyAtTimeZone(previous.now, timeZone) !== todayKey;
    if (
      !newDay &&
      before.hour === current.hour &&
      before.minute === current.minute
    )
      return;
    if (!days.some((day) => dateKey(day) === todayKey)) return;
    const next = calendarNowFollowScrollTop({
      scrollTop: scrollArea.scrollTop,
      viewportHeight: calendarHourViewportHeight(scrollArea),
      hourHeight: hourHeightRef.current,
      previousMinuteOfDay: before.hour * 60 + before.minute,
      currentMinuteOfDay: current.hour * 60 + current.minute,
      newDay,
      userScrolled: mobileTimeGrid && userScrolledRef.current,
    });
    if (next !== null) moveTimeGrid(scrollArea, next);
  }, [now, timeZone]);

  const touchDateKey = dateKey(date);
  const touchNavigation = useRef({
    date,
    firstVisibleDay: days[0] ?? date,
    days: days.length,
    showWeekends,
    hiddenWeekdays,
    onSelectDate,
  });
  touchNavigation.current = {
    date,
    firstVisibleDay: days[0] ?? date,
    days: days.length,
    showWeekends,
    hiddenWeekdays,
    onSelectDate,
  };
  const phoneSwipeRef = useRef(phoneSwipe);
  phoneSwipeRef.current = phoneSwipe;
  useEffect(() => {
    const scroller = timeGridScrollRef.current;
    const surface = gridSurfaceRef.current;
    if (mode === "month" || swipePreview || !scroller || !surface) return;
    const detachPaging = trackedSwipe
      ? undefined
      : attachCalendarTouchPaging(
          scroller,
          surface,
          (direction) => {
            const current = touchNavigation.current;
            if (mode === "week") {
              current.onSelectDate(
                isPhone
                  ? shiftVisibleDays(
                      current.firstVisibleDay,
                      current.days * direction,
                      current.showWeekends,
                      current.hiddenWeekdays,
                    )
                  : addDays(current.date, 7 * direction),
              );
              return;
            }
            const anchor = current.firstVisibleDay;
            if (mode === "day") {
              current.onSelectDate(
                shiftVisibleDay(
                  anchor,
                  direction,
                  current.showWeekends,
                  current.hiddenWeekdays,
                ),
              );
              return;
            }
            const period = isPhone
              ? current.days
              : (calendarDayCountFromViewMode(mode) ?? current.days);
            current.onSelectDate(
              shiftVisibleDays(
                anchor,
                period * direction,
                current.showWeekends,
                current.hiddenWeekdays,
              ),
            );
          },
          { allowHorizontalScroll: !isPhone && mode !== "day" },
        );
    let pinch: {
      distance: number;
      height: number;
      hour: number;
      clientY: number;
    } | null = null;
    const distance = (touches: TouchList) => {
      const first = touches.item(0);
      const second = touches.item(1);
      return first && second
        ? Math.hypot(
            first.clientX - second.clientX,
            first.clientY - second.clientY,
          )
        : 0;
    };
    const start = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        emptyCellPointer.current = null;
        const first = event.touches.item(0);
        const second = event.touches.item(1);
        const grid = scroller.querySelector<HTMLElement>(".calendar-time-grid");
        if (!first || !second || !grid || distance(event.touches) === 0) return;
        const clientY = (first.clientY + second.clientY) / 2;
        pinch = {
          distance: distance(event.touches),
          height: hourHeightRef.current,
          hour:
            (clientY - grid.getBoundingClientRect().top) /
            hourHeightRef.current,
          clientY,
        };
      }
    };
    const move = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const available = calendarHourViewportHeight(scroller);
      const height = Math.max(
        available / 24,
        Math.min(
          available / 2,
          (pinch.height * distance(event.touches)) / pinch.distance,
        ),
      );
      if (height === hourHeightRef.current) return;
      pinchAnchorRef.current = { hour: pinch.hour, clientY: pinch.clientY };
      const phoneSwipe = phoneSwipeRef.current;
      if (phoneSwipe) phoneSwipe.onZoom(height);
      else setTouchHourHeight(height);
    };
    const end = () => {
      pinch = null;
    };
    scroller.addEventListener("touchstart", start, { passive: true });
    scroller.addEventListener("touchmove", move, { passive: false });
    scroller.addEventListener("touchend", end);
    scroller.addEventListener("touchcancel", end);
    return () => {
      detachPaging?.();
      scroller.removeEventListener("touchstart", start);
      scroller.removeEventListener("touchmove", move);
      scroller.removeEventListener("touchend", end);
      scroller.removeEventListener("touchcancel", end);
    };
  }, [isPhone, mode, touchDateKey, days.length, swipePreview, trackedSwipe]);
  const windowGridDragRef = useRef({
    onDragOver: (_event: DragEvent) => {},
    onDrop: (_event: DragEvent) => {},
  });
  useEffect(() => {
    if (swipePreview) return;
    const onDragOver = (event: DragEvent) =>
      windowGridDragRef.current.onDragOver(event);
    const onDrop = (event: DragEvent) =>
      windowGridDragRef.current.onDrop(event);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [swipePreview]);

  const daysKey = days.map(dateKey).join("|");
  const stableDaysRef = useRef(days);
  const stableDaysKeyRef = useRef(daysKey);
  if (stableDaysKeyRef.current !== daysKey) {
    stableDaysRef.current = days;
    stableDaysKeyRef.current = daysKey;
  }
  const stableDays = stableDaysRef.current;
  const dayTimedChipLayouts = useMemo(() => {
    const timedEventsByDay = calendarTimedEventsByDay(
      visibleEvents.filter((event) => !isCalendarEventMultiDay(event)),
      stableDays,
      timeZone,
    );
    return stableDays.map((day) => {
      const dayKey = calendarDayKey(day);
      const layouts = layoutDayEvents(
        timedEventsByDay.get(dayKey) ?? [],
        day,
        timeZone,
        isHouse,
      );
      return { dayKey, layouts };
    });
  }, [visibleEvents, stableDays, timeZone, isHouse]);
  const timedChipLayout = useMemo(() => {
    const order = new Map<string, number>();
    let total = 0;
    for (const { dayKey, layouts } of dayTimedChipLayouts) {
      for (const item of layouts) {
        order.set(`${dayKey}:${item.event.id}`, total);
        total += 1;
      }
    }
    return { order, total };
  }, [dayTimedChipLayouts]);
  const timedChipRevealKey = stableDays[0] ? calendarDayKey(stableDays[0]) : "";
  // The first week a grid instance shows is complete; later week changes
  // stream in so the click stays responsive while the frame is already usable.
  const [revealedTimedChips, setRevealedTimedChips] = useState(() => ({
    key: stableDays[0] ? calendarDayKey(stableDays[0]) : "",
    count: Number.POSITIVE_INFINITY,
  }));
  const revealedTimedChipCount =
    revealedTimedChips.key === timedChipRevealKey
      ? revealedTimedChips.count
      : TIMED_CHIP_REVEAL_INITIAL;
  useEffect(() => {
    if (revealedTimedChipCount >= timedChipLayout.total) return;
    let cancelled = false;
    const advance = () => {
      if (cancelled) return;
      setRevealedTimedChips((current) => ({
        key: timedChipRevealKey,
        count: nextTimedChipRevealCount(
          current.key === timedChipRevealKey
            ? current.count
            : TIMED_CHIP_REVEAL_INITIAL,
          timedChipLayout.total,
        ),
      }));
    };
    const frame = requestAnimationFrame(advance);
    // A hidden tab never fires rAF; the timer keeps the week complete there.
    const fallback = window.setTimeout(advance, 250);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
    };
  }, [revealedTimedChipCount, timedChipRevealKey, timedChipLayout.total]);

  if (mode === "month") {
    windowGridDragRef.current = {
      onDragOver: () => {},
      onDrop: () => {},
    };
    return (
      <MonthGrid
        mode="month"
        mobileMonthSchedule={mobileMonthSchedule}
        date={date}
        now={now}
        timeZone={timeZone}
        weekStartsOn={weekStartsOn}
        showWeekends={showWeekends}
        showWeekNumbers={showWeekNumbers}
        hiddenWeekdays={hiddenWeekdays}
        alignDateToStart={alignDateToStart}
        hourCycle={hourCycle}
        events={visibleEvents}
        focusEventIds={focusEventIds}
        selectedEventId={selectedEventId}
        groupSelection={groupSelection}
        setGroupSelection={setGroupSelection}
        eventPopoverId={eventPopoverId}
        onSelectDate={onSelectDate}
        onOpenEventPopover={onOpenEventPopover}
        onPrefetchEvent={onPrefetchEvent}
        onDoubleClickEvent={onDoubleClickEvent}
        onRespondToEvent={onRespondToEvent}
        onRemoveEvent={onRemoveEvent}
        clipboardActions={clipboardActions}
        onMoveEvent={onMoveEvent}
        canMoveEvent={canMoveEvent}
        blockingDestinations={blockingDestinations}
        onBlockOnCalendar={onBlockOnCalendar}
        onRemoveBlock={onRemoveBlock}
        onCreateAt={createAt}
        loading={loading}
        focusRequest={focusRequest}
        flashingDateKey={flashingDateKey}
        phone={isPhone}
      />
    );
  }

  const visibleDayKeys = days.map(dateKey);
  // Week and the N-day views share one all-day lane layout; only Day differs.
  const weekLikeMode = mode !== "day";
  const sharedLaneMode = weekLikeMode || mode === "day";
  let nextVisibleDay = days.length ? addDays(days[days.length - 1]!, 1) : null;
  while (nextVisibleDay && hiddenWeekdaySet.has(nextVisibleDay.getDay())) {
    nextVisibleDay = addDays(nextVisibleDay, 1);
  }
  const allDayEvents = visibleEvents.filter(isCalendarEventMultiDay);
  const dayByKey = new Map(days.map((day) => [dateKey(day), day] as const));
  const laneDays = sharedLaneMode
    ? calendarWeekOverscanDays(days, showWeekends, hiddenWeekdays)
    : days;
  const laneDaysByKey = new Map(
    laneDays.map((day) => [dateKey(day), day] as const),
  );
  const laneDayKeys = laneDays.map(dateKey);
  const weekLaneLayout = sharedLaneMode
    ? assignSharedIntervalLanes(
        allDayEvents.map((event) => {
          const range = event.allDay
            ? (getAllDayEventDateRange(event) ??
              (event.startDate &&
              event.startDate === event.endDate &&
              parseDateKey(event.startDate)
                ? { startDate: event.startDate, endDate: event.endDate }
                : null))
            : null;
          return {
            id: JSON.stringify([event.calendarId, event.id]),
            startAt: range
              ? new Date(zonedDayStart(range.startDate, timeZone)).toISOString()
              : event.startAt,
            endAt: range
              ? new Date(zonedDayStart(range.endDate, timeZone)).toISOString()
              : event.endAt,
            visibleDateKeys: laneDayKeys.filter((key) => {
              const day = laneDaysByKey.get(key);
              return day ? overlapsDay(event, day, timeZone) : false;
            }),
          };
        }),
        laneDayKeys,
        timeZone,
        undefined,
        [...hiddenWeekdaySet].sort(
          (left, right) => left - right,
        ) as CalendarWeekday[],
      )
    : null;
  const weekLaneByEventId = new Map(
    weekLaneLayout?.intervals.map(({ id, lane }) => [id, lane] as const) ?? [],
  );
  const weekAllDayHeight = weekLaneLayout
    ? calendarWeekAllDayHeight(
        weekLaneLayout.intervals
          .filter(({ visibleDateKeys }) =>
            visibleDateKeys.some((key) => dayByKey.has(key)),
          )
          .map(({ lane, endAt }) => ({ lane, endAt: Date.parse(endAt) })),
        zonedDayEnd(visibleDayKeys[visibleDayKeys.length - 1]!, timeZone),
        showAllDaySection,
      )
    : undefined;
  const weekLaneIdForEvent = (event: CalendarViewEvent) =>
    JSON.stringify([event.calendarId, event.id]);
  const allDayEventsByDay = new Map(
    days.map((day) => {
      const dayKey = dateKey(day);
      const events = allDayEvents
        .filter((event) => overlapsDay(event, day, timeZone))
        .sort((left, right) => {
          if (!sharedLaneMode) return 0;
          const laneLeft = weekLaneByEventId.get(weekLaneIdForEvent(left)) ?? 0;
          const laneRight =
            weekLaneByEventId.get(weekLaneIdForEvent(right)) ?? 0;
          if (laneLeft !== laneRight) return laneLeft - laneRight;
          const startLeft = Date.parse(left.startAt);
          const startRight = Date.parse(right.startAt);
          if (startLeft !== startRight) return startLeft - startRight;
          const durationLeft = Date.parse(left.endAt) - startLeft;
          const durationRight = Date.parse(right.endAt) - startRight;
          if (durationLeft !== durationRight) {
            return durationRight - durationLeft;
          }
          return left.id.localeCompare(right.id);
        });
      return [
        dayKey,
        {
          events,
          visible: events,
        },
      ] as const;
    }),
  );
  const dayAllDayItems =
    mode === "day"
      ? (allDayEventsByDay.get(visibleDayKeys[0]!)?.events ?? [])
      : [];
  const dayAllDayHeight =
    mode === "day"
      ? Math.min(
          137.5,
          !showAllDaySection || dayAllDayItems.length === 0
            ? 25
            : 25 +
                Math.max(
                  ...dayAllDayItems.map(
                    (event) =>
                      weekLaneByEventId.get(weekLaneIdForEvent(event)) ?? 0,
                  ),
                ) *
                  21 +
                (dayAllDayItems.every((event) => {
                  const range = event.allDay
                    ? getAllDayEventDateRange(event)
                    : null;
                  const end = range
                    ? zonedDayStart(range.endDate, timeZone)
                    : timedEventDisplayEndAt(event);
                  return end > zonedDayEnd(visibleDayKeys[0]!, timeZone);
                })
                  ? 21
                  : 0),
        )
      : undefined;
  const visibleDaysByEvent = new Map<string, Set<string>>();
  for (const [dayKey, { visible }] of allDayEventsByDay) {
    for (const event of visible) {
      const id = weekLaneIdForEvent(event);
      const visibleDays = visibleDaysByEvent.get(id) ?? new Set<string>();
      visibleDays.add(dayKey);
      visibleDaysByEvent.set(id, visibleDays);
    }
  }
  const collapsedGroups: CalendarViewEvent[][] = [];
  if (!showAllDaySection) {
    const boundsCache = new Map<
      CalendarViewEvent,
      { start: number; end: number }
    >();
    const bounds = (event: CalendarViewEvent) => {
      const cached = boundsCache.get(event);
      if (cached) return cached;
      const startDate = event.startDate ?? event.startAt;
      const endDate = event.endDate ?? event.endAt;
      let start =
        event.allDay && parseDateKey(startDate)
          ? zonedDayStart(startDate, timeZone)
          : Date.parse(event.startAt);
      let end =
        event.allDay && parseDateKey(endDate)
          ? zonedDayStart(endDate, timeZone)
          : Date.parse(event.endAt);
      if (hiddenWeekdaySet.size > 0 && Number.isFinite(start)) {
        const wall = wallTimeAt(start, timeZone);
        let day = parseDateKey(dateKeyAtTimeZone(start, timeZone));
        if (day && hiddenWeekdaySet.has(day.getDay())) {
          while (hiddenWeekdaySet.has(day.getDay())) day = addDays(day, 1);
          start = zonedWallTimeToTimestamp(
            dateKey(day),
            wall.hour * 60 + wall.minute,
            timeZone,
            wall.second,
            wall.millisecond,
          );
        }
      }
      if (start === end) end += 1000;
      const result = { start, end };
      boundsCache.set(event, result);
      return result;
    };
    const candidates = allDayEvents
      .filter((event) =>
        weekLikeMode
          ? weekLaneByEventId.has(weekLaneIdForEvent(event))
          : visibleDaysByEvent.has(weekLaneIdForEvent(event)),
      )
      .sort(
        (left, right) =>
          bounds(left).start - bounds(right).start ||
          Date.parse(right.endAt) -
            Date.parse(right.startAt) -
            (Date.parse(left.endAt) - Date.parse(left.startAt)),
      );
    for (const event of candidates) {
      const range = bounds(event);
      const group = collapsedGroups.find((items) =>
        items.some((item) => {
          const other = bounds(item);
          return (
            range.start <= range.end &&
            other.start <= other.end &&
            range.start < other.end &&
            other.start < range.end
          );
        }),
      );
      if (group) group.push(event);
      else collapsedGroups.push([event]);
    }
  }
  const currentWallTime = wallTimeAt(now, timeZone);
  const currentMinutes = currentWallTime.hour * 60 + currentWallTime.minute;
  const todayKey = dateKeyAtTimeZone(now, timeZone);
  const todayInView = days.some((day) => dateKey(day) === todayKey);
  const clockInRange =
    clockReady &&
    currentMinutes >= FIRST_HOUR * 60 &&
    currentMinutes < LAST_HOUR * 60;
  const showCurrentTime = clockInRange && todayInView;
  const showCurrentTimeLabel = clockInRange && (todayInView || !isHouse);
  const gridStyle = {
    "--day-count": String(days.length),
    "--time-zone-count": String(rulerTimeZones.length),
    "--calendar-time-zone-ruler-track-width": "46px",
    "--calendar-time-zone-ruler-leading-track-width": rulerLeadingTrackWidth,
    "--hour-count": String(LAST_HOUR - FIRST_HOUR),
    "--hour-height": `${hourHeight}px`,
    scrollPaddingInlineStart: `${dayRulerLayout.width}px`,
    gridTemplateColumns: phoneScrollsDayColumns
      ? `${dayRulerLayout.columns} repeat(${days.length}, ${phoneDayWidth}px)`
      : mode === "day"
        ? `${dayRulerLayout.columns} repeat(${days.length}, ${Math.max(16, dayColumnWidth)}px)`
        : `${dayRulerLayout.columns} ${weekDayColumns(days.length, dayRulerLayout.width)}`,
  } as CSSProperties;
  const timeGridStyle = phoneScrollsDayColumns
    ? {
        ...gridStyle,
        width: `${dayRulerLayout.width + days.length * phoneDayWidth}px`,
        zIndex: 0,
      }
    : mode === "day"
      ? {
          ...gridStyle,
          width: `${dayRulerLayout.width + days.length * Math.max(16, dayColumnWidth)}px`,
          zIndex: 0,
        }
      : { ...gridStyle, zIndex: 0 };
  const eventTimeRange = (candidate: EventTimePointerCandidate) => {
    const stepMinutes = candidate.stepMinutes;
    const deltaY =
      candidate.lastY -
      candidate.startY +
      (timeGridScrollRef.current?.scrollTop ?? 0) -
      candidate.startScrollTop;
    if (candidate.interaction !== "move") {
      const north = candidate.interaction === "resizeNorth";
      const displacedEndpoint =
        (north ? candidate.startAt : candidate.endAt) +
        deltaY * (60 / hourHeight) * 60_000;
      const end = wallTimeAt(displacedEndpoint, timeZone);
      const firstDayKey = dateKeyAtTimeZone(candidate.startAt, timeZone);
      const lastDayKey = dateKeyAtTimeZone(
        Math.max(candidate.startAt, candidate.endAt - 1),
        timeZone,
      );
      const endpoint = Math.min(
        zonedDayEnd(lastDayKey, timeZone),
        Math.max(
          zonedDayStart(firstDayKey, timeZone),
          nearestZonedWallTime(
            dateKeyAtTimeZone(displacedEndpoint, timeZone),
            Math.round((end.hour * 60 + end.minute) / stepMinutes) *
              stepMinutes,
            timeZone,
            displacedEndpoint,
          ),
        ),
      );
      return {
        startAt: new Date(
          north
            ? Math.min(endpoint, candidate.endAt)
            : Math.min(candidate.startAt, endpoint),
        ).toISOString(),
        endAt: new Date(
          north
            ? Math.max(endpoint, candidate.endAt)
            : Math.max(candidate.startAt, endpoint),
        ).toISOString(),
      };
    }
    const targetColumn = Array.from(
      candidate.captureElement.querySelectorAll<HTMLElement>(
        ".calendar-day-column[data-day]",
      ),
    ).find((column) => {
      const bounds = column.getBoundingClientRect();
      return candidate.lastX >= bounds.left && candidate.lastX <= bounds.right;
    });
    const targetDay = parseDateKey(targetColumn?.dataset.day);
    if (!targetDay) return null;
    const requestedMinutes = Math.round(deltaY * (60 / hourHeight));
    const grabbedDay = parseDateKey(candidate.dayKey);
    const displacedStart = candidate.startAt + requestedMinutes * 60_000;
    const sourceStart = wallTimeAt(displacedStart, timeZone);
    const displacedDay = parseDateKey(
      dateKeyAtTimeZone(displacedStart, timeZone),
    );
    const originalDay = parseDateKey(
      dateKeyAtTimeZone(candidate.startAt, timeZone),
    );
    if (!displacedDay || !originalDay || !grabbedDay) return null;
    const movedDay = addDays(
      originalDay,
      calendarDaysBetween(grabbedDay, targetDay),
    );
    const movedDayKey = dateKey(movedDay);
    const elapsedDayDelta = calendarDaysBetween(originalDay, displacedDay);
    const referenceStart =
      displacedStart +
      zonedDayStart(movedDayKey, timeZone) -
      zonedDayStart(dateKey(originalDay), timeZone);
    const movedStartAt = nearestZonedWallTime(
      dateKey(addDays(movedDay, elapsedDayDelta)),
      Math.round((sourceStart.hour * 60 + sourceStart.minute) / stepMinutes) *
        stepMinutes,
      timeZone,
      referenceStart,
    );
    const duration = candidate.endAt - candidate.startAt;

    return {
      startAt: new Date(movedStartAt).toISOString(),
      endAt: new Date(movedStartAt + duration).toISOString(),
    };
  };
  const renderEventTimeFrame = () => {
    eventTimeFrame.current = null;
    const candidate = eventTimePointer.current;
    if (!candidate?.dragging) return;
    if (candidate.refused) {
      setRefusedDrag({
        eventId: candidate.eventId,
        ...refusedDragOffset(
          candidate.lastX - candidate.startX,
          candidate.lastY - candidate.startY,
        ),
        pointerX: candidate.lastX,
        pointerY: candidate.lastY,
      });
      eventTimeFrame.current = requestAnimationFrame(() =>
        eventTimeRender.current(),
      );
      return;
    }
    const scroller = timeGridScrollRef.current;
    if (scroller) {
      const bounds = scroller.getBoundingClientRect();
      const dy = candidate.lastY - candidate.startY;
      if (bounds.height > 0) {
        if (dy >= 20 && candidate.lastY >= bounds.bottom - 30)
          scroller.scrollTop += 12;
        else if (dy <= -20 && candidate.lastY <= bounds.top + 30)
          scroller.scrollTop -= 12;
      }
    }
    const range = eventTimeRange(candidate);
    if (range) {
      setEventTimePreview((previous) =>
        previous?.eventId === candidate.eventId &&
        previous.startAt === range.startAt &&
        previous.endAt === range.endAt
          ? previous
          : { eventId: candidate.eventId, ...range },
      );
      onPreviewEvent?.(candidate.event, range.startAt, range.endAt);
    }
    eventTimeFrame.current = requestAnimationFrame(() =>
      eventTimeRender.current(),
    );
  };
  eventTimeRender.current = renderEventTimeFrame;
  const updateTimedEventGesture = (
    candidate: EventTimePointerCandidate,
    input: {
      clientX: number;
      clientY: number;
      ctrlKey: boolean;
      metaKey: boolean;
      altKey: boolean;
    },
  ) => {
    const apple = /Macintosh|iPhone|iPod|iPad/i.test(navigator.userAgent);
    const control = apple && input.ctrlKey;
    const meta = apple ? input.metaKey : input.ctrlKey;
    candidate.lastX = input.clientX;
    candidate.lastY = input.clientY;
    candidate.stepMinutes =
      control && input.altKey
        ? 5
        : meta
          ? 15
          : input.altKey && candidate.interaction !== "move"
            ? 60
            : 15;
    if (
      dragActivates({
        startX: candidate.startX,
        startY: candidate.startY,
        x: input.clientX,
        y: input.clientY,
      })
    ) {
      candidate.dragging = true;
    }
    if (candidate.dragging && eventTimeFrame.current === null)
      eventTimeFrame.current = requestAnimationFrame(() =>
        eventTimeRender.current(),
      );
  };
  const handleTimedEventPointerMove = (
    pointer: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const candidate = eventTimePointer.current;
    if (!candidate || candidate.pointerId !== pointer.pointerId) return;
    if (
      candidate.touch &&
      !candidate.armed &&
      touchHold.move(pointer) !== "armed"
    )
      return;
    updateTimedEventGesture(candidate, pointer);
  };
  const finishTimedEventGesture = (
    candidate: EventTimePointerCandidate,
    input: {
      clientX: number;
      clientY: number;
      altKey: boolean;
      ctrlKey: boolean;
    },
    gridElement: HTMLElement | null,
  ) => {
    candidate.lastX = input.clientX;
    candidate.lastY = input.clientY;
    suppressEventClick.current = {
      eventId: candidate.eventId,
      expiresAt: performance.now() + 500,
    };
    if (candidate.refused) {
      if (canGuestProposeNewTime(candidate.event))
        setProposeTimeEvent(candidate.event);
      return;
    }
    const apple = /Macintosh|iPhone|iPod|iPad/i.test(navigator.userAgent);
    const duplicating =
      candidate.interaction === "move" &&
      input.altKey &&
      !(apple && input.ctrlKey);
    if (duplicating && !clipboardActions?.canCopy(candidate.event)) return;
    if (candidate.interaction !== "move") {
      const range = eventTimeRange(candidate);
      if (!range) return;
      const { startAt, endAt } = range;
      if (
        startAt !== candidate.event.startAt ||
        endAt !== candidate.event.endAt
      ) {
        if (onResizeEvent) {
          onResizeEvent(
            candidate.event,
            startAt,
            endAt,
            candidate.sourceElement,
          );
        } else {
          onMoveEvent?.(candidate.event, startAt, endAt);
        }
      }
      return;
    }

    const allDayTarget =
      allDayRowRef.current &&
      Array.from(
        allDayRowRef.current.querySelectorAll<HTMLElement>(
          ".calendar-all-day-cell[data-day]",
        ),
      ).find((cell) => {
        const bounds = cell.getBoundingClientRect();
        return (
          candidate.lastX >= bounds.left &&
          candidate.lastX <= bounds.right &&
          candidate.lastY >= bounds.top &&
          candidate.lastY <= bounds.bottom
        );
      });
    const allDayDate = parseDateKey(allDayTarget?.dataset.day);
    if (allDayDate) {
      if (
        onMoveEvent &&
        !duplicating &&
        (!candidate.event.eventType || candidate.event.eventType === "default")
      ) {
        const startDate = dateKey(allDayDate);
        const endDate = dateKey(addDays(allDayDate, 1));
        const startAt = allDayBoundaryTimestamp(
          candidate.event,
          startDate,
          timeZone,
        );
        const endAt = allDayBoundaryTimestamp(
          candidate.event,
          endDate,
          timeZone,
        );
        if (startAt && endAt) {
          onMoveEvent(candidate.event, startAt, endAt, true);
          if (eventPopoverId !== candidate.eventId) {
            openEventPopoverFromGrid(
              {
                ...candidate.event,
                startAt,
                endAt,
                allDay: true,
                startDate,
                endDate,
              },
              allDayTarget ?? candidate.sourceElement,
            );
          }
        }
      }
      return;
    }

    const targetColumn = gridElement
      ? Array.from(
          gridElement.querySelectorAll<HTMLElement>(
            ".calendar-day-column[data-day]",
          ),
        ).find((column) => {
          const bounds = column.getBoundingClientRect();
          return (
            candidate.lastX >= bounds.left && candidate.lastX <= bounds.right
          );
        })
      : undefined;
    const targetDay = parseDateKey(targetColumn?.dataset.day);
    if (!targetDay) return;

    const range = eventTimeRange(candidate);
    if (!range) return;
    const movedStartAt = Date.parse(range.startAt);
    const duration = candidate.endAt - candidate.startAt;
    const requestedMinutes = Math.round(
      (candidate.lastY -
        candidate.startY +
        (timeGridScrollRef.current?.scrollTop ?? 0) -
        candidate.startScrollTop) *
        (60 / hourHeight),
    );
    if (movedStartAt === candidate.startAt || !onMoveEvent) return;

    const startAt = new Date(movedStartAt).toISOString();
    const endAt = new Date(movedStartAt + duration).toISOString();
    if (duplicating) {
      clipboardActions?.duplicate([{ ...candidate.event, startAt, endAt }]);
      return;
    }
    const selected = groupSelection?.includes(candidate.eventId)
      ? visibleEvents.filter((event) => groupSelection.includes(event.id))
      : [];
    const eligible = selected.filter(
      (event) => canChangeTimedEvent(event) && (canMoveEvent?.(event) ?? true),
    );
    const grabbedDay = parseDateKey(candidate.dayKey);
    if (!grabbedDay) return;
    const stepMinutes = candidate.stepMinutes;
    const dayDelta = calendarDaysBetween(grabbedDay, targetDay);
    for (const event of eligible) {
      if (event.id === candidate.eventId) continue;
      const displaced = Date.parse(event.startAt) + requestedMinutes * 60_000;
      const original = wallTimeAt(displaced, timeZone);
      const eventDay = parseDateKey(dateKeyAtTimeZone(displaced, timeZone));
      if (!eventDay) continue;
      const movedDay = addDays(eventDay, dayDelta);
      const moved = zonedWallTimeToTimestamp(
        dateKey(movedDay),
        Math.round((original.hour * 60 + original.minute) / stepMinutes) *
          stepMinutes,
        timeZone,
      );
      onMoveEvent(
        event,
        new Date(moved).toISOString(),
        new Date(
          moved + Date.parse(event.endAt) - Date.parse(event.startAt),
        ).toISOString(),
      );
    }
    onMoveEvent(candidate.event, startAt, endAt);
    if (eventPopoverId !== candidate.eventId) {
      openEventPopoverFromGrid(
        { ...candidate.event, startAt, endAt },
        candidate.sourceElement,
      );
    }
  };
  const handleTimedEventPointerUp = (
    pointer: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const candidate = eventTimePointer.current;
    if (!candidate || candidate.pointerId !== pointer.pointerId) return;
    if (candidate.touch) {
      touchHold.end(candidate.pointerId);
      if (!candidate.armed || !candidate.dragging) {
        eventTimePointer.current = null;
        stopEventTimePreview();
        if (candidate.armed) suppressClickForEvent(candidate.eventId);
        return;
      }
    }
    candidate.lastX = pointer.clientX;
    candidate.lastY = pointer.clientY;
    eventTimePointer.current = null;
    stopEventTimePreview();
    if (!candidate.dragging) {
      if (candidate.captureElement.hasPointerCapture(candidate.pointerId))
        candidate.captureElement.releasePointerCapture(candidate.pointerId);
      const at = performance.now();
      const previous = lastTimedEventClick.current;
      const count =
        previous?.event.id === candidate.eventId && at - previous.at <= 500
          ? Math.min(previous.count + 1, 2)
          : 1;
      lastTimedEventClick.current = {
        event: candidate.event,
        sourceElement: candidate.sourceElement,
        at,
        count,
        clickConsumed: false,
      };
      candidate.sourceElement.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          detail: count,
          view: window,
          clientX: pointer.clientX,
          clientY: pointer.clientY,
          metaKey: pointer.metaKey,
          ctrlKey: pointer.ctrlKey,
          shiftKey: pointer.shiftKey,
          altKey: pointer.altKey,
        }),
      );
      return;
    }
    finishTimedEventGesture(candidate, pointer, pointer.currentTarget);
  };
  const handleGridDragOver = (drag: ReactDragEvent<HTMLDivElement>) => {
    const timed = eventTimePointer.current;
    if (timed?.nativeDrag) {
      drag.preventDefault();
      drag.dataTransfer.dropEffect = drag.altKey ? "copy" : "move";
      updateTimedEventGesture(timed, drag);
      return;
    }
    if (allDayNativeDragRef.current) {
      drag.preventDefault();
      drag.dataTransfer.dropEffect = "move";
    }
  };
  const handleGridDrop = (drag: ReactDragEvent<HTMLDivElement>) => {
    const timed = eventTimePointer.current;
    if (timed?.nativeDrag) {
      drag.preventDefault();
      eventTimePointer.current = null;
      stopEventTimePreview();
      finishTimedEventGesture(
        timed,
        drag,
        timeGridRef.current ?? timed.captureElement,
      );
      return;
    }
    const allDay = allDayNativeDragRef.current;
    if (allDay) {
      drag.preventDefault();
      allDayNativeDragRef.current = null;
      allDay.onDrop(drag.clientX, drag.clientY);
    }
  };
  const handleSurfaceDragLeave = (drag: ReactDragEvent<HTMLDivElement>) => {
    if (!eventTimePointer.current?.nativeDrag) return;
    const related = drag.relatedTarget as Node | null;
    if (!related || !gridSurfaceRef.current?.contains(related)) {
      stopEventTimePreview();
    }
  };
  windowGridDragRef.current = {
    onDragOver: (event: DragEvent) => {
      if (event.defaultPrevented) return;
      const timed = eventTimePointer.current;
      const allDay = allDayNativeDragRef.current;
      if (!timed?.nativeDrag && !allDay) return;
      const bounds = gridSurfaceRef.current?.getBoundingClientRect();
      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect =
          timed?.nativeDrag && event.altKey ? "copy" : "move";
      }
      if (timed?.nativeDrag) updateTimedEventGesture(timed, event);
    },
    onDrop: (event: DragEvent) => {
      if (event.defaultPrevented) return;
      const timed = eventTimePointer.current;
      const allDay = allDayNativeDragRef.current;
      if (!timed?.nativeDrag && !allDay) return;
      const bounds = gridSurfaceRef.current?.getBoundingClientRect();
      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        return;
      }
      event.preventDefault();
      if (timed?.nativeDrag) {
        eventTimePointer.current = null;
        stopEventTimePreview();
        finishTimedEventGesture(
          timed,
          event,
          timeGridRef.current ?? timed.captureElement,
        );
        return;
      }
      if (allDay) {
        allDayNativeDragRef.current = null;
        allDay.onDrop(event.clientX, event.clientY);
      }
    },
  };

  const rangeHead = (
    <div className="calendar-range-head" ref={rangeHeadRef} style={gridStyle}>
      <div
        role="region"
        aria-label={t("calendarStudio.settings.timeZones", {
          defaultValue: "Time zones",
        })}
        className="calendar-timezone"
        ref={timeZoneLabelRef}
        style={{ gridColumn: `1 / span ${rulerTimeZones.length}` }}
      >
        <CalendarTimeZoneRulerTracks
          addControl={
            bareRulerHeader ? null : (mode === "day" || mode === "week") &&
              renderAddTimeZoneControl !== undefined ? (
              renderAddTimeZoneControl
            ) : onAddTimeZone ? (
              <Button
                aria-label={t("calendarStudio.welcomeChecklist.addTimeZone", {
                  defaultValue: "Add time zone",
                })}
                className="calendar-timezone-create"
                onClick={onAddTimeZone}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <IconPlus aria-hidden="true" size={14} />
              </Button>
            ) : null
          }
          temporaryTimeZoneId={temporaryTimeZoneId}
          date={date}
          surface="header"
          timeZones={rulerTimeZones}
          showZoneCity={!bareRulerHeader}
          {...(renderTimeZoneHeader && !bareRulerHeader
            ? { renderHeader: renderTimeZoneHeader }
            : {})}
        />
      </div>
      {/*
 * This header band renders plain cells: a weekday name and a date, with no button role,
 * no click target and no accessible date name, so a header click selects nothing.
 */}
      {days.map((day, dayIndex) => (
        <div
          key={dateKey(day)}
          className="calendar-day-header"
          {...houseHeader}
          data-today={dateKey(day) === todayKey}
          data-flashing-date={
            dateKey(day) === flashingDateKey ? dateKey(day) : undefined
          }
          style={{ gridColumn: dayIndex + rulerTimeZones.length + 1 }}
        >
          {decorativeDayHeaders ? (
            <span
              className="calendar-day-header-name"
              data-decorative-weekday={calendarWeekdayLabelForLength(
                calendarWeekdayShortName(
                  dateKey(day),
                  calendarPreferredLocale(),
                ),
                weekdayLabelLength,
              )}
            >
              <span
                className="calendar-day-header-date"
                data-decorative-date={formatCalendarDayLabel(day, {
                  day: "numeric",
                })}
                data-single-digit={day.getDate() < 10}
              />
            </span>
          ) : (calendarDayCountFromViewMode(mode) ?? 0) >
            DAY_COUNT_HEADER_WEEKDAY_MAX ? (
            <span
              className="calendar-day-header-label"
              data-day-count-header="true"
            >
              <span
                className="calendar-day-header-date"
                data-single-digit={day.getDate() < 10}
              >
                <span>{day.getDate()}</span>
              </span>
            </span>
          ) : mode === "day" ? (
            <span className="calendar-day-header-label">
              <CalendarWeekdayName
                bare
                length={weekdayLabelLength}
                name={calendarWeekdayShortName(
                  dateKey(day),
                  calendarPreferredLocale(),
                )}
              />
              <span
                className="calendar-day-header-date"
                data-single-digit={day.getDate() < 10}
              >
                <span>{day.getDate()}</span>
              </span>
            </span>
          ) : (
            <>
              <span className="calendar-day-header-name">
                <CalendarWeekdayName
                  bare={weekColumns}
                  length={weekdayLabelLength}
                  name={calendarWeekdayShortName(
                    dateKey(day),
                    calendarPreferredLocale(),
                  )}
                />
                <span className="calendar-day-header-date">
                  {formatCalendarDayLabel(day, { day: "numeric" })}
                </span>
              </span>
            </>
          )}
        </div>
      ))}
    </div>
  );
  const PHONE_ALL_DAY_MAX_INLINE_LANES = 4;
  const PHONE_ALL_DAY_VISIBLE_LANES_WITH_MORE = 3;
  const PHONE_ALL_DAY_MAX_HEIGHT = 114;
  const rawAllDayHeight = dayAllDayHeight ?? weekAllDayHeight;
  const phoneNeedsAllDayCap =
    stickyPhoneBands &&
    showAllDaySection &&
    Array.from(allDayEventsByDay.values()).some(({ visible }) => {
      if (visible.length > PHONE_ALL_DAY_MAX_INLINE_LANES) return true;
      if (!sharedLaneMode) return false;
      return visible.some(
        (event) =>
          (weekLaneByEventId.get(weekLaneIdForEvent(event)) ?? 0) >=
          PHONE_ALL_DAY_MAX_INLINE_LANES,
      );
    });
  const effectiveAllDayHeight =
    stickyPhoneBands && rawAllDayHeight !== undefined
      ? Math.min(PHONE_ALL_DAY_MAX_HEIGHT, rawAllDayHeight)
      : rawAllDayHeight;

  const allDayBand = (
    <div
      className="calendar-all-day-row"
      role="row"
      data-collapsed={!showAllDaySection || undefined}
      ref={allDayRowRef}
      onDragEnter={handleGridDragOver}
      onDragOver={handleGridDragOver}
      onDrop={handleGridDrop}
      style={{
        ...gridStyle,
        height: effectiveAllDayHeight,
      }}
    >
      <div
        className="calendar-all-day-label"
        role="rowheader"
        style={{ gridColumn: `1 / span ${rulerTimeZones.length}` }}
      >
        {onToggleAllDaySection &&
        canShowAllDayToggle(visibleEvents, days, timeZone) ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="calendar-all-day-toggle"
                  onClick={onToggleAllDaySection}
                  aria-label={
                    showAllDaySection
                      ? t("calendarStudio.commandLabels.collapseAllDaySection")
                      : t("calendarStudio.commandLabels.expandAllDaySection")
                  }
                  aria-expanded={showAllDaySection}
                >
                  {showAllDaySection ? (
                    <IconChevronUp size={14} stroke={1.5} aria-hidden="true" />
                  ) : (
                    <IconChevronDown
                      size={14}
                      stroke={1.5}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {showAllDaySection
                  ? t("calendarStudio.commandLabels.collapseAllDaySection")
                  : t("calendarStudio.commandLabels.expandAllDaySection")}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <span>{t("calendarStudio.allDay")}</span>
        )}
      </div>
      {days.map((day, dayIndex) => {
        const dayKey = dateKey(day);
        const { visible: visibleAllDayEvents } = allDayEventsByDay.get(dayKey)!;
        const visibleIds = new Set(visibleAllDayEvents.map(weekLaneIdForEvent));
        const overflowGroups = collapsedGroups.filter(
          (group) =>
            group.length > 1 &&
            group.some((event) => visibleIds.has(weekLaneIdForEvent(event))),
        );
        const groupedIds = new Set(
          overflowGroups.flatMap((group) => group.map(weekLaneIdForEvent)),
        );
        const expandedAllDayEvents = showAllDaySection
          ? visibleAllDayEvents
          : visibleAllDayEvents.filter(
              (event) => !groupedIds.has(weekLaneIdForEvent(event)),
            );
        const dayNeedsPhoneCap =
          phoneNeedsAllDayCap &&
          (expandedAllDayEvents.length > PHONE_ALL_DAY_MAX_INLINE_LANES ||
            (sharedLaneMode &&
              expandedAllDayEvents.some(
                (event) =>
                  (weekLaneByEventId.get(weekLaneIdForEvent(event)) ?? 0) >=
                  PHONE_ALL_DAY_VISIBLE_LANES_WITH_MORE,
              )));
        const shownAllDayEvents = dayNeedsPhoneCap
          ? expandedAllDayEvents.filter((event, index) =>
              sharedLaneMode
                ? (weekLaneByEventId.get(weekLaneIdForEvent(event)) ?? index) <
                  PHONE_ALL_DAY_VISIBLE_LANES_WITH_MORE
                : index < PHONE_ALL_DAY_VISIBLE_LANES_WITH_MORE,
            )
          : expandedAllDayEvents;
        const phoneOverflowCount = dayNeedsPhoneCap
          ? expandedAllDayEvents.length - shownAllDayEvents.length
          : 0;
        const eventListId = `calendar-all-day-events-${dayKey}`;

        return (
          <div
            key={dayKey}
            role="gridcell"
            className="calendar-all-day-cell"
            data-flashing-date={dayKey === flashingDateKey ? dayKey : undefined}
            data-day={dayKey}
            data-weekend={day.getDay() === 0 || day.getDay() === 6}
            style={{ gridColumn: dayIndex + rulerTimeZones.length + 1 }}
            onDoubleClick={(click) => {
              if (isControlTarget(click.target)) return;
              createAt(day, 9, true);
            }}
            data-create-preview={
              allDayCreatePreview &&
              dayKey >= allDayCreatePreview.first &&
              dayKey <= allDayCreatePreview.last
                ? "true"
                : undefined
            }
            onPointerDown={(event) => {
              if (event.button !== 0 || !event.isPrimary) return;
              if (
                (event.target as HTMLElement).closest("button, [data-event-id]")
              )
                return;
              allDayCreate.current = {
                pointerId: event.pointerId,
                dayKey,
                startX: event.clientX,
                startY: event.clientY,
                dragging: false,
              };
            }}
          >
            <div
              className="calendar-all-day-events"
              id={eventListId}
              data-shared-lanes={sharedLaneMode ? "true" : undefined}
            >
              {overflowGroups.map((group) => {
                const count = group.filter((event) =>
                  visibleIds.has(weekLaneIdForEvent(event)),
                ).length;
                return (
                  <button
                    key={weekLaneIdForEvent(group[0]!)}
                    type="button"
                    className="calendar-all-day-overflow"
                    title={t(
                      "calendarStudio.commandLabels.expandAllDaySection",
                    )}
                    data-past={dayKey < todayKey || undefined}
                    onClick={() => {
                      if (onToggleAllDaySection) {
                        onToggleAllDaySection();
                        return;
                      }
                      (onAllDayOverflow ?? onSelectDate)(day);
                    }}
                  >
                    {t("calendarStudio.dayAllDayOverflow", { count })}
                  </button>
                );
              })}
              {shownAllDayEvents.map((event) => {
                const eventDays = visibleDaysByEvent.get(
                  weekLaneIdForEvent(event),
                )!;
                const weekSegment = weekLikeMode
                  ? visibleWeekAllDaySegment(dayKey, visibleDayKeys, eventDays)
                  : undefined;
                const eventRange = sharedLaneMode
                  ? monthEventDateRange(event, timeZone)
                  : null;
                const lastVisibleDay = days[days.length - 1];
                return (
                  <EventPill
                    key={weekLaneIdForEvent(event)}
                    event={event}
                    focused={focusEventIds?.has(event.id)}
                    now={now}
                    dayPaint={mode === "day"}
                    dayKey={dayKey}
                    timeZone={timeZone}
                    visibleDayKeys={visibleDayKeys}
                    showWeekends={showWeekends}
                    spanPosition={weekSegment?.position}
                    spanDays={weekSegment?.spanDays}
                    continuesBefore={Boolean(
                      eventRange &&
                      dayKey === visibleDayKeys[0] &&
                      eventRange.startKey < dayKey,
                    )}
                    continuesAfter={Boolean(
                      eventRange &&
                      lastVisibleDay &&
                      nextVisibleDay &&
                      eventDays.has(dateKey(lastVisibleDay)) &&
                      weekSegment?.position !== "middle" &&
                      weekSegment?.position !== "end" &&
                      eventRange.endExclusiveKey > dateKey(nextVisibleDay),
                    )}
                    laneIndex={
                      sharedLaneMode
                        ? showAllDaySection
                          ? weekLaneByEventId.get(weekLaneIdForEvent(event))
                          : 0
                        : undefined
                    }
                    movable={Boolean(
                      onMoveEvent &&
                      (event.allDay
                        ? canChangeCalendarEvent(event) &&
                          getAllDayEventDateRange(event)
                        : canChangeTimedEvent(event)),
                    )}
                    onMoveEvent={onMoveEvent}
                    onPrefetchEvent={onPrefetchEvent}
                    nativeDragRef={allDayNativeDragRef}
                    shouldSuppressClick={shouldSuppressEventClick}
                    onSuppressClick={suppressClickForEvent}
                    onClearSuppressedClick={clearSuppressedEventClick}
                    selected={
                      groupSelection !== null
                        ? groupSelection.includes(event.id)
                        : event.id === selectedEventId
                    }
                    popoverOpen={event.id === eventPopoverId}
                    panelOpen={event.id === selectedEventId}
                    onSelect={(anchor) =>
                      openEventPopoverFromGrid(event, anchor)
                    }
                    onDoubleClick={(anchor) =>
                      onDoubleClickEvent?.(event, anchor)
                    }
                    onRespond={
                      onRespondToEvent
                        ? (response) => onRespondToEvent(event, response)
                        : undefined
                    }
                    clipboardMenu={clipboardMenuProps(
                      event,
                      events,
                      groupSelection,
                      clipboardActions,
                    )}
                    onSelectWithModifier={(click) =>
                      selectEventWithModifier(event.id, click)
                    }
                    onSetEventColor={onSetEventColor}
                    blockingDestinations={blockingDestinationsForEvent(
                      event,
                      blockingDestinations,
                    )}
                    onBlockOnCalendar={onBlockOnCalendar}
                    onRemoveBlock={onRemoveBlock}
                    onRemove={
                      onRemoveEvent ? () => onRemoveEvent(event) : undefined
                    }
                  />
                );
              })}
              {phoneOverflowCount > 0 ? (
                <button
                  type="button"
                  className="calendar-all-day-overflow calendar-all-day-phone-more"
                  style={
                    sharedLaneMode
                      ? { gridRow: PHONE_ALL_DAY_VISIBLE_LANES_WITH_MORE + 1 }
                      : undefined
                  }
                  data-past={dayKey < todayKey || undefined}
                  onClick={() => setPhoneAllDayOverflowDayKey(dayKey)}
                >
                  +
                  {t("calendarStudio.allDayOverflow", {
                    count: phoneOverflowCount,
                  })}
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );

  const phoneOverflowDay = phoneAllDayOverflowDayKey
    ? days.find((day) => dateKey(day) === phoneAllDayOverflowDayKey)
    : undefined;
  const phoneOverflowEvents = phoneAllDayOverflowDayKey
    ? (allDayEventsByDay.get(phoneAllDayOverflowDayKey)?.visible ?? [])
    : [];
  const phoneAllDayOverflowSheet =
    stickyPhoneBands &&
    !swipePreview &&
    phoneAllDayOverflowDayKey &&
    phoneOverflowDay &&
    phoneOverflowEvents.length > 0 &&
    typeof document !== "undefined"
      ? createPortal(
          <div
            className="calendar-all-day-phone-sheet-backdrop"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setPhoneAllDayOverflowDayKey(null);
              }
            }}
          >
            <div
              className="calendar-all-day-phone-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={formatCalendarDayLabel(phoneOverflowDay, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            >
              <div className="calendar-all-day-phone-sheet-head">
                <h2 className="calendar-all-day-phone-sheet-title">
                  {formatCalendarDayLabel(phoneOverflowDay, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </h2>
                <button
                  type="button"
                  className="calendar-all-day-phone-sheet-close"
                  aria-label={t("calendarStudio.close")}
                  onClick={() => setPhoneAllDayOverflowDayKey(null)}
                >
                  <IconX size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="calendar-all-day-phone-sheet-list">
                {phoneOverflowEvents.map((event) => (
                  <EventPill
                    key={weekLaneIdForEvent(event)}
                    event={event}
                    focused={focusEventIds?.has(event.id)}
                    now={now}
                    dayPaint={mode === "day"}
                    dayKey={phoneAllDayOverflowDayKey}
                    timeZone={timeZone}
                    visibleDayKeys={visibleDayKeys}
                    showWeekends={showWeekends}
                    movable={false}
                    shouldSuppressClick={shouldSuppressEventClick}
                    onSuppressClick={suppressClickForEvent}
                    onClearSuppressedClick={clearSuppressedEventClick}
                    selected={
                      groupSelection !== null
                        ? groupSelection.includes(event.id)
                        : event.id === selectedEventId
                    }
                    popoverOpen={event.id === eventPopoverId}
                    panelOpen={event.id === selectedEventId}
                    onSelect={(anchor) => {
                      setPhoneAllDayOverflowDayKey(null);
                      openEventPopoverFromGrid(event, anchor);
                    }}
                    onDoubleClick={(anchor) => {
                      setPhoneAllDayOverflowDayKey(null);
                      onDoubleClickEvent?.(event, anchor);
                    }}
                    onRespond={
                      onRespondToEvent
                        ? (response) => onRespondToEvent(event, response)
                        : undefined
                    }
                    clipboardMenu={clipboardMenuProps(
                      event,
                      events,
                      groupSelection,
                      clipboardActions,
                    )}
                    onSelectWithModifier={(click) =>
                      selectEventWithModifier(event.id, click)
                    }
                    onSetEventColor={onSetEventColor}
                    blockingDestinations={blockingDestinationsForEvent(
                      event,
                      blockingDestinations,
                    )}
                    onBlockOnCalendar={onBlockOnCalendar}
                    onRemoveBlock={onRemoveBlock}
                    onRemove={
                      onRemoveEvent ? () => onRemoveEvent(event) : undefined
                    }
                  />
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <CalendarEventContextMenuProvider
      selectedEventId={selectedEventId}
      getEventMenuProps={getTimedEventMenuProps}
    >
      {phoneAllDayOverflowSheet}
      <div
        className="calendar-grid-surface"
        {...houseGrid}
        ref={gridSurfaceRef}
        role="grid"
        tabIndex={-1}
        data-mode={
          calendarDayCountFromViewMode(mode)
            ? `${calendarDayCountFromViewMode(mode)}day`
            : mode
        }
        data-phone-scroll={stickyPhoneBands || undefined}
        onDragLeave={handleSurfaceDragLeave}
      >
        {mode === "day" || stickyPhoneBands ? null : (
          <>
            {rangeHead}
            {!inlineTimeRange ? allDayBand : null}
          </>
        )}
        <div
          className="calendar-grid-scroll"
          onWheel={() => {
            timeGridUserScrollRef.current = true;
          }}
          onTouchStart={() => {
            timeGridUserScrollRef.current = true;
          }}
          onPointerDown={() => {
            timeGridUserScrollRef.current = true;
          }}
          onKeyDown={() => {
            timeGridUserScrollRef.current = true;
          }}
          onScroll={(event) => {
            // See initialScrollAppliedRef: a layout-time scroll is not a choice.
            if (!initialScrollAppliedRef.current) return;
            if (timeGridScrollTopRef.current !== null) {
              if (
                isOutsideScroll(
                  event.currentTarget.scrollTop,
                  timeGridScrollTopRef.current,
                )
              ) {
                userScrolledRef.current = true;
                userScrolledBeforeMonthRef.current = true;
              }
              timeGridScrollTopRef.current = event.currentTarget.scrollTop;
            }
            if (
              timeGridUserScrollRef.current &&
              timeGridContentOffsetRef.current !== null
            ) {
              timeGridUserScrollRef.current = false;
              timeGridTimeScrollRef.current =
                event.currentTarget.scrollTop -
                timeGridContentOffsetRef.current;
            }
          }}
          ref={timeGridScrollRef}
          style={{
            scrollPaddingInlineStart:
              mode === "day" || stickyPhoneBands
                ? dayRulerLayout.width
                : undefined,
            ...(inlineTimeRange
              ? {
                  flex: "none",
                  height: Math.min(
                    640,
                    32 +
                      (Math.max(
                        120,
                        inlineTimeRange.endMinute - inlineTimeRange.startMinute,
                      ) *
                        hourHeight) /
                        60,
                  ),
                }
              : {}),
          }}
        >
          {mode === "day" || stickyPhoneBands ? (
            <>
              {rangeHead}
              {!inlineTimeRange ? allDayBand : null}
            </>
          ) : null}
          {loading ? (
            <CalendarLoadingGrid
              date={date}
              hourHeight={hourHeight}
              dayCount={days.length}
              dayRulerLayout={dayRulerLayout}
              rulerLeadingTrackWidth={rulerLeadingTrackWidth}
              dayColumnWidth={
                mode === "day"
                  ? Math.max(16, dayColumnWidth)
                  : phoneScrollsDayColumns
                    ? phoneDayWidth
                    : null
              }
              hourCycle={hourCycle}
              timeZones={rulerTimeZones}
              temporaryTimeZoneId={temporaryTimeZoneId}
            />
          ) : (
            <EmptyGridContextMenu
              dayView={mode === "day"}
              days={days}
              hourHeight={hourHeight}
              canCreateEvent={canCreateEvent}
              onCreateAt={createAt}
              clipboardActions={clipboardActions}
            >
              <div
                className="calendar-time-grid"
                ref={timeGridRef}
                style={timeGridStyle}
                onClickCapture={(click) => {
                  const activation = lastTimedEventClick.current;
                  if (!activation || performance.now() - activation.at > 500) {
                    return;
                  }
                  if (click.detail === 1 && activation.count === 1) {
                    if (activation.clickConsumed) {
                      click.preventDefault();
                      click.stopPropagation();
                      return;
                    }
                    activation.clickConsumed = true;
                    click.preventDefault();
                    click.stopPropagation();
                    if (selectEventWithModifier(activation.event.id, click))
                      return;
                    setGroupSelection(null);
                    if (activation.sourceElement.isConnected)
                      openEventPopoverFromGrid(
                        activation.event,
                        activation.sourceElement,
                      );
                    return;
                  }
                  if (click.detail === 1 && activation.count > 1) {
                    click.preventDefault();
                    click.stopPropagation();
                    return;
                  }
                  if (click.detail !== 2 || activation.count !== 2) return;
                  lastTimedEventClick.current = null;
                  if (!onDoubleClickEvent) {
                    openEventPopoverFromGrid(
                      activation.event,
                      activation.sourceElement,
                    );
                    return;
                  }
                  click.preventDefault();
                  click.stopPropagation();
                  onDoubleClickEvent(
                    activation.event,
                    activation.sourceElement,
                  );
                }}
                onPointerMove={handleTimedEventPointerMove}
                onPointerUp={handleTimedEventPointerUp}
                onDragEnter={handleGridDragOver}
                onDragOver={handleGridDragOver}
                onDrop={handleGridDrop}
                onPointerCancel={(pointer) => {
                  const candidate = eventTimePointer.current;
                  if (
                    candidate?.pointerId === pointer.pointerId &&
                    !candidate.nativeDrag
                  )
                    cancelEventTimeGesture(candidate);
                }}
                onLostPointerCapture={(pointer) => {
                  const candidate = eventTimePointer.current;
                  if (
                    candidate?.pointerId === pointer.pointerId &&
                    !candidate.nativeDrag
                  )
                    cancelEventTimeGesture(candidate);
                }}
              >
                <CalendarTimeZoneRulerTracks
                  currentTimeLabel={
                    showCurrentTimeLabel ? (
                      <span
                        className="calendar-current-time-label"
                        data-today-in-view={showCurrentTime}
                        data-edge={
                          currentMinutes <= 15
                            ? "start"
                            : currentMinutes >= 1425
                              ? "end"
                              : undefined
                        }
                        style={{
                          top: `${((currentMinutes - FIRST_HOUR * 60) / 60) * hourHeight}px`,
                        }}
                      >
                        {mode === "day" || weekColumns ? (
                          <CalendarDayClockLabel
                            date={now}
                            timeZone={timeZone}
                            hourCycle={hourCycle}
                          />
                        ) : (
                          formatZonedTime(now, timeZone, hourCycle).replace(
                            /\s+(?=[AP]M$)/i,
                            "",
                          )
                        )}
                      </span>
                    ) : null
                  }
                  {...(clockReady ? { currentTimeMinute: currentMinutes } : {})}
                  date={date}
                  {...(hourCycle === undefined ? {} : { hourCycle })}
                  surface="hours"
                  timeZones={rulerTimeZones}
                  temporaryTimeZoneId={temporaryTimeZoneId}
                />
                {days.map((day, dayIndex) => (
                  <div
                    key={dateKey(day)}
                    className="calendar-day-column"
                    data-flashing-date={
                      dateKey(day) === flashingDateKey
                        ? dateKey(day)
                        : undefined
                    }
                    data-day={dateKey(day)}
                    data-grid-container={mode === "day" ? "true" : undefined}
                    data-grid-date={mode === "day" ? day.getTime() : undefined}
                    data-today={dateKey(day) === todayKey}
                    data-weekend={day.getDay() === 0 || day.getDay() === 6}
                    style={{
                      gridColumn: days.indexOf(day) + rulerTimeZones.length + 1,
                      gridRow: "1 / -1",
                    }}
                    onPointerDown={(event) => {
                      const touch = event.pointerType === "touch";
                      if (touch && !event.isPrimary) {
                        emptyCellPointer.current = null;
                        touchHold.end();
                        return;
                      }
                      if (
                        event.target instanceof Node &&
                        !event.currentTarget.contains(event.target)
                      ) {
                        return;
                      }
                      if (
                        (!touch && !acceptsDragPointer(event.pointerType)) ||
                        event.button !== 0
                      ) {
                        return;
                      }
                      if (
                        event.target instanceof Element &&
                        event.target.closest(".calendar-event")
                      ) {
                        return;
                      }

                      const bounds =
                        event.currentTarget.getBoundingClientRect();
                      const candidate: EmptyCellPointerCandidate = {
                        pointerId: event.pointerId,
                        touch,
                        day,
                        startMinute: minuteAtPointer(
                          event.clientY,
                          bounds,
                          hourHeight,
                        ),
                        startX: event.clientX,
                        startY: event.clientY,
                        dragging: false,
                        selecting: !touch && event.shiftKey,
                      };
                      emptyCellPointer.current = candidate;
                      if (!touch) {
                        event.currentTarget.setPointerCapture(event.pointerId);
                        return;
                      }
                      touchHold.start(event, {
                        onArm: (x, y) => {
                          if (emptyCellPointer.current !== candidate) return;
                          candidate.armed = true;
                          candidate.startX = x;
                          candidate.startY = y;
                          setCreatePreview(
                            emptyCellCreateRange(
                              candidate.day,
                              candidate.startMinute,
                              candidate.day,
                              candidate.startMinute,
                            ),
                          );
                        },
                        onAbort: () => {
                          candidate.dragging = true;
                        },
                      });
                    }}
                    onPointerMove={(event) => {
                      const candidate = emptyCellPointer.current;
                      if (
                        !candidate ||
                        candidate.pointerId !== event.pointerId
                      ) {
                        return;
                      }

                      if (
                        candidate.touch &&
                        !candidate.armed &&
                        touchHold.move(event) !== "armed"
                      )
                        return;
                      if (candidate.selecting) {
                        const grid =
                          timeGridRef.current?.getBoundingClientRect();
                        if (!grid) return;
                        setGroupSelectionBox({
                          left:
                            Math.min(candidate.startX, event.clientX) -
                            grid.left,
                          top:
                            Math.min(candidate.startY, event.clientY) -
                            grid.top,
                          width: Math.abs(event.clientX - candidate.startX),
                          height: Math.abs(event.clientY - candidate.startY),
                        });
                        return;
                      }
                      if (
                        dragActivates({
                          startX: candidate.startX,
                          startY: candidate.startY,
                          x: event.clientX,
                          y: event.clientY,
                        })
                      ) {
                        candidate.dragging = true;
                      }
                      if (!candidate.dragging) return;
                      const target = event.currentTarget;
                      const clientX = event.clientX;
                      const clientY = event.clientY;
                      stopEmptyCellPreview();
                      emptyCellFrame.current = requestAnimationFrame(() => {
                        emptyCellFrame.current = null;
                        if (emptyCellPointer.current !== candidate) return;
                        const bounds = target.getBoundingClientRect();
                        setCreatePreview(
                          emptyCellCreateRange(
                            candidate.day,
                            candidate.startMinute,
                            dayAtPointer(target, clientX, days, candidate.day),
                            minuteAtPointer(clientY, bounds, hourHeight),
                          ),
                        );
                      });
                    }}
                    onPointerUp={(event) => {
                      stopEmptyCellPreview();
                      const candidate = emptyCellPointer.current;
                      emptyCellPointer.current = null;
                      setCreatePreview(null);
                      if (
                        !candidate ||
                        candidate.pointerId !== event.pointerId
                      ) {
                        return;
                      }

                      const bounds =
                        event.currentTarget.getBoundingClientRect();
                      if (candidate.selecting) {
                        const ids = eventIdsInScreenRect(timeGridRef.current, {
                          left: Math.min(candidate.startX, event.clientX),
                          top: Math.min(candidate.startY, event.clientY),
                          right: Math.max(candidate.startX, event.clientX),
                          bottom: Math.max(candidate.startY, event.clientY),
                        });
                        setGroupSelection(ids.length > 0 ? ids : null);
                        setGroupSelectionBox(null);
                        return;
                      }
                      if (candidate.touch) {
                        touchHold.end(candidate.pointerId);
                      }
                      if (
                        candidate.touch &&
                        !(candidate.armed && candidate.dragging)
                      ) {
                        if (
                          !candidate.armed &&
                          (candidate.dragging ||
                            Math.hypot(
                              event.clientX - candidate.startX,
                              event.clientY - candidate.startY,
                            ) >= CALENDAR_TOUCH_SLOP)
                        )
                          return;
                        if (selectedEventId) {
                          groupSelectionAnchorIdRef.current = null;
                          onClearEventSelection?.();
                          return;
                        }
                        const minutes = Math.min(
                          LAST_HOUR * 60 - EVENT_MOVE_STEP_MINUTES,
                          Math.round(
                            candidate.startMinute / EVENT_MOVE_STEP_MINUTES,
                          ) * EVENT_MOVE_STEP_MINUTES,
                        );
                        createAt(
                          day,
                          FIRST_HOUR + Math.floor(minutes / 60),
                          false,
                          minutes % 60,
                        );
                        return;
                      }
                      if (!candidate.dragging) {
                        groupSelectionAnchorIdRef.current = null;
                        onClearEventSelection?.();
                        return;
                      }
                      const releaseDay = dayAtPointer(
                        event.currentTarget,
                        event.clientX,
                        days,
                        candidate.day,
                      );
                      const range = emptyCellCreateRange(
                        candidate.day,
                        candidate.startMinute,
                        releaseDay,
                        minuteAtPointer(event.clientY, bounds, hourHeight),
                      );
                      createAt(
                        range.startDay,
                        Math.floor(range.startMinute / 60),
                        false,
                        range.startMinute % 60,
                        range.endMinute,
                        range.startDay.getTime() === range.endDay.getTime()
                          ? undefined
                          : range.endDay,
                      );
                    }}
                    onPointerCancel={() => {
                      stopEmptyCellPreview();
                      if (emptyCellPointer.current?.touch) touchHold.end();
                      emptyCellPointer.current = null;
                      setCreatePreview(null);
                      setGroupSelectionBox(null);
                    }}
                    onDoubleClick={(event) => {
                      const bounds =
                        event.currentTarget.getBoundingClientRect();
                      const minutes = Math.min(
                        LAST_HOUR * 60 - EVENT_MOVE_STEP_MINUTES,
                        Math.round(
                          minuteAtPointer(event.clientY, bounds, hourHeight) /
                            EVENT_MOVE_STEP_MINUTES,
                        ) * EVENT_MOVE_STEP_MINUTES,
                      );
                      const hour = FIRST_HOUR + Math.floor(minutes / 60);
                      createAt(day, hour, false, minutes % 60);
                    }}
                  >
                    {swipePreview &&
                    mode === "week" &&
                    days.length > 1 &&
                    Number.isInteger(hourHeight) ? (
                      <div
                        className="calendar-hour-line"
                        data-preview-hours=""
                      />
                    ) : (
                      Array.from(
                        {
                          length:
                            LAST_HOUR -
                            FIRST_HOUR -
                            (days.length === 1 ? 0 : 1),
                        },
                        (_, index) => (
                          <div
                            className="calendar-hour-line"
                            style={{
                              top: `${days.length === 1 ? index * hourHeight : (index + 1) * hourHeight}px`,
                            }}
                            key={index}
                          />
                        ),
                      )
                    )}
                    {createPreview
                      ? createPreviewSegment(createPreview, day, hourHeight)
                      : null}
                    {(dayTimedChipLayouts[dayIndex]?.layouts ?? []).map(
                      ({
                        event,
                        lane,
                        laneCount,
                        layerIndex,
                        laneStart,
                        laneSize,
                        contentWidth,
                        startMinute,
                        displayStartAt,
                        displayEndAt,
                        duration,
                        dayRange,
                        obscured,
                      }) => {
                        const revealIndex = timedChipLayout.order.get(
                          `${calendarDayKey(day)}:${event.id}`,
                        );
                        if (
                          revealIndex === undefined ||
                          revealIndex >= revealedTimedChipCount
                        ) {
                          return null;
                        }
                        const eventSelected =
                          groupSelection !== null
                            ? groupSelection.includes(event.id)
                            : event.id === selectedEventId;
                        const additionalCopies = dayCopyGroups
                          ? calendarDayAdditionalCopies(
                              event,
                              dayCopyGroups,
                              eventSelected,
                            )
                          : [];
                        const eventColor = calendarGridEventColor(event);
                        const colorValue = eventColor
                          ? null
                          : calendarViewEventHexColor(event);
                        const blockHeight = (duration / 60) * hourHeight;
                        const compact =
                          blockHeight - CHIP_VERTICAL_RESERVED < 13;
                        const timeLabel = formatCalendarGridEventTime(
                          new Date(displayStartAt),
                          new Date(displayEndAt),
                          timeZone,
                          hourCycle,
                          compact,
                        );
                        const titleLines = Math.max(
                          1,
                          Math.floor(
                            ((duration / 60) * hourHeight -
                              CHIP_VERTICAL_RESERVED) /
                              CHIP_TITLE_LINE_HEIGHT,
                          ),
                        );
                        const activation =
                          createCalendarEventActivationHandlers(event, {
                            onOpenPopover: openEventPopoverFromGrid,
                            ...(onDoubleClickEvent === undefined
                              ? {}
                              : { onOpenEditor: onDoubleClickEvent }),
                          });
                        const refused = moveRefused(event);
                        const canResize = Boolean(
                          onMoveEvent && hasTimedExtent(event) && dayRange,
                        );
                        const canKeyboardResize = Boolean(
                          canResize &&
                          dayRange &&
                          !crossesDayBoundary(dayRange),
                        );
                        const holdsStart = Boolean(
                          dayRange && dayRange.startAt >= dayRange.dayStartAt,
                        );
                        const holdsEnd = Boolean(
                          dayRange && dayRange.endAt <= dayRange.dayEndAt,
                        );
                        const showsTitle = (event: CalendarViewEvent) =>
                          !(
                            weekColumns &&
                            (event.titleMissing || !event.title.trim()) &&
                            timeLabel
                          );
                        const desktopWeekDraft =
                          mode === "week" &&
                          !isPhone &&
                          !isTabletShell &&
                          !isTouchMobilePortrait &&
                          event.id === CREATE_PLACEHOLDER_EVENT_ID;
                        const eventTitle = (event: CalendarViewEvent) => (
                          <>
                            <CalendarDayEventAttention event={event} />
                            {chipTitle(event, t)}
                          </>
                        );
                        const renderTimedEventChip = (
                          event: CalendarViewEvent,
                        ) => (
                          <button
                            key={event.id}
                            type="button"
                            draggable={isDraggableCalendarEventId(event.id)}
                            className={`calendar-event${event.holdGroupId ? " calendar-hold-chip" : ""}`}
                            {...houseEvent}
                            data-event-chip-key={event.id}
                            data-event-id={event.id}
                            data-show-draft-start={
                              (desktopWeekDraft && !showsTitle(event)) ||
                              undefined
                            }
                            data-point={pointState(focusEventIds, event.id)}
                            data-user-content
                            data-hold-group-id={event.holdGroupId}
                            data-pending-write={event.pendingWrite?.status}
                            data-past={
                              (!focusEventIds?.has(event.id) &&
                                calendarEventIsPast(event, now, timeZone)) ||
                              undefined
                            }
                            data-color={
                              calendarPaletteNameForHex(colorValue) ??
                              eventColor ??
                              event.calendarColor
                            }
                            data-calendar-color={
                              eventColor ? event.calendarColor : undefined
                            }
                            data-color-value={colorValue ? "true" : undefined}
                            data-day-paint={mode === "day" || undefined}
                            data-day-tentative={
                              (mode === "day" &&
                                calendarDayEventHasStripedRibbon(event)) ||
                              undefined
                            }
                            data-tentative={
                              calendarDayEventHasStripedRibbon(event) ||
                              undefined
                            }
                            data-inline-time={compact ? "true" : undefined}
                            data-display-time-zone={timeZone}
                            data-title-single-line={
                              titleLines === 1 ? "true" : undefined
                            }
                            data-lane-count={
                              weekColumns ? laneCount : undefined
                            }
                            data-obscured={obscured || undefined}
                            data-chip-status={calendarEventChipStatus(event)}
                            data-selected={
                              groupSelection !== null
                                ? groupSelection.includes(event.id)
                                : event.id === selectedEventId
                            }
                            style={
                              {
                                ...(mode === "day"
                                  ? calendarDayEventPaintStyle(event)
                                  : {}),
                                "--calendar-day-copy-inset":
                                  mode === "day"
                                    ? `${additionalCopies.length * 5}px`
                                    : undefined,
                                "--calendar-event-exact-color":
                                  colorValue ?? undefined,
                                "--calendar-event-default-height": `${Math.max(isHouse && hourHeight >= 72 ? 18 : 22, blockHeight - 2)}px`,
                                "--calendar-event-reference-height": `${Math.max(10, (duration / 60) * hourHeight - 3)}px`,
                                "--calendar-event-reference-vertical-padding":
                                  compact ? "0px" : "1px",
                                "--calendar-event-lane-start": `${(isHouse && weekColumns ? lane / laneCount : laneStart) * 100}%`,
                                "--calendar-event-lane-size": `${(isHouse && weekColumns ? 1 / laneCount : laneSize) * 100}%`,
                                "--calendar-event-content-width":
                                  isHouse && weekColumns
                                    ? undefined
                                    : contentWidth,
                                "--calendar-event-mobile-lane-start":
                                  weekColumns
                                    ? `${((lane / laneCount) * 100).toFixed(6)}%`
                                    : undefined,
                                "--calendar-event-mobile-lane-size": weekColumns
                                  ? `${(100 / laneCount).toFixed(6)}%`
                                  : undefined,
                                "--calendar-event-title-lines": titleLines,
                                ...(isHouse
                                  ? {
                                      // Fit whole 16px lines only. The block gutter,
                                      // inner padding and a possible dashed border
                                      // must not expose part of the next time label.
                                      "--schedule-title-capacity": Math.max(
                                        blockHeight < 34 ? 1 : 2,
                                        Math.floor((blockHeight - 12) / 16),
                                      ),
                                    }
                                  : {}),
                                zIndex:
                                  event.id === selectedEventId
                                    ? 305
                                    : 200 + layerIndex,
                                top: `${(startMinute / 60) * hourHeight}px`,
                                transform:
                                  refusedDrag?.eventId === event.id
                                    ? `translate(${refusedDrag.x}px, ${refusedDrag.y}px)`
                                    : undefined,
                              } as CSSProperties
                            }
                            onPointerDown={(pointer) => {
                              if (pointer.button <= 0 && pointer.isPrimary) {
                                onPrefetchEvent?.(event);
                              }
                              const touch = pointer.pointerType === "touch";
                              const target = pointer.target;
                              const resizeHandle =
                                !touch && target instanceof Element
                                  ? target.closest(
                                      ".calendar-event-resize-handle",
                                    )
                                  : null;
                              if (
                                !onMoveEvent ||
                                !hasTimedExtent(event) ||
                                (!touch &&
                                  !acceptsDragPointer(pointer.pointerType)) ||
                                pointer.button !== 0 ||
                                !pointer.isPrimary ||
                                pointer.shiftKey ||
                                (!resizeHandle &&
                                  calendarPlatformModifierHeld(pointer)) ||
                                (/Macintosh|iPhone|iPod|iPad/i.test(
                                  navigator.userAgent,
                                ) &&
                                  pointer.ctrlKey)
                              ) {
                                return;
                              }

                              const range = getTimedEventDayRange(
                                event,
                                day,
                                timeZone,
                              );
                              const sourceColumn =
                                pointer.currentTarget.closest<HTMLElement>(
                                  ".calendar-day-column",
                                );
                              const captureElement =
                                pointer.currentTarget.closest<HTMLElement>(
                                  ".calendar-time-grid",
                                );
                              if (!range || !sourceColumn || !captureElement)
                                return;
                              const chipBounds =
                                pointer.currentTarget.getBoundingClientRect();
                              const interaction = touch
                                ? touchChipInteraction(
                                    pointer.clientY - chipBounds.top,
                                    chipBounds.height,
                                    canResize && holdsStart,
                                    canResize && holdsEnd,
                                  )
                                : resizeHandle
                                  ? resizeHandle.closest("[data-resize-north]")
                                    ? "resizeNorth"
                                    : "resize"
                                  : "move";

                              const candidate: EventTimePointerCandidate = {
                                pointerId: pointer.pointerId,
                                eventId: event.id,
                                event,
                                sourceColumn,
                                sourceElement: pointer.currentTarget,
                                interaction,
                                ...range,
                                startX: pointer.clientX,
                                startY: pointer.clientY,
                                dragging: false,
                                refused,
                                lastX: pointer.clientX,
                                lastY: pointer.clientY,
                                stepMinutes: 15,
                                startScrollTop:
                                  timeGridScrollRef.current?.scrollTop ?? 0,
                                captureElement,
                                touch,
                                armed: !touch,
                              };
                              eventTimePointer.current = candidate;
                              suppressEventClick.current = null;
                              if (!touch) {
                                captureElement.setPointerCapture(
                                  pointer.pointerId,
                                );
                                return;
                              }
                              touchHold.start(pointer, {
                                onArm: (x, y) => {
                                  if (eventTimePointer.current !== candidate)
                                    return;
                                  candidate.armed = true;
                                  candidate.startX = x;
                                  candidate.startY = y;
                                  candidate.lastX = x;
                                  candidate.lastY = y;
                                  candidate.startScrollTop =
                                    timeGridScrollRef.current?.scrollTop ?? 0;
                                },
                                onAbort: () => {
                                  if (eventTimePointer.current === candidate)
                                    eventTimePointer.current = null;
                                },
                              });
                            }}
                            onDragStart={(drag) => {
                              const candidate = eventTimePointer.current;
                              if (
                                candidate?.eventId === event.id &&
                                candidate.interaction !== "move"
                              ) {
                                drag.preventDefault();
                                return;
                              }
                              writeCalendarEventDragData(
                                drag.dataTransfer,
                                event,
                              );
                              if (candidate?.eventId === event.id) {
                                candidate.nativeDrag = true;
                                candidate.dragging = true;
                              }
                            }}
                            onDragEnd={() => {
                              const candidate = eventTimePointer.current;
                              if (
                                candidate?.nativeDrag &&
                                candidate.eventId === event.id
                              ) {
                                cancelEventTimeGesture(candidate);
                              }
                            }}
                            onClick={(click) => {
                              if (shouldSuppressEventClick(event.id)) {
                                click.preventDefault();
                                click.stopPropagation();
                                return;
                              }
                              if (selectEventWithModifier(event.id, click))
                                return;
                              setGroupSelection(null);
                              activation.onClick(click);
                            }}
                            onKeyDown={(keyboard) => {
                              if (
                                !onMoveEvent ||
                                !dayRange ||
                                !canKeyboardResize ||
                                refused ||
                                !keyboard.shiftKey ||
                                keyboard.altKey ||
                                keyboard.metaKey ||
                                keyboard.ctrlKey ||
                                (keyboard.key !== "ArrowUp" &&
                                  keyboard.key !== "ArrowDown")
                              ) {
                                return;
                              }

                              keyboard.preventDefault();
                              const currentEndMinute =
                                dayRange.endAt === dayRange.dayEndAt
                                  ? LAST_HOUR * 60
                                  : (() => {
                                      const end = wallTimeAt(
                                        dayRange.endAt,
                                        timeZone,
                                      );
                                      return end.hour * 60 + end.minute;
                                    })();
                              const requestedEndMinute =
                                currentEndMinute +
                                (keyboard.key === "ArrowDown"
                                  ? EVENT_MOVE_STEP_MINUTES
                                  : -EVENT_MOVE_STEP_MINUTES);
                              const resizedEndAt = resizeTimedEventEndAt(
                                dayRange,
                                requestedEndMinute,
                                timeZone,
                              );
                              if (
                                resizedEndAt !== null &&
                                resizedEndAt !== dayRange.endAt
                              ) {
                                onMoveEvent(
                                  event,
                                  event.startAt,
                                  new Date(resizedEndAt).toISOString(),
                                );
                              }
                            }}
                            onDoubleClick={activation.onDoubleClick}
                            aria-label={`${chipTitle(event, t)}, ${timeLabel}`}
                            aria-keyshortcuts={
                              canKeyboardResize && !refused
                                ? "Shift+ArrowUp Shift+ArrowDown"
                                : undefined
                            }
                            aria-haspopup="dialog"
                            aria-expanded={
                              event.id === eventPopoverId ||
                              event.id === selectedEventId
                            }
                            aria-controls={
                              event.id === eventPopoverId
                                ? "calendar-event-popover"
                                : undefined
                            }
                          >
                            {timedEventFill}
                            {timedEventSpacer}
                            {isHouse ? (
                              <ScheduleEventContent
                                classNames={{
                                  root: "calendar-event-content",
                                  title: "calendar-event-title",
                                  time: "calendar-event-time",
                                }}
                                inline={compact}
                                title={
                                  showsTitle(event) ? eventTitle(event) : null
                                }
                                time={timeLabel}
                                startTime={
                                  !compact && (weekColumns || laneCount > 1)
                                    ? formatCalendarGridEventTime(
                                        new Date(displayStartAt),
                                        new Date(displayEndAt),
                                        timeZone,
                                        hourCycle,
                                        true,
                                      )
                                    : undefined
                                }
                              />
                            ) : (
                              <span className="calendar-event-content">
                                {showsTitle(event) && (
                                  <div className="calendar-event-title">
                                    {eventTitle(event)}
                                  </div>
                                )}
                                <div className="calendar-event-time">
                                  {desktopWeekDraft && !showsTitle(event)
                                    ? formatCalendarGridEventTime(
                                        new Date(displayStartAt),
                                        new Date(displayEndAt),
                                        timeZone,
                                        hourCycle,
                                        true,
                                      )
                                    : timeLabel}
                                </div>
                              </span>
                            )}
                            {canResize && holdsStart ? (
                              <span
                                className="calendar-event-resize-handle"
                                data-resize-north
                                aria-hidden="true"
                                onMouseDown={(mouse) => mouse.preventDefault()}
                                style={{
                                  position: "absolute",
                                  zIndex: 4,
                                  insetInline: 0,
                                  top: 0,
                                  height: 4,
                                  cursor: "row-resize",
                                }}
                              />
                            ) : null}
                            {canResize && holdsEnd ? (
                              <span
                                className="calendar-event-resize-handle"
                                aria-hidden="true"
                                onMouseDown={(mouse) => mouse.preventDefault()}
                                style={{
                                  position: "absolute",
                                  zIndex: 4,
                                  insetInline: 0,
                                  bottom: 0,
                                  height: 4,
                                  cursor: "row-resize",
                                }}
                              />
                            ) : null}
                            {mode === "day" ? (
                              <CalendarDayPaintLayers
                                showRibbon={!calendarEventChipStatus(event)}
                                additionalCopies={additionalCopies}
                              />
                            ) : null}
                          </button>
                        );
                        const attentionReason =
                          calendarDayEventAttention(event);
                        const eventContentKey = `${event.id}\u0000${event.title}\u0000${event.titleMissing ? 1 : 0}\u0000${event.holdGroupId ?? ""}\u0000${event.startAt}\u0000${event.endAt}\u0000${event.allDay ? 1 : 0}\u0000${event.provider ?? ""}\u0000${event.colorId ?? ""}\u0000${event.calendarColor}\u0000${event.pendingWrite?.status ?? ""}\u0000${event.organizerSelf ? 1 : 0}\u0000${event.organizerPresent ? 1 : 0}\u0000${event.eventType ?? ""}\u0000${attentionReason ? `${attentionReason.kind}:${attentionReason.kind === "person-declined" ? attentionReason.name : ""}` : ""}`;
                        const chipSignature: readonly unknown[] = [
                          eventContentKey,
                          eventSelected,
                          eventPopoverId === event.id,
                          refused,
                          refusedDrag?.eventId === event.id
                            ? `${refusedDrag.x},${refusedDrag.y}`
                            : null,
                          canResize,
                          canKeyboardResize,
                          holdsStart,
                          holdsEnd,
                          compact,
                          timeLabel,
                          titleLines,
                          lane,
                          laneCount,
                          laneStart,
                          laneSize,
                          contentWidth,
                          startMinute,
                          layerIndex,
                          obscured,
                          duration,
                          additionalCopies.length,
                          isDraggableCalendarEventId(event.id),
                          pointState(focusEventIds, event.id),
                          calendarEventChipStatus(event),
                          calendarDayEventHasStripedRibbon(event),
                          calendarEventIsPast(event, now, timeZone),
                          mode,
                          weekColumns,
                          hourHeight,
                          timeZone,
                          hourCycle,
                          colorValue,
                          eventColor,
                          houseEventSignature,
                          t,
                        ];
                        const timedEventChip =
                          event.id === CREATE_PLACEHOLDER_EVENT_ID ? (
                            renderCalendarEventChip(event, renderTimedEventChip)
                          ) : (
                            <MemoizedCalendarTimedEventChip
                              key={event.id}
                              signature={chipSignature}
                              render={() => {
                                const chip = renderTimedEventChip(event);
                                if (!isHouse || !weekColumns) return chip;
                                const range = compact
                                  ? formatCalendarGridEventTime(
                                      new Date(displayStartAt),
                                      new Date(displayEndAt),
                                      timeZone,
                                      hourCycle,
                                      false,
                                    )
                                  : timeLabel;
                                return (
                                  <ScheduleEventHint
                                    label={`${chipTitle(event, t)}, ${range}`}
                                  >
                                    {chip}
                                  </ScheduleEventHint>
                                );
                              }}
                            />
                          );
                        return event.holdGroupId ? (
                          <CalendarEventOrHoldContextMenu
                            key={event.id}
                            event={event}
                            children={timedEventChip}
                          />
                        ) : (
                          timedEventChip
                        );
                      },
                    )}
                    {conflictPreviewGhosts?.length
                      ? conflictPreviewGhosts.map((ghost) => {
                          const startMs = Date.parse(ghost.startAt);
                          const endMs = Date.parse(ghost.endAt);
                          const placement = zonedEventPlacement(
                            startMs,
                            endMs,
                            dateKey(day),
                            timeZone,
                          );
                          if (!placement) return null;
                          const duration = Math.max(
                            15,
                            placement.endMinute - placement.startMinute,
                          );
                          const isActive = activeConflictPreviewId === ghost.id;
                          const timeLabel = formatZonedTime(
                            new Date(startMs),
                            timeZone,
                            hourCycle,
                          );
                          return (
                            <button
                              key={ghost.id}
                              type="button"
                              className="calendar-conflict-ghost"
                              data-testid={`calendar-conflict-ghost-${ghost.index}`}
                              data-active={isActive ? "true" : undefined}
                              aria-pressed={isActive}
                              aria-label={t(
                                "calendarConflictPreview.ghostAriaLabel",
                                {
                                  option: ghost.index,
                                  time: timeLabel,
                                  title: conflictPreviewEventTitle ?? "",
                                },
                              )}
                              style={{
                                top: `${((placement.startMinute - FIRST_HOUR * 60) / 60) * hourHeight}px`,
                                height: `${Math.max(26, (duration / 60) * hourHeight - 2)}px`,
                              }}
                              onPointerDown={(pointer) => {
                                pointer.stopPropagation();
                              }}
                              onClick={(click) => {
                                click.stopPropagation();
                                onSelectConflictPreview?.(ghost);
                              }}
                            >
                              <span className="calendar-conflict-ghost-kicker">
                                {isActive ? (
                                  <IconCheck
                                    size={11}
                                    aria-hidden="true"
                                    className="calendar-conflict-ghost-check"
                                  />
                                ) : null}
                                <span>
                                  {isActive
                                    ? t(
                                        "calendarConflictPreview.ghostPreviewing",
                                        {
                                          option: ghost.index,
                                          time: timeLabel,
                                        },
                                      )
                                    : t("calendarConflictPreview.ghostOption", {
                                        option: ghost.index,
                                        time: timeLabel,
                                      })}
                                </span>
                              </span>
                              {conflictPreviewEventTitle ? (
                                <span
                                  className="calendar-conflict-ghost-title"
                                  data-user-content=""
                                >
                                  {conflictPreviewEventTitle}
                                </span>
                              ) : null}
                            </button>
                          );
                        })
                      : null}
                    {showCurrentTime ? (
                      <div
                        className="calendar-current-time"
                        data-today={dateKey(day) === todayKey}
                        style={{
                          top: `${((currentMinutes - FIRST_HOUR * 60) / 60) * hourHeight}px`,
                        }}
                      >
                        <div
                          className="calendar-day-current-time-base"
                          aria-hidden="true"
                        />
                        {dateKey(day) === todayKey ? (
                          <div
                            className="calendar-day-current-time-accent"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))}
                {groupSelectionBox ? (
                  <div
                    className="calendar-selection-box"
                    aria-hidden="true"
                    style={{
                      left: `${groupSelectionBox.left}px`,
                      top: `${groupSelectionBox.top}px`,
                      width: `${groupSelectionBox.width}px`,
                      height: `${groupSelectionBox.height}px`,
                    }}
                  />
                ) : null}
              </div>
            </EmptyGridContextMenu>
          )}
        </div>
      </div>
      {refusedDrag
        ? createPortal(
            <div
              className="calendar-refused-drag-tooltip"
              role="status"
              style={{ left: refusedDrag.pointerX, top: refusedDrag.pointerY }}
            >
              {t("calendarStudio.eventCannotBeRescheduled")}
            </div>,
            document.body,
          )
        : null}
      <AlertDialog
        open={proposeTimeEvent !== null}
        onOpenChange={(open) => {
          if (!open) setProposeTimeEvent(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("calendarStudio.proposeNewTimeDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("calendarStudio.proposeNewTimeDialogBody")}{" "}
              <a
                href="https://issuetracker.google.com/issues/170465098"
                target="_blank"
                rel="noreferrer"
              >
                {t("calendarStudio.proposeNewTimeDialogLink")}
              </a>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("calendarStudio.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!calendarProposalLink(proposeTimeEvent?.htmlLink)}
              onClick={() => {
                const url = calendarProposalLink(proposeTimeEvent?.htmlLink);
                if (url) window.open(url, "_blank", "noopener,noreferrer");
              }}
            >
              {t("calendarStudio.proposeNewTime")}
              <IconExternalLink size={14} aria-hidden="true" />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CalendarEventContextMenuProvider>
  );
}

function EmptyGridContextMenu({
  dayView,
  days,
  hourHeight,
  canCreateEvent,
  onCreateAt,
  clipboardActions,
  children,
}: {
  dayView: boolean;
  days: Date[];
  hourHeight: number;
  canCreateEvent: boolean;
  onCreateAt: CalendarGridProps["onCreateAt"];
  clipboardActions: CalendarGridProps["clipboardActions"];
  children: ReactElement<HTMLAttributes<HTMLDivElement>>;
}) {
  const t = useT();
  const copiedEventCount = clipboardActions?.copiedEventCount ?? 0;
  const canPaste = copiedEventCount > 0 && Boolean(clipboardActions?.pasteAt);
  const targetRef = useRef<{ day: Date; minute: number } | null>(null);
  const targetColumnRef = useRef<HTMLElement | null>(null);
  const [contentNode, setContentNode] = useState<HTMLDivElement | null>(null);
  const [contextOrigin, setContextOrigin] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [placementDelta, setPlacementDelta] = useState({ x: 0, y: 0 });
  const triggerRef = useRef<HTMLSpanElement>(null);
  const daysByKey = new Map(days.map((day) => [dateKey(day), day]));
  const suppressInitialFocusRef = useRef(false);
  const preserveCreateFocusRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [keyboardHighlighted, setKeyboardHighlighted] = useState(false);
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && !navigator.onLine,
  );

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (document.activeElement !== document.body) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setKeyboardHighlighted(true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!dayView || !open || !contextOrigin || !contentNode) return;
    const content = contentNode;
    const wrapper = content.parentElement;
    if (!wrapper) return;
    const position = () => {
      const panel = content.getBoundingClientRect();
      const base = wrapper.getBoundingClientRect();
      const desired = calendarDayContextPosition(contextOrigin, panel, {
        width: window.innerWidth,
        height: window.innerHeight,
      });
      const next = { x: desired.x - base.x, y: desired.y - base.y };
      setPlacementDelta((previous) =>
        previous.x === next.x && previous.y === next.y ? previous : next,
      );
    };
    position();
    const movement = new MutationObserver(position);
    movement.observe(wrapper, { attributes: true, attributeFilter: ["style"] });
    const size = new ResizeObserver(position);
    size.observe(content);
    window.addEventListener("resize", position);
    return () => {
      movement.disconnect();
      size.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [dayView, open, contextOrigin, contentNode]);

  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;

    const targetElement = event.target instanceof Element ? event.target : null;
    if (targetElement?.closest(".calendar-event")) return;

    const dayElement =
      targetElement?.closest<HTMLElement>(".calendar-day-column") ?? null;
    const day = dayElement
      ? daysByKey.get(dayElement.dataset.day ?? "")
      : undefined;
    if (!dayElement || !day) {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    const clickedMinute = minuteAtPointer(
      event.clientY,
      dayElement.getBoundingClientRect(),
      hourHeight,
    );
    // Both views snap to the same grid step the rest of the calendar uses; the
    // day view's rollover at the last step stays day-only because only it draws
    // a next-day column from this menu.
    const contextMinute =
      Math.round(clickedMinute / EVENT_MOVE_STEP_MINUTES) *
      EVENT_MOVE_STEP_MINUTES;
    targetRef.current = {
      day: dayView && contextMinute >= LAST_HOUR * 60 ? addDays(day, 1) : day,
      minute:
        dayView && contextMinute >= LAST_HOUR * 60
          ? 0
          : Math.min(contextMinute, LAST_HOUR * 60 - EVENT_MOVE_STEP_MINUTES),
    };
    targetColumnRef.current = dayElement;
    if (dayView) setContextOrigin({ x: event.clientX, y: event.clientY });
    suppressInitialFocusRef.current = true;

    const trigger = triggerRef.current;
    if (!trigger) {
      throw new Error("The empty-grid context trigger is unavailable.");
    }
    trigger.dispatchEvent(
      new window.MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: event.clientX,
        clientY: event.clientY,
        button: 2,
        buttons: 2,
      }),
    );
  };

  return (
    <>
      {cloneElement(children, { onContextMenu: handleContextMenu })}
      {dayView &&
      open &&
      targetColumnRef.current &&
      targetRef.current &&
      targetColumnRef.current.dataset.day === dateKey(targetRef.current.day)
        ? createPortal(
            <div
              className="calendar-day-context-indicator"
              aria-hidden="true"
              style={{
                top: `${(targetRef.current.minute / 60) * hourHeight - 0.5}px`,
              }}
            />,
            targetColumnRef.current,
          )
        : null}
      <ContextMenu
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            setKeyboardHighlighted(false);
            suppressInitialFocusRef.current = false;
          }
        }}
      >
        <ContextMenuTrigger
          ref={triggerRef}
          data-state={open ? "open" : "closed"}
          aria-hidden="true"
          tabIndex={-1}
          style={{ position: "fixed", width: 0, height: 0, overflow: "hidden" }}
        />
        {open ? (
          <ContextMenuContent
            className="calendar-empty-grid-context-menu"
            ref={setContentNode}
            onCloseAutoFocus={(event) => {
              if (!preserveCreateFocusRef.current) return;
              preserveCreateFocusRef.current = false;
              event.preventDefault();
            }}
            style={
              dayView
                ? { translate: `${placementDelta.x}px ${placementDelta.y}px` }
                : undefined
            }
            data-day-view={dayView || undefined}
            onFocusCapture={(event) => {
              if (
                suppressInitialFocusRef.current &&
                event.target !== event.currentTarget
              ) {
                suppressInitialFocusRef.current = false;
                (event.target as HTMLElement).blur();
              }
            }}
          >
            <ContextMenuItem
              className="calendar-empty-grid-context-menu-item"
              disabled={offline || !canCreateEvent}
              data-keyboard-highlighted={keyboardHighlighted ? "" : undefined}
              onPointerMove={() => setKeyboardHighlighted(false)}
              onSelect={() => {
                const target = targetRef.current;
                if (!target) {
                  throw new Error("The empty-grid context target was not set.");
                }
                preserveCreateFocusRef.current = true;
                onCreateAt(
                  target.day,
                  Math.floor(target.minute / 60),
                  false,
                  target.minute % 60,
                );
              }}
            >
              <span>{t("calendarStudio.createEvent")}</span>
              <ContextMenuShortcut>C</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              className="calendar-empty-grid-context-menu-item"
              disabled={!canPaste}
              onPointerMove={() => setKeyboardHighlighted(false)}
              onSelect={() => {
                const target = targetRef.current;
                if (!target) {
                  throw new Error("The empty-grid context target was not set.");
                }
                clipboardActions?.pasteAt?.(target.day, target.minute);
              }}
            >
              <span>
                {clipboardActions?.copiedHoldCount
                  ? t("calendarStudio.commandLabels.pasteTimeRange", {
                      count: copiedEventCount,
                    })
                  : copiedEventCount > 0
                    ? t("calendarStudio.commandLabels.pasteEvent", {
                        count: copiedEventCount,
                      })
                    : t("calendarStudio.pasteEvent")}
              </span>
              <ContextMenuShortcut>
                {calendarPlatformShortcutText(
                  t("calendarStudio.pasteEventShortcut"),
                )}
              </ContextMenuShortcut>
            </ContextMenuItem>
          </ContextMenuContent>
        ) : null}
      </ContextMenu>
    </>
  );
}

function MonthGrid({
  mobileMonthSchedule,
  groupSelection,
  setGroupSelection,
  date,
  now,
  timeZone,
  hourCycle,
  weekStartsOn = 0,
  showWeekends = true,
  showWeekNumbers = false,
  hiddenWeekdays = [],
  alignDateToStart = false,
  events,
  focusEventIds,
  selectedEventId,
  eventPopoverId,
  onSelectDate,
  onOpenEventPopover,
  onPrefetchEvent,
  onDoubleClickEvent,
  onRespondToEvent,
  onSetEventColor,
  blockingDestinations,
  onBlockOnCalendar,
  onRemoveBlock,
  onRemoveEvent,
  clipboardActions,
  onMoveEvent,
  canMoveEvent,
  onCreateAt,
  loading,
  focusRequest = 0,
  flashingDateKey,
  phone = false,
}: CalendarGridProps & {
  now: Date;
  timeZone: string;
  groupSelection: string[] | null;
  setGroupSelection: (ids: string[] | null) => void;
  phone?: boolean;
}) {
  const t = useT();
  const houseGrid = useHousePart("calendar.grid");
  const houseHeader = useHousePart("calendar.header");
  const houseEvent = useHousePart("calendar.event");
  const participantOverlays = useParticipantOverlayControls();
  const monthSelectionAnchorId = useRef<string | null>(selectedEventId ?? null);
  const days = displayedDays("month", date, weekStartsOn);
  const firstVisibleDay = days[0];
  if (!firstVisibleDay) {
    throw new Error("The month view has no visible dates.");
  }
  const scrollRef = useRef<HTMLDivElement>(null);
  const monthPointer = useRef<{
    pointerId: number;
    event: CalendarEvent;
    origin: string;
    interaction?: "start" | "end";
    x: number;
    y: number;
    dragging: boolean;
    nativeDrag?: boolean | undefined;
  } | null>(null);
  const suppressMonthClick = useRef(false);
  const commitMonthCandidate = (
    candidate: NonNullable<typeof monthPointer.current>,
    clientX: number,
    clientY: number,
  ) => {
    if (!onMoveEvent) return;
    suppressMonthClick.current = true;
    const target = document
      .elementsFromPoint(clientX, clientY)
      .map((element) =>
        element.closest<HTMLElement>(".calendar-month-day[data-day]"),
      )
      .find((element): element is HTMLElement => element !== null);
    const targetDay = target?.dataset.day;
    if (
      !targetDay ||
      !scrollRef.current?.contains(target) ||
      targetDay === candidate.origin
    )
      return;
    if (candidate.interaction) {
      const range = getAllDayEventDateRange(candidate.event);
      const resized =
        range && resizeAllDayDateRange(range, candidate.interaction, targetDay);
      if (
        !range ||
        !resized ||
        (resized.startDate === range.startDate &&
          resized.endDate === range.endDate)
      )
        return;
      const startAt = allDayBoundaryTimestamp(
        candidate.event,
        resized.startDate,
        timeZone,
      );
      const endAt = allDayBoundaryTimestamp(
        candidate.event,
        resized.endDate,
        timeZone,
      );
      if (startAt && endAt) onMoveEvent(candidate.event, startAt, endAt);
      return;
    }
    if (candidate.event.allDay) {
      const range = getAllDayEventDateRange(candidate.event);
      const moved =
        range && moveAllDayDateRange(range, candidate.origin, targetDay);
      const startAt =
        moved &&
        allDayBoundaryTimestamp(candidate.event, moved.startDate, timeZone);
      const endAt =
        moved &&
        allDayBoundaryTimestamp(candidate.event, moved.endDate, timeZone);
      if (startAt && endAt) onMoveEvent(candidate.event, startAt, endAt);
    } else {
      const moved = moveCalendarTimedEvent({
        startAt: candidate.event.startAt,
        endAt: candidate.event.endAt,
        gridTimeZone: timeZone,
        originDay: candidate.origin,
        targetDay,
        visibleDays: [candidate.origin, targetDay],
      });
      if (moved) onMoveEvent(candidate.event, moved.startAt, moved.endAt);
    }
  };
  useEscapeCancelsDrag(monthPointer, () => {
    suppressMonthClick.current = true;
  });
  const monthWindowDragRef = useRef({
    onDragOver: (event: DragEvent) => {},
    onDrop: (event: DragEvent) => {},
  });
  monthWindowDragRef.current = {
    onDragOver: (event: DragEvent) => {
      if (event.defaultPrevented || !monthPointer.current?.nativeDrag) return;
      const bounds = scrollRef.current?.getBoundingClientRect();
      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    },
    onDrop: (event: DragEvent) => {
      if (event.defaultPrevented || !monthPointer.current?.nativeDrag) return;
      const bounds = scrollRef.current?.getBoundingClientRect();
      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        return;
      }
      event.preventDefault();
      const candidate = monthPointer.current;
      monthPointer.current = null;
      commitMonthCandidate(candidate, event.clientX, event.clientY);
    },
  };
  useEffect(() => {
    const onDragOver = (event: DragEvent) =>
      monthWindowDragRef.current.onDragOver(event);
    const onDrop = (event: DragEvent) =>
      monthWindowDragRef.current.onDrop(event);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);
  const [monthCapacity, setMonthCapacity] = useState(4);
  useLayoutEffect(() => {
    const surface = scrollRef.current;
    if (!surface || loading) return;
    const updateCapacity = () => {
      const rowHeight = (surface.clientHeight - 29) / 6;
      if (rowHeight > 0) {
        const [slotHeight, reserved] = phone ? [50, 21] : [21, 32];
        setMonthCapacity(
          Math.max(1, Math.floor((rowHeight - reserved) / slotHeight)),
        );
      }
    };
    updateCapacity();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateCapacity);
    observer?.observe(surface);
    window.addEventListener("resize", updateCapacity);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateCapacity);
    };
  }, [loading, phone]);
  useLayoutEffect(() => {
    if (focusRequest === 0) return;
    const surface = scrollRef.current;
    if (!surface || surface.getClientRects().length === 0) return;
    surface.focus({ preventScroll: true });
  }, [focusRequest]);
  useLayoutEffect(() => {
    if (!alignDateToStart || loading) return;
    const scrollArea = scrollRef.current;
    const target = scrollArea?.querySelector<HTMLElement>(
      `[data-day="${dateKey(date)}"]`,
    );
    if (!scrollArea || !target) return;
    const rowTop =
      target.getBoundingClientRect().top -
      scrollArea.getBoundingClientRect().top +
      scrollArea.scrollTop;
    scrollArea.scrollTop = Math.max(0, rowTop - 29);
  }, [alignDateToStart, date, loading]);
  const hiddenWeekdaySet = useMemo(
    () =>
      new Set<number>(
        calendarHiddenWeekdays({
          showWeekends,
          hiddenWeekdays: [...hiddenWeekdays] as CalendarWeekday[],
        }),
      ),
    [showWeekends, hiddenWeekdays],
  );
  const columnCount = 7 - hiddenWeekdaySet.size;
  const monthStyle = {
    "--column-count": String(columnCount),
    "--week-count": String(days.length / 7),
  } as CSSProperties;
  const monthEvents = useMemo(
    () => events.filter((event) => event.calendarVisible),
    [events],
  );
  const monthEventByKey = new Map(
    monthEvents.map((event) => [
      JSON.stringify([event.calendarId, event.id]),
      event,
    ]),
  );
  const monthWeeks = useMemo(
    () =>
      Array.from({ length: days.length / 7 }, (_, weekIndex) => {
        const weekDays = days
          .slice(weekIndex * 7, weekIndex * 7 + 7)
          .filter((day) => !hiddenWeekdaySet.has(day.getDay()));
        const keys = weekDays.map(dateKey);
        return assignSharedIntervalLanes(
          monthEvents
            .filter((event) =>
              weekDays.some((day) => overlapsDay(event, day, timeZone)),
            )
            .map((event) => {
              const range = event.allDay
                ? getAllDayEventDateRange(event)
                : null;
              return {
                id: JSON.stringify([event.calendarId, event.id]),
                startAt: range
                  ? new Date(
                      zonedDayStart(range.startDate, timeZone),
                    ).toISOString()
                  : event.startAt,
                endAt: range
                  ? new Date(
                      zonedDayStart(range.endDate, timeZone),
                    ).toISOString()
                  : event.endAt,
                visibleDateKeys: weekDays
                  .filter((day) => overlapsDay(event, day, timeZone))
                  .map(dateKey),
              };
            }),
          keys,
          timeZone,
          monthCapacity,
          [...hiddenWeekdaySet].sort(
            (left, right) => left - right,
          ) as CalendarWeekday[],
          "day",
        );
      }),
    [days, monthEvents, timeZone, monthCapacity, hiddenWeekdaySet],
  );
  const todayKey = dateKeyAtTimeZone(new Date(), timeZone);
  const firstWeekday = new Date(2000, 0, 2 + weekStartsOn);
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    addDays(firstWeekday, index),
  ).filter((day) => !hiddenWeekdaySet.has(day.getDay()));
  const weekdayLabels = phone
    ? calendarMiniWeekdayLabels(
        weekdays.map((weekday) => weekday.getDay()),
        calendarPreferredLocale(),
      )
    : weekdays.map((weekday) =>
        calendarWeekdayShortName(dateKey(weekday), calendarPreferredLocale()),
      );
  const todayWeekday = new Date(`${todayKey}T00:00:00Z`).getUTCDay();
  const mobilePeriodDays = mobileMonthSchedule
    ? visibleDays(
        "days-7",
        date,
        weekStartsOn,
        true,
        showWeekends,
        hiddenWeekdays,
      )
    : null;
  const mobilePeriodKeys = mobilePeriodDays
    ? new Set(mobilePeriodDays.map(dateKey))
    : null;
  const mobilePeriodStart = mobilePeriodDays?.[0];
  const mobilePeriodEnd = mobilePeriodDays?.[mobilePeriodDays.length - 1];
  const mobilePeriodStartKey = mobilePeriodStart
    ? dateKey(mobilePeriodStart)
    : null;
  const mobilePeriodEndKey = mobilePeriodEnd ? dateKey(mobilePeriodEnd) : null;
  return (
    <div
      className="calendar-month-scroll"
      {...houseGrid}
      ref={scrollRef}
      tabIndex={-1}
      style={showWeekNumbers && !loading ? { display: "flex" } : undefined}
    >
      {showWeekNumbers && !loading ? (
        <div
          className="calendar-month-week-numbers"
          style={{
            display: "grid",
            flex: "none",
            width: 24,
            height: "100%",
            gridTemplateRows: `29px repeat(${days.length / 7}, minmax(0, 1fr))`,
          }}
        >
          <div
            data-testid="calendar-month-week-header"
            style={{
              paddingTop: 12,
              textAlign: "center",
              fontSize: 10,
              color: "hsl(var(--muted-foreground))",
            }}
          >
            {t("calendarStudio.weekHeaderLabel")}
          </div>
          {Array.from({ length: days.length / 7 }, (_, weekIndex) => {
            const week = calendarIsoWeekNumber(
              addDays(firstVisibleDay, weekIndex * 7 + 6),
            );
            return (
              <span
                key={weekIndex}
                data-testid="calendar-month-week-number"
                aria-label={t("calendarStudio.weekNumber", { week })}
                style={{
                  paddingTop: 12,
                  textAlign: "center",
                  fontSize: 10,
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                {week}
              </span>
            );
          })}
        </div>
      ) : null}
      {loading ? (
        <CalendarMonthLoadingGrid
          weekCount={days.length / 7}
          columnCount={columnCount}
        />
      ) : (
        <div
          className="calendar-month"
          onDragOver={(drag) => {
            if (!monthPointer.current?.nativeDrag) return;
            drag.preventDefault();
            drag.dataTransfer.dropEffect = "move";
          }}
          onDrop={(drag) => {
            const candidate = monthPointer.current;
            if (!candidate?.nativeDrag) return;
            drag.preventDefault();
            monthPointer.current = null;
            commitMonthCandidate(candidate, drag.clientX, drag.clientY);
          }}
          style={
            showWeekNumbers
              ? { ...monthStyle, flex: 1, minWidth: 0 }
              : monthStyle
          }
        >
          {weekdays.map((weekday, index) => (
            <div
              className="calendar-month-weekday"
              {...houseHeader}
              data-today={weekday.getDay() === todayWeekday}
              key={weekday.getDay()}
            >
              {weekdayLabels[index]}
            </div>
          ))}
          {days
            .filter((day) => !hiddenWeekdaySet.has(day.getDay()))
            .map((day, dayIndex) => {
              const weekIndex = Math.floor(dayIndex / columnCount);
              const dayKey = dateKey(day);
              const weekStart = addDays(firstVisibleDay, weekIndex * 7);
              const visibleWeekDays = Array.from({ length: 7 }, (_, index) =>
                addDays(weekStart, index),
              ).filter((value) => !hiddenWeekdaySet.has(value.getDay()));
              const visibleWeekKeys = visibleWeekDays.map(dateKey);
              const dayLayout = monthWeeks[weekIndex]?.days.find(
                (value) => value.dateKey === dayKey,
              );
              const dayItems = dayLayout?.items ?? [];
              const overflow = dayItems.find(
                (item) => item.status === "overflow",
              );
              const overflowEvent = overflow
                ? monthEventByKey.get(overflow.id)
                : undefined;
              return (
                <div
                  className="calendar-month-day"
                  data-outside={day.getMonth() !== date.getMonth()}
                  data-day={dayKey}
                  data-grid-container={
                    dayIndex % columnCount === 0 ? "true" : undefined
                  }
                  data-grid-date={
                    dayIndex % columnCount === 0 ? day.getTime() : undefined
                  }
                  data-weekend={day.getDay() === 0 || day.getDay() === 6}
                  data-last-column={dayIndex % columnCount === columnCount - 1}
                  data-selected={dayKey === dateKey(date)}
                  data-today={dateKey(day) === todayKey}
                  data-in-mobile-period={
                    mobilePeriodKeys?.has(dayKey) ? "true" : undefined
                  }
                  data-mobile-period-start={
                    dayKey === mobilePeriodStartKey ? "true" : undefined
                  }
                  data-mobile-period-end={
                    dayKey === mobilePeriodEndKey ? "true" : undefined
                  }
                  key={dayKey}
                  onDoubleClick={(click) => {
                    if (isControlTarget(click.target)) return;
                    onCreateAt(day, 0, true);
                  }}
                >
                  <button
                    type="button"
                    className="calendar-month-day-number"
                    data-flashing-date={
                      dayKey === flashingDateKey ? dayKey : undefined
                    }
                    aria-label={formatCalendarDayLabel(day, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                    onClick={() => onSelectDate(day)}
                  >
                    <span
                      className="calendar-month-day-number-label"
                      data-month-start={
                        day.getDate() === 1 ? "true" : undefined
                      }
                    >
                      {day.getDate() === 1
                        ? formatCalendarDayLabelParts(day, {
                            month: phone ? "short" : "long",
                            day: "numeric",
                          }).map((part, partIndex) => {
                            if (part.type === "month") {
                              return (
                                <span
                                  className="calendar-month-day-number-month"
                                  key={`month-${partIndex}`}
                                >
                                  {part.value}
                                </span>
                              );
                            }
                            if (part.type === "day") {
                              return (
                                <span
                                  className="calendar-month-day-number-value"
                                  key={`day-${partIndex}`}
                                >
                                  {part.value}
                                </span>
                              );
                            }
                            return part.value;
                          })
                        : formatCalendarDayLabel(day, { day: "numeric" })}
                    </span>
                  </button>
                  {dayItems
                    .filter((item) => item.status === "visible")
                    .map(({ id, lane }) => {
                      const event = monthEventByKey.get(id);
                      if (!event)
                        throw new Error(
                          "Month layout references an unknown event",
                        );
                      const activation = createCalendarEventActivationHandlers(
                        event,
                        {
                          onOpenPopover: onOpenEventPopover,
                          ...(onDoubleClickEvent === undefined
                            ? {}
                            : { onOpenEditor: onDoubleClickEvent }),
                        },
                      );
                      const segmentPosition =
                        hiddenWeekdaySet.size === 0
                          ? monthEventSegmentPosition(
                              event,
                              dayKey,
                              visibleWeekKeys[0]!,
                              dateKey(
                                addDays(
                                  visibleWeekDays[visibleWeekDays.length - 1]!,
                                  1,
                                ),
                              ),
                              timeZone,
                            )
                          : visibleWeekAllDaySegment(
                              dayKey,
                              visibleWeekKeys,
                              new Set(
                                visibleWeekDays
                                  .filter((value) =>
                                    overlapsDay(event, value, timeZone),
                                  )
                                  .map(dateKey),
                              ),
                            ).position;
                      const colorValue = calendarViewEventHexColor(event);
                      const monthRange = event.allDay
                        ? monthEventDateRange(event, timeZone)
                        : null;
                      const monthLastDay = monthRange
                        ? parseDateKey(monthRange.endExclusiveKey)
                        : null;
                      const resizable = Boolean(
                        monthRange &&
                        monthLastDay &&
                        onMoveEvent &&
                        event.eventType !== "birthday" &&
                        canChangeCalendarEvent(event) &&
                        (!canMoveEvent || canMoveEvent(event)),
                      );
                      const showStartHandle =
                        resizable && monthRange?.startKey === dayKey;
                      const showEndHandle =
                        resizable &&
                        monthLastDay !== null &&
                        dateKey(addDays(monthLastDay, -1)) === dayKey;
                      const renderMonthEventChip = (
                        event: CalendarViewEvent,
                      ) => (
                        <CalendarEventOrHoldContextMenu
                          key={event.id}
                          event={event}
                          {...clipboardMenuProps(
                            event,
                            events,
                            groupSelection,
                            clipboardActions,
                          )}
                          {...(onRespondToEvent === undefined
                            ? {}
                            : { onRespond: onRespondToEvent })}
                          {...(onSetEventColor === undefined
                            ? {}
                            : { onSetEventColor })}
                          calendarDefaultColorLabel={t(
                            "calendarStudio.useCalendarColor",
                          )}
                          {...(onSetEventColor === undefined
                            ? {}
                            : {
                                onUseCalendarColor: (target) =>
                                  onSetEventColor(target, null),
                              })}
                          blockingDestinations={blockingDestinationsForEvent(
                            event,
                            blockingDestinations,
                          )}
                          {...(onBlockOnCalendar === undefined
                            ? {}
                            : { onBlockOnCalendar })}
                          {...(onRemoveBlock === undefined
                            ? {}
                            : { onRemoveBlock })}
                          {...(onRemoveEvent === undefined
                            ? {}
                            : { onRemove: onRemoveEvent })}
                          emailParticipantsLabel={t(
                            "calendarStudio.emailParticipants",
                            { count: emailableAttendeeCount(event) },
                          )}
                          emailParticipantsShortcut={t(
                            "calendarStudio.emailParticipantsShortcut",
                          )}
                          {...participantOverlayMenuProps(
                            participantOverlays,
                            t,
                            event,
                          )}
                        >
                          <button
                            type="button"
                            draggable={isDraggableCalendarEventId(event.id)}
                            className={`calendar-month-event${event.holdGroupId ? " calendar-hold-chip" : ""}`}
                            {...houseEvent}
                            data-event-chip-key={event.id}
                            data-event-id={event.id}
                            data-point={pointState(focusEventIds, event.id)}
                            data-user-content
                            data-hold-group-id={event.holdGroupId}
                            data-pending-write={event.pendingWrite?.status}
                            data-all-day={event.allDay ? "true" : "false"}
                            data-past={
                              (!focusEventIds?.has(event.id) &&
                                calendarEventIsPast(event, now, timeZone)) ||
                              undefined
                            }
                            data-color={
                              calendarPaletteNameForHex(colorValue) ??
                              event.calendarColor
                            }
                            data-color-value={colorValue ? "true" : undefined}
                            data-span-position={segmentPosition}
                            data-chip-status={calendarEventChipStatus(event)}
                            data-selected={
                              groupSelection !== null
                                ? groupSelection.includes(event.id)
                                : event.id === selectedEventId
                            }
                            style={
                              {
                                gridRow: lane + 1,
                                ...(showStartHandle || showEndHandle
                                  ? { position: "relative" }
                                  : {}),
                                ...(colorValue
                                  ? {
                                      ...calendarDayEventPaintStyle(event),
                                      "--calendar-month-event-color":
                                        colorValue,
                                    }
                                  : {}),
                              } as CSSProperties
                            }
                            aria-haspopup="dialog"
                            aria-expanded={
                              event.id === eventPopoverId ||
                              event.id === selectedEventId
                            }
                            aria-controls={
                              event.id === eventPopoverId
                                ? "calendar-event-popover"
                                : undefined
                            }
                            aria-label={
                              segmentPosition === "middle" ||
                              segmentPosition === "end"
                                ? chipTitle(event, t)
                                : undefined
                            }
                            title={chipTitle(event, t)}
                            onPointerDown={(pointer) => {
                              if (pointer.button <= 0 && pointer.isPrimary) {
                                onPrefetchEvent?.(event);
                              }
                              if (
                                !onMoveEvent ||
                                !canChangeCalendarEvent(event) ||
                                (!event.allDay &&
                                  !canChangeTimedEvent(event)) ||
                                (canMoveEvent && !canMoveEvent(event)) ||
                                !acceptsDragPointer(pointer.pointerType) ||
                                pointer.button !== 0 ||
                                !pointer.isPrimary ||
                                pointer.shiftKey ||
                                pointer.altKey ||
                                pointer.metaKey ||
                                pointer.ctrlKey
                              )
                                return;
                              const handle = (
                                pointer.target as HTMLElement
                              ).closest<HTMLElement>("[data-all-day-resize]");
                              const grabbedDay = document
                                .elementsFromPoint(
                                  pointer.clientX,
                                  pointer.clientY,
                                )
                                .map((element) =>
                                  element.closest<HTMLElement>(
                                    ".calendar-month-day[data-day]",
                                  ),
                                )
                                .find(
                                  (element): element is HTMLElement =>
                                    element !== null,
                                )?.dataset.day;
                              monthPointer.current = {
                                pointerId: pointer.pointerId,
                                event,
                                origin: grabbedDay ?? dayKey,
                                ...(handle
                                  ? {
                                      interaction:
                                        handle.dataset.allDayResize === "west"
                                          ? ("start" as const)
                                          : ("end" as const),
                                    }
                                  : {}),
                                x: pointer.clientX,
                                y: pointer.clientY,
                                dragging: false,
                              };
                              suppressMonthClick.current = false;
                              pointer.currentTarget.setPointerCapture(
                                pointer.pointerId,
                              );
                            }}
                            onPointerMove={(pointer) => {
                              const candidate = monthPointer.current;
                              if (
                                candidate?.pointerId === pointer.pointerId &&
                                dragActivates({
                                  startX: candidate.x,
                                  startY: candidate.y,
                                  x: pointer.clientX,
                                  y: pointer.clientY,
                                })
                              )
                                candidate.dragging = true;
                            }}
                            onPointerUp={(pointer) => {
                              const candidate = monthPointer.current;
                              monthPointer.current = null;
                              if (
                                !candidate ||
                                candidate.pointerId !== pointer.pointerId ||
                                !candidate.dragging
                              )
                                return;
                              commitMonthCandidate(
                                candidate,
                                pointer.clientX,
                                pointer.clientY,
                              );
                            }}
                            onPointerCancel={() => {
                              if (!monthPointer.current?.nativeDrag) {
                                monthPointer.current = null;
                              }
                            }}
                            onDragStart={(drag) => {
                              if (monthPointer.current?.interaction) {
                                drag.preventDefault();
                                return;
                              }
                              writeCalendarEventDragData(
                                drag.dataTransfer,
                                event,
                              );
                              if (monthPointer.current?.event.id === event.id) {
                                monthPointer.current.nativeDrag = true;
                                monthPointer.current.dragging = true;
                              }
                            }}
                            onDragEnd={() => {
                              if (
                                monthPointer.current?.nativeDrag &&
                                monthPointer.current.event.id === event.id
                              ) {
                                monthPointer.current = null;
                              }
                            }}
                            onClick={(click) => {
                              if (suppressMonthClick.current) {
                                suppressMonthClick.current = false;
                                click.preventDefault();
                                click.stopPropagation();
                                return;
                              }
                              const selectionModifier =
                                click.metaKey || click.ctrlKey;
                              if (selectionModifier || click.shiftKey) {
                                click.preventDefault();
                                click.stopPropagation();
                                if (click.shiftKey) {
                                  const anchorId =
                                    monthSelectionAnchorId.current ??
                                    selectedEventId ??
                                    groupSelection?.[0];
                                  const orderedEvents = monthEvents
                                    .slice()
                                    .sort(
                                      (left, right) =>
                                        Date.parse(left.startAt) -
                                        Date.parse(right.startAt),
                                    );
                                  const anchorIndex = orderedEvents.findIndex(
                                    (candidate) => candidate.id === anchorId,
                                  );
                                  const targetIndex = orderedEvents.findIndex(
                                    (candidate) => candidate.id === event.id,
                                  );
                                  if (anchorIndex < 0 || targetIndex < 0) {
                                    monthSelectionAnchorId.current = event.id;
                                    setGroupSelection([event.id]);
                                  } else {
                                    setGroupSelection(
                                      orderedEvents
                                        .slice(
                                          Math.min(anchorIndex, targetIndex),
                                          Math.max(anchorIndex, targetIndex) +
                                            1,
                                        )
                                        .map((candidate) => candidate.id),
                                    );
                                  }
                                  return;
                                }
                                if (!monthSelectionAnchorId.current) {
                                  monthSelectionAnchorId.current =
                                    selectedEventId ?? event.id;
                                }
                                const selected =
                                  groupSelection ??
                                  (selectedEventId ? [selectedEventId] : []);
                                setGroupSelection(
                                  selected.includes(event.id)
                                    ? selected.filter((id) => id !== event.id)
                                    : [...selected, event.id],
                                );
                                return;
                              }
                              monthSelectionAnchorId.current = event.id;
                              setGroupSelection(null);
                              activation.onClick(click);
                            }}
                            onDoubleClick={activation.onDoubleClick}
                          >
                            {showStartHandle ? (
                              <span
                                data-all-day-resize="west"
                                onMouseDown={(mouse) => mouse.preventDefault()}
                                style={{
                                  position: "absolute",
                                  left: 0,
                                  top: 0,
                                  bottom: 0,
                                  width: 4,
                                  cursor: "ew-resize",
                                  zIndex: 3,
                                }}
                              />
                            ) : null}
                            {showEndHandle ? (
                              <span
                                data-all-day-resize="east"
                                onMouseDown={(mouse) => mouse.preventDefault()}
                                style={{
                                  position: "absolute",
                                  right: 0,
                                  top: 0,
                                  bottom: 0,
                                  width: 4,
                                  cursor: "ew-resize",
                                  zIndex: 3,
                                }}
                              />
                            ) : null}
                            {segmentPosition === "middle" ||
                            segmentPosition === "end" ? (
                              ""
                            ) : event.allDay ? (
                              <>
                                <CalendarDayEventAttention event={event} />
                                <span className="calendar-month-event-title">
                                  {chipTitle(event, t)}
                                </span>
                              </>
                            ) : (
                              <>
                                <CalendarDayEventAttention event={event} />
                                <span className="calendar-month-event-time">
                                  {formatCompactZonedTime(
                                    event.startAt,
                                    timeZone,
                                    calendarPreferredLocale(),
                                    hourCycle,
                                  )}
                                </span>
                                <span className="calendar-month-event-title">
                                  {chipTitle(event, t)}
                                </span>
                              </>
                            )}
                          </button>
                        </CalendarEventOrHoldContextMenu>
                      );
                      return renderCalendarEventChip(
                        event,
                        renderMonthEventChip,
                      );
                    })}
                  {overflow && overflowEvent ? (
                    <button
                      type="button"
                      className="calendar-month-overflow"
                      style={{ gridRow: overflow.lane + 1 }}
                      onClick={() => {
                        const instant = new Date(overflowEvent.startAt);
                        onSelectDate(
                          dateKey(instant) === dayKey ? instant : day,
                        );
                      }}
                    >
                      {t("calendarStudio.allDayOverflow", {
                        count: overflow.overflowCount,
                      })}
                    </button>
                  ) : null}
                </div>
              );
            })}
        </div>
      )}
      {mobileMonthSchedule ? (
        <div className="calendar-month-mobile-schedule">
          {mobileMonthSchedule}
        </div>
      ) : null}
    </div>
  );
}

export function calendarWeekAllDayHeight(
  intervals: readonly { endAt: number; lane: number }[],
  periodEnd: number,
  expanded: boolean,
) {
  if (!expanded || intervals.length === 0) return 25;
  const lastLane = intervals.reduce(
    (maximum, interval) => Math.max(maximum, interval.lane),
    0,
  );
  const extraLane = intervals.every((interval) => interval.endAt >= periodEnd);
  return Math.min(137.5, 25 + lastLane * 21 + (extraLane ? 21 : 0));
}

function CalendarTimedEventChip({
  render,
}: {
  signature: readonly unknown[];
  render: () => ReactElement;
}) {
  (window as unknown as { __chipRenders?: number }).__chipRenders =
    ((window as unknown as { __chipRenders?: number }).__chipRenders ?? 0) + 1;
  return render();
}

// A dense week renders one chip per event; without a memo boundary every
// selection change rebuilt all of them. The signature holds the values that
// actually reach the chip's DOM, so an unrelated chip bails out instead.
const MemoizedCalendarTimedEventChip = memo(
  CalendarTimedEventChip,
  (previous, next) => {
    const before = previous.signature;
    const after = next.signature;
    if (before.length !== after.length) return false;
    for (let index = 0; index < before.length; index += 1) {
      if (!Object.is(before[index], after[index])) return false;
    }
    return true;
  },
);

function renderCalendarEventChip<Event extends CalendarEvent>(
  event: Event,
  render: (event: Event) => ReactElement,
) {
  return event.id === CREATE_PLACEHOLDER_EVENT_ID ? (
    <CalendarDraftEventChip key={event.id} event={event} render={render} />
  ) : (
    render(event)
  );
}

function CalendarDraftEventChip<Event extends CalendarEvent>({
  event,
  render,
}: {
  event: Event;
  render: (event: Event) => ReactElement;
}) {
  const title = useCalendarDraftTitle(event.id);
  return render(title === undefined ? event : { ...event, title });
}

function chipTitle(
  event: Pick<CalendarViewEvent, "title" | "titleMissing">,
  t: ReturnType<typeof useT>,
) {
  return event.titleMissing || !event.title.trim()
    ? t("calendarStudio.settings.menuBar.eventTitle")
    : event.title;
}

function calendarGridEventColor(event: CalendarViewEvent) {
  return event.provider === "google_calendar"
    ? googleEventColorForId(event.colorId)?.displayToken
    : undefined;
}

type ClipboardMenuProps = Pick<
  CalendarEventContextMenuProps,
  | "selectedEvents"
  | "onCopySelection"
  | "onCutSelection"
  | "onDuplicateSelection"
>;

function clipboardMenuProps(
  event: CalendarEvent,
  events: CalendarEvent[],
  selectedIds: string[] | null,
  actions: CalendarGridProps["clipboardActions"],
): ClipboardMenuProps {
  const selected = selectedIds?.includes(event.id)
    ? events.filter((item) => selectedIds.includes(item.id))
    : [event];
  return {
    selectedEvents: selected,
    ...(actions &&
    selected.length &&
    (!selectedIds?.includes(event.id) ||
      selected.length === selectedIds.length) &&
    selected.every(actions.canCopy)
      ? {
          onCopySelection: actions.copy,
          onDuplicateSelection: actions.duplicate,
          ...(selected.every(actions.canCut)
            ? { onCutSelection: actions.cut }
            : {}),
        }
      : {}),
  };
}

function EventPill({
  event: baseEvent,
  focused,
  now,
  dayPaint = false,
  dayKey,
  timeZone,
  visibleDayKeys,
  showWeekends,
  spanPosition,
  spanDays,
  continuesBefore,
  continuesAfter,
  laneIndex,
  movable,
  onMoveEvent,
  onPrefetchEvent,
  nativeDragRef,
  shouldSuppressClick,
  onSuppressClick,
  onClearSuppressedClick,
  selected,
  popoverOpen,
  panelOpen,
  onSelect,
  onSelectWithModifier,
  onDoubleClick,
  onRespond,
  onSetEventColor,
  blockingDestinations,
  onBlockOnCalendar,
  onRemoveBlock,
  onRemove,
  clipboardMenu,
}: {
  event: CalendarViewEvent;
  focused?: boolean | undefined;
  now: Date;
  dayKey: string;
  timeZone: string;
  visibleDayKeys: readonly string[];
  showWeekends: boolean;
  dayPaint?: boolean;
  spanPosition?: "start" | "middle" | "end" | undefined;
  spanDays?: number | undefined;
  continuesBefore?: boolean | undefined;
  continuesAfter?: boolean | undefined;
  laneIndex?: number | undefined;
  movable: boolean;
  onMoveEvent?:
    | ((
        event: CalendarEvent,
        startAt: string,
        endAt: string,
        allDay?: boolean,
      ) => void)
    | undefined;
  onPrefetchEvent?: ((event: CalendarEvent) => void) | undefined;
  nativeDragRef?: RefObject<AllDayNativeDragHandle | null> | undefined;
  shouldSuppressClick: (eventId: string) => boolean;
  onSuppressClick: (eventId: string) => void;
  onClearSuppressedClick: () => void;
  selected: boolean;
  popoverOpen: boolean;
  panelOpen: boolean;
  onSelect: (anchor: HTMLElement) => void;
  onSelectWithModifier: (click: ReactMouseEvent<HTMLButtonElement>) => boolean;
  onDoubleClick: (anchor: HTMLElement) => void;
  onRespond?: ((response: CalendarEventContextResponse) => void) | undefined;
  onSetEventColor?:
    | ((event: CalendarEvent, colorId: GoogleEventColorId | null) => void)
    | undefined;
  blockingDestinations?: CalendarBlockingDestination[] | undefined;
  onBlockOnCalendar?: CalendarGridProps["onBlockOnCalendar"];
  onRemoveBlock?: CalendarGridProps["onRemoveBlock"];
  onRemove?: (() => void) | undefined;
  clipboardMenu: ClipboardMenuProps;
}) {
  const draftTitle = useCalendarDraftTitle(baseEvent.id);
  const event =
    draftTitle === undefined ? baseEvent : { ...baseEvent, title: draftTitle };
  const t = useT();
  const houseEvent = useHousePart("calendar.event");
  const participantOverlays = useParticipantOverlayControls();
  const pointer = useRef<
    AllDayEventPointerCandidate | TimedMultiDayEventPointerCandidate | null
  >(null);
  const [dragging, setDragging] = useState(false);
  useEscapeCancelsDrag(pointer, () => setDragging(false));
  const eventColor = calendarGridEventColor(event);
  const colorValue = eventColor ? null : calendarViewEventHexColor(event);
  const activation = createCalendarEventActivationHandlers(event, {
    onOpenPopover: (_event, anchor) => onSelect(anchor),
    onOpenEditor: (_event, anchor) => onDoubleClick(anchor),
  });

  const handlePointerDown = (input: ReactPointerEvent<HTMLButtonElement>) => {
    if (input.button <= 0 && input.isPrimary) {
      onPrefetchEvent?.(event);
    }
    if (
      !movable ||
      !onMoveEvent ||
      !acceptsDragPointer(input.pointerType) ||
      input.button !== 0 ||
      !input.isPrimary ||
      input.shiftKey ||
      input.altKey ||
      input.metaKey ||
      input.ctrlKey
    ) {
      return;
    }

    const originDate =
      findAllDayCellAtPoint(input.currentTarget, input.clientX, input.clientY)
        ?.dataset.day ?? dayKey;

    if (event.allDay) {
      const range = getAllDayEventDateRange(event);
      if (!range) return;

      pointer.current = {
        kind: "all-day",
        pointerId: input.pointerId,
        event,
        originDate,
        interaction: (input.target as HTMLElement).closest<HTMLElement>(
          "[data-all-day-resize]",
        )?.dataset.allDayResize as "east" | "west" | undefined,
        ...range,
        startX: input.clientX,
        startY: input.clientY,
        dragging: false,
      };
    } else {
      if (!canChangeTimedEvent(event) || !isCalendarEventMultiDay(event))
        return;

      pointer.current = {
        kind: "timed",
        pointerId: input.pointerId,
        event,
        originDate,
        startAt: event.startAt,
        endAt: event.endAt,
        visibleDays: visibleDayKeys,
        startX: input.clientX,
        startY: input.clientY,
        dragging: false,
      };
    }
    onClearSuppressedClick();
    input.currentTarget.setPointerCapture(input.pointerId);
  };

  const handlePointerMove = (input: ReactPointerEvent<HTMLButtonElement>) => {
    const candidate = pointer.current;
    if (!candidate || candidate.pointerId !== input.pointerId) return;
    if (
      !candidate.dragging &&
      dragActivates({
        startX: candidate.startX,
        startY: candidate.startY,
        x: input.clientX,
        y: input.clientY,
      })
    ) {
      candidate.dragging = true;
      setDragging(true);
    }
  };

  const finishAllDayCandidate = (
    candidate: AllDayEventPointerCandidate | TimedMultiDayEventPointerCandidate,
    buttonElement: HTMLElement,
    clientX: number,
    clientY: number,
  ) => {
    onSuppressClick(event.id);
    if (!onMoveEvent) return;

    if (
      candidate.kind === "all-day" &&
      !candidate.interaction &&
      candidate.event.eventType !== "birthday"
    ) {
      const scroll = buttonElement
        .closest(".calendar-grid-surface")
        ?.querySelector<HTMLElement>(".calendar-grid-scroll");
      const viewport = scroll?.getBoundingClientRect();
      const target =
        scroll &&
        viewport &&
        clientY >= viewport.top &&
        clientY <= viewport.bottom
          ? Array.from(
              scroll.querySelectorAll<HTMLElement>(
                ".calendar-day-column[data-day]",
              ),
            ).find((column) => {
              const bounds = column.getBoundingClientRect();
              return (
                clientX >= bounds.left &&
                clientX <= bounds.right &&
                clientY >= bounds.top &&
                clientY <= bounds.bottom
              );
            })
          : undefined;
      const day = target?.dataset.day;
      if (day && target) {
        const minute = Math.min(
          1425,
          Math.max(
            0,
            Math.round(
              minuteAtPointer(clientY, target.getBoundingClientRect()) / 15,
            ) * 15,
          ),
        );
        const start = zonedWallTimeToTimestamp(day, minute, timeZone);
        onMoveEvent(
          candidate.event,
          new Date(start).toISOString(),
          new Date(start + 30 * 60_000).toISOString(),
          false,
        );
        return;
      }
    }

    const targetDate = findAllDayCellAtPoint(buttonElement, clientX, clientY)
      ?.dataset.day;
    if (!targetDate) return;

    if (candidate.kind === "timed") {
      const movedRange = moveCalendarTimedEvent({
        startAt: candidate.startAt,
        endAt: candidate.endAt,
        gridTimeZone: timeZone,
        originDay: candidate.originDate,
        targetDay: targetDate,
        visibleDays: candidate.visibleDays,
      });
      if (
        !movedRange ||
        (movedRange.startAt === candidate.startAt &&
          movedRange.endAt === candidate.endAt)
      ) {
        return;
      }

      onMoveEvent(candidate.event, movedRange.startAt, movedRange.endAt);
      return;
    }

    let movedRange = moveAllDayDateRange(
      { startDate: candidate.startDate, endDate: candidate.endDate },
      candidate.originDate,
      targetDate,
    );
    if (movedRange && candidate.interaction) {
      const start = parseDateKey(candidate.startDate)!;
      const end = parseDateKey(candidate.endDate)!;
      const shiftedStart = parseDateKey(movedRange.startDate)!;
      const shiftedEnd = parseDateKey(movedRange.endDate)!;
      let visibleCount = 0;
      for (let day = start; day < end; day = addDays(day, 1)) {
        if (showWeekends || (day.getDay() !== 0 && day.getDay() !== 6))
          visibleCount++;
      }
      if (candidate.interaction === "east") {
        const last = addDays(shiftedEnd, -1);
        movedRange =
          last <= start
            ? {
                startDate: dateKey(
                  addDays(shiftedStart, visibleCount > 1 ? 1 : 0),
                ),
                endDate: dateKey(addDays(start, 1)),
              }
            : { startDate: candidate.startDate, endDate: movedRange.endDate };
      } else {
        const last = addDays(end, -1);
        movedRange =
          shiftedStart >= last
            ? {
                startDate: dateKey(last),
                endDate: dateKey(
                  addDays(shiftedEnd, visibleCount > 1 ? -1 : 0),
                ),
              }
            : { startDate: movedRange.startDate, endDate: candidate.endDate };
      }
    }
    if (
      !movedRange ||
      (movedRange.startDate === candidate.startDate &&
        movedRange.endDate === candidate.endDate)
    ) {
      return;
    }

    const startAt = allDayBoundaryTimestamp(
      candidate.event,
      movedRange.startDate,
      timeZone,
    );
    const endAt = allDayBoundaryTimestamp(
      candidate.event,
      movedRange.endDate,
      timeZone,
    );
    if (!startAt || !endAt) return;

    onMoveEvent(candidate.event, startAt, endAt);
  };

  const handlePointerUp = (input: ReactPointerEvent<HTMLButtonElement>) => {
    const candidate = pointer.current;
    pointer.current = null;
    if (
      !candidate ||
      candidate.pointerId !== input.pointerId ||
      !candidate.dragging
    ) {
      setDragging(false);
      return;
    }

    input.preventDefault();
    setDragging(false);
    finishAllDayCandidate(
      candidate,
      input.currentTarget,
      input.clientX,
      input.clientY,
    );
  };

  const handlePointerCancel = (input: ReactPointerEvent<HTMLButtonElement>) => {
    if (
      pointer.current?.pointerId === input.pointerId &&
      !pointer.current.nativeDrag
    ) {
      pointer.current = null;
      setDragging(false);
    }
  };

  const handleLostPointerCapture = (
    input: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (
      pointer.current?.pointerId === input.pointerId &&
      !pointer.current.nativeDrag
    ) {
      pointer.current = null;
      setDragging(false);
    }
  };

  const handleDragStart = (drag: ReactDragEvent<HTMLButtonElement>) => {
    const candidate = pointer.current;
    if (candidate?.kind === "all-day" && candidate.interaction) {
      drag.preventDefault();
      return;
    }
    writeCalendarEventDragData(drag.dataTransfer, event);
    if (candidate && nativeDragRef) {
      candidate.nativeDrag = true;
      candidate.dragging = true;
      setDragging(true);
      const sourceButton = drag.currentTarget;
      nativeDragRef.current = {
        onDrop: (clientX, clientY) => {
          const active = pointer.current;
          pointer.current = null;
          setDragging(false);
          if (active) {
            finishAllDayCandidate(active, sourceButton, clientX, clientY);
          }
        },
        onEnd: () => {
          pointer.current = null;
          setDragging(false);
        },
      };
    }
  };

  const handleDragEnd = () => {
    if (pointer.current?.nativeDrag) {
      pointer.current = null;
      setDragging(false);
    }
    if (nativeDragRef) nativeDragRef.current = null;
  };

  return (
    <CalendarEventOrHoldContextMenu
      {...clipboardMenu}
      event={event}
      {...(onRespond === undefined
        ? {}
        : {
            onRespond: (_event, response) => onRespond(response),
          })}
      {...(onSetEventColor === undefined ? {} : { onSetEventColor })}
      calendarDefaultColorLabel={t("calendarStudio.useCalendarColor")}
      {...(onSetEventColor === undefined
        ? {}
        : {
            onUseCalendarColor: (target) => onSetEventColor(target, null),
          })}
      blockingDestinations={blockingDestinationsForEvent(
        event,
        blockingDestinations,
      )}
      {...(onBlockOnCalendar === undefined ? {} : { onBlockOnCalendar })}
      {...(onRemoveBlock === undefined ? {} : { onRemoveBlock })}
      {...(onRemove === undefined ? {} : { onRemove: () => onRemove() })}
      emailParticipantsLabel={t("calendarStudio.emailParticipants", {
        count: emailableAttendeeCount(event),
      })}
      emailParticipantsShortcut={t("calendarStudio.emailParticipantsShortcut")}
      {...participantOverlayMenuProps(participantOverlays, t, event)}
    >
      <button
        type="button"
        draggable={isDraggableCalendarEventId(event.id)}
        className={`calendar-month-event${movable ? " calendar-all-day-event" : ""}`}
        {...houseEvent}
        data-event-chip-key={event.id}
        data-all-day={event.allDay ? "true" : "false"}
        data-color={
          calendarPaletteNameForHex(colorValue) ??
          eventColor ??
          event.calendarColor
        }
        data-calendar-color={eventColor ? event.calendarColor : undefined}
        data-color-value={colorValue ? "true" : undefined}
        data-day-paint={dayPaint || undefined}
        data-day-tentative={
          (dayPaint && calendarDayEventHasStripedRibbon(event)) || undefined
        }
        data-chip-status={calendarEventChipStatus(event)}
        data-span-position={spanPosition}
        data-span-days={spanDays}
        data-continues-before={continuesBefore || undefined}
        data-continues-after={continuesAfter || undefined}
        data-lane-index={laneIndex}
        data-selected={selected}
        data-event-id={event.id}
        data-point={
          focused === undefined ? undefined : focused ? "highlighted" : "dimmed"
        }
        data-user-content
        data-hold-group-id={event.holdGroupId}
        data-pending-write={event.pendingWrite?.status}
        data-past={
          (!focused && calendarEventIsPast(event, now, timeZone)) || undefined
        }
        data-day={dayKey}
        data-movable={movable || undefined}
        data-dragging={dragging || undefined}
        style={
          {
            position: movable && event.allDay ? "relative" : undefined,
            ...(dayPaint || colorValue
              ? calendarDayEventPaintStyle(event)
              : {}),
            "--calendar-month-event-color": colorValue ?? undefined,
            "--calendar-all-day-span-width":
              spanDays && spanDays > 1
                ? `calc(${spanDays * 100}% + ${Array(spanDays - 1)
                    .fill("var(--calendar-all-day-cell-gap)")
                    .join(" + ")})`
                : undefined,
            gridRow:
              laneIndex === undefined ? undefined : String(laneIndex + 1),
          } as CSSProperties
        }
        aria-hidden={spanPosition === "middle" || spanPosition === "end"}
        aria-haspopup="dialog"
        aria-expanded={popoverOpen || panelOpen}
        aria-controls={popoverOpen ? "calendar-event-popover" : undefined}
        title={chipTitle(event, t)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={(click) => {
          if (shouldSuppressClick(event.id)) {
            click.preventDefault();
            click.stopPropagation();
            return;
          }
          if (onSelectWithModifier(click)) return;
          activation.onClick(click);
        }}
        onDoubleClick={(click) => {
          click.stopPropagation();
          activation.onDoubleClick(click);
        }}
      >
        <div className="calendar-month-event-spacer" aria-hidden="true" />
        {movable &&
          event.allDay &&
          event.eventType !== "birthday" &&
          spanPosition !== "middle" &&
          spanPosition !== "end" && (
            <span
              data-all-day-resize="west"
              onMouseDown={(mouse) => mouse.preventDefault()}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 4,
                cursor: "ew-resize",
                zIndex: 3,
              }}
            />
          )}
        <span className="calendar-all-day-event-title">
          {spanPosition !== "middle" && spanPosition !== "end" ? (
            <CalendarDayEventAttention event={event} />
          ) : null}
          {chipTitle(event, t)}
        </span>
        {movable &&
          event.allDay &&
          event.eventType !== "birthday" &&
          spanPosition !== "middle" &&
          spanPosition !== "end" && (
            <span
              data-all-day-resize="east"
              onMouseDown={(mouse) => mouse.preventDefault()}
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                bottom: 0,
                width: 4,
                cursor: "ew-resize",
                zIndex: 3,
              }}
            />
          )}
        {dayPaint ? (
          <CalendarDayPaintLayers
            showRibbon={
              !calendarEventChipStatus(event) &&
              !continuesBefore &&
              spanPosition !== "middle" &&
              spanPosition !== "end"
            }
          />
        ) : null}
      </button>
    </CalendarEventOrHoldContextMenu>
  );
}

export { calendarEventIsPast };

function blockingDestinationsForEvent(
  event: CalendarEvent,
  destinations: CalendarBlockingDestination[] = [],
): CalendarEventBlockingDestination[] {
  return destinations.map((destination) => {
    const block = event.blockedOnCalendars?.find(
      ({ calendarId }) => calendarId === destination.id,
    );
    return {
      ...destination,
      blocked: block !== undefined,
      ...(block ? { details: block.details } : {}),
    };
  });
}

interface AllDayEventPointerCandidate {
  kind: "all-day";
  pointerId: number;
  event: CalendarEvent;
  originDate: string;
  interaction?: "east" | "west" | undefined;
  startDate: string;
  endDate: string;
  startX: number;
  startY: number;
  dragging: boolean;
  nativeDrag?: boolean | undefined;
}

interface TimedMultiDayEventPointerCandidate {
  kind: "timed";
  pointerId: number;
  event: CalendarEvent;
  originDate: string;
  startAt: string;
  endAt: string;
  visibleDays: readonly string[];
  startX: number;
  startY: number;
  dragging: boolean;
  nativeDrag?: boolean | undefined;
}

function CalendarLoadingGrid({
  date,
  hourHeight,
  dayCount,
  dayRulerLayout,
  rulerLeadingTrackWidth,
  dayColumnWidth,
  hourCycle,
  timeZones,
  temporaryTimeZoneId,
}: {
  date: Date;
  hourHeight: number;
  dayCount: number;
  dayRulerLayout: ReturnType<typeof getDayTimeZoneRulerLayout>;
  rulerLeadingTrackWidth: string;
  dayColumnWidth: number | null;
  hourCycle?: CalendarHourCycle | undefined;
  timeZones: CalendarGridTimeZone[];
  temporaryTimeZoneId?: string | null | undefined;
}) {
  const t = useT();
  return (
    <div
      className="calendar-time-grid"
      style={
        {
          "--day-count": String(dayCount),
          "--time-zone-count": String(timeZones.length),
          "--calendar-time-zone-ruler-track-width": "46px",
          "--calendar-time-zone-ruler-leading-track-width":
            rulerLeadingTrackWidth,
          "--hour-count": String(LAST_HOUR - FIRST_HOUR),
          "--hour-height": `${hourHeight}px`,
          gridTemplateColumns:
            dayColumnWidth === null
              ? `${dayRulerLayout.columns} ${weekDayColumns(dayCount, dayRulerLayout.width)}`
              : `${dayRulerLayout.columns} repeat(${dayCount}, ${dayColumnWidth}px)`,
          ...(dayColumnWidth === null
            ? {}
            : {
                width: `${dayRulerLayout.width + dayCount * dayColumnWidth}px`,
              }),
        } as CSSProperties
      }
      aria-label={t("calendarStudio.loadingEvents")}
    >
      <CalendarTimeZoneRulerTracks
        date={date}
        {...(hourCycle === undefined ? {} : { hourCycle })}
        surface="hours"
        timeZones={timeZones}
        temporaryTimeZoneId={temporaryTimeZoneId}
      />
      {Array.from({ length: dayCount }, (_, day) => (
        <div
          className="calendar-day-column"
          style={{
            gridColumn: day + timeZones.length + 1,
            gridRow: "1 / -1",
          }}
          key={day}
        ></div>
      ))}
    </div>
  );
}

function CalendarMonthLoadingGrid({
  weekCount,
  columnCount,
}: {
  weekCount: number;
  columnCount: number;
}) {
  const t = useT();
  return (
    <div
      className="calendar-month-loading"
      style={
        {
          "--week-count": String(weekCount),
          "--column-count": String(columnCount),
        } as CSSProperties
      }
      aria-label={t("calendarStudio.loadingEvents")}
    >
      {Array.from({ length: columnCount }, (_, index) => (
        <div className="calendar-month-weekday" key={`heading-${index}`} />
      ))}
      {Array.from({ length: weekCount * columnCount }, (_, index) => (
        <div className="calendar-month-skeleton-day" key={index}>
          <div className="calendar-skeleton-block" />
          <div className="calendar-skeleton-block" />
        </div>
      ))}
    </div>
  );
}

function canChangeCalendarEvent(event: CalendarEvent): boolean {
  return (
    // The synthetic create chip is read-only as an event, but the grid gesture
    // still moves and resizes it; every write consumer keeps refusing the id.
    (event.id === CREATE_PLACEHOLDER_EVENT_ID || event.readOnly !== true) &&
    event.accessRole !== "reader" &&
    event.accessRole !== "freeBusyReader"
  );
}

function hasTimedExtent(event: CalendarEvent): boolean {
  return !event.allDay && event.endTimeUnspecified !== true;
}

function canChangeTimedEvent(event: CalendarEvent): boolean {
  return hasTimedExtent(event) && canChangeCalendarEvent(event);
}

function getAllDayEventDateRange(
  event: CalendarEvent,
): { startDate: string; endDate: string } | null {
  const { start: startDate, end: endDate } = allDayEventDateKeys(event);
  if (
    !parseDateKey(startDate) ||
    !parseDateKey(endDate) ||
    endDate <= startDate
  ) {
    return null;
  }
  return { startDate, endDate };
}

function allDayBoundaryTimestamp(
  event: CalendarEvent,
  date: string,
  timeZone: string,
) {
  const parsed = parseDateKey(date);
  if (!parsed) return null;
  return event.provider === "google_calendar"
    ? `${date}T00:00:00.000Z`
    : new Date(zonedDayStart(date, timeZone)).toISOString();
}

function findAllDayCellAtPoint(
  eventButton: HTMLElement,
  clientX: number,
  clientY: number,
): HTMLElement | null {
  const row = eventButton.closest(".calendar-all-day-row");
  if (!row) return null;
  return (
    Array.from(
      row.querySelectorAll<HTMLElement>(".calendar-all-day-cell[data-day]"),
    ).find((cell) => {
      const bounds = cell.getBoundingClientRect();
      return (
        clientX >= bounds.left &&
        clientX <= bounds.right &&
        clientY >= bounds.top &&
        clientY <= bounds.bottom
      );
    }) ?? null
  );
}

function getTimedEventDayRange(
  event: CalendarEvent,
  day: Date,
  timeZone: string,
  existingPlacement?: NonNullable<ReturnType<typeof zonedEventPlacement>>,
): TimedEventDayRange | null {
  if (event.endTimeUnspecified) return null;
  const startAt = new Date(event.startAt).getTime();
  const endAt = new Date(event.endAt).getTime();
  const dayKey = calendarDayKey(day);
  const placement =
    existingPlacement ?? zonedEventPlacement(startAt, endAt, dayKey, timeZone);
  if (
    !Number.isFinite(startAt) ||
    !Number.isFinite(endAt) ||
    endAt <= startAt ||
    !placement
  ) {
    return null;
  }

  return {
    startAt,
    endAt,
    dayStartAt: placement.dayStartAt,
    dayEndAt: placement.dayEndAt,
    dayKey,
  };
}

function crossesDayBoundary(range: TimedEventDayRange): boolean {
  return range.startAt < range.dayStartAt || range.endAt > range.dayEndAt;
}

function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      86400000,
  );
}

function resizeTimedEventEndAt(
  range: TimedEventDayRange,
  requestedEndMinute: number,
  timeZone: string,
  stepMinutes = EVENT_MOVE_STEP_MINUTES,
): number | null {
  const start = wallTimeAt(range.startAt, timeZone);
  const startMinute = start.hour * 60 + start.minute;
  const minimumEndMinute =
    Math.floor(startMinute / stepMinutes) * stepMinutes + stepMinutes;
  const snappedEndMinute = Math.max(
    minimumEndMinute,
    Math.min(
      LAST_HOUR * 60,
      Math.round(requestedEndMinute / stepMinutes) * stepMinutes,
    ),
  );
  const endAt = Math.min(
    snappedEndMinute >= LAST_HOUR * 60
      ? range.dayEndAt
      : zonedWallTimeToTimestamp(
          range.dayKey,
          snappedEndMinute,
          timeZone,
          0,
          0,
          range.startAt + 1,
        ),
    range.dayEndAt,
  );
  return endAt > range.startAt ? endAt : null;
}

export function canShowAllDayToggle(
  events: CalendarEvent[],
  days: Date[],
  timeZone: string,
): boolean {
  return days.some(
    (day) =>
      events.filter(
        (event) =>
          event.calendarVisible &&
          isCalendarEventMultiDay(event) &&
          overlapsDay(event, day, timeZone),
      ).length > 1,
  );
}

function monthEventSegmentPosition(
  event: CalendarEvent,
  dayKey: string,
  weekStartKey: string,
  weekEndExclusiveKey: string,
  timeZone: string,
): "start" | "middle" | "end" | undefined {
  const range = monthEventDateRange(event, timeZone);
  if (!range) return undefined;
  const segmentStartKey =
    range.startKey < weekStartKey ? weekStartKey : range.startKey;
  const segmentEndExclusiveKey =
    range.endExclusiveKey > weekEndExclusiveKey
      ? weekEndExclusiveKey
      : range.endExclusiveKey;
  const segmentStart = parseDateKey(segmentStartKey);
  const day = parseDateKey(dayKey);
  if (!segmentStart || !day) return undefined;
  if (dateKey(addDays(segmentStart, 1)) >= segmentEndExclusiveKey) {
    return undefined;
  }
  if (dayKey === segmentStartKey) return "start";
  if (dateKey(addDays(day, 1)) === segmentEndExclusiveKey) {
    return "end";
  }
  return "middle";
}

function visibleWeekAllDaySegment(
  dayKey: string,
  visibleDayKeys: readonly string[],
  visibleEventDays: ReadonlySet<string>,
): { position?: "start" | "middle" | "end"; spanDays?: number } {
  const index = visibleDayKeys.indexOf(dayKey);
  if (index < 0 || !visibleEventDays.has(dayKey)) return {};

  let start = index;
  let end = index;
  while (start > 0 && visibleEventDays.has(visibleDayKeys[start - 1]!)) start--;
  while (
    end + 1 < visibleDayKeys.length &&
    visibleEventDays.has(visibleDayKeys[end + 1]!)
  )
    end++;
  if (start === end) return {};
  if (index === start) return { position: "start", spanDays: end - start + 1 };
  if (index === end) return { position: "end" };
  return { position: "middle" };
}

function monthEventDateRange(
  event: CalendarEvent,
  timeZone: string,
): { startKey: string; endExclusiveKey: string } | null {
  if (event.allDay) {
    const startKey = event.startDate ?? event.startAt.slice(0, 10);
    const endExclusiveKey = event.endDate ?? event.endAt.slice(0, 10);
    return parseDateKey(startKey) && parseDateKey(endExclusiveKey)
      ? { startKey, endExclusiveKey }
      : null;
  }

  const startAt = Date.parse(event.startAt);
  const endAt = timedEventDisplayEndAt(event);
  if (
    !Number.isFinite(startAt) ||
    !Number.isFinite(endAt) ||
    endAt <= startAt
  ) {
    return null;
  }
  const startKey = dateKeyAtTimeZone(startAt, timeZone);
  const endDayKey = dateKeyAtTimeZone(endAt - 1, timeZone);
  const endDay = parseDateKey(endDayKey);
  return endDay
    ? { startKey, endExclusiveKey: dateKey(addDays(endDay, 1)) }
    : null;
}

function formatCompactZonedTime(
  value: string,
  timeZone: string,
  locale: string,
  hourCycle?: CalendarHourCycle,
) {
  const date = new Date(value);
  const minute = cachedDateTimeFormat(locale, {
    minute: "2-digit",
    timeZone,
  })
    .formatToParts(date)
    .find((part) => part.type === "minute")?.value;
  return cachedDateTimeFormat(locale, {
    hour: "numeric",
    ...(hourCycle ? { hourCycle } : {}),
    ...(Number(minute) === 0 && !is24HourCycle(locale, hourCycle)
      ? {}
      : { minute: "2-digit" as const }),
    timeZone,
  }).format(date);
}

function isControlTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('button, a, input, [role="button"]') !== null
  );
}

interface AllDayCreateCandidate {
  pointerId: number;
  dayKey: string;
  startX: number;
  startY: number;
  dragging: boolean;
}

interface EmptyCellCreateRange {
  startDay: Date;
  startMinute: number;
  endDay: Date;
  endMinute: number;
}

function emptyCellCreateRange(
  anchorDay: Date,
  anchorMinute: number,
  releaseDay: Date,
  releaseMinute: number,
): EmptyCellCreateRange {
  const snapToStep = (minutes: number) =>
    Math.round(minutes / EVENT_MOVE_STEP_MINUTES) * EVENT_MOVE_STEP_MINUTES;
  const releaseFirst =
    releaseDay.getTime() < anchorDay.getTime() ||
    (releaseDay.getTime() === anchorDay.getTime() &&
      releaseMinute < anchorMinute);
  const [startDay, startRaw, endDay, endRaw] = releaseFirst
    ? [releaseDay, releaseMinute, anchorDay, anchorMinute]
    : [anchorDay, anchorMinute, releaseDay, releaseMinute];
  const startMinute = Math.min(
    LAST_HOUR * 60 - EVENT_MOVE_STEP_MINUTES,
    snapToStep(startRaw),
  );
  const endSnapped = Math.min(LAST_HOUR * 60, snapToStep(endRaw));
  return {
    startDay,
    startMinute,
    endDay,
    endMinute:
      startDay.getTime() === endDay.getTime()
        ? Math.max(endSnapped, startMinute + EVENT_MOVE_STEP_MINUTES)
        : endSnapped,
  };
}

function eventIdsInScreenRect(
  container: HTMLElement | null,
  rect: { left: number; top: number; right: number; bottom: number },
): string[] {
  if (!container) return [];
  const ids = new Set<string>();
  for (const chip of container.querySelectorAll<HTMLElement>(
    ".calendar-event[data-event-id]",
  )) {
    const box = chip.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    if (
      box.right < rect.left ||
      box.left > rect.right ||
      box.bottom < rect.top ||
      box.top > rect.bottom
    )
      continue;
    const id = chip.dataset.eventId;
    if (id) ids.add(id);
  }
  return [...ids];
}

function dayAtPointer(
  column: HTMLElement,
  clientX: number,
  days: Date[],
  fallback: Date,
): Date {
  const columns = Array.from(
    column.parentElement?.querySelectorAll<HTMLElement>(
      ".calendar-day-column[data-day]",
    ) ?? [],
  ).filter((sibling) => sibling.getBoundingClientRect().width > 0);
  const first = columns[0];
  const last = columns[columns.length - 1];
  if (!first || !last) return fallback;
  const edge =
    clientX < first.getBoundingClientRect().left
      ? first
      : clientX >= last.getBoundingClientRect().right
        ? last
        : undefined;
  const hit =
    edge ??
    columns.find((sibling) => {
      const rect = sibling.getBoundingClientRect();
      return clientX >= rect.left && clientX < rect.right;
    });
  return days.find((day) => dateKey(day) === hit?.dataset.day) ?? fallback;
}

function createPreviewSegment(
  range: EmptyCellCreateRange,
  day: Date,
  hourHeight: number,
) {
  const time = day.getTime();
  if (time < range.startDay.getTime() || time > range.endDay.getTime())
    return null;
  const top = time === range.startDay.getTime() ? range.startMinute : 0;
  const bottom =
    time === range.endDay.getTime() ? range.endMinute : LAST_HOUR * 60;
  return (
    <div
      className="calendar-create-preview"
      data-testid="calendar-create-preview"
      aria-hidden="true"
      style={{
        position: "absolute",
        insetInline: 0,
        zIndex: 2,
        pointerEvents: "none",
        borderRadius: 4,
        backgroundColor: "hsl(var(--primary) / 0.2)",
        top: `${(top / 60) * hourHeight}px`,
        height: `${((bottom - top) / 60) * hourHeight}px`,
      }}
    />
  );
}

function minuteAtPointer(
  clientY: number,
  bounds: DOMRect,
  hourHeight = HOUR_HEIGHT,
): number {
  return Math.max(
    FIRST_HOUR * 60,
    Math.min(
      LAST_HOUR * 60 - 1,
      Math.round(((clientY - bounds.top) / hourHeight) * 60),
    ),
  );
}

function layoutDayEvents(
  events: CalendarViewEvent[],
  day: Date,
  timeZone: string,
  constrainContent: boolean,
) {
  if (events.length === 0) return [];

  const dayBounds = zonedDayBounds(calendarDayKey(day), timeZone);
  const relevant = events
    .map((event) => {
      const placement = zonedEventPlacementInDayBounds(
        event.startAt,
        timedEventDisplayEndAt(event),
        dayBounds,
      );
      if (!placement) return null;
      const { startMinute, endMinute } = placement;
      const visibleStart = Math.max(FIRST_HOUR * 60, startMinute);
      const visibleEnd = Math.min(LAST_HOUR * 60, endMinute);
      const spanMinutes = Math.max(0, visibleEnd - visibleStart);
      const startAt = Date.parse(event.startAt);
      const endAt = timedEventDisplayEndAt(event);
      const displayStartAt = Math.max(startAt, dayBounds.dayStartAt);
      const displayEndAt = Math.max(
        displayStartAt,
        Math.min(endAt, dayBounds.dayEndAt),
      );
      return {
        value: {
          event,
          displayStartMinute: visibleStart - FIRST_HOUR * 60,
          displayStartAt,
          displayEndAt,
          duration: spanMinutes,
          dayRange: getTimedEventDayRange(event, day, timeZone, placement),
        },
        startAt,
        endAt,
        duration: endAt - startAt,
      };
    })
    .filter((event): event is NonNullable<typeof event> => event !== null);

  const layout = layoutTimedEventOverlaps(relevant);
  return layout.map(
    ({ value, lane, laneCount, layerIndex, laneStart, laneSize, obscured }) => {
      const uncoveredEnd =
        constrainContent && laneCount > 1
          ? layout.reduce((end, other) => {
              if (
                other.layerIndex > layerIndex &&
                other.laneStart > laneStart &&
                other.value.displayStartAt < value.displayEndAt &&
                other.value.displayEndAt > value.displayStartAt
              ) {
                return Math.min(end, other.laneStart);
              }
              return end;
            }, laneStart + laneSize)
          : laneStart + laneSize;
      return {
        event: value.event,
        lane,
        laneCount,
        layerIndex,
        laneStart,
        laneSize,
        obscured,
        contentWidth:
          uncoveredEnd < laneStart + laneSize
            ? `${((uncoveredEnd - laneStart) / laneSize) * 100}%`
            : undefined,
        dayRange: value.dayRange,
        startMinute: value.displayStartMinute,
        displayStartAt: value.displayStartAt,
        displayEndAt: value.displayEndAt,
        duration: value.duration,
      };
    },
  );
}
