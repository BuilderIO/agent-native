import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../db/index.js";
import { mailDraftListSnapshot, mailDraftMetadataCache } from "../db/schema.js";
import type { GmailDraftListItem } from "./gmail-draft-list.js";
import { decodeGmailSnippet } from "./inbox-text.js";

/**
 * Durable, cross-Lambda draft-metadata cache.
 *
 * A drafts page lists up to 25 draft ids and then calls one GetDraft per id to
 * read its metadata. Every refresh of the drafts split repeated those 25
 * provider reads — the per-item GetDraft fan-out the Gmail call-volume audit
 * measured after a publish (141.7/min mean, 392.4 in one five-minute slice).
 * The list-to-get ratio in that read was 24.8 GetDraft per ListDrafts, so the
 * fan-out is the page itself, not a poll loop.
 *
 * A draft's metadata is safe to reuse while its own draft id and its message id
 * are unchanged; a save replaces the message id, so a changed id is a miss and
 * is fetched once. Reusing the row removes the provider call without changing
 * what the reader sees.
 *
 * A corrupt row is a miss. A database read error is not: it rejects, because
 * treating it as "nothing cached" would turn one list into a GetDraft per id.
 */

export type DurableDraftMetadata = GmailDraftListItem;

// Rows written before version 2 hold the provider's HTML-escaped snippet and
// were never decoded, so only those are decoded on read; a version 2 row is
// already decoded and decoding it again would corrupt a literal "&amp;". They
// stay servable: dropping them would empty Drafts while Gmail is paused.
const PAYLOAD_VERSION = 2;

function parseCurrentPayload(payload: string): DurableDraftMetadata {
  const { v, ...item } = JSON.parse(payload) as DurableDraftMetadata & {
    v?: number;
  };
  if (v === PAYLOAD_VERSION || typeof item.snippet !== "string") return item;
  return { ...item, snippet: decodeGmailSnippet(item.snippet) };
}

function serializePayload(row: DurableDraftMetadata): string {
  return JSON.stringify({ ...row, v: PAYLOAD_VERSION });
}

export async function readDurableDraftMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  draftIds: readonly string[];
}): Promise<Map<string, DurableDraftMetadata>> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail || input.draftIds.length === 0) {
    return new Map();
  }
  try {
    const rows = await getDb()
      .select({
        draftId: mailDraftMetadataCache.draftId,
        messageId: mailDraftMetadataCache.messageId,
        payload: mailDraftMetadataCache.payload,
      })
      .from(mailDraftMetadataCache)
      .where(
        and(
          eq(mailDraftMetadataCache.ownerEmail, ownerEmail),
          eq(mailDraftMetadataCache.accountEmail, accountEmail),
          inArray(mailDraftMetadataCache.draftId, [...input.draftIds]),
        ),
      );
    const found = new Map<string, DurableDraftMetadata>();
    for (const row of rows) {
      try {
        const parsed = parseCurrentPayload(row.payload);
        if (parsed.draftId !== row.draftId) continue;
        if (parsed.messageId !== row.messageId) continue;
        found.set(row.draftId, parsed);
      } catch {
        // A corrupt row is a miss, never a crash.
      }
    }
    return found;
  } catch (cause) {
    console.error("[mail-draft-durable-cache] read-failed", cause);
    throw cause;
  }
}

const SnapshotSchema = z
  .array(
    z.object({
      draftId: z.string().min(1),
      messageId: z.string().min(1),
      threadId: z.string().optional(),
      from: z.string(),
      to: z.string(),
      subject: z.string(),
      snippet: z.string(),
      date: z.string().optional(),
      labelIds: z.array(z.string()).optional(),
    }),
  )
  .max(25);

type DraftScope = { ownerEmail: string; accountEmail: string };

function snapshotScope(input: DraftScope) {
  return {
    ownerEmail: input.ownerEmail.trim().toLowerCase(),
    accountEmail: input.accountEmail.trim().toLowerCase(),
  };
}

export async function readDraftListSnapshot(input: DraftScope) {
  const scope = snapshotScope(input);
  const [row] = await getDb()
    .select()
    .from(mailDraftListSnapshot)
    .where(
      and(
        eq(mailDraftListSnapshot.ownerEmail, scope.ownerEmail),
        eq(mailDraftListSnapshot.accountEmail, scope.accountEmail),
      ),
    )
    .limit(1);
  if (!row?.payload) return null;
  try {
    const parsed = SnapshotSchema.safeParse(JSON.parse(row.payload));
    return parsed.success
      ? {
          drafts: parsed.data.map(({ threadId, date, ...item }) => ({
            ...item,
            ...(threadId !== undefined ? { threadId } : {}),
            ...(date !== undefined ? { date } : {}),
          })),
          completedAt: row.completedAt,
          revision: row.revision,
        }
      : null;
  } catch {
    return null;
  }
}

export async function readDraftListRevision(
  input: DraftScope,
): Promise<number | null> {
  const scope = snapshotScope(input);
  const [row] = await getDb()
    .select({ revision: mailDraftListSnapshot.revision })
    .from(mailDraftListSnapshot)
    .where(
      and(
        eq(mailDraftListSnapshot.ownerEmail, scope.ownerEmail),
        eq(mailDraftListSnapshot.accountEmail, scope.accountEmail),
      ),
    )
    .limit(1);
  return row?.revision ?? null;
}

// Each provider refresh and local write gets a distinct database revision.
export async function advanceDraftListRevision(
  input: DraftScope,
  invalidate: boolean,
  tx?: DraftCacheTransaction,
) {
  const scope = snapshotScope(input);
  if (!scope.ownerEmail || !scope.accountEmail)
    throw new Error("Missing draft cache scope");
  const [row] = await (tx ?? getDb())
    .insert(mailDraftListSnapshot)
    .values({
      ...scope,
      revision: 1,
      payload: null,
      completedAt: null,
    })
    .onConflictDoUpdate({
      target: [
        mailDraftListSnapshot.ownerEmail,
        mailDraftListSnapshot.accountEmail,
      ],
      set: {
        revision: sql`${mailDraftListSnapshot.revision} + 1`,
        ...(invalidate ? { completedAt: null } : {}),
      },
    })
    .returning({ revision: mailDraftListSnapshot.revision });
  if (!row) throw new Error("Draft cache revision was not allocated");
  return row.revision;
}

export async function publishDraftListSnapshot(
  input: DraftScope & {
    revision: number;
    rows: readonly DurableDraftMetadata[];
  },
) {
  const scope = snapshotScope(input);
  const rows = SnapshotSchema.parse(input.rows);
  await getDb()
    .update(mailDraftListSnapshot)
    .set({
      payload: JSON.stringify(rows),
      completedAt: Date.now(),
    })
    .where(
      and(
        eq(mailDraftListSnapshot.ownerEmail, scope.ownerEmail),
        eq(mailDraftListSnapshot.accountEmail, scope.accountEmail),
        eq(mailDraftListSnapshot.revision, input.revision),
      ),
    );
}

/** Best-effort metadata for an explicitly stale fallback; it does not prove membership. */
export async function readDurableDraftList(input: {
  ownerEmail: string;
  accountEmail: string;
  limit: number;
}): Promise<DurableDraftMetadata[]> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail || input.limit <= 0) return [];
  try {
    const rows = await getDb()
      .select({
        draftId: mailDraftMetadataCache.draftId,
        messageId: mailDraftMetadataCache.messageId,
        payload: mailDraftMetadataCache.payload,
      })
      .from(mailDraftMetadataCache)
      .where(
        and(
          eq(mailDraftMetadataCache.ownerEmail, ownerEmail),
          eq(mailDraftMetadataCache.accountEmail, accountEmail),
        ),
      )
      .orderBy(desc(mailDraftMetadataCache.updatedAt))
      .limit(input.limit);
    const found: DurableDraftMetadata[] = [];
    for (const row of rows) {
      try {
        const parsed = parseCurrentPayload(row.payload);
        if (parsed.draftId !== row.draftId) continue;
        if (parsed.messageId !== row.messageId) continue;
        found.push(parsed);
      } catch {
        // A corrupt row is a miss, never a crash.
      }
    }
    return found;
  } catch {
    console.warn("[mail-draft-durable-cache] list-failed");
    return [];
  }
}

export type DraftCacheTransaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];
type FencedDraftRows = DraftScope & {
  revision: number;
  rows: readonly DurableDraftMetadata[];
};

async function withDraftRevision(
  input: FencedDraftRows,
  operation: (tx: DraftCacheTransaction, scope: DraftScope) => Promise<void>,
) {
  const scope = snapshotScope(input);
  if (!scope.ownerEmail || !scope.accountEmail)
    throw new Error("Missing draft cache scope");
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ revision: mailDraftListSnapshot.revision })
      .from(mailDraftListSnapshot)
      .where(
        and(
          eq(mailDraftListSnapshot.ownerEmail, scope.ownerEmail),
          eq(mailDraftListSnapshot.accountEmail, scope.accountEmail),
        ),
      )
      .for("update");
    if (row?.revision !== input.revision) return;
    await operation(tx, scope);
  });
}

const DRAFT_UPSERT_BATCH_SIZE = 200;

async function writeDraftRows(
  tx: DraftCacheTransaction,
  scope: DraftScope,
  rows: readonly DurableDraftMetadata[],
  /** Rows saved locally at or after this time are newer than the rows written. */
  keepLocalWritesFrom?: number,
) {
  if (rows.length === 0) return;
  const now = Date.now();
  const deduplicated = new Map<string, DurableDraftMetadata>();
  for (const row of rows) deduplicated.set(row.draftId, row);
  const values = [...deduplicated.values()].map((row) => ({
    ...scope,
    draftId: row.draftId,
    messageId: row.messageId,
    payload: serializePayload(row),
    updatedAt: now,
  }));
  const setWhere =
    keepLocalWritesFrom === undefined
      ? sql`true`
      : (or(
          isNull(mailDraftMetadataCache.localWriteAt),
          lt(mailDraftMetadataCache.localWriteAt, keepLocalWritesFrom),
        ) ?? sql`true`);
  for (let index = 0; index < values.length; index += DRAFT_UPSERT_BATCH_SIZE) {
    const batch = values.slice(index, index + DRAFT_UPSERT_BATCH_SIZE);
    await tx
      .insert(mailDraftMetadataCache)
      .values(batch)
      .onConflictDoUpdate({
        target: [
          mailDraftMetadataCache.ownerEmail,
          mailDraftMetadataCache.accountEmail,
          mailDraftMetadataCache.draftId,
        ],
        set: {
          messageId: sql`excluded.message_id`,
          payload: sql`excluded.payload`,
          updatedAt: now,
          localWriteAt: null,
        },
        setWhere,
      });
  }
}

/**
 * Caches provider-fetched rows. A row is keyed by draft id and message id, so it
 * stays correct whatever the list revision did meanwhile: autosaves and
 * concurrent lists move the revision and must not cost the next list a GetDraft
 * per id. Two local writes still win over a late row: a confirmed delete or
 * clear after the list began (`removalRevision` above `revision`) drops the
 * whole write, and a local save at or after `startedAt` keeps its own row.
 * Only the snapshot publish stays fenced on the revision.
 */
export async function writeDurableDraftMetadata(
  input: FencedDraftRows & { startedAt?: number },
): Promise<void> {
  if (input.rows.length === 0) return;
  try {
    const scope = snapshotScope(input);
    if (!scope.ownerEmail || !scope.accountEmail)
      throw new Error("Missing draft cache scope");
    await getDb().transaction(async (tx) => {
      const [row] = await tx
        .select({ removalRevision: mailDraftListSnapshot.removalRevision })
        .from(mailDraftListSnapshot)
        .where(
          and(
            eq(mailDraftListSnapshot.ownerEmail, scope.ownerEmail),
            eq(mailDraftListSnapshot.accountEmail, scope.accountEmail),
          ),
        )
        .for("update");
      if (!row || row.removalRevision > input.revision) return;
      await writeDraftRows(tx, scope, input.rows, input.startedAt ?? 0);
    });
  } catch {
    console.warn("[mail-draft-durable-cache] write-failed");
  }
}

/** Replaces metadata after a complete provider listing, fenced against local writes. */
export async function replaceDurableDraftList(
  input: FencedDraftRows,
): Promise<void> {
  try {
    await withDraftRevision(input, async (tx, scope) => {
      const filter = and(
        eq(mailDraftMetadataCache.ownerEmail, scope.ownerEmail),
        eq(mailDraftMetadataCache.accountEmail, scope.accountEmail),
      );
      await tx.delete(mailDraftMetadataCache).where(
        input.rows.length === 0
          ? filter
          : and(
              filter,
              notInArray(
                mailDraftMetadataCache.draftId,
                input.rows.map((row) => row.draftId),
              ),
            ),
      );
      await writeDraftRows(tx, scope, input.rows);
    });
  } catch {
    console.warn("[mail-draft-durable-cache] replace-failed");
  }
}

// A removal also stamps the revision it created: rows fetched by a list that
// began earlier must not bring the removed draft back.
async function discardSnapshot(
  tx: DraftCacheTransaction,
  scope: DraftScope,
  removal = false,
) {
  await tx
    .insert(mailDraftListSnapshot)
    .values({
      ...scope,
      revision: 1,
      payload: null,
      completedAt: null,
      ...(removal ? { removalRevision: 1 } : {}),
    })
    .onConflictDoUpdate({
      target: [
        mailDraftListSnapshot.ownerEmail,
        mailDraftListSnapshot.accountEmail,
      ],
      set: {
        revision: sql`${mailDraftListSnapshot.revision} + 1`,
        payload: null,
        completedAt: null,
        ...(removal
          ? { removalRevision: sql`${mailDraftListSnapshot.revision} + 1` }
          : {}),
      },
    });
}

/** Discard complete membership together with the rows used as a stale fallback. */
export async function clearDurableDraftList(input: DraftScope): Promise<void> {
  const scope = snapshotScope(input);
  if (!scope.ownerEmail || !scope.accountEmail)
    throw new Error("Missing draft cache scope");
  await getDb().transaction(async (tx) => {
    await discardSnapshot(tx, scope, true);
    await tx
      .delete(mailDraftMetadataCache)
      .where(
        and(
          eq(mailDraftMetadataCache.ownerEmail, scope.ownerEmail),
          eq(mailDraftMetadataCache.accountEmail, scope.accountEmail),
        ),
      );
  });
}

/** Record a saved draft without serving its old complete snapshot. */
export async function upsertSavedDurableDraft(
  input: DraftScope & {
    row: DurableDraftMetadata;
    tx?: DraftCacheTransaction;
  },
): Promise<void> {
  const scope = snapshotScope(input);
  if (!scope.ownerEmail || !scope.accountEmail)
    throw new Error("Missing draft cache scope");
  const now = Date.now();
  const payload = serializePayload(input.row);
  const run = async (tx: DraftCacheTransaction) => {
    await discardSnapshot(tx, scope);
    await tx
      .insert(mailDraftMetadataCache)
      .values({
        ...scope,
        draftId: input.row.draftId,
        messageId: input.row.messageId,
        payload,
        updatedAt: now,
        localWriteAt: now,
      })
      .onConflictDoUpdate({
        target: [
          mailDraftMetadataCache.ownerEmail,
          mailDraftMetadataCache.accountEmail,
          mailDraftMetadataCache.draftId,
        ],
        set: {
          messageId: input.row.messageId,
          payload,
          updatedAt: now,
          localWriteAt: now,
        },
      });
  };
  if (input.tx) {
    await run(input.tx);
    return;
  }
  await getDb().transaction(run);
}

/** Drop a confirmed deleted draft from stale fallback in the same transaction. */
export async function removeDurableDraft(
  input: DraftScope & { draftId: string; tx?: DraftCacheTransaction },
): Promise<void> {
  const scope = snapshotScope(input);
  if (!scope.ownerEmail || !scope.accountEmail)
    throw new Error("Missing draft cache scope");
  const run = async (tx: DraftCacheTransaction) => {
    await discardSnapshot(tx, scope, true);
    await tx
      .delete(mailDraftMetadataCache)
      .where(
        and(
          eq(mailDraftMetadataCache.ownerEmail, scope.ownerEmail),
          eq(mailDraftMetadataCache.accountEmail, scope.accountEmail),
          eq(mailDraftMetadataCache.draftId, input.draftId),
        ),
      );
  };
  if (input.tx) {
    await run(input.tx);
    return;
  }
  await getDb().transaction(run);
}

/** True when a row came from a local save, so the cache may miss drafts. */
export async function durableDraftListIsPartial(input: {
  ownerEmail: string;
  accountEmail: string;
}): Promise<boolean> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail) return true;
  try {
    const [row] = await getDb()
      .select({ draftId: mailDraftMetadataCache.draftId })
      .from(mailDraftMetadataCache)
      .where(
        and(
          eq(mailDraftMetadataCache.ownerEmail, ownerEmail),
          eq(mailDraftMetadataCache.accountEmail, accountEmail),
          isNotNull(mailDraftMetadataCache.localWriteAt),
        ),
      )
      .limit(1);
    return row !== undefined;
  } catch {
    console.warn("[mail-draft-durable-cache] partial-check-failed");
    return true;
  }
}
