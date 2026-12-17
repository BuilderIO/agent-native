import { addDays, dateKey, parseDateKey } from "./calendar-dates";

export interface SavedTimedEditorTimes {
  start: string;
  end: string;
}

export function restoreTimedEditorInputs(
  startDay: string,
  endDay: string,
  saved: SavedTimedEditorTimes,
): { startAt: string; endAt: string } {
  const start = parseDateKey(startDay);
  const overnight =
    endDay === startDay && saved.end <= saved.start && start !== null;
  const restoredEndDay = overnight ? dateKey(addDays(start, 1)) : endDay;
  return {
    startAt: `${startDay}T${saved.start}`,
    endAt: `${restoredEndDay}T${saved.end}`,
  };
}
