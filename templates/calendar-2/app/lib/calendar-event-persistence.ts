import type { CalendarViewSettings } from "@shared/calendar-view-settings";
import { replaceEqualDeep, type QueryClient } from "@tanstack/react-query";

// The shared action cache compares this epoch before restoring a persisted
// window. skipActionQueryInvalidation bypasses its normal mutation advance.
const MUTATION_EPOCH_KEY = "agent-native.action-query-cache.mutation-epoch";

// The name core's persister listens for to write its pending record at once.
// Core keeps the helper that dispatches it internal, so it is repeated here.
const CACHE_FLUSH_EVENT = "agentNative:actionCacheFlush";

const DELETED_EVENT_TOMBSTONES_KEY = "calendar-2:deleted-event-tombstones";
export const DELETED_EVENT_TOMBSTONE_TTL_MS = 2 * 60 * 1000;

type DeletedEventTombstone = {
  owner: string;
  eventId: string;
  deletedAt: number;
};

export type DeletedEventTombstonesReadResult =
  | { status: "ok"; ids: Set<string> }
  | { status: "unavailable"; cause?: unknown };

export type DeletedEventTombstonesWriteResult =
  | { status: "ok" }
  | { status: "unavailable"; cause?: unknown };

function readStoredTombstones(
  now: number,
):
  | { status: "ok"; records: DeletedEventTombstone[] }
  | { status: "unavailable"; cause?: unknown } {
  if (typeof window === "undefined") return { status: "unavailable" };
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(DELETED_EVENT_TOMBSTONES_KEY);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!raw) return { status: "ok", records: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!Array.isArray(parsed)) return { status: "unavailable" };
  const cutoff = now - DELETED_EVENT_TOMBSTONE_TTL_MS;
  const records: DeletedEventTombstone[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as { owner?: unknown }).owner === "string" &&
      typeof (item as { eventId?: unknown }).eventId === "string" &&
      typeof (item as { deletedAt?: unknown }).deletedAt === "number" &&
      Number.isFinite((item as { deletedAt: number }).deletedAt) &&
      (item as { deletedAt: number }).deletedAt > cutoff
    ) {
      records.push({
        owner: (item as { owner: string }).owner,
        eventId: (item as { eventId: string }).eventId,
        deletedAt: (item as { deletedAt: number }).deletedAt,
      });
    }
  }
  return { status: "ok", records };
}

function writeStoredTombstones(
  records: DeletedEventTombstone[],
): DeletedEventTombstonesWriteResult {
  if (typeof window === "undefined") return { status: "unavailable" };
  try {
    if (records.length === 0) {
      window.sessionStorage.removeItem(DELETED_EVENT_TOMBSTONES_KEY);
    } else {
      window.sessionStorage.setItem(
        DELETED_EVENT_TOMBSTONES_KEY,
        JSON.stringify(records),
      );
    }
    return { status: "ok" };
  } catch (cause) {
    return { status: "unavailable", cause };
  }
}

export function recordDeletedEventTombstones(
  owner: string,
  eventIds: readonly string[],
  now = Date.now(),
): DeletedEventTombstonesWriteResult {
  const uniqueIds = new Set(eventIds.filter((id) => id.length > 0));
  if (!owner || uniqueIds.size === 0) return { status: "ok" };
  const existing = readStoredTombstones(now);
  const kept =
    existing.status === "ok"
      ? existing.records.filter(
          (entry) => !(entry.owner === owner && uniqueIds.has(entry.eventId)),
        )
      : [];
  for (const eventId of uniqueIds) {
    kept.push({ owner, eventId, deletedAt: now });
  }
  return writeStoredTombstones(kept);
}

export function clearDeletedEventTombstones(
  owner: string,
  eventIds: readonly string[],
  now = Date.now(),
): DeletedEventTombstonesWriteResult {
  const toRemove = new Set(eventIds.filter((id) => id.length > 0));
  if (!owner || toRemove.size === 0) return { status: "ok" };
  const existing = readStoredTombstones(now);
  if (existing.status !== "ok") return existing;
  const kept = existing.records.filter(
    (entry) => !(entry.owner === owner && toRemove.has(entry.eventId)),
  );
  if (kept.length === existing.records.length) return { status: "ok" };
  return writeStoredTombstones(kept);
}

export function readDeletedEventTombstones(
  owner: string,
  now = Date.now(),
): DeletedEventTombstonesReadResult {
  if (!owner) return { status: "ok", ids: new Set() };
  const existing = readStoredTombstones(now);
  if (existing.status !== "ok") return existing;
  return {
    status: "ok",
    ids: new Set(
      existing.records
        .filter((entry) => entry.owner === owner)
        .map((entry) => entry.eventId),
    ),
  };
}

type SeriesDeleteMatch = {
  calendarId: string;
  recurringEventId: string;
  eventId: string;
};

type SeriesTruncateMatch = SeriesDeleteMatch & {
  fromOriginalStartAt: string;
};

type CachedWindowEventLike = {
  id: string;
  calendarId?: string;
  providerEventId?: string;
  recurringEventId?: string;
  recurrence?: string[];
  originalStartAt?: string;
  startAt?: string;
};

type CachedWindowPayloadLike = {
  events?: CachedWindowEventLike[];
  confirmedEvents?: Array<{ event?: CachedWindowEventLike | null }>;
};

export function resolveOptimisticSeriesDeleteScope(
  queryClient: QueryClient,
  owner: string,
  eventId: string,
  recurrenceScope?: "all" | "following",
): {
  deletedSeries?: SeriesDeleteMatch;
  truncatedSeries?: SeriesTruncateMatch & { recurrence: string[] };
} {
  if (!owner || !eventId || !recurrenceScope) return {};
  const candidates: CachedWindowEventLike[] = [];
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    const payload = query.state.data as CachedWindowPayloadLike | undefined;
    if (
      (key.length !== 4 && key.length !== 5) ||
      key[3] !== owner ||
      !payload ||
      !Array.isArray(payload.events)
    )
      continue;
    candidates.push(
      ...payload.events,
      ...(payload.confirmedEvents ?? []).flatMap((item) =>
        item.event ? [item.event] : [],
      ),
    );
  }
  const match = candidates.find((candidate) => candidate.id === eventId);
  if (!match?.calendarId) return {};
  const recurringEventId =
    match.recurringEventId ??
    (match.recurrence?.length ? match.providerEventId : undefined);
  if (!recurringEventId) return {};
  if (recurrenceScope === "all") {
    const master = candidates.find(
      (candidate) =>
        candidate.calendarId === match.calendarId &&
        !candidate.recurringEventId &&
        candidate.providerEventId === recurringEventId,
    );
    return {
      deletedSeries: {
        calendarId: match.calendarId,
        recurringEventId,
        eventId: master?.id ?? eventId,
      },
    };
  }
  const fromOriginalStartAt = match.originalStartAt ?? match.startAt;
  if (!fromOriginalStartAt) return {};
  return {
    truncatedSeries: {
      calendarId: match.calendarId,
      recurringEventId,
      eventId: "",
      fromOriginalStartAt,
      recurrence: [],
    },
  };
}

export function collectDeletedSeriesEventIds(
  queryClient: QueryClient,
  owner: string,
  eventId: string,
  deletedSeries?: SeriesDeleteMatch,
  truncatedSeries?: SeriesTruncateMatch,
): string[] {
  const ids = new Set(
    [eventId, deletedSeries?.eventId].filter((id): id is string => Boolean(id)),
  );
  if (!owner || (!deletedSeries && !truncatedSeries)) return [...ids];
  const target = truncatedSeries ?? deletedSeries;
  if (!target) return [...ids];
  const cutoff = truncatedSeries
    ? Date.parse(truncatedSeries.fromOriginalStartAt)
    : Number.NEGATIVE_INFINITY;
  if (truncatedSeries && !Number.isFinite(cutoff)) return [...ids];
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    const payload = query.state.data as CachedWindowPayloadLike | undefined;
    if (
      (key.length !== 4 && key.length !== 5) ||
      key[3] !== owner ||
      !payload ||
      !Array.isArray(payload.events)
    )
      continue;
    const candidates = [
      ...payload.events,
      ...(payload.confirmedEvents ?? []).flatMap((item) =>
        item.event ? [item.event] : [],
      ),
    ];
    for (const candidate of candidates) {
      if (candidate.calendarId !== target.calendarId) continue;
      if (!truncatedSeries) {
        if (
          candidate.recurringEventId === target.recurringEventId ||
          (!candidate.recurringEventId &&
            candidate.providerEventId === target.recurringEventId)
        )
          ids.add(candidate.id);
      } else if (
        candidate.recurringEventId === target.recurringEventId ||
        (!candidate.recurringEventId &&
          candidate.providerEventId === target.recurringEventId)
      ) {
        const candidateStart = candidate.originalStartAt ?? candidate.startAt;
        if (!candidateStart) continue;
        const original = Date.parse(candidateStart);
        if (Number.isFinite(original) && original >= cutoff)
          ids.add(candidate.id);
      }
    }
  }
  return [...ids];
}

export class CalendarEventCacheInvalidationError extends Error {
  readonly code = "calendar_event_cache_invalidation_failed";

  constructor(readonly cause: unknown) {
    super("Unable to invalidate persisted calendar events.");
    this.name = "CalendarEventCacheInvalidationError";
  }
}

export function invalidatePersistedCalendarEventWindows(): void {
  try {
    const epoch = crypto.randomUUID();
    window.localStorage.setItem(MUTATION_EPOCH_KEY, epoch);
    if (window.localStorage.getItem(MUTATION_EPOCH_KEY) !== epoch)
      throw new Error("Calendar cache epoch was not saved.");
  } catch (cause) {
    throw new CalendarEventCacheInvalidationError(cause);
  }
}

export function invalidatePersistedCalendarEventWindowsAfterWrite(): void {
  try {
    invalidatePersistedCalendarEventWindows();
  } catch (error) {
    if (!(error instanceof CalendarEventCacheInvalidationError)) throw error;
    console.error(error);
  }
}

/**
 * A view-settings write skips the shared mutation epoch advance, so a record
 * persisted before it (holding the old default calendar) would restore as fresh
 * after a reload. Cache the saved value and advance the epoch for preference
 * changes so the restored copy is treated as stale.
 */
export function commitSavedCalendarViewSettings(
  queryClient: Pick<QueryClient, "setQueryData"> &
    Partial<Pick<QueryClient, "getQueryState">>,
  queryKey: readonly unknown[],
  saved: Partial<CalendarViewSettings>,
  patch?: Partial<CalendarViewSettings>,
): void {
  // Recording the device zone on startup doesn't change the displayed zone.
  // Advancing the epoch for that observation alone invalidates even the Week
  // fetched alongside it. Compare the whole response in case another setting
  // changed since this owner last read it.
  const prior =
    typeof queryKey[3] === "string" &&
    queryKey[3].trim() &&
    patch?.lastObservedSystemTimeZoneId &&
    Object.keys(patch).length === 1
      ? queryClient.getQueryState?.<CalendarViewSettings>(queryKey)
      : undefined;
  queryClient.setQueryData(queryKey, saved);
  if (
    prior?.status === "success" &&
    !prior.isInvalidated &&
    prior.dataUpdatedAt > 0 &&
    prior.data &&
    replaceEqualDeep(saved, { ...prior.data, ...patch }) === saved
  )
    return;
  invalidatePersistedCalendarEventWindows();
}

/**
 * The persister saves on a one second delay and again when the page hides, and
 * an IndexedDB write started while the page unloads can be lost. A reload right
 * after a calendar change would then restore the week from before it, so every
 * calendar write asks for the cache as it stands to be saved now.
 */
export function persistCalendarEventWindowsNow(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CACHE_FLUSH_EVENT));
}
