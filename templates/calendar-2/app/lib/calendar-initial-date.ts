import type { CalendarViewMode } from "@shared/types";

import { dateKeyAtTimeZone } from "../components/calendar-grid-time-zone";
import { dateKey, parseDateKey } from "./calendar-dates";
import type { CalendarEventWindowRange } from "./calendar-event-window";

const DAY_MS = 24 * 60 * 60 * 1000;
const BOUNDARY_WEEK_PAD_DAYS = 7;

export function resolveInitialCalendarDate(
  locationDate: string | null | undefined,
  primaryTimeZoneId: string,
  now: Date = new Date(),
): Date {
  return (
    parseDateKey(locationDate) ??
    parseDateKey(dateKeyAtTimeZone(now, primaryTimeZoneId)) ??
    now
  );
}

export function padInitialReadRangeForUnsettledZone(
  readRange: CalendarEventWindowRange,
  options: {
    visibleDateRange: readonly Date[];
    hasExplicitDate: boolean;
    hasCalendarData: boolean;
    hasDisplayTimeZones: boolean;
    now?: Date;
  },
): CalendarEventWindowRange {
  const baseFrom = Date.parse(readRange.from) - DAY_MS;
  const baseTo = Date.parse(readRange.to) + DAY_MS;
  let extraBeforeDays = 0;
  let extraAfterDays = 0;

  if (
    !options.hasExplicitDate &&
    !options.hasCalendarData &&
    !options.hasDisplayTimeZones &&
    options.visibleDateRange.length > 0
  ) {
    const now = options.now ?? new Date();
    const firstVisibleKey = dateKey(options.visibleDateRange[0]!);
    const lastVisibleKey = dateKey(
      options.visibleDateRange[options.visibleDateRange.length - 1]!,
    );
    const earliestZoneKey = dateKeyAtTimeZone(now, "Etc/GMT+12");
    const latestZoneKey = dateKeyAtTimeZone(now, "Etc/GMT-14");
    if (earliestZoneKey < firstVisibleKey) {
      extraBeforeDays = BOUNDARY_WEEK_PAD_DAYS;
    }
    if (latestZoneKey > lastVisibleKey) {
      extraAfterDays = BOUNDARY_WEEK_PAD_DAYS;
    }
  }

  return {
    from: new Date(baseFrom - extraBeforeDays * DAY_MS).toISOString(),
    to: new Date(baseTo + extraAfterDays * DAY_MS).toISOString(),
  };
}

export function calendarShellInitialized(options: {
  sessionLoading: boolean;
  viewSettingsPending: boolean;
  allowDefaultViewSettings?: boolean;
}): boolean {
  return (
    !options.sessionLoading &&
    (!options.viewSettingsPending || options.allowDefaultViewSettings === true)
  );
}

export function isCalendarViewSettingsPending(options: {
  isAuthenticated: boolean;
  settingsLoadedForEmail: string | null;
  sessionEmail: string | null;
  hasCachedSettings: boolean;
  settingsError: boolean;
}): boolean {
  return (
    options.isAuthenticated &&
    !options.settingsError &&
    (options.settingsLoadedForEmail !== options.sessionEmail ||
      !options.hasCachedSettings)
  );
}

// Week paints its hours and current-time line from the default view settings while
// the settings read is in flight; the layout re-settles when the read lands. The
// other views keep the loading grid until their read is answered.
export function isCalendarGridLoading(options: {
  mode: CalendarViewMode;
  waitingForSettings: boolean;
  hasCalendarData: boolean;
  eventsPending: boolean;
}): boolean {
  if (options.mode === "week") {
    // Week paints its hours while the view-settings read is in flight, but a
    // settled read with no events for the range must show the loading grid
    // rather than a bare, event-less week.
    return (
      !options.waitingForSettings &&
      !options.hasCalendarData &&
      options.eventsPending
    );
  }
  return (
    options.waitingForSettings ||
    (!options.hasCalendarData && options.eventsPending)
  );
}

export function isCalendarGridAwaitingEvents(options: {
  isAuthenticated: boolean;
  sessionUnauthorized: boolean;
  viewSettingsPending: boolean;
  hasCalendarData: boolean;
  readError: boolean;
  /** False while a read is filling days outside the previous payload's range. */
  dataCoversView?: boolean;
}): boolean {
  const hasDataForView =
    options.hasCalendarData && options.dataCoversView !== false;
  return (
    options.viewSettingsPending ||
    (options.isAuthenticated &&
      !options.sessionUnauthorized &&
      !options.readError &&
      !hasDataForView)
  );
}

// A first page load that already covers the grid with a cached payload, a read
// failure or an inline embed paints immediately; only a cold authenticated load
// holds the boot skeleton for its first event read.
export function isCalendarBootGridPending(options: {
  inline: boolean;
  isAuthenticated: boolean;
  sessionUnauthorized: boolean;
  hasCalendarData: boolean;
  readError: boolean;
}): boolean {
  return (
    !options.inline &&
    options.isAuthenticated &&
    !options.sessionUnauthorized &&
    !options.hasCalendarData &&
    !options.readError
  );
}

export function needsInitialDateTimeZoneSync(options: {
  hasExplicitDate: boolean;
  sessionLoading?: boolean;
  isAuthenticated: boolean;
  sessionEmail: string | null;
  settingsLoadedForEmail: string | null;
  settingsError: boolean;
  hasDisplayTimeZones: boolean;
  hasCalendarData: boolean;
  eventFetched: boolean;
  eventError: boolean;
  accountTimeZoneId: string;
  primaryCalendarTimeZoneId?: string | null | undefined;
}): boolean {
  if (options.hasExplicitDate) return false;
  if (options.sessionLoading) return true;
  if (
    options.sessionEmail &&
    options.settingsLoadedForEmail !== options.sessionEmail &&
    !options.settingsError
  ) {
    return true;
  }
  if (!options.isAuthenticated || options.hasDisplayTimeZones) {
    return false;
  }
  if (!options.hasCalendarData) {
    return !options.eventFetched && !options.eventError;
  }
  return Boolean(
    options.primaryCalendarTimeZoneId &&
    options.accountTimeZoneId !== options.primaryCalendarTimeZoneId,
  );
}
