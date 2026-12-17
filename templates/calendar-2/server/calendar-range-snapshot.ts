import { and, eq, inArray, desc, lt } from "drizzle-orm";

export const RANGE_SNAPSHOT_KEEP_PER_OWNER = 24;

export type RangeSnapshotScope = {
  ownerEmail: string;
  from: string;
  to: string;
  connectionId?: string | undefined;
  limit?: number | undefined;
};

export type StoredRangeSnapshot<TPayload> = {
  payload: TPayload;
  savedAt: string;
};

export const rangeSnapshotKey = (scope: RangeSnapshotScope) =>
  JSON.stringify([
    scope.from,
    scope.to,
    scope.connectionId ?? "",
    scope.limit ?? null,
  ]);

const owner = (scope: RangeSnapshotScope) =>
  scope.ownerEmail.trim().toLowerCase();

const PROVIDER_THROTTLED_CODES = new Set([
  "google_calendar_paused",
  "google_calendar_rate_limited",
  "provider_deferred",
]);

export function isProviderThrottledError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code =
    "errorCode" in error ? error.errorCode : "code" in error ? error.code : "";
  return (
    PROVIDER_THROTTLED_CODES.has(String(code)) ||
    ("statusCode" in error && error.statusCode === 429) ||
    ("status" in error && error.status === 429)
  );
}

export async function saveRangeSnapshot(
  scope: RangeSnapshotScope,
  payload: unknown,
  now = new Date(),
): Promise<void> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const db = getDb();
  const table = schema.calendarRangeSnapshots;
  const ownerEmail = owner(scope);
  const rangeKey = rangeSnapshotKey(scope);
  const values = {
    ownerEmail,
    rangeKey,
    payloadJson: JSON.stringify(payload),
    savedAt: now.toISOString(),
  };
  await db
    .insert(table)
    .values(values)
    .onConflictDoUpdate({
      target: [table.ownerEmail, table.rangeKey],
      set: { payloadJson: values.payloadJson, savedAt: values.savedAt },
      setWhere: lt(table.savedAt, values.savedAt),
    });
  const rows = await db
    .select({ rangeKey: table.rangeKey })
    .from(table)
    .where(eq(table.ownerEmail, ownerEmail))
    .orderBy(desc(table.savedAt));
  const stale = rows
    .slice(RANGE_SNAPSHOT_KEEP_PER_OWNER)
    .map((r) => r.rangeKey);
  if (stale.length)
    await db
      .delete(table)
      .where(
        and(eq(table.ownerEmail, ownerEmail), inArray(table.rangeKey, stale)),
      );
}

export async function loadRangeSnapshot<TPayload>(
  scope: RangeSnapshotScope,
): Promise<StoredRangeSnapshot<TPayload> | null> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const table = schema.calendarRangeSnapshots;
  const rows = await getDb()
    .select({ payloadJson: table.payloadJson, savedAt: table.savedAt })
    .from(table)
    .where(
      and(
        eq(table.ownerEmail, owner(scope)),
        eq(table.rangeKey, rangeSnapshotKey(scope)),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  try {
    return {
      payload: JSON.parse(row.payloadJson) as TPayload,
      savedAt: row.savedAt,
    };
  } catch {
    return null;
  }
}

export const STORED_RANGE_MAX_AGE_MS = 180_000;
export const STALE_RANGE_MAX_AGE_MS = 24 * 60 * 60_000;

export async function loadCoveringRangeSnapshot<TPayload>(
  scope: RangeSnapshotScope,
  now = Date.now(),
  maxAgeMs = STORED_RANGE_MAX_AGE_MS,
): Promise<StoredRangeSnapshot<TPayload> | null> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const table = schema.calendarRangeSnapshots;
  const rows = await getDb()
    .select({
      rangeKey: table.rangeKey,
      payloadJson: table.payloadJson,
      savedAt: table.savedAt,
    })
    .from(table)
    .where(eq(table.ownerEmail, owner(scope)))
    .orderBy(desc(table.savedAt))
    .limit(RANGE_SNAPSHOT_KEEP_PER_OWNER);
  const wantFrom = Date.parse(scope.from);
  const wantTo = Date.parse(scope.to);
  for (const row of rows) {
    const savedAt = Date.parse(row.savedAt);
    if (!Number.isFinite(savedAt) || now - savedAt > maxAgeMs) break;
    let key: unknown;
    try {
      key = JSON.parse(row.rangeKey);
    } catch {
      continue;
    }
    if (!Array.isArray(key)) continue;
    const [from, to, connectionId, limit] = key as [
      string,
      string,
      string,
      number | null,
    ];
    if (
      Date.parse(from) > wantFrom ||
      Date.parse(to) < wantTo ||
      (connectionId ?? "") !== (scope.connectionId ?? "") ||
      (limit ?? null) !== (scope.limit ?? null)
    )
      continue;
    try {
      return {
        payload: JSON.parse(row.payloadJson) as TPayload,
        savedAt: row.savedAt,
      };
    } catch {
      continue;
    }
  }
  return null;
}
