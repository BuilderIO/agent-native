import { cachedDateTimeFormat } from "@/lib/cached-intl";

import {
  buildZoneEntry,
  searchZones,
  zoneCatalog,
  type ZoneEntry,
} from "../calendar-time-zones";
import type {
  Calendar2CommandRegistration,
  Calendar2CommandSubmenu,
} from "./Calendar2CommandMenuProvider";

/** Only checks that the time zone is valid or canonical; nothing is displayed. */
const TIME_ZONE_PROBE_LOCALE = "en-US";

export function createDayTravelTimeZoneSubmenu(
  displayedIds: readonly string[],
  onTravel: (id: string) => void,
  now = new Date(),
  temporaryId?: string | null,
): Calendar2CommandSubmenu {
  const excluded = new Set(
    [...displayedIds, ...(temporaryId ? [temporaryId] : [])].map(canonicalId),
  );
  const available = (entry: ZoneEntry) => !excluded.has(canonicalId(entry.id));
  let entries: ZoneEntry[] | undefined;
  let priority: ZoneEntry[] | undefined;
  const command = (
    entry: ZoneEntry,
    query: string,
  ): Calendar2CommandRegistration => {
    const offset = entry.longOffset === "GMT" ? "GMT+00:00" : entry.longOffset;
    const title =
      entry.id === "Europe/London" && entry.offsetMinutes === 0
        ? "Greenwich Mean Time"
        : entry.title;
    return {
      id: `travel-zone:${entry.id}`,
      group: "timeZones",
      label: `(${offset.replace("-", "−")}) ${title} – ${entry.city}`,
      // The catalog has ranked these results already; retain that order.
      searchTerms: query.trim() ? [query.trim()] : [],
      matchMode: "exact",
      onSelect: () => onTravel(entry.id),
    };
  };
  return {
    id: "day-travel-time-zone",
    heading: "",
    placeholder: "Travel to time zone…",
    commands: [],
    escapeClosesMenu: true,
    hideEmptyState: true,
    hideUtilityCommands: true,
    className: "calendar-day-travel-command",
    getSearchGroups: (query) => {
      entries ??= zoneCatalog(now).filter(available);
      if (query.trim()) {
        return [
          {
            id: "zone-results",
            heading: "",
            commands: searchZones(query, entries).map(({ entry }) =>
              command(entry, query),
            ),
          },
        ];
      }
      priority ??= [
        "America/Los_Angeles",
        "America/New_York",
        "Europe/London",
        "Europe/Brussels",
        "Asia/Kolkata",
      ]
        .map((id) => buildZoneEntry(id, now))
        .filter(available);
      return [
        {
          id: "priority-zones",
          heading: "",
          commands: priority.map((entry) => command(entry, query)),
        },
        {
          id: "all-zones",
          heading: "All time zones",
          commands: entries.map((entry) => command(entry, query)),
        },
      ];
    },
  };
}
function canonicalId(id: string): string {
  try {
    return cachedDateTimeFormat(TIME_ZONE_PROBE_LOCALE, {
      timeZone: id,
    }).resolvedOptions().timeZone;
  } catch {
    return id;
  }
}
