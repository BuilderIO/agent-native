import { calendarYearFromPath } from "../../shared/calendar-year";

import {
  dateKey,
  isCalendarViewMode,
  parseDateKey,
  type CalendarViewMode,
} from "./calendar-dates";

export interface CalendarDateParts {
  year?: string | undefined;
  month?: string | undefined;
  day?: string | undefined;
}

function calendarDateKey(
  year: number,
  month: number,
  day: number,
): string | null {
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  const key = dateKey(date);
  return parseDateKey(key) ? key : null;
}

export function parseCalendarDateParts(
  params: CalendarDateParts,
  { allowRollover = false } = {},
): string | null {
  if (!params.year) return null;
  const year = Number(params.year);
  const month = Math.trunc(Number(params.month || 1));
  const day = Math.trunc(Number(params.day || 1));
  if (
    !allowRollover &&
    (month < 1 ||
      month > 12 ||
      day < 1 ||
      day > new Date(year, month, 0).getDate())
  ) {
    return null;
  }
  return calendarDateKey(year, month, day);
}

export function parseCalendarAliasDateParts(
  params: CalendarDateParts,
): string | null {
  if (!params.year) return null;
  return calendarDateKey(
    Number(params.year),
    Math.trunc(Number(params.month || 1)),
    Math.trunc(Number(params.day || 1)),
  );
}

export interface CalendarLocationState {
  /** View named by the path or query, or null when neither names one. */
  view: CalendarViewMode | null;
  /** Date named by the path or query, or null when neither names one. */
  date: string | null;
  /** True when the path itself names the view (the canonical path form). */
  fromPath: boolean;
}

const GROUP_SELECTION_PARAM = "selectedEventIds";

export function isCalendarGridEntryPath(
  pathname: string,
  basePath: string,
): boolean {
  if (
    basePath &&
    pathname !== basePath &&
    !pathname.startsWith(`${basePath}/`)
  ) {
    return false;
  }
  const path = pathname.slice(basePath.length).replace(/\/$/, "");
  return (
    path === "" ||
    path === "/home" ||
    path === "/search" ||
    /^\/event\/[^/]+$/.test(path) ||
    /^\/(week|day)(\/\d+){0,3}$/.test(path) ||
    /^\/month(\/\d+){0,2}$/.test(path)
  );
}

export function isCalendarSettingsEntryPath(
  pathname: string,
  basePath: string,
): boolean {
  if (
    basePath &&
    pathname !== basePath &&
    !pathname.startsWith(`${basePath}/`)
  ) {
    return false;
  }
  const path = pathname.slice(basePath.length).replace(/\/+$/, "");
  return path === "/settings" || path.startsWith("/settings/");
}

export function readCalendarGroupSelection(search: string): string[] | null {
  const ids = [
    ...new Set(
      new URLSearchParams(search)
        .getAll(GROUP_SELECTION_PARAM)
        .filter((id) => id.length > 0),
    ),
  ];
  return ids.length > 0 ? ids : null;
}

export function withCalendarGroupSelection(
  search: string,
  ids: readonly string[] | null,
): string {
  const params = new URLSearchParams(search);
  params.delete(GROUP_SELECTION_PARAM);
  for (const id of new Set(ids ?? [])) {
    if (id) params.append(GROUP_SELECTION_PARAM, id);
  }
  return params.toString();
}

function parseCalendarPath(
  pathname: string,
): { view: CalendarViewMode; date: string | null } | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  const [head, year, month, day] = segments;
  if (head === "week" || head === "day") {
    if (segments.length > 4) return null;
    return {
      view: head,
      date: parseCalendarDateParts(
        { year, month, day },
        { allowRollover: head === "day" },
      ),
    };
  }
  if (head === "month") {
    if (segments.length > 3) return null;
    return { view: "month", date: parseCalendarDateParts({ year, month }) };
  }
  return null;
}

/**
 * Resolve the calendar view and date from the current location. A path view
 * wins over the query so an explicit date path stays authoritative, while a
 * `/home?view=&date=` link keeps working as an alias.
 */
export function readCalendarLocation(
  pathname: string,
  search: string,
): CalendarLocationState {
  const overviewYear = calendarYearFromPath(pathname);
  if (overviewYear !== null) {
    return { view: null, date: `${overviewYear}-01-01`, fromPath: false };
  }
  const path = parseCalendarPath(pathname);
  const params = new URLSearchParams(search);
  const viewValue = params.get("view");
  const dateValue = params.get("date");
  if (path) {
    const yearSegment = pathname.split("/").filter(Boolean)[1];
    const omitsDate = yearSegment === undefined || !/^\d+$/.test(yearSegment);
    const queryDate = parseDateKey(dateValue) ? dateValue : null;
    const monthQueryDate =
      path.view === "month" &&
      queryDate &&
      queryDate.slice(0, 7) === path.date?.slice(0, 7)
        ? queryDate
        : null;
    return {
      view: path.view,
      date: monthQueryDate ?? path.date ?? (omitsDate ? queryDate : null),
      fromPath: true,
    };
  }
  return {
    view: isCalendarViewMode(viewValue) ? viewValue : null,
    date: parseDateKey(dateValue) ? dateValue : null,
    fromPath: false,
  };
}

function routeDateSegment(value: string): string {
  return /^\d+$/.test(value) ? String(Number(value)) : value;
}

/**
 * Canonical path for a standard calendar view, or null when the view has no
 * date-based path (for example an N-day period, which stays in the query).
 */
export function calendarDatePath(
  view: CalendarViewMode,
  date: string,
): string | null {
  const [year, month, day] = date.split("-");
  if (!year || !month) return null;
  const routeMonth = routeDateSegment(month);
  if (view === "month") return `/month/${year}/${routeMonth}`;
  if ((view === "week" || view === "day") && day) {
    return `/${view}/${year}/${routeMonth}/${routeDateSegment(day)}`;
  }
  return null;
}

export function calendarEventSelectionHref(
  eventId: string,
  search: string,
  date: string,
  view: CalendarViewMode,
): string {
  const params = new URLSearchParams(search);
  params.delete("eventId");
  params.set("date", date);
  params.set("view", view);
  const query = params.toString();
  return `/event/${encodeURIComponent(eventId)}${query ? `?${query}` : ""}`;
}

/**
 * Merge the resolved view and date into a query string. Used when a journey
 * leaves a date path (for example search, which stores view+date in its own
 * query) so the destination keeps the same calendar state.
 */
export function withCalendarViewParams(
  search: string,
  state: Pick<CalendarLocationState, "view" | "date">,
): string {
  const params = new URLSearchParams(search);
  if (state.view) params.set("view", state.view);
  else params.delete("view");
  if (state.date) params.set("date", state.date);
  else params.delete("date");
  return params.toString();
}

/**
 * An empty `eventId` names no event. Drop it so a cleared selection cannot
 * linger in the address as a dangling `?eventId=` that a later reader mistakes
 * for a selected event.
 */
export function withoutEmptyEventId(search: string): string {
  const params = new URLSearchParams(search);
  if (params.get("eventId") !== "") return search;
  params.delete("eventId");
  return params.toString();
}

/**
 * The date whose period should start exactly on it, or null when the period
 * should fit its normal start. Our date paths carry the selected day, not the
 * period's first day, so a load on one (a reload, a restored window) fits the
 * week-start setting; only an explicit alignment request starts on the date.
 */
export function resolveInitialAlignedDate(options: {
  initialLocation: boolean;
  fromPath: boolean;
  date: string | null;
  alignWeekDate?: string | null;
  forcePeriodStartDate?: boolean;
}): string | null {
  if (options.alignWeekDate) return options.alignWeekDate;
  if (!options.date) return null;
  if (options.forcePeriodStartDate) return options.date;
  return null;
}
