import { getDbExec } from "@agent-native/core/db";
import {
  prepareTransactionalChange,
  recordChange,
} from "@agent-native/core/server";
import { eq, inArray } from "drizzle-orm";

import { recordCalendarEventWrite } from "./calendar-event-write-stamp.js";
import {
  invalidateSharedEventReads,
  stopGoogleCalendarChannel,
  watchGoogleCalendarEvents,
} from "./google-calendar.js";
import {
  calendarPushSyncEvent,
  type PushChannelProvider,
  type PushChannelRow,
  type PushChannelStore,
  type PushNotificationEffects,
} from "./google-push-channels.js";

export { currentPushAvailability } from "./google-push-availability.js";

/**
 * Production wiring for google-push-channels.ts: the SQL store, the Google calls and the
 * notification side effects. Kept apart so the channel logic is tested without a database.
 */

async function db() {
  const { ensureCalendarStudioDatabase, getDb, schema } =
    await import("./db/index.js");
  await ensureCalendarStudioDatabase();
  return { db: getDb(), table: schema.calendarPushChannels };
}

function toRow(row: Record<string, unknown>): PushChannelRow {
  const num = (value: unknown) =>
    value === null || value === undefined ? null : Number(value);
  return {
    id: String(row.id),
    ownerEmail: String(row.ownerEmail),
    calendarId: String(row.calendarId),
    connectionId: String(row.connectionId),
    tokenHash: String(row.tokenHash),
    resourceId: (row.resourceId as string | null) ?? null,
    status: row.status as PushChannelRow["status"],
    errorCode: (row.errorCode as PushChannelRow["errorCode"]) ?? null,
    expiresAt: num(row.expiresAt),
    dirtyAt: num(row.dirtyAt),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export const sqlPushChannelStore: PushChannelStore = {
  async listForOwner(ownerEmail) {
    const { db: d, table } = await db();
    const rows = await d
      .select()
      .from(table)
      .where(eq(table.ownerEmail, ownerEmail));
    return rows.map((row) => toRow(row as Record<string, unknown>));
  },
  async listForConnection(connectionId) {
    const { db: d, table } = await db();
    const rows = await d
      .select()
      .from(table)
      .where(eq(table.connectionId, connectionId));
    return rows.map((row) => toRow(row as Record<string, unknown>));
  },
  async get(id) {
    const { db: d, table } = await db();
    const [row] = await d.select().from(table).where(eq(table.id, id));
    return row ? toRow(row as Record<string, unknown>) : null;
  },
  async insert(row) {
    const { db: d, table } = await db();
    await d.insert(table).values(row);
  },
  async update(id, patch) {
    const { db: d, table } = await db();
    await d.update(table).set(patch).where(eq(table.id, id));
  },
  async remove(ids) {
    if (!ids.length) return;
    const { db: d, table } = await db();
    await d.delete(table).where(inArray(table.id, [...ids]));
  },
};

export const googlePushChannelProvider: PushChannelProvider = {
  watch: (input) => watchGoogleCalendarEvents(input),
  stop: (input) => stopGoogleCalendarChannel(input),
};

export const pushNotificationEffects: PushNotificationEffects = {
  async stampCalendar(ownerEmail, calendarId, at) {
    invalidateSharedEventReads(calendarId);
    await recordCalendarEventWrite(ownerEmail, calendarId, at);
  },
  async announce(ownerEmail, calendarId) {
    const event = calendarPushSyncEvent(ownerEmail, calendarId);
    // Persist before the webhook answers: a serverless function may freeze right after, and a
    // fire-and-forget write would be lost with it.
    try {
      const change = await prepareTransactionalChange(event);
      await change.persist(getDbExec());
      change.publish();
    } catch {
      // No durable sync events on this host (local, memory only): the in-process path still reaches
      // tabs connected to this instance, and the write stamp covers the next read anywhere.
      recordChange(event);
    }
  },
};
