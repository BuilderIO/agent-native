import type { CalendarEventAttendeeInput } from "@shared/types";

type Attendee = CalendarEventAttendeeInput & {
  self?: boolean;
  resource?: boolean;
  organizer?: boolean;
};

export type GuestParticipantDelta = {
  /** People in the draft who were not on the saved event. */
  added: Attendee[];
  /** People on the saved event who are gone from the draft. */
  removed: Attendee[];
};

function samePerson(left: Attendee, right: Attendee): boolean {
  return left.email.trim().toLowerCase() === right.email.trim().toLowerCase();
}

/**
 * Which people the save adds and removes, by email. The saved event is the base;
 * the draft is what the reader committed. An empty draft attendee list means the
 * draft does not carry one (the editor only submits the field it changed), so the
 * caller passes the saved list for both sides in that case.
 */
export function guestParticipantDelta({
  previous,
  next,
}: {
  previous: readonly Attendee[] | undefined;
  next: readonly Attendee[] | undefined;
}): GuestParticipantDelta {
  const before = previous ?? [];
  const after = next ?? before;
  return {
    added: after.filter(
      (attendee) => !before.some((item) => samePerson(item, attendee)),
    ),
    removed: before.filter(
      (attendee) => !after.some((item) => samePerson(item, attendee)),
    ),
  };
}

/**
 * Restores identity a draft may not carry. The editor keeps `self`, `resource`
 * and `organizer` now, but a draft that carries only the write shape (a create
 * with initial attendees still can) would otherwise read the reader as another
 * guest and a saved room as a person, because the saved event is the only
 * record that says who is who. Flags the draft does carry always win.
 */
function withSavedParticipantFlags(
  previous: readonly Attendee[],
  next: readonly Attendee[],
): Attendee[] {
  return next.map((attendee) => {
    const saved =
      attendee.self !== undefined || attendee.resource !== undefined
        ? undefined
        : previous.find((item) => samePerson(item, attendee));
    if (!saved) return attendee;
    return {
      ...attendee,
      ...(saved.self ? { self: true } : {}),
      ...(saved.resource ? { resource: true } : {}),
      ...(saved.organizer ? { organizer: true } : {}),
    };
  });
}

/**
 * The one person a guest-save toast can name. Checked in order:
 * 1. A save that only adds people names the single added person.
 * 2. A save that only removes people names the single removed person, unless the only removal is
 * the reader themselves (that is a leave, not a removal).
 * 3. Otherwise, a save on an event whose only other person is a single non-resource attendee names
 * that person.
 * 4. Anything else stays anonymous, and the toast keeps its plural wording.
 *
 * Resources never receive email, so they never name a toast.
 */
export function guestSaveParticipantName({
  previous,
  next,
}: {
  previous: readonly Attendee[] | undefined;
  next: readonly Attendee[] | undefined;
}): string | null {
  const before = previous ?? [];
  const after = withSavedParticipantFlags(before, next ?? before);
  const { added, removed } = guestParticipantDelta({
    previous: before,
    next: after,
  });
  const addedPeople = added.filter((attendee) => !attendee.resource);
  const removedPeople = removed.filter((attendee) => !attendee.resource);
  const addedOnlySelf =
    addedPeople.length === 1 && addedPeople[0]?.self === true;
  const removedOnlySelf =
    removedPeople.length === 1 && removedPeople[0]?.self === true;
  const adding = addedPeople.length > 0 && !addedOnlySelf;
  const removing = removedPeople.length > 0;

  let named: Attendee | null = null;
  if (adding && !removing) {
    const others = addedPeople.filter((attendee) => attendee.self !== true);
    if (others.length === 1) named = others[0] ?? null;
  } else if (!removedOnlySelf && removing && !adding) {
    const others = removedPeople.filter((attendee) => attendee.self !== true);
    if (others.length === 1) named = others[0] ?? null;
  } else {
    const others = after.filter((attendee) => attendee.self !== true);
    if (others.length === 1 && others[0]?.resource !== true) {
      named = others[0] ?? null;
    }
  }
  if (!named) return null;
  const label = named.displayName?.trim() || named.email.trim();
  return label.length > 0 ? label : null;
}

export interface GuestParticipantChangeEntry {
  email: string;
  name?: string | undefined;
  change: "added" | "removed" | "optional" | "required";
}

export function guestParticipantChanges({
  previous,
  next,
}: {
  previous: readonly Attendee[] | undefined;
  next: readonly Attendee[] | undefined;
}): GuestParticipantChangeEntry[] {
  const before = previous ?? [];
  const after = withSavedParticipantFlags(before, next ?? before);
  const { added, removed } = guestParticipantDelta({
    previous: before,
    next: after,
  });
  const changes: GuestParticipantChangeEntry[] = [];
  for (const person of added) {
    if (person.self || person.resource) continue;
    const name = person.displayName?.trim() || undefined;
    changes.push({
      email: person.email,
      ...(name ? { name } : {}),
      change: "added",
    });
  }
  for (const person of removed) {
    if (person.self || person.resource) continue;
    const name = person.displayName?.trim() || undefined;
    changes.push({
      email: person.email,
      ...(name ? { name } : {}),
      change: "removed",
    });
  }
  for (const person of after) {
    if (person.self || person.resource) continue;
    const prev = before.find((item) => samePerson(item, person));
    if (!prev || prev.self || prev.resource) continue;
    if (Boolean(prev.optional) === Boolean(person.optional)) continue;
    const name =
      person.displayName?.trim() || prev.displayName?.trim() || undefined;
    changes.push({
      email: person.email,
      ...(name ? { name } : {}),
      change: person.optional ? "optional" : "required",
    });
  }
  return changes;
}
