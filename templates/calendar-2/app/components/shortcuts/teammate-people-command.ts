import { searchPeople, type DirectoryPerson } from "@/lib/people-directory";

import type {
  Calendar2CommandRegistration,
  Calendar2CommandSubmenu,
} from "./Calendar2CommandMenuProvider";

/**
 * The "Show teammate calendar…" picker. Rows are people, one per distinct
 * email, filtered from the cached directory as the user types: the query never
 * leaves the browser. Ranking is done here, so each row matches the query
 * exactly (the menu keeps our order instead of re-scoring).
 */
export function teammatePeopleSubmenu({
  id = "people-calendars",
  rowIdPrefix = "teammate-person",
  heading,
  people,
  onSelect,
}: {
  id?: string;
  rowIdPrefix?: string;
  heading: string;
  people: readonly DirectoryPerson[];
  onSelect: (person: DirectoryPerson) => void;
}): Calendar2CommandSubmenu {
  const row = (
    person: DirectoryPerson,
    query: string,
  ): Calendar2CommandRegistration => ({
    id: `${rowIdPrefix}:${person.email.toLowerCase()}`,
    group: "calendars",
    label: person.displayName || person.email,
    ...(person.displayName ? { subtitle: person.email } : {}),
    searchTerms: query ? [query] : [],
    matchMode: "exact",
    onSelect: () => onSelect(person),
  });
  return {
    id,
    heading,
    commands: [],
    hideEmptyState: true,
    hideUtilityCommands: true,
    getSearchGroups: (query) => [
      {
        id: "people",
        heading: "",
        commands: searchPeople(people, query).map((person) =>
          row(person, query.trim()),
        ),
      },
    ],
  };
}
