import type { CalendarEventAttendeeInput } from "@shared/types";

export function mergeMeetWithAttendees(input: {
  draftAttendees: readonly CalendarEventAttendeeInput[];
  editorEmails: readonly string[];
  next: readonly CalendarEventAttendeeInput[];
}): CalendarEventAttendeeInput[] {
  const merged: CalendarEventAttendeeInput[] = [];
  const seen = new Set<string>();
  const push = (attendee: CalendarEventAttendeeInput) => {
    const key = attendee.email.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    merged.push(attendee);
  };
  input.draftAttendees.forEach(push);
  input.editorEmails.forEach((email) => push({ email }));
  input.next.forEach(push);
  return merged;
}
