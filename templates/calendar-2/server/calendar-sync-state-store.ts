import { and, eq, gt, lte, or, sql } from "drizzle-orm";

import type {
  CalendarEventLike,
  CalendarSyncState,
} from "./calendar-sync-token.js";

/**
 * Persistence for the per-connection, per-calendar incremental read state.
 *
 * The sync token is what lets a read ask for changes instead of the whole window. It used to be kept only
 * in a process-level map, so a cold start (another instance, a restart, a serverless invocation) had no
 * token and every calendar was listed in FULL again - the read volume that made this app a row 572
 * caller. A token alone is not enough, though: an incremental page only carries changes, so a cold start
 * also needs the provider-shaped events the token's delta is relative to. This module is the seam: the
 * read path loads BOTH the token and its base events before it builds requests, then saves the
 * merged base only if the SQL revision still matches that snapshot.
 */
export type SyncTokenRecord = {
  ownerEmail: string;
  connectionId: string;
  calendarId: string;
};

/** What a persisted row carries: the token and the provider-shaped events it is relative to. */
export type PersistedSyncState = {
  token: string | null;
  events: CalendarEventLike[];
  continuation?: { cursor: string; events: CalendarEventLike[] };
};

/** `savedAt` is when the row last changed, so a paused read can say how old its stored answer is. */
export type LoadedSyncState = PersistedSyncState & {
  revision: string;
  savedAt?: string;
  invalidContinuation?: true;
};

export type SyncLeaseFence = { record: SyncTokenRecord; leaseId: string };

export type SyncTokenBackend = {
  load: (record: SyncTokenRecord) => Promise<LoadedSyncState | null>;
  save: (
    record: SyncTokenRecord,
    state: PersistedSyncState & { readStartedAt?: number | undefined },
    expectedRevision: string | null,
    lease?: SyncLeaseFence,
  ) => Promise<string | null>;
  clear: (
    record: SyncTokenRecord,
    expectedRevision: string | null,
    lease?: SyncLeaseFence,
  ) => Promise<string | null>;
};

export const syncStateId = (record: SyncTokenRecord) =>
  JSON.stringify([
    record.ownerEmail.trim().toLowerCase(),
    record.connectionId,
    record.calendarId,
  ]);

const leaseRecord = (record: SyncTokenRecord) => ({
  ownerEmail: record.ownerEmail.trim().toLowerCase(),
  connectionId: record.connectionId,
  calendarId: JSON.stringify(["sync-lease", record.calendarId]),
});
const databaseNow = sql<string>`to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

export class InvalidCalendarSyncMirrorError extends Error {
  constructor() {
    super("Calendar sync mirror is missing or malformed.");
  }
}

const deserializeMirror = (
  raw: unknown,
): Pick<LoadedSyncState, "events" | "continuation" | "invalidContinuation"> => {
  if (typeof raw !== "string" || !raw.length)
    throw new InvalidCalendarSyncMirrorError();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new InvalidCalendarSyncMirrorError();
  }
  if (Array.isArray(parsed))
    return { events: [...serializeEventsFromArray(parsed).values()] };
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("events" in parsed) ||
    !Array.isArray(parsed.events)
  )
    throw new InvalidCalendarSyncMirrorError();
  const events = [...serializeEventsFromArray(parsed.events).values()];
  const pending = "continuation" in parsed ? parsed.continuation : undefined;
  if (
    !pending ||
    typeof pending !== "object" ||
    !("cursor" in pending) ||
    typeof pending.cursor !== "string" ||
    !pending.cursor ||
    !("events" in pending) ||
    !Array.isArray(pending.events)
  )
    return { events, invalidContinuation: true };
  try {
    return {
      events,
      continuation: {
        cursor: pending.cursor,
        events: [...serializeEventsFromArray(pending.events).values()],
      },
    };
  } catch (error) {
    if (!(error instanceof InvalidCalendarSyncMirrorError)) throw error;
    return { events, invalidContinuation: true };
  }
};

/** A malformed row carries its revision out, so a full listing can replace it by compare-and-set. */
const deserializeRow = (raw: unknown, revision: string) => {
  try {
    return deserializeMirror(raw);
  } catch (error) {
    throw Object.assign(error as Error, { revision });
  }
};

/**
 * Hydrate the reader with the persisted state for the calendars that do not already hold one.
 *
 * A warm process is left untouched: its in-memory state is the newest, and re-reading SQL under it would
 * only move the checkpoint backwards. A cold-started process gets its token AND its base events back, so
 * its first read asks for changes instead of re-listing the window. A database that cannot answer costs
 * one full read, never a failed calendar.
 */
export async function hydrateSyncTokensInMemory<
  TState extends CalendarSyncState,
>(input: {
  backend: Pick<SyncTokenBackend, "load">;
  ownerEmail: string;
  connectionId: string;
  calendarIds: readonly string[];
  getState: (calendarId: string) => TState | undefined;
  setState: (calendarId: string, state: TState) => void;
  emptyState: () => TState;
}): Promise<number> {
  let hydrated = 0;
  for (const calendarId of input.calendarIds) {
    const existing = input.getState(calendarId);
    if (existing) continue;
    try {
      const persisted = await input.backend.load({
        ownerEmail: input.ownerEmail,
        connectionId: input.connectionId,
        calendarId,
      });
      if (persisted?.token && input.getState(calendarId) === existing) {
        input.setState(calendarId, {
          ...input.emptyState(),
          token: persisted.token,
          events: serializeEventsFromArray(persisted.events),
        });
        hydrated += 1;
      }
    } catch {
      // A database that cannot answer costs one full read, never a failed calendar.
    }
  }
  return hydrated;
}

/** The seam's array shape as the map the reader holds. */
const serializeEventsFromArray = (
  events: readonly unknown[],
): Map<string, CalendarEventLike> => {
  const map = new Map<string, CalendarEventLike>();
  for (const value of events) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new InvalidCalendarSyncMirrorError();
    const event = value as CalendarEventLike;
    if (typeof event.id !== "string" || !event.id || map.has(event.id))
      throw new InvalidCalendarSyncMirrorError();
    map.set(event.id, event);
  }
  return map;
};

/**
 * Persist the state a page returned: the token and its base events.
 *
 * An empty token is not persisted: it carries no incremental promise.
 */
export async function persistSyncToken(input: {
  backend: Pick<SyncTokenBackend, "save">;
  record: SyncTokenRecord;
  token: string | null | undefined;
  events: Map<string, CalendarEventLike>;
  expectedRevision: string | null;
  readStartedAt?: number | undefined;
  lease?: SyncLeaseFence | undefined;
}): Promise<string | null> {
  if (
    typeof input.token !== "string" ||
    input.token.length === 0 ||
    !(input.events instanceof Map)
  )
    return null;
  return input.backend.save(
    input.record,
    {
      token: input.token,
      events: [...input.events.values()],
      readStartedAt: input.readStartedAt,
    },
    input.expectedRevision,
    input.lease,
  );
}

/**
 * The SQL-backed backend keeps a tombstone on clear so stale writes cannot recreate a deleted checkpoint.
 */
export async function clearAllSyncStatesForTest(): Promise<void> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  await getDb().delete(schema.calendarSyncStates);
}

function syncFilters(
  table: typeof import("./db/index.js").schema.calendarSyncStates,
) {
  const keyFilter = (key: SyncTokenRecord) =>
    and(
      eq(table.ownerEmail, key.ownerEmail),
      eq(table.connectionId, key.connectionId),
      eq(table.calendarId, key.calendarId),
    );
  const heldRows = (leases: SyncLeaseFence[]) =>
    or(
      ...leases.map(({ record, leaseId }) =>
        and(keyFilter(leaseRecord(record)), eq(table.revision, leaseId)),
      ),
    ) ?? sql`false`;
  return { keyFilter, heldRows };
}

// Each backend groups only calls made before the next microtask. A later
// read always queries SQL again, even if the previous query is still running.
function batchSameTurn<Input, Result>(run: (rows: Input[]) => Promise<Result>) {
  let pending: { rows: Input[]; result: Promise<Result> } | undefined;
  return (row: Input) => {
    if (!pending || pending.rows.length === 100) {
      const rows: Input[] = [];
      const result = Promise.resolve().then(() => {
        if (pending?.rows === rows) pending = undefined;
        return run(rows);
      });
      pending = { rows, result };
    }
    pending.rows.push(row);
    return pending.result;
  };
}

export async function createSyncTokenBackend(): Promise<SyncTokenBackend> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const db = getDb();
  const key = (record: SyncTokenRecord) => ({
    ownerEmail: record.ownerEmail.trim().toLowerCase(),
    connectionId: record.connectionId,
    calendarId: record.calendarId,
  });
  type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
  const table = schema.calendarSyncStates;
  const { keyFilter, heldRows } = syncFilters(table);
  const withFences = async <T>(
    leases: SyncLeaseFence[],
    write: (transaction: Transaction) => Promise<T>,
  ): Promise<T | null> =>
    db.transaction(async (transaction) => {
      if (leases.length) {
        const rows = await transaction
          .select({ id: table.id })
          .from(table)
          .where(and(heldRows(leases), gt(table.updatedAt, databaseNow)))
          .orderBy(table.id)
          .for("update");
        if (rows.length !== leases.length) return null;
      }
      return write(transaction);
    });

  const loadRows = batchSameTurn(async (keys: SyncTokenRecord[]) => {
    const rows = await db
      .select()
      .from(table)
      .where(or(...keys.map(keyFilter)));
    return new Map(rows.map((row) => [syncStateId(row), row]));
  });

  type FirstSave = { lease: SyncLeaseFence; value: typeof table.$inferInsert };
  const firstSave = batchSameTurn(async (rows: FirstSave[]) =>
    withFences(
      rows.map((row) => row.lease),
      async (transaction) => {
        const saved = await transaction
          .insert(table)
          .values(rows.map((row) => row.value))
          .onConflictDoNothing()
          .returning({ revision: table.revision });
        // RETURNING can omit conflicts or return siblings out of order.
        return new Set(saved.map((row) => row.revision));
      },
    ).catch((error: unknown) => {
      if (rows.length === 1) throw error;
      // A rejected row can roll back the entire insert. Retry each row
      // under its own fence so siblings can still commit independently.
      return null;
    }),
  );
  return {
    async load(record) {
      const where = key(record);
      const row = (await loadRows(where)).get(syncStateId(where));
      if (!row) return null;
      const token =
        typeof row.syncToken === "string" && row.syncToken.length > 0
          ? row.syncToken
          : null;
      const savedAt =
        typeof row.updatedAt === "string" ? { savedAt: row.updatedAt } : {};
      if (!token)
        return { token: null, events: [], revision: row.revision, ...savedAt };
      return {
        token,
        ...deserializeRow(row.eventsJson, row.revision),
        revision: row.revision,
        ...savedAt,
      };
    },
    async save(record, state, expectedRevision, lease) {
      const where = key(record);
      const events = [...serializeEventsFromArray(state.events).values()];
      const eventsJson = JSON.stringify(
        state.continuation
          ? {
              events,
              continuation: {
                cursor: state.continuation.cursor,
                events: [
                  ...serializeEventsFromArray(
                    state.continuation.events,
                  ).values(),
                ],
              },
            }
          : events,
      );
      const revision = crypto.randomUUID();
      if (expectedRevision === null) {
        const value = {
          id: syncStateId(record),
          ...where,
          syncToken: state.token,
          eventsJson,
          revision,
          // A write racing the initial insert must remain newer than this read.
          ...(state.readStartedAt === undefined
            ? {}
            : {
                updatedAt: new Date(state.readStartedAt).toISOString(),
              }),
        };
        if (lease && state.readStartedAt === undefined && !state.continuation) {
          const saved = await firstSave({ lease, value });
          if (saved) return saved.has(revision) ? revision : null;
          // A stale lease or rolled-back group takes the individual path.
        }
        return withFences(lease ? [lease] : [], async (db) => {
          const rows = await db
            .insert(table)
            .values(value)
            .onConflictDoNothing()
            .returning({ revision: table.revision });
          return rows[0]?.revision ?? null;
        });
      }
      return withFences(lease ? [lease] : [], async (db) => {
        const rows = await db
          .update(schema.calendarSyncStates)
          .set({
            syncToken: state.token,
            eventsJson,
            revision,
            ...(state.continuation
              ? {}
              : { updatedAt: new Date().toISOString() }),
          })
          .where(and(keyFilter(where), eq(table.revision, expectedRevision)))
          .returning({ revision: schema.calendarSyncStates.revision });
        return rows[0]?.revision ?? null;
      });
    },
    async clear(record, expectedRevision, lease) {
      return withFences(lease ? [lease] : [], async (db) => {
        const where = key(record);
        const revision = crypto.randomUUID();
        if (expectedRevision === null) {
          const rows = await db
            .insert(schema.calendarSyncStates)
            .values({
              id: syncStateId(record),
              ...where,
              syncToken: null,
              eventsJson: null,
              revision,
            })
            .onConflictDoNothing()
            .returning({ revision: schema.calendarSyncStates.revision });
          return rows[0]?.revision ?? null;
        }
        const rows = await db
          .update(schema.calendarSyncStates)
          .set({
            syncToken: null,
            eventsJson: null,
            revision,
            updatedAt: new Date().toISOString(),
          })
          .where(and(keyFilter(where), eq(table.revision, expectedRevision)))
          .returning({ revision: schema.calendarSyncStates.revision });
        return rows[0]?.revision ?? null;
      });
    },
  };
}

export async function createSyncLeaseBackend() {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const db = getDb();
  const table = schema.calendarSyncStates;
  const { keyFilter, heldRows } = syncFilters(table);
  const expiry = (ttlMs: number) => {
    if (!Number.isSafeInteger(ttlMs) || ttlMs <= 0)
      throw new Error(
        "Calendar sync lease duration must be a positive integer.",
      );
    return sql<string>`to_char((now() + ${ttlMs} * interval '1 millisecond') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
  };
  const acquireMany = async (records: SyncTokenRecord[], ttlMs: number) => {
    const until = expiry(ttlMs);
    const entries = records.map((record) => ({
      id: crypto.randomUUID(),
      ...leaseRecord(record),
      revision: crypto.randomUUID(),
      syncToken: null,
      eventsJson: null,
      updatedAt: until,
    }));
    const rows = await db
      .insert(table)
      .values(entries)
      .onConflictDoUpdate({
        target: [table.ownerEmail, table.connectionId, table.calendarId],
        set: { revision: sql`excluded.revision`, updatedAt: until },
        setWhere: lte(table.updatedAt, databaseNow),
      })
      .returning({ revision: table.revision });
    // A live lease skips its row. RETURNING need not follow input order.
    const won = new Set(rows.map((row) => row.revision));
    return entries.map(({ revision }) => (won.has(revision) ? revision : null));
  };
  const renewMany = async (leases: SyncLeaseFence[], ttlMs: number) => {
    const rows = await db
      .update(table)
      .set({ updatedAt: expiry(ttlMs) })
      .where(and(heldRows(leases), gt(table.updatedAt, databaseNow)))
      .returning({ revision: table.revision });
    return rows.length === leases.length;
  };
  const releaseMany = async (leases: SyncLeaseFence[]) => {
    const rows = await db
      .delete(table)
      .where(heldRows(leases))
      .returning({ revision: table.revision });
    return rows.length === leases.length;
  };
  return {
    acquireMany,
    renewMany,
    releaseMany,
    async acquire(record: SyncTokenRecord, ttlMs: number) {
      const [revision] = await acquireMany([record], ttlMs);
      if (revision === undefined)
        throw new Error("Missing calendar lease result.");
      return revision;
    },
    renew(record: SyncTokenRecord, leaseId: string, ttlMs: number) {
      return renewMany([{ record, leaseId }], ttlMs);
    },
    async noteCooldown(
      record: SyncTokenRecord,
      durationMs: number,
    ): Promise<number> {
      const key = {
        ...leaseRecord(record),
        calendarId: JSON.stringify(["sync-cooldown", record.calendarId]),
      };
      const until = expiry(durationMs);
      const rows = await db
        .insert(table)
        .values({
          id: crypto.randomUUID(),
          ...key,
          revision: crypto.randomUUID(),
          syncToken: null,
          eventsJson: null,
          updatedAt: until,
        })
        .onConflictDoUpdate({
          target: [table.ownerEmail, table.connectionId, table.calendarId],
          set: { updatedAt: sql`greatest(${table.updatedAt}, ${until})` },
        })
        .returning({
          remaining: sql<number>`greatest(0, ceil(extract(epoch from (${table.updatedAt}::timestamptz - now())) * 1000))::double precision`,
        });
      const row = rows[0];
      if (!row) throw new Error("Calendar sync cooldown was not saved.");
      return row.remaining;
    },
    async remainingCooldown(record: SyncTokenRecord): Promise<number> {
      const key = {
        ...leaseRecord(record),
        calendarId: JSON.stringify(["sync-cooldown", record.calendarId]),
      };
      const rows = await db
        .select({
          remaining: sql<number>`greatest(0, ceil(extract(epoch from (${table.updatedAt}::timestamptz - now())) * 1000))::double precision`,
        })
        .from(table)
        .where(keyFilter(key))
        .limit(1);
      return rows[0]?.remaining ?? 0;
    },
    release(record: SyncTokenRecord, leaseId: string) {
      return releaseMany([{ record, leaseId }]);
    },
  };
}

type MirrorWindow = { from: number | null; to: number | null };

async function rewriteSyncMirrorWindows(
  input: { ownerEmail: string; connectionId: string; calendarId: string },
  rewrite: (
    events: CalendarEventLike[],
    window: MirrorWindow,
  ) => CalendarEventLike[],
): Promise<void> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const db = getDb();
  const table = schema.calendarSyncStates;
  const owner = input.ownerEmail.trim().toLowerCase();
  const scope = and(
    eq(table.ownerEmail, owner),
    eq(table.connectionId, input.connectionId),
  );
  const rows = await db
    .select({ calendarId: table.calendarId })
    .from(table)
    .where(scope);
  for (const { calendarId } of rows) {
    let window: unknown;
    try {
      window = JSON.parse(calendarId);
    } catch {
      continue;
    }
    if (!Array.isArray(window) || window[1] !== input.calendarId) continue;
    const bound = (value: unknown) => {
      const ms = typeof value === "string" ? Date.parse(value) : Number.NaN;
      return Number.isFinite(ms) ? ms : null;
    };
    const bounds = { from: bound(window[3]), to: bound(window[4]) };
    const where = and(scope, eq(table.calendarId, calendarId));
    await db.transaction(async (transaction) => {
      const [row] = await transaction
        .select({
          eventsJson: table.eventsJson,
          revision: table.revision,
          syncToken: table.syncToken,
        })
        .from(table)
        .where(where)
        .limit(1)
        .for("update");
      if (!row?.syncToken || !row.eventsJson) return;
      const { events, continuation, invalidContinuation } = deserializeRow(
        row.eventsJson,
        row.revision,
      );
      const next = rewrite(events, bounds);
      const hasContinuation = Boolean(continuation || invalidContinuation);
      if (
        !hasContinuation &&
        next.length === events.length &&
        next.every((event, index) => event === events[index])
      )
        return;
      await transaction
        .update(table)
        .set({
          eventsJson: JSON.stringify(next),
          revision: crypto.randomUUID(),
          ...(hasContinuation ? {} : { updatedAt: new Date().toISOString() }),
        })
        .where(where);
    });
  }
}

export async function dropSyncMirrorEvents(input: {
  ownerEmail: string;
  connectionId: string;
  calendarId: string;
  eventIds: readonly string[];
}): Promise<void> {
  const gone = new Set(input.eventIds);
  await rewriteSyncMirrorWindows(input, (events) =>
    events.filter(
      (event) =>
        !gone.has(event.id as string) &&
        !gone.has(event.recurringEventId as string),
    ),
  );
}

export async function dropSyncMirrorTruncatedSeries(input: {
  ownerEmail: string;
  connectionId: string;
  calendarId: string;
  recurringEventId: string;
  fromOriginalStartAt: string;
}): Promise<void> {
  const cutoff = Date.parse(input.fromOriginalStartAt);
  if (!Number.isFinite(cutoff)) return;
  await rewriteSyncMirrorWindows(input, (events) =>
    events.filter((event) => {
      if (event.recurringEventId !== input.recurringEventId) return true;
      const original =
        eventInstant(event.originalStartTime) ?? eventInstant(event.start);
      return original === null || original < cutoff;
    }),
  );
}

const eventInstant = (value: unknown): number | null => {
  if (!value || typeof value !== "object") return null;
  const { dateTime, date } = value as { dateTime?: unknown; date?: unknown };
  const raw = typeof dateTime === "string" ? dateTime : date;
  const ms = typeof raw === "string" ? Date.parse(raw) : Number.NaN;
  return Number.isFinite(ms) ? ms : null;
};

export async function upsertSyncMirrorEvent(input: {
  ownerEmail: string;
  connectionId: string;
  calendarId: string;
  event: CalendarEventLike;
}): Promise<void> {
  const id = input.event.id;
  if (typeof id !== "string" || !id) return;
  const cancelled = input.event.status === "cancelled";
  const master = Array.isArray(input.event.recurrence);
  const start = eventInstant(input.event.start);
  const end = eventInstant(input.event.end);
  await rewriteSyncMirrorWindows(input, (events, window) => {
    const kept = events.filter(
      (event) => event.id !== id && !(master && event.recurringEventId === id),
    );
    if (cancelled || master || start === null || end === null) return kept;
    const overlaps =
      (window.to === null || start < window.to) &&
      (window.from === null || end > window.from);
    return overlaps ? [...kept, input.event] : kept;
  });
}
