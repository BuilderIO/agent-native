const READ_ONLY_LOCAL_CALENDAR_NAMES = [
  /^holidays?(?: in .+)?$/i,
  /^public holidays?(?: in .+)?$/i,
];

export function isReadOnlyLocalCalendarName(name: string): boolean {
  const normalized = name.trim();
  return READ_ONLY_LOCAL_CALENDAR_NAMES.some((pattern) =>
    pattern.test(normalized),
  );
}
