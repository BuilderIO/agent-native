import type {
  CalendarViewSettings,
  CalendarWeekStartsOn,
} from "@shared/calendar-view-settings";

import {
  calendarDayCountFromViewMode,
  calendarDayCountViewMode,
  isSameDate,
  startOfWeek,
  visibleDays,
  type CalendarDayCount,
  type CalendarViewMode,
} from "./calendar-dates";

export type CalendarDaysPerPeriodSyncState = {
  owner: object | null;
  revision: number;
  desired: number | null;
  desiredIsSettled: boolean;
  lastSuccessfulRevision: number;
  persisted: number | null;
};

export function calendarViewSettingsImmediatePatch(
  patch: Partial<CalendarViewSettings>,
): Partial<CalendarViewSettings> {
  const immediatePatch = { ...patch };
  delete immediatePatch.displayTimeZones;
  delete immediatePatch.gridView;
  return immediatePatch;
}

export function createCalendarDaysPerPeriodSync(): CalendarDaysPerPeriodSyncState {
  return {
    owner: null,
    revision: 0,
    desired: null,
    desiredIsSettled: false,
    lastSuccessfulRevision: 0,
    persisted: null,
  };
}

export function requestCalendarDaysPerPeriodWrite(
  state: CalendarDaysPerPeriodSyncState,
  owner: object,
  desired: number,
): { state: CalendarDaysPerPeriodSyncState; revision: number } {
  const current =
    state.owner === owner ? state : createCalendarDaysPerPeriodSync();
  const revision = current.revision + 1;
  return {
    state: {
      ...current,
      owner,
      revision,
      desired,
      desiredIsSettled: false,
    },
    revision,
  };
}

export function reconcileCalendarDaysPerPeriodLoad(
  state: CalendarDaysPerPeriodSyncState,
  owner: object,
  loaded: number,
): { state: CalendarDaysPerPeriodSyncState; daysPerPeriod: number } {
  const current =
    state.owner === owner ? state : createCalendarDaysPerPeriodSync();
  if (current.desired === null) {
    return {
      state: { ...current, owner, persisted: loaded },
      daysPerPeriod: loaded,
    };
  }
  if (current.desiredIsSettled && current.desired === loaded) {
    return {
      state: { ...current, owner, desired: null, persisted: loaded },
      daysPerPeriod: loaded,
    };
  }
  return {
    state: {
      ...current,
      owner,
      persisted:
        current.lastSuccessfulRevision === 0 && !current.desiredIsSettled
          ? loaded
          : current.persisted,
    },
    daysPerPeriod: current.desired,
  };
}

export function settleCalendarDaysPerPeriodWrite(
  state: CalendarDaysPerPeriodSyncState,
  owner: object,
  revision: number,
  result: { ok: true; value: number } | { ok: false; fallback: number },
): {
  state: CalendarDaysPerPeriodSyncState;
  rollback: number | null;
} {
  if (state.owner !== owner) return { state, rollback: null };
  if (result.ok) {
    const latest = revision === state.revision;
    return {
      state: {
        ...state,
        lastSuccessfulRevision: Math.max(
          state.lastSuccessfulRevision,
          revision,
        ),
        persisted: result.value,
        ...(latest ? { desired: result.value, desiredIsSettled: true } : {}),
      },
      rollback: null,
    };
  }
  if (revision !== state.revision) return { state, rollback: null };
  return {
    state: {
      ...state,
      desired: state.persisted ?? result.fallback,
      desiredIsSettled: true,
    },
    rollback: state.persisted ?? result.fallback,
  };
}

export function calendarDaysPerPeriodForView(
  view: CalendarViewMode,
): number | null {
  if (view === "month") return null;
  if (view === "day") return 1;
  if (view === "week") return 7;
  return calendarDayCountFromViewMode(view);
}

export function calendarDaysPerPeriodToPersist({
  patch,
  isAuthenticated,
  sessionEmail,
  settingsOwnerEmail,
  settingsLoadedForEmail,
  currentDaysPerPeriod,
}: {
  patch: { date?: string; view?: CalendarViewMode; persistPeriod?: boolean };
  isAuthenticated: boolean;
  sessionEmail: string | null;
  settingsOwnerEmail: string | null;
  settingsLoadedForEmail: string | null;
  currentDaysPerPeriod: number;
}): number | null {
  const daysPerPeriod =
    (patch.date && !patch.persistPeriod) || !patch.view
      ? null
      : calendarDaysPerPeriodForView(patch.view);
  if (
    daysPerPeriod === null ||
    !isAuthenticated ||
    !sessionEmail ||
    settingsOwnerEmail !== sessionEmail
  ) {
    return null;
  }
  if (
    settingsLoadedForEmail === sessionEmail &&
    currentDaysPerPeriod === daysPerPeriod
  ) {
    return null;
  }
  return daysPerPeriod;
}

export function calendarViewAfterMonth(
  previousView: CalendarViewMode | null,
  daysPerPeriod: number,
): CalendarViewMode {
  if (previousView) return previousView;
  if (daysPerPeriod === 1) return "day";
  if (daysPerPeriod === 7) return "week";
  return calendarDayCountViewMode(daysPerPeriod as CalendarDayCount);
}

export function calendarOpeningView(
  gridView: "default" | "month",
  daysPerPeriod: number,
): CalendarViewMode {
  return gridView === "month"
    ? "month"
    : calendarViewAfterMonth(null, daysPerPeriod);
}

export function calendarChosenView(
  view: CalendarViewMode,
  hiddenWeekdays: readonly number[],
): CalendarViewMode {
  const count = calendarDayCountFromViewMode(view);
  if (count === 1) return "day";
  return count === 7 - hiddenWeekdays.length ? "week" : view;
}

export function calendarPeriodStartFor({
  view,
  date,
  weekStartsOn,
  showWeekends,
  hiddenWeekdays,
}: {
  view: CalendarViewMode;
  date: Date;
  weekStartsOn: CalendarWeekStartsOn;
  showWeekends: boolean;
  hiddenWeekdays: readonly number[];
}): Date {
  const count = calendarDayCountFromViewMode(view);
  if (count === null || count < 7 - hiddenWeekdays.length - 2) return date;
  const fromWeekStart = visibleDays(
    view,
    startOfWeek(date, weekStartsOn),
    weekStartsOn,
    false,
    showWeekends,
    hiddenWeekdays,
  );
  const first = fromWeekStart[0];
  return first && fromWeekStart.some((day) => isSameDate(day, date))
    ? first
    : date;
}

export function calendarViewSwitchDate({
  from,
  view,
  date,
  fitPeriod,
  today,
  weekStartsOn,
  showWeekends,
  hiddenWeekdays,
}: {
  from: { mode: CalendarViewMode; date: Date; alignDateToStart: boolean };
  view: CalendarViewMode;
  date: Date;
  fitPeriod: boolean;
  today: Date;
  weekStartsOn: CalendarWeekStartsOn;
  showWeekends: boolean;
  hiddenWeekdays: readonly number[];
}): Date {
  if (view === "day" || view === "month" || view === from.mode) return date;
  const period = (
    mode: CalendarViewMode,
    start: Date,
    alignDateToStart = false,
  ) =>
    visibleDays(
      mode,
      start,
      weekStartsOn,
      alignDateToStart,
      showWeekends,
      hiddenWeekdays,
    );
  const shows = (days: Date[], target: Date) =>
    days.some((day) => isSameDate(day, target));
  const fit = (target: Date) =>
    calendarPeriodStartFor({
      view,
      date: target,
      weekStartsOn,
      showWeekends,
      hiddenWeekdays,
    });
  const start = fitPeriod && !from.alignDateToStart ? fit(date) : date;
  const dropsToday =
    !from.alignDateToStart &&
    from.mode !== "month" &&
    shows(period(from.mode, from.date, from.alignDateToStart), today) &&
    !shows(period(view, start), today);
  if (!dropsToday) return start;
  return fitPeriod ? fit(today) : today;
}
