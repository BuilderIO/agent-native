import {
  calendarWeekendSettingsPatch,
  type CalendarViewSettings,
} from "@shared/calendar-view-settings";

/**
 * Helpers for the notice that explains a flash landing on a day the person has
 * hidden. When both weekend days are hidden and a picked date falls on a
 * Saturday or Sunday, the grid flashes a day that is not on screen; the notice
 * names the day and offers to show weekends again.
 */

type CalendarWeekendSettings = Pick<
  CalendarViewSettings,
  "showWeekends" | "daysPerPeriod" | "hiddenWeekdays"
>;

/** True when both weekend days are hidden from the grid. */
export function calendarWeekendsHidden(
  hiddenWeekdays: readonly number[],
): boolean {
  return hiddenWeekdays.includes(0) && hiddenWeekdays.includes(6);
}

/**
 * The parsed flashed date when it lands on a hidden weekend day, otherwise
 * `null`. The input is the same `YYYY-MM-DD` key the grid flashes, read as a
 * local calendar date so the weekday is the person's.
 */
export function calendarHiddenWeekendFlashDate(
  flashedDateKey: string | null,
  hiddenWeekdays: readonly number[],
): Date | null {
  if (!flashedDateKey || !calendarWeekendsHidden(hiddenWeekdays)) return null;
  const [year, month, day] = flashedDateKey.split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  )
    return null;
  const weekday = date.getDay();
  if (weekday !== 0 && weekday !== 6) return null;
  return date;
}

export type CalendarHiddenWeekendNotice = {
  /** The hidden weekend day the grid flashed. */
  date: Date;
  /**
 * The settings patch that shows weekends again. Read from `getSettings` when
 * the action runs, so a change made while the notice is open (another hidden
 * weekday, a different period length) is preserved rather than overwritten by
 * the settings that were current when the notice appeared.
 */
  showWeekends: () => Partial<CalendarViewSettings>;
};

/**
 * The notice for a flash on a hidden weekend day, or `null` when there is
 * nothing to explain. `getSettings` is a getter, not a snapshot, so the action
 * always builds its patch from the settings current at click time.
 */
export function calendarHiddenWeekendNotice(
  flashedDateKey: string | null,
  hiddenWeekdays: readonly number[],
  getSettings: () => CalendarWeekendSettings,
): CalendarHiddenWeekendNotice | null {
  const date = calendarHiddenWeekendFlashDate(flashedDateKey, hiddenWeekdays);
  if (!date) return null;
  return {
    date,
    showWeekends: () => calendarWeekendSettingsPatch(getSettings(), true),
  };
}
