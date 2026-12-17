import { randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { and, eq, gt, isNull, or } from "drizzle-orm";

import {
  readySilentPrepBriefSchema,
  SILENT_PREP_PENDING_MS,
  silentPrepBotSchema,
  type ReadySilentPrepBrief,
  type SilentPrepBot,
  type SilentPrepBrief,
  type SilentPrepBullets,
} from "../shared/silent-prep-bot.js";
import { ensureCalendarStudioDatabase, getDb } from "./db/index.js";
import { silentPrepBriefs } from "./db/schema.js";
import type { SilentPrepOwner } from "./silent-prep-bot.js";

type BriefKey = SilentPrepOwner & { eventId: string };
type RequestKey = BriefKey & { requestId: string };
type BriefRow = typeof silentPrepBriefs.$inferSelect;

const noPending = {
  pendingRequestId: null,
  pendingBot: null,
  pendingExpiresAt: null,
};

const briefWhere = ({ ownerEmail, orgId, eventId }: BriefKey) =>
  and(
    eq(silentPrepBriefs.ownerEmail, ownerEmail),
    eq(silentPrepBriefs.orgId, orgId),
    eq(silentPrepBriefs.eventId, eventId),
  );

function briefState(eventId: string, row?: BriefRow): SilentPrepBrief {
  const ready =
    row && row.readyBrief !== null
      ? readySilentPrepBriefSchema.parse(row.readyBrief)
      : undefined;
  if (!row?.pendingRequestId) return ready ?? { eventId, status: "idle" };
  if (row.pendingExpiresAt === null) {
    fail("The current prep request could not be read.", {
      errorCode: "silent_prep_request_unreadable",
      statusCode: 500,
    });
  }
  return {
    eventId,
    requestId: row.pendingRequestId,
    bot: silentPrepBotSchema.parse(row.pendingBot),
    status: row.pendingExpiresAt > Date.now() ? "pending" : "expired",
    ...(ready ? { previous: ready } : {}),
  };
}

async function getRow(key: BriefKey) {
  await ensureCalendarStudioDatabase();
  const [row] = await getDb()
    .select()
    .from(silentPrepBriefs)
    .where(briefWhere(key))
    .limit(1);
  return row;
}

export async function beginSilentPrepBrief(key: BriefKey, bot: SilentPrepBot) {
  await ensureCalendarStudioDatabase();
  const pending = {
    pendingRequestId: randomUUID(),
    pendingBot: bot,
    pendingExpiresAt: Date.now() + SILENT_PREP_PENDING_MS,
  };
  const [row] = await getDb()
    .insert(silentPrepBriefs)
    .values({ ...key, ...pending })
    .onConflictDoUpdate({
      target: [
        silentPrepBriefs.ownerEmail,
        silentPrepBriefs.orgId,
        silentPrepBriefs.eventId,
      ],
      set: pending,
    })
    .returning();
  if (!row) {
    fail("The prep request could not be saved.", {
      errorCode: "silent_prep_request_unavailable",
      statusCode: 500,
    });
  }
  return {
    eventId: row.eventId,
    requestId: pending.pendingRequestId,
    bot: silentPrepBotSchema.parse(row.pendingBot),
  };
}

export async function getSilentPrepBrief(
  key: BriefKey,
): Promise<SilentPrepBrief> {
  return briefState(key.eventId, await getRow(key));
}

function savedRequest(
  row: BriefRow | undefined,
  requestId: string,
  bullets: SilentPrepBullets,
) {
  if (!row || row.pendingRequestId || row.readyRequestId !== requestId)
    return null;
  const ready = readySilentPrepBriefSchema.parse(row.readyBrief);
  return ready.bullets.every((bullet, index) => bullet === bullets[index])
    ? ready
    : null;
}

export async function saveSilentPrepBrief(
  key: RequestKey,
  bullets: SilentPrepBullets,
): Promise<ReadySilentPrepBrief | null> {
  const current = await getRow(key);
  if (current?.pendingRequestId !== key.requestId) {
    return savedRequest(current, key.requestId, bullets);
  }
  const ready: ReadySilentPrepBrief = {
    eventId: key.eventId,
    requestId: key.requestId,
    status: "ready",
    bot: silentPrepBotSchema.parse(current.pendingBot),
    bullets,
  };
  const [saved] = await getDb()
    .update(silentPrepBriefs)
    .set({ ...noPending, readyRequestId: key.requestId, readyBrief: ready })
    .where(
      and(
        briefWhere(key),
        eq(silentPrepBriefs.pendingRequestId, key.requestId),
        gt(silentPrepBriefs.pendingExpiresAt, Date.now()),
      ),
    )
    .returning();
  return saved
    ? readySilentPrepBriefSchema.parse(saved.readyBrief)
    : savedRequest(await getRow(key), key.requestId, bullets);
}

export async function dismissSilentPrepBrief(
  key: RequestKey,
  pendingOnly: boolean,
): Promise<SilentPrepBrief | null> {
  await ensureCalendarStudioDatabase();
  const matchesPending = eq(silentPrepBriefs.pendingRequestId, key.requestId);
  if (pendingOnly) {
    const [updated] = await getDb()
      .update(silentPrepBriefs)
      .set(noPending)
      .where(and(briefWhere(key), matchesPending))
      .returning();
    const row = updated ?? (await getRow(key));
    return row?.pendingRequestId ? null : briefState(key.eventId, row);
  }
  const [deleted] = await getDb()
    .delete(silentPrepBriefs)
    .where(
      and(
        briefWhere(key),
        or(
          matchesPending,
          and(
            isNull(silentPrepBriefs.pendingRequestId),
            eq(silentPrepBriefs.readyRequestId, key.requestId),
          ),
        ),
      ),
    )
    .returning({ eventId: silentPrepBriefs.eventId });
  if (!deleted) {
    const row = await getRow(key);
    if (row?.pendingRequestId || row?.readyRequestId) return null;
  }
  return { eventId: key.eventId, status: "idle" };
}
