import { presentQaFixtureDisplayName } from "@shared/qa-fixture-identity";
import type { CalendarEvent } from "@shared/types";

// Provider attendee lists often omit a name that another event in the loaded
// window carries for the same address, and never name the signed-in user.
export function fillAttendeeNames(
  event: CalendarEvent,
  windowEvents: readonly CalendarEvent[],
  self?: { email?: string | null; name?: string | null },
): CalendarEvent {
  if (!event.attendees?.some((attendee) => !attendee.displayName)) return event;
  const directory = new Map<string, string>();
  for (const other of windowEvents) {
    for (const attendee of other.attendees ?? []) {
      const name = attendee.displayName?.trim();
      const key = attendee.email.toLowerCase();
      if (name && name.toLowerCase() !== key && !directory.has(key)) {
        directory.set(key, name);
      }
    }
  }
  const selfName = presentQaFixtureDisplayName(self?.name)?.trim();
  const selfNameUsable =
    selfName && selfName.toLowerCase() !== self?.email?.toLowerCase();
  const organizerEmail = event.organizerEmail?.trim().toLowerCase();
  const organizerName = event.organizerDisplayName?.trim();
  const organizerNameUsable =
    organizerName && organizerName.toLowerCase() !== organizerEmail;
  return {
    ...event,
    attendees: event.attendees.map((attendee) => {
      if (attendee.displayName) return attendee;
      const key = attendee.email.toLowerCase();
      const name =
        (attendee.self && key === self?.email?.toLowerCase() && selfNameUsable
          ? selfName
          : undefined) ??
        (organizerNameUsable && key === organizerEmail
          ? organizerName
          : undefined) ??
        directory.get(key);
      return name ? { ...attendee, displayName: name } : attendee;
    }),
  };
}
