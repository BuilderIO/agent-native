export type CalendarTitleUpdateTarget = {
  organizerSelf?: boolean | undefined;
  attendees?:
    | readonly {
        email?: string | undefined;
        self?: boolean | undefined;
      }[]
    | undefined;
  recurrence?: readonly string[] | undefined;
  recurringEventId?: string | undefined;
  readOnly?: boolean | undefined;
};

export function calendarTitleUpdateAsksForConfirmation(
  event: CalendarTitleUpdateTarget,
): boolean {
  // A read-only event cannot be edited at all, so there is nothing to confirm.
  if (event.readOnly === true) return false;
  if (event.recurringEventId) return true;
  if ((event.recurrence?.length ?? 0) > 0) return true;
  // Attendees other than the reader are the people an update would email, and only the organizer's
  // write reaches them. A resource is a room, not a person to notify.
  if (event.organizerSelf !== true) return false;
  return (event.attendees ?? []).some(
    (attendee) =>
      attendee.self !== true &&
      (attendee as { resource?: boolean }).resource !== true &&
      Boolean(attendee.email?.trim()),
  );
}
