import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { getDb } from "../db/index.js";
import {
  mailAutoArchiveLog,
  mailAutoArchiveRules,
  mailGmailOutbox,
  mailInboxThreads,
  mailSyncAccounts,
  mailThreadMessages,
  mailThreadMetadataCache,
} from "../db/schema.js";
import { AUTO_ARCHIVE_SCRUBBED_LOG } from "./mail-auto-archive-store.js";

const INACTIVE_ACCOUNT_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_BATCH_SIZE = 50;

type Mail2DatabaseTransaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

function normalizeOwner(value: string): string {
  return value.trim().toLowerCase();
}

async function deleteMetadataRows(
  tx: Mail2DatabaseTransaction,
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  for (const table of [
    mailThreadMessages,
    mailThreadMetadataCache,
    mailInboxThreads,
  ]) {
    await tx
      .delete(table)
      .where(
        and(
          eq(table.ownerEmail, ownerEmail),
          eq(table.accountEmail, accountEmail),
        ),
      );
  }
  await tx
    .update(mailAutoArchiveLog)
    .set(AUTO_ARCHIVE_SCRUBBED_LOG)
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.accountEmail, accountEmail),
      ),
    );
  await tx
    .update(mailAutoArchiveRules)
    .set({ exclusions: [], approvalCard: null })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.accountEmail, accountEmail),
      ),
    );
}

async function deleteAccountRows(
  tx: Mail2DatabaseTransaction,
  ownerEmail: string,
  accountEmail: string,
  connectionId: string | null,
  outboxDisposition: "delete" | "preserve",
): Promise<void> {
  const connectionFilter = connectionId
    ? eq(mailGmailOutbox.connectionId, connectionId)
    : isNull(mailGmailOutbox.connectionId);
  const syncConnectionFilter = connectionId
    ? eq(mailSyncAccounts.connectionId, connectionId)
    : isNull(mailSyncAccounts.connectionId);
  await deleteMetadataRows(tx, ownerEmail, accountEmail);
  if (outboxDisposition === "delete") {
    await tx
      .delete(mailGmailOutbox)
      .where(
        and(
          eq(mailGmailOutbox.ownerEmail, ownerEmail),
          eq(mailGmailOutbox.accountEmail, accountEmail),
          connectionFilter,
        ),
      );
  }
  await tx
    .delete(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        syncConnectionFilter,
      ),
    );
}

export async function deleteMail2ConnectionCache(input: {
  ownerEmail: string;
  connectionId: string;
}): Promise<number> {
  const ownerEmail = normalizeOwner(input.ownerEmail);
  const db = getDb();
  return db.transaction(async (tx) => {
    const accounts = await tx
      .select({ accountEmail: mailSyncAccounts.accountEmail })
      .from(mailSyncAccounts)
      .where(
        and(
          eq(mailSyncAccounts.ownerEmail, ownerEmail),
          eq(mailSyncAccounts.connectionId, input.connectionId),
        ),
      )
      .for("update");
    for (const account of accounts) {
      await deleteAccountRows(
        tx,
        ownerEmail,
        account.accountEmail,
        input.connectionId,
        "delete",
      );
    }
    await tx
      .delete(mailGmailOutbox)
      .where(
        and(
          eq(mailGmailOutbox.ownerEmail, ownerEmail),
          eq(mailGmailOutbox.connectionId, input.connectionId),
        ),
      );
    return accounts.length;
  });
}

export async function cleanupInactiveMail2Metadata(
  now = Date.now(),
): Promise<number> {
  const cutoff = now - INACTIVE_ACCOUNT_AGE_MS;
  const db = getDb();
  return db.transaction(async (tx) => {
    const staleAccounts = await tx
      .select({
        ownerEmail: mailSyncAccounts.ownerEmail,
        accountEmail: mailSyncAccounts.accountEmail,
        connectionId: mailSyncAccounts.connectionId,
      })
      .from(mailSyncAccounts)
      .where(
        and(
          lte(mailSyncAccounts.updatedAt, cutoff),
          or(
            isNull(mailSyncAccounts.claimId),
            isNull(mailSyncAccounts.claimExpiresAt),
            lte(mailSyncAccounts.claimExpiresAt, now),
          ),
        ),
      )
      .orderBy(asc(mailSyncAccounts.updatedAt))
      .limit(CLEANUP_BATCH_SIZE)
      .for("update", { skipLocked: true });

    let removed = 0;
    for (const account of staleAccounts) {
      await deleteAccountRows(
        tx,
        account.ownerEmail,
        account.accountEmail,
        account.connectionId,
        "preserve",
      );
      removed += 1;
    }
    await tx.delete(mailGmailOutbox).where(
      and(
        lte(mailGmailOutbox.updatedAt, cutoff),
        inArray(mailGmailOutbox.status, ["completed", "failed", "cancelled"]),
        notExists(
          tx
            .select({ value: sql`1` })
            .from(mailSyncAccounts)
            .where(
              and(
                eq(mailSyncAccounts.ownerEmail, mailGmailOutbox.ownerEmail),
                eq(mailSyncAccounts.accountEmail, mailGmailOutbox.accountEmail),
              ),
            ),
        ),
      ),
    );
    return removed;
  });
}
