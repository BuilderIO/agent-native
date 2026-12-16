import { randomUUID } from "node:crypto";

import {
  recordChange,
  registerRecurringSweepHandler,
} from "@agent-native/core/server";
import { and, asc, eq, isNull, lte, or } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailSyncAccounts } from "../db/schema.js";
import {
  gmailFailureCause,
  listMail2GmailConnections,
} from "../lib/gmail-connection.js";
import {
  watchRenewalClaimDisposition,
  type WatchRenewalOutcome,
} from "../lib/gmail-watch-renewal.js";
import { startGmailWatch } from "../lib/gmail-watch.js";
import { classifyPendingAiSplits } from "../lib/mail-ai-split.js";
import {
  runAsMailboxOwner,
  runMailboxSyncSweep,
} from "../lib/mail-sync-worker.js";
import { ensureMail2Database } from "../lib/mail2-database.js";
import { purgeExpiredModRecords } from "../lib/mods/store.js";

/**
 * Gmail push watches last seven days. Renew every six hours so a single failed
 * renewal never lapses the watch, and so an account that was offline recovers
 * on the next sweep.
 */
const WATCH_RENEW_INTERVAL_MS = 6 * 60 * 60_000;
/** A claim older than this is considered abandoned and may be retaken. */
const WATCH_RENEW_CLAIM_MS = 10 * 60_000;
const MAX_ACCOUNTS_PER_SWEEP = 10;

type WatchRenewalClaim = { accountRowId: string; claimId: string };

let unregisterSweepHandler: (() => void) | undefined;
let unregisterModPurgeHandler: (() => void) | undefined;
let unregisterMailboxSyncHandler: (() => void) | undefined;
let unregisterAiSplitHandler: (() => void) | undefined;
let aiSplitSweepOffset = 0;

async function claimWatchRenewal(
  ownerEmail: string,
  accountEmail: string,
): Promise<WatchRenewalClaim | null> {
  const now = Date.now();
  const claimId = randomUUID();
  const rows = await getDb()
    .update(mailSyncAccounts)
    .set({
      watchRenewClaimId: claimId,
      watchRenewClaimedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        or(
          isNull(mailSyncAccounts.lastWatchRenewedAt),
          lte(
            mailSyncAccounts.lastWatchRenewedAt,
            now - WATCH_RENEW_INTERVAL_MS,
          ),
        ),
        or(
          isNull(mailSyncAccounts.watchRenewClaimId),
          isNull(mailSyncAccounts.watchRenewClaimedAt),
          lte(mailSyncAccounts.watchRenewClaimedAt, now - WATCH_RENEW_CLAIM_MS),
        ),
      ),
    )
    .returning({ id: mailSyncAccounts.ownerEmail });
  return rows.length > 0 ? { accountRowId: ownerEmail, claimId } : null;
}

async function completeWatchRenewal(
  ownerEmail: string,
  accountEmail: string,
  claim: WatchRenewalClaim,
): Promise<void> {
  const renewedAt = Date.now();
  await getDb()
    .update(mailSyncAccounts)
    .set({
      lastWatchRenewedAt: renewedAt,
      watchRenewClaimId: null,
      watchRenewClaimedAt: null,
      updatedAt: renewedAt,
    })
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        eq(mailSyncAccounts.watchRenewClaimId, claim.claimId),
      ),
    );
}

async function releaseWatchClaim(
  ownerEmail: string,
  accountEmail: string,
  claim: WatchRenewalClaim,
): Promise<void> {
  await getDb()
    .update(mailSyncAccounts)
    .set({ watchRenewClaimId: null, watchRenewClaimedAt: null })
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        eq(mailSyncAccounts.watchRenewClaimId, claim.claimId),
      ),
    );
}

export default function registerMailJobs(): void {
  unregisterModPurgeHandler ??= registerRecurringSweepHandler(
    "mail2-mod-record-purge",
    async () => {
      await ensureMail2Database();
      await purgeExpiredModRecords();
    },
  );

  unregisterSweepHandler ??= registerRecurringSweepHandler(
    "mail2-gmail-watch-renewal",
    async ({ signal }) => {
      // guard:allow-env-credential — deployment-level Pub/Sub topic config, shared by all users, not a user credential
      if (!process.env.GMAIL_WATCH_TOPIC) return;

      const now = Date.now();
      const due = await getDb()
        .select({
          ownerEmail: mailSyncAccounts.ownerEmail,
          accountEmail: mailSyncAccounts.accountEmail,
        })
        .from(mailSyncAccounts)
        .where(
          or(
            isNull(mailSyncAccounts.lastWatchRenewedAt),
            lte(
              mailSyncAccounts.lastWatchRenewedAt,
              now - WATCH_RENEW_INTERVAL_MS,
            ),
          ),
        )
        .limit(MAX_ACCOUNTS_PER_SWEEP);

      for (const row of due) {
        if (signal?.aborted) break;
        const claim = await claimWatchRenewal(row.ownerEmail, row.accountEmail);
        if (!claim) continue;
        let outcome: WatchRenewalOutcome = "failed";
        try {
          const watch = await runAsMailboxOwner(row.ownerEmail, async () => {
            const connections = await listMail2GmailConnections(row.ownerEmail);
            const connection = connections.find(
              (candidate) => candidate.accountId === row.accountEmail,
            );
            if (!connection || connection.status !== "connected") return null;
            const accountId = connection.accountId;
            if (!accountId) return null;
            return startGmailWatch({ ...connection, accountId });
          });
          if (watch) {
            await completeWatchRenewal(row.ownerEmail, row.accountEmail, claim);
            outcome = "completed";
          } else {
            outcome = "skipped";
          }
        } catch (error) {
          // A failed attempt keeps its claim: releasing it here made every sweep
          // re-claim and re-time-out while the database was down (see the helper).
          outcome = "failed";
          // The account address and the error message never reach the log: the
          // sanitized cause class is what tells a store read failure apart from
          // a Gmail or watch failure.
          console.warn(
            `[mail2-gmail-watch] renewal failed (${gmailFailureCause(error, "watch-renewal")})`,
          );
        } finally {
          if (watchRenewalClaimDisposition(outcome) === "release")
            await releaseWatchClaim(row.ownerEmail, row.accountEmail, claim);
        }
      }
    },
  );

  unregisterAiSplitHandler ??= registerRecurringSweepHandler(
    "mail2-split-classification",
    async ({ signal, deadlineAt }) => {
      await ensureMail2Database();
      // guard:allow-unbounded-read - one row per connected mailbox, and the sweep visits every account.
      const accounts = await getDb()
        .select({
          ownerEmail: mailSyncAccounts.ownerEmail,
          accountEmail: mailSyncAccounts.accountEmail,
        })
        .from(mailSyncAccounts)
        .orderBy(
          asc(mailSyncAccounts.ownerEmail),
          asc(mailSyncAccounts.accountEmail),
        );
      if (!accounts.length) return;
      const ordered = [
        ...accounts.slice(aiSplitSweepOffset % accounts.length),
        ...accounts.slice(0, aiSplitSweepOffset % accounts.length),
      ];
      let pending = ordered;
      for (let pass = 0; pass < 10 && pending.length; pass++) {
        const next: typeof accounts = [];
        for (const account of pending) {
          if (signal?.aborted || Date.now() >= deadlineAt - 25_000) return;
          if (pass === 0)
            aiSplitSweepOffset = (aiSplitSweepOffset + 1) % accounts.length;
          try {
            const count = await runAsMailboxOwner(account.ownerEmail, () =>
              classifyPendingAiSplits({
                ...account,
                ...(signal ? { signal } : {}),
              }),
            );
            if (count) {
              next.push(account);
              recordChange({
                source: "mail-inbox-push",
                type: "change",
                key: account.accountEmail,
                owner: account.ownerEmail,
                accountEmail: account.accountEmail,
              });
            }
          } catch {
            console.warn("[mail2-split-classification] sweep failed");
          }
        }
        pending = next;
      }
    },
  );

  // The one Gmail sync owner per mailbox: the 60 s fallback poll. Each due
  // mailbox (stale, pushed, mid-history or mid-backfill, never synced) runs
  // one leased sync: history.list from the stored historyId, then the inbox
  // backfill. Pushes run the same sync inline (api/gmail/push).
  unregisterMailboxSyncHandler ??= registerRecurringSweepHandler(
    "mail2-mailbox-sync",
    async ({ signal, deadlineAt }) => {
      await runMailboxSyncSweep({
        deadlineAt,
        ...(signal ? { signal } : {}),
      });
    },
  );
}
