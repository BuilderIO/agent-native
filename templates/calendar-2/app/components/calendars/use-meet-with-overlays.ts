import { useCallback, useEffect, useRef } from "react";

import type { DirectoryPerson } from "@/lib/people-directory";

export function useMeetWithOverlays(
  draft: { initialAttendees?: readonly DirectoryPerson[] | undefined } | null,
  add: (person: DirectoryPerson) => void,
  remove: (emails: string[]) => void,
  people: readonly DirectoryPerson[],
  ownEmails: readonly string[],
) {
  const current = useRef(new Map<string, DirectoryPerson>());
  const context = useRef({ add, remove, people, ownEmails });
  context.current = { add, remove, people, ownEmails };
  const sync = useCallback((attendees: readonly DirectoryPerson[]) => {
    const { add, remove, people, ownEmails } = context.current;
    const own = new Set(ownEmails.map((email) => email.toLowerCase()));
    const next = new Map<string, DirectoryPerson>();
    for (const attendee of attendees) {
      const key = attendee.email.toLowerCase();
      if (!key || own.has(key)) continue;
      next.set(
        key,
        people.find((person) => person.email.toLowerCase() === key) ?? attendee,
      );
    }
    const removed = [...current.current.keys()].filter(
      (email) => !next.has(email),
    );
    if (removed.length) remove(removed);
    for (const [email, person] of next)
      if (!current.current.has(email)) add(person);
    current.current = next;
  }, []);
  const draftActive = draft !== null;
  const draftInitialAttendees = draft?.initialAttendees;
  useEffect(() => {
    if (!draftActive) return;
    sync(draftInitialAttendees ?? []);
  }, [draftActive, draftInitialAttendees, sync]);
  useEffect(() => {
    if (!draftActive) return;
    return () => {
      const emails = [...current.current.keys()];
      current.current.clear();
      if (emails.length) context.current.remove(emails);
    };
  }, [draftActive]);
  return sync;
}
