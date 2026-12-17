import {
  calendarHiddenWeekdays,
  type CalendarWeekday,
} from "@shared/calendar-view-settings";
import type { CalendarColor, CalendarEvent } from "@shared/types";

import {
  calendarDayKey,
  zonedDayBounds,
} from "@/components/calendar-grid-time-zone";
import { timedEventDisplayEndAt } from "@/lib/calendar-event-schedule";

export type CalendarViewEvent = CalendarEvent & {
  calendarColorValue?: string | null;
  calendarEventOriginalStart?: string | null;
  calendarEventSeriesKey?: string | null;
};

export function calendarTimedEventsByDay<T extends CalendarViewEvent>(
  events: readonly T[],
  days: readonly Date[],
  timeZone: string,
): Map<string, T[]> {
  const daysWithEvents = days.map((day) => {
    const key = calendarDayKey(day);
    return { key, bounds: zonedDayBounds(key, timeZone), events: [] as T[] };
  });

  for (const event of events) {
    const startAt = Date.parse(event.startAt);
    const endAt = timedEventDisplayEndAt(event);
    if (!Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt < startAt)
      continue;

    for (const day of daysWithEvents) {
      if (startAt < day.bounds.dayEndAt && endAt > day.bounds.dayStartAt)
        day.events.push(event);
    }
  }

  return new Map(daysWithEvents.map(({ key, events }) => [key, events]));
}

export function calendarWeekOverscanDays(
  days: readonly Date[],
  showWeekends: boolean,
  hiddenWeekdays: readonly number[] = [],
) {
  if (days.length === 0) return [];
  // The overscan buffer must skip every hidden weekday, not just the weekend
  // flag, or the lane layout receives a day the view is hiding. Reuse the
  // settings helper so the set is capped and at least one day stays visible.
  const hidden = new Set<number>(
    calendarHiddenWeekdays({
      showWeekends,
      hiddenWeekdays: [...hiddenWeekdays] as CalendarWeekday[],
    }),
  );
  const buffer = (date: Date, direction: number) => {
    const next = new Date(date.getTime());
    const result: Date[] = [];
    for (let count = 0; count < 5; count++) {
      do {
        next.setDate(next.getDate() + direction);
      } while (hidden.has(next.getDay()));
      result.push(new Date(next.getTime()));
    }
    return result;
  };
  return [
    ...buffer(days[0]!, -1).reverse(),
    ...days,
    ...buffer(days[days.length - 1]!, 1),
  ];
}

// Provider calendar colours that match a known Google calendar hue snap to the matching palette hex
// (e.g. peacock `#9fe1e7` becomes blue `#4ca8df`); a provider hue with no palette match is kept
// as-is.
const SOURCE_CALENDAR_COLOR_HEX: Record<string, string> = {
  "#9fe1e7": "#4ca8df", // peacock -> blue
  "#cca6ac": "#cca6ad", // -> blush
  "#d06b64": "#d06b65", // -> coral
};

export function calendarViewEventHexColor(
  event: Pick<
    CalendarViewEvent,
    "calendarColorValue" | "providerCalendarColor"
  >,
) {
  // An exact hex wins. Otherwise the calendar's provider hex is kept, with a known Google calendar
  // hue snapped to its palette hex rather than a named token.
  for (const candidate of [
    event.calendarColorValue,
    event.providerCalendarColor,
  ]) {
    const colorValue = candidate?.trim();
    if (colorValue && /^#[0-9a-f]{6}$/i.test(colorValue)) {
      const hex = colorValue.toLowerCase();
      return SOURCE_CALENDAR_COLOR_HEX[hex] ?? hex;
    }
  }
  return null;
}

// The theme names a chip's colour by its rendered hex, so a provider calendar colour snapped to a
// palette hue uses that hue's text and bar colours instead of the calendar's token (the primary
// peacock calendar is `blue`, not `mint`).
const SOURCE_PALETTE_NAME_BY_HEX: Record<string, string> = {
  "#ed201d": "red",
  "#d06b65": "coral",
  "#fd7941": "orange",
  "#f4be40": "yellow",
  "#b3dc6d": "lime",
  "#7bd149": "grass",
  "#5ecc89": "green",
  "#92e1c1": "mint",
  "#4ca8df": "blue",
  "#4986e8": "sapphire",
  "#9a9cfe": "indigo",
  "#b99afe": "violet",
  "#985df6": "purple",
  "#f691b3": "pink",
  "#cca6ad": "blush",
  "#ac725f": "brown",
  "#b8b8b8": "gray",
};

/**
 * The palette name for a rendered hex, or null when the colour is not a palette hue.
 */
export function calendarPaletteNameForHex(hex: string | null): string | null {
  return hex ? (SOURCE_PALETTE_NAME_BY_HEX[hex.toLowerCase()] ?? null) : null;
}

export function deduplicateCalendarViewEvents<T extends CalendarViewEvent>(
  events: readonly T[],
  primaryCalendarId?: string,
): T[] {
  const unique = new Map<string, { event: T; index: number }>();

  events.forEach((event, index) => {
    const key = calendarViewEventIdentity(event);
    const current = unique.get(key);

    if (!current) {
      unique.set(key, { event, index });
      return;
    }

    if (
      event.calendarId === primaryCalendarId &&
      current.event.calendarId !== primaryCalendarId
    ) {
      unique.set(key, { event, index: current.index });
    }
  });

  return [...unique.values()]
    .sort((left, right) => left.index - right.index)
    .map(({ event }) => event);
}

export function calendarViewEventIdentity(event: CalendarViewEvent): string {
  const providerId = event.providerEventId?.trim();
  if (event.provider === "google_calendar" && providerId) {
    return `google:${providerId}`;
  }

  const uid = event.calendarEventUid?.trim();
  const seriesKey =
    event.calendarEventSeriesKey?.trim() || event.recurringEventId?.trim();
  const originalStart = normalizeOccurrenceStart(
    event.calendarEventOriginalStart,
  );
  const recurringMaster = Boolean(event.recurrence?.length && !seriesKey);

  if (recurringMaster) {
    return `master:${uid || event.id}`;
  }

  const occurrenceStart =
    originalStart || (seriesKey ? normalizeOccurrenceStart(event.startAt) : "");
  if (occurrenceStart) {
    return `occurrence:${uid || seriesKey || event.id}:${occurrenceStart}`;
  }

  return `event:${uid || event.id}`;
}

function normalizeOccurrenceStart(value: string | null | undefined): string {
  const start = value?.trim();
  if (!start) {
    return "";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    return start;
  }

  const timestamp = Date.parse(start);
  return Number.isNaN(timestamp) ? start : new Date(timestamp).toISOString();
}

export function calendarAgendaEventColorStyle(
  event: Pick<CalendarViewEvent, "calendarColor" | "calendarColorValue">,
) {
  const colorValue = calendarViewEventHexColor(event);
  if (colorValue) {
    return { "--calendar-agenda-event-color": colorValue } as const;
  }

  const color: CalendarColor = event.calendarColor;
  return {
    "--calendar-agenda-event-color":
      color === "purple"
        ? "var(--calendar-agenda-purple-event-color)"
        : `hsl(var(--calendar-${color}))`,
  } as const;
}
