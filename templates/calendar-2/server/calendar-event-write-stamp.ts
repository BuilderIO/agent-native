import { eq } from "drizzle-orm";

import { clearInventorySnapshots } from "./list-events-inventory-cache.js";

/**
 * Event reads are cached per server instance, and a write clears only the
 * instance that made it. Each calendar's last event write time lives in SQL so
 * every instance can tell that a cached read predates a write; without it a
 * reload served by another instance painted a deleted event again.
 */
export type OwnerEventWriteStamps =
  | { kind: "read"; byCalendar: ReadonlyMap<string, number> }
  | { kind: "unreadable"; error: unknown };

export type OwnerEventWriteStampBackend = {
  read: (ownerEmail: string) => Promise<ReadonlyMap<string, number>>;
  write: (ownerEmail: string, calendarId: string, at: number) => Promise<void>;
};

let backendOverride: OwnerEventWriteStampBackend | undefined;

export function setOwnerEventWriteStampBackendForTests(
  backend: OwnerEventWriteStampBackend | undefined,
) {
  backendOverride = backend;
}

async function sqlBackend(): Promise<OwnerEventWriteStampBackend> {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  const table = schema.calendarEventWriteStamps;
  return {
    async read(ownerEmail) {
      const rows = await getDb()
        .select({ calendarId: table.calendarId, writtenAt: table.writtenAt })
        .from(table)
        .where(eq(table.ownerEmail, ownerEmail));
      return new Map(
        rows.map((row) => [row.calendarId, Number(row.writtenAt)]),
      );
    },
    async write(ownerEmail, calendarId, at) {
      await getDb()
        .insert(table)
        .values({ ownerEmail, calendarId, writtenAt: at })
        .onConflictDoUpdate({
          target: [table.ownerEmail, table.calendarId],
          set: { writtenAt: at },
        });
    },
  };
}

const backend = () => backendOverride ?? sqlBackend();
const normalize = (ownerEmail: string) => ownerEmail.trim().toLowerCase();

export async function readOwnerEventWriteStamps(
  ownerEmail: string,
): Promise<OwnerEventWriteStamps> {
  try {
    const byCalendar = await (await backend()).read(normalize(ownerEmail));
    for (const at of byCalendar.values())
      if (!Number.isFinite(at))
        return { kind: "unreadable", error: new Error("non-numeric stamp") };
    return { kind: "read", byCalendar };
  } catch (error) {
    return { kind: "unreadable", error };
  }
}

export async function recordCalendarEventWrite(
  ownerEmail: string,
  calendarId: string,
  at = Date.now(),
): Promise<void> {
  // A prepared inventory window is keyed by the cursor's snapshot id, so a
  // continuation page served after this write would still hold the pre-write
  // events. Every event write drops the in-memory windows before the stamp, so
  // the next page of any cursor re-reads the calendars it lists.
  clearInventorySnapshots();
  await (await backend()).write(normalize(ownerEmail), calendarId, at);
}
