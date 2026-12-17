export const EVENT_TITLE_MAX_LENGTH = 1024;

export const EVENT_TITLE_EXPECTATION_LIMIT = 10;

export const EVENT_TITLE_CONFLICT_CODE = "calendar_event_title_conflict";

export function isEventTitleOverwrite(
  storedTitle: string,
  expectedTitles: readonly string[],
  nextTitle: string,
): boolean {
  const stored = storedTitle.trim();
  return ![nextTitle, ...expectedTitles].some(
    (title) => title.trim() === stored,
  );
}
