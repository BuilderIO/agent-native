import type { CalendarVisibilityUpdate } from "../shared/calendar-visibility.js";
import type { CalendarSource } from "../shared/types.js";

const ROLE_RANK: Record<NonNullable<CalendarSource["accessRole"]>, number> = {
  owner: 3,
  writer: 2,
  reader: 1,
  freeBusyReader: 0,
};

function identityOf(source: CalendarSource): string | null {
  const id = source.providerCalendarId?.trim().toLowerCase();
  return source.provider === "google_calendar" && id ? id : null;
}

export function collapseSharedCalendars<T extends { source: CalendarSource }>(
  rows: readonly T[],
  viewerEmail: string | null | undefined,
): T[] {
  const viewer = viewerEmail?.trim().toLowerCase() ?? "";
  const standing = ({ source }: T): [number, number, string] => [
    source.accessRole ? ROLE_RANK[source.accessRole] : -1,
    viewer && source.accountLabel?.toLowerCase() === viewer ? 1 : 0,
    source.connectionId ?? "",
  ];
  const beats = (candidate: T, current: T) => {
    const [role, own, connection] = standing(candidate);
    const [currentRole, currentOwn, currentConnection] = standing(current);
    if (role !== currentRole) return role > currentRole;
    if (own !== currentOwn) return own > currentOwn;
    return connection < currentConnection;
  };
  const groups = new Map<string, { winner: T; copies: string[] }>();
  for (const row of rows) {
    const identity = identityOf(row.source);
    if (!identity) continue;
    const group = groups.get(identity);
    if (!group) {
      groups.set(identity, { winner: row, copies: [] });
    } else if (beats(row, group.winner)) {
      group.copies.push(group.winner.source.id);
      group.winner = row;
    } else {
      group.copies.push(row.source.id);
    }
  }
  return rows.flatMap((row) => {
    const identity = identityOf(row.source);
    const group = identity ? groups.get(identity) : undefined;
    if (!group) return [row];
    if (group.winner !== row) return [];
    return [
      group.copies.length
        ? {
            ...row,
            source: { ...row.source, mergedCalendarIds: group.copies },
          }
        : row,
    ];
  });
}

export function mergedCalendarVisibility(
  source: CalendarSource,
  preferences: CalendarVisibilityUpdate[],
): boolean {
  const saved = [source.id, ...(source.mergedCalendarIds ?? [])]
    .map((id) => preferences.find(({ calendarId }) => calendarId === id))
    .find(Boolean);
  return saved?.visible ?? source.visible;
}

export function applyAccountCalendarPolicy<
  Row extends { source: CalendarSource },
  Group extends { calendars: Row[] },
>(
  groups: Group[],
  preferences: CalendarVisibilityUpdate[],
  mode: "merged" | "per-account",
  viewerEmail: string | null | undefined,
): void {
  const kept =
    mode === "merged"
      ? new Map(
          collapseSharedCalendars(
            groups.flatMap(({ calendars }) => calendars),
            viewerEmail,
          ).map((row) => [row.source.id, row]),
        )
      : null;
  for (const group of groups) {
    group.calendars = group.calendars.flatMap((original) => {
      const row = kept ? kept.get(original.source.id) : original;
      return row
        ? [
            {
              ...row,
              source: {
                ...row.source,
                visible: mergedCalendarVisibility(row.source, preferences),
              },
            },
          ]
        : [];
    });
  }
}
