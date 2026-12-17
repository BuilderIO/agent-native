import type { CalendarEvent } from "@shared/types";
import { useMemo } from "react";

import { useActionQuery } from "@/lib/calendar-action-hooks";

import {
  mergePeople,
  peopleFromEvents,
  type DirectoryPerson,
} from "./people-directory";

const DIRECTORY_STALE_MS = 30 * 60 * 1000;

/**
 * The one people source for every picker (Show teammate calendar, Meet with).
 * Contacts and workspace members are read once and cached; filtering happens on
 * the client, so typing never issues a request.
 */
export function usePeopleDirectory(input: {
  ownerEmail: string | null;
  ownEmails: readonly string[];
  events: readonly CalendarEvent[];
}): {
  people: DirectoryPerson[];
  contactsUnavailable: boolean;
  contactsPending: boolean;
} {
  const enabled = Boolean(input.ownerEmail);
  const scope = [input.ownerEmail];
  const contacts = useActionQuery<{
    people: DirectoryPerson[];
    contactsAvailable: boolean;
  }>(
    "list-people",
    {},
    { enabled, queryKeyScope: scope, staleTime: DIRECTORY_STALE_MS },
  );
  const members = useActionQuery<{ members: { email: string }[] }>(
    "list-organization-members",
    { limit: 50 },
    { enabled, queryKeyScope: scope, staleTime: DIRECTORY_STALE_MS },
  );
  const contactPeople = contacts.data?.people;
  const memberPeople = members.data?.members;
  const eventPeople = useMemo(
    () => peopleFromEvents(input.events),
    [input.events],
  );
  const people = useMemo(
    () =>
      mergePeople(
        [
          eventPeople,
          contactPeople ?? [],
          (memberPeople ?? []).map(({ email }) => ({ email })),
        ],
        [input.ownerEmail ?? "", ...input.ownEmails],
      ),
    [
      eventPeople,
      contactPeople,
      memberPeople,
      input.ownerEmail,
      input.ownEmails,
    ],
  );
  return {
    people,
    contactsUnavailable:
      contacts.isError || contacts.data?.contactsAvailable === false,
    contactsPending: enabled && contacts.isPending,
  };
}
