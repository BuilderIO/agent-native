/**
 * Copy selection for the duplicate confirmation, kept pure and free of runtime
 * imports so it can be exercised without a DOM or the toolkit.
 *
 * A duplicate is confirmed only when at least one duplicated event is an
 * occurrence of a repeat series. A copy keeps the title, schedule and calendar
 * settings but not the repeat rule, so the confirmation says that only the selected
 * occurrence was duplicated. A duplicate with no series occurrence shows no toast at
 * all -- the save indicator is the whole feedback there -- which is why this returns
 * undefined instead of an empty notice.
 */

export type DuplicateToastTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface DuplicateToast {
  title: string;
  message: string;
}

/**
 * Title and message for the duplicate confirmation, or undefined when nothing in the
 * selection came from a repeat series. Both lines count the series occurrences, not
 * the whole selection, because the copy of a repeat rule is what is missing.
 */
export function calendarEventDuplicateToast(
  translate: DuplicateToastTranslate,
  { seriesOccurrenceCount }: { seriesOccurrenceCount: number },
): DuplicateToast | undefined {
  if (seriesOccurrenceCount <= 0) return undefined;
  return {
    title: translate("calendarStudio.repeatEventsDuplicated", {
      count: seriesOccurrenceCount,
    }),
    message: translate("calendarStudio.duplicatedOnlySelectedEvents", {
      count: seriesOccurrenceCount,
    }),
  };
}
