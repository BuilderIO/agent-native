import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { isProviderInteractiveScope } from "@agent-native/core/provider-api";
import { recordChange, runWithRequestContext } from "@agent-native/core/server";
import { and, asc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailInboxPushInvalidations, mailSyncAccounts } from "../db/schema.js";
import { gmailWorker } from "./gmail-call-source.js";
import {
  gmailFailureCause,
  listMail2GmailConnections,
  type GmailConnection,
} from "./gmail-connection.js";
import {
  syncGmailFolderPage,
  syncGmailMailbox,
  type MailboxSyncResult,
} from "./gmail-sync.js";
import { stampInboxPriorities } from "./mail-priority-stamp.js";

/**
 * The background owner of Gmail sync: one leased sync per mailbox.
 *
 * Triggers (each one only asks; the mailbox lease in mail2_sync_accounts
 * decides who runs):
 *   - the Gmail Pub/Sub push (server/routes/api/gmail/push.post.ts) syncs the
 *     pushed mailbox right away with a short deadline;
 *   - the recurring sweep (every minute) syncs every mailbox whose last sync is
 *     older than MAILBOX_POLL_INTERVAL_MS, has an unapplied push, unfinished
 *     history or backfill, or was never synced. That is the 60 s fallback poll.
 * Request paths read mail2_inbox_threads / mail2_thread_messages and never
 * call Gmail for lists or counts.
 */

/** Fallback poll: a mailbox is due when its last sync is this old. */
export const MAILBOX_POLL_INTERVAL_MS = 60_000;
/** Mailboxes one sweep may sync. */
export const MAX_MAILBOXES_PER_SWEEP = 40;
/** Mailboxes synced at once in a sweep. */
export const MAILBOX_SYNC_CONCURRENCY = 4;
/** Deadline for the sync a push runs inline (Pub/Sub waits ~10 s). */
export const PUSH_SYNC_BUDGET_MS = 7_000;
/** Per-mailbox share of a sweep; backfill keeps going in the next sweep. */
export const SWEEP_MAILBOX_BUDGET_MS = 40_000;

export type MailboxSyncOutcome = "synced" | "busy" | "disconnected" | "failed";

export type MailboxSweepSummary = {
  due: number;
  synced: number;
  busy: number;
  disconnected: number;
  failed: number;
  changed: number;
};

export function postSyncPasses(
  ownerEmail: string,
  accountEmail: string,
): { name: string; run: () => Promise<number> }[] {
  return [
    {
      name: "priority stamp",
      run: () => stampInboxPriorities(ownerEmail, accountEmail),
    },
  ];
}

async function resolveConnection(
  ownerEmail: string,
  accountEmail: string,
): Promise<GmailConnection | null> {
  const connections = await listMail2GmailConnections(ownerEmail);
  const connection = connections.find(
    (candidate) =>
      (candidate.accountId ?? "").trim().toLowerCase() === accountEmail,
  );
  if (!connection || connection.status !== "connected") return null;
  if (!connection.accountId) return null;
  return { ...connection, accountId: connection.accountId } as GmailConnection;
}

/** Tell open clients the stored inbox changed so they re-read the store. */
function notifyStoreChanged(ownerEmail: string, accountEmail: string): void {
  recordChange({
    source: "mail-inbox-push",
    type: "change",
    key: accountEmail,
    owner: ownerEmail,
    accountEmail,
  });
}

/**
 * Sync one mailbox under its lease. Never throws: a failure is recorded on the
 * mailbox row by the sync itself and retried by the next sweep.
 */
export async function runMailboxSync(
  input: MailboxSyncInput,
): Promise<MailboxSyncOutcome> {
  if (isProviderInteractiveScope(true)) {
    throw new Error("Mailbox sync must run outside an interactive request.");
  }
  try {
    return await runAsMailboxOwner(input.ownerEmail, () =>
      syncMailboxAsOwner(input),
    );
  } catch (error) {
    console.warn(
      `[mail2-sync] mailbox sync failed (${gmailFailureCause(error, "mailbox-sync")})`,
    );
    return "failed";
  }
}

export function runMailboxFolderSync(
  input: Parameters<typeof syncGmailFolderPage>[0],
) {
  return runAsMailboxOwner(input.ownerEmail, () => syncGmailFolderPage(input));
}

async function syncMailboxAsOwner(
  input: MailboxSyncInput,
): Promise<MailboxSyncOutcome> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const sync = input.sync ?? syncGmailMailbox;
  try {
    const connection =
      input.connection ?? (await resolveConnection(ownerEmail, accountEmail));
    if (!connection) {
      await getDb()
        .update(mailSyncAccounts)
        .set({
          lastAttemptAt: Date.now(),
          stallReason: "connection_unavailable",
          updatedAt: Date.now(),
        })
        .where(
          and(
            eq(mailSyncAccounts.ownerEmail, ownerEmail),
            eq(mailSyncAccounts.accountEmail, accountEmail),
          ),
        );
      return "disconnected";
    }
    let changed = false;
    let result: MailboxSyncResult;
    try {
      // A push that lands while this sync runs bumps the generation past what the
      // sync covered; the lease holder drains it before letting go.
      do {
        result = await sync({
          ownerEmail,
          connection,
          deadlineAt: input.deadlineAt,
          backfill: input.backfill === true,
        });
        changed ||= result.changed;
        if (!result.claimed) break;
      } while (
        result.metadata.pushPending === true &&
        Date.now() < input.deadlineAt - 3_000
      );
      if (result.claimed) {
        for (const pass of postSyncPasses(ownerEmail, accountEmail)) {
          const count = await pass.run();
          changed ||= count > 0;
        }
      }
    } finally {
      if (changed) notifyStoreChanged(ownerEmail, accountEmail);
    }
    return result.claimed ? "synced" : "busy";
  } catch (error) {
    console.warn(
      `[mail2-sync] mailbox sync failed (${gmailFailureCause(error, "mailbox-sync")})`,
    );
    return "failed";
  }
}

/**
 * Mailboxes the fallback poll should sync now: never synced, stale past the
 * poll interval, an unapplied push, or unfinished history/backfill. Leased
 * mailboxes are skipped (their owner is already running).
 */
export async function listDueMailboxes(
  now: number,
  limit = MAX_MAILBOXES_PER_SWEEP,
): Promise<Array<{ ownerEmail: string; accountEmail: string }>> {
  const pushGeneration = sql<number>`coalesce((
    select sum(${mailInboxPushInvalidations.generation})
    from ${mailInboxPushInvalidations}
    where ${mailInboxPushInvalidations.ownerEmail} = ${mailSyncAccounts.ownerEmail}
      and ${mailInboxPushInvalidations.accountEmail} = ${mailSyncAccounts.accountEmail}
  ), 0)`;
  return getDb()
    .select({
      ownerEmail: mailSyncAccounts.ownerEmail,
      accountEmail: mailSyncAccounts.accountEmail,
    })
    .from(mailSyncAccounts)
    .where(
      and(
        or(
          isNull(mailSyncAccounts.claimId),
          isNull(mailSyncAccounts.claimExpiresAt),
          lte(mailSyncAccounts.claimExpiresAt, now),
        ),
        or(
          isNull(mailSyncAccounts.lastAttemptAt),
          lte(mailSyncAccounts.lastAttemptAt, now - MAILBOX_POLL_INTERVAL_MS),
        ),
        or(
          isNull(mailSyncAccounts.lastSyncedAt),
          lte(mailSyncAccounts.lastSyncedAt, now - MAILBOX_POLL_INTERVAL_MS),
          isNull(mailSyncAccounts.historyId),
          isNotNull(mailSyncAccounts.initialPageToken),
          isNotNull(mailSyncAccounts.historyPageToken),
          sql`jsonb_array_length(${mailSyncAccounts.pendingThreadIds}) > 0`,
          gt(pushGeneration, mailSyncAccounts.lastPushGeneration),
        ),
        // A mailbox that needs a reconnect waits for the user, not the poll.
        sql`${mailSyncAccounts.status} <> 'needs_reauth'`,
      ),
    )
    .orderBy(asc(sql`coalesce(${mailSyncAccounts.lastSyncedAt}, 0)`))
    .limit(Math.max(1, limit));
}

/** The 60 s fallback poll, run by the recurring sweep. Never throws. */
export async function runMailboxSyncSweep(
  options: {
    deadlineAt?: number;
    signal?: AbortSignal;
    now?: number;
    limit?: number;
    sync?: typeof syncGmailMailbox;
  } = {},
): Promise<MailboxSweepSummary> {
  const now = options.now ?? Date.now();
  const deadlineAt = options.deadlineAt ?? now + 80_000;
  const summary: MailboxSweepSummary = {
    due: 0,
    synced: 0,
    busy: 0,
    disconnected: 0,
    failed: 0,
    changed: 0,
  };
  let due: Array<{ ownerEmail: string; accountEmail: string }>;
  try {
    due = await listDueMailboxes(now, options.limit);
  } catch (error) {
    console.warn(
      `[mail2-sync] due-mailbox read failed (${gmailFailureCause(error, "sync-sweep")})`,
    );
    return summary;
  }
  summary.due = due.length;
  let next = 0;
  const worker = async () => {
    while (next < due.length) {
      if (options.signal?.aborted || Date.now() >= deadlineAt - 3_000) return;
      const row = due[next++]!;
      const outcome = await gmailWorker(
        "sync-sweep",
        runMailboxSync,
      )({
        ...row,
        deadlineAt: Math.min(deadlineAt, Date.now() + SWEEP_MAILBOX_BUDGET_MS),
        ...(options.sync ? { sync: options.sync } : {}),
      });
      summary[outcome] += 1;
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(MAILBOX_SYNC_CONCURRENCY, due.length) },
      worker,
    ),
  );
  return summary;
}

/**
 * The push trigger: sync every owner of the pushed account now, with a short
 * deadline. History first; the backfill continues in the sweep.
 */
export async function runPushedMailboxSyncs(
  accountEmail: string,
  options: { sync?: typeof syncGmailMailbox } = {},
): Promise<MailboxSyncOutcome[]> {
  const account = accountEmail.trim().toLowerCase();
  const rows = await getDb()
    .select({ ownerEmail: mailSyncAccounts.ownerEmail })
    .from(mailSyncAccounts)
    .where(eq(mailSyncAccounts.accountEmail, account));
  const deadlineAt = Date.now() + PUSH_SYNC_BUDGET_MS;
  return Promise.all(
    rows.map((row) =>
      gmailWorker(
        "sync-push",
        runMailboxSync,
      )({
        ownerEmail: row.ownerEmail,
        accountEmail: account,
        deadlineAt,
        backfill: false,
        ...(options.sync ? { sync: options.sync } : {}),
      }),
    ),
  );
}

export type MailboxSyncInput = {
  ownerEmail: string;
  accountEmail: string;
  deadlineAt: number;
  backfill?: boolean;
  connection?: GmailConnection;
  sync?: typeof syncGmailMailbox;
};

export async function runAsMailboxOwner<T>(
  ownerEmail: string,
  work: () => Promise<T>,
): Promise<T> {
  const owner = ownerEmail.trim().toLowerCase();
  const orgId = await resolveOrgIdForEmail(owner);
  return runWithRequestContext(
    {
      userEmail: owner,
      ...(orgId ? { orgId } : {}),
      run: { isBackgroundWorker: true },
    },
    work,
  );
}
