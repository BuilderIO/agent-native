export type SchedulingConflictPreferences = Readonly<
  Record<string, readonly string[]>
>;

export function conflictCalendarsForDestination(
  destinationCalendarId: string | null | undefined,
  preferences?: SchedulingConflictPreferences,
): string[] {
  if (!destinationCalendarId) return [];
  const selected =
    preferences &&
    Object.prototype.hasOwnProperty.call(preferences, destinationCalendarId)
      ? preferences[destinationCalendarId]
      : undefined;
  return [...(selected ?? [destinationCalendarId])];
}
