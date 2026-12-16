import { runWithProviderInteractiveScope } from "@agent-native/core/provider-api";
import {
  getRequestRunContext,
  platformWaitUntil,
} from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailSyncAccounts } from "../db/schema.js";
import { gmailWorker } from "./gmail-call-source.js";
import {
  gmailFailureCause,
  GmailReadError,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";
import { recordInboxPushInvalidation } from "./mail-inbox-store.js";
import {
  isProviderUnavailableError,
  mailReadBackoff,
  noteMailReadFailure,
} from "./mail-read-backoff.js";
import {
  MAILBOX_POLL_INTERVAL_MS,
  runMailboxFolderSync,
  runMailboxSync,
  type MailboxSyncOutcome,
} from "./mail-sync-worker.js";

/**
 * Starts the mailbox's leased sync from a request, kept alive past the response.
 *
 * The recurring sweep cannot be the 60 s poll on its own: the host fires it on
 * a staggered schedule (Labs: once every 18 minutes per app), and Gmail push
 * may be unconfigured. Two request paths therefore ask for the same leased sync
 * the sweep runs:
 *   - `send`: a message just left through Gmail; sync now so a self-addressed
 *     message (or the Sent copy) reaches the store within seconds. The push
 *     generation is bumped first, so a sync already holding the lease drains it
 *     before letting go.
 *   - `poll`: an open Mail client polls the sync status every minute; when the
 *     mailbox has not been synced or attempted for a poll interval, sync it.
 * The lease in mail2_sync_accounts keeps one sync per mailbox however many tabs
 * ask, and the sync runs as a named background worker, never as the request.
 */
export const KICK_SYNC_BUDGET_MS = 25_000;
export const PROFILE_REFRESH_SYNC_BUDGET_MS = 6_000;
export const CATCHUP_KICK_COOLDOWN_MS = 3_000;

type RequestedMailboxSync = {
  ownerEmail: string;
  accountEmail: string;
  run?: typeof runMailboxSync;
};

async function syncRequestedMailbox(
  input: RequestedMailboxSync,
  backfill: boolean,
  budgetMs = KICK_SYNC_BUDGET_MS,
): Promise<MailboxSyncOutcome> {
  const run = input.run ?? runMailboxSync;
  if (await mailReadBackoff(input.accountEmail)) return "busy";
  return runWithProviderInteractiveScope(
    false,
    gmailWorker(backfill ? "sync-older" : "sync-pending", () =>
      run({
        ownerEmail: input.ownerEmail.trim().toLowerCase(),
        accountEmail: input.accountEmail.trim().toLowerCase(),
        deadlineAt: Date.now() + budgetMs,
        backfill,
      }),
    ),
    { action: false },
  );
}

export async function syncFolderPage(
  ownerEmail: string,
  request: {
    accountEmail: string;
    listId: string;
    pageToken?: string | undefined;
  },
) {
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    request.accountEmail,
  );
  const paused = {
    ownerEmail,
    accountEmail: connection.accountId,
    listId: request.listId,
    paused: true as const,
  };
  if (await mailReadBackoff(connection.accountId)) return paused;
  return runWithProviderInteractiveScope(
    false,
    gmailWorker("sync-folder", () =>
      runMailboxFolderSync({ ...request, ownerEmail, connection }),
    ),
    { action: false },
  ).catch(async (error: unknown) => {
    if (
      isProviderUnavailableError(error) &&
      error.errorCode !== "gmail_background_deferred"
    ) {
      await noteMailReadFailure(connection.accountId, error);
      return paused;
    }
    throw error;
  });
}

export function syncOlderMailbox(
  input: RequestedMailboxSync,
): Promise<MailboxSyncOutcome> {
  return syncRequestedMailbox(input, true);
}

export function syncPendingMailbox(
  input: RequestedMailboxSync,
): Promise<MailboxSyncOutcome> {
  return syncRequestedMailbox(input, false);
}

export async function syncMailboxIfChanged(
  input: RequestedMailboxSync & {
    readStoredHead?: () => Promise<string | null>;
    readProviderHead?: () => Promise<string>;
  },
): Promise<MailboxSyncOutcome | "fresh"> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (await mailReadBackoff(accountEmail)) return "busy";
  const stored = input.readStoredHead
    ? await input.readStoredHead()
    : ((
        await getDb()
          .select({ historyId: mailSyncAccounts.historyId })
          .from(mailSyncAccounts)
          .where(
            and(
              eq(mailSyncAccounts.ownerEmail, ownerEmail),
              eq(mailSyncAccounts.accountEmail, accountEmail),
            ),
          )
          .limit(1)
      )[0]?.historyId ?? null);
  if (!stored) return "fresh";
  const provider = await (
    input.readProviderHead
      ? input.readProviderHead()
      : runWithProviderInteractiveScope(
          false,
          gmailWorker("sync-head", async () => {
            const connection = await requireMail2GmailReadConnection(
              ownerEmail,
              accountEmail,
            );
            const profile = await requestGmailJson(
              connection,
              "/users/me/profile",
              { fields: "historyId" },
            );
            if (
              !profile ||
              typeof profile !== "object" ||
              !("historyId" in profile) ||
              typeof profile.historyId !== "string"
            )
              throw new GmailReadError(
                "Gmail returned an invalid response.",
                "gmail_invalid_response",
                502,
              );
            return profile.historyId;
          }),
          { action: false },
        )
  ).catch(async (error: unknown) => {
    if (isProviderUnavailableError(error))
      await noteMailReadFailure(accountEmail, error);
    throw error;
  });
  return provider === stored
    ? "fresh"
    : syncRequestedMailbox(input, false, PROFILE_REFRESH_SYNC_BUDGET_MS);
}

export type MailboxSyncKickReason = "send" | "poll";

export type MailboxSyncKick =
  /** A sync was started (it may still find the lease taken). */
  | "started"
  /** Synced or attempted within the poll interval; nothing to do. */
  | "fresh"
  /** Another sync holds the lease. */
  | "busy"
  /** The mailbox is not registered with the sync worker yet. */
  | "unregistered";

type SyncRow = {
  lastSyncedAt: number | null;
  updatedAt: number | null;
  claimExpiresAt: number | null;
  status: string | null;
  lastAttemptAt?: number | null;
  historyId?: string | null;
  historyPageToken?: string | null;
  pendingHistoryId?: string | null;
  pendingThreadIds?: readonly string[] | null;
};

export function pollKickDisposition(
  row: SyncRow | undefined,
  now: number,
): Exclude<MailboxSyncKick, "started"> | "due" {
  if (!row) return "unregistered";
  if (row.claimExpiresAt !== null && row.claimExpiresAt > now) return "busy";
  if (row.status === "needs_reauth") return "fresh";
  const hasPendingCatchup =
    row.historyId === null ||
    Boolean(row.historyPageToken) ||
    Boolean(row.pendingHistoryId) ||
    Boolean(row.pendingThreadIds && row.pendingThreadIds.length > 0);
  if (hasPendingCatchup && row.status !== "error") {
    return now - (row.updatedAt ?? 0) >= CATCHUP_KICK_COOLDOWN_MS
      ? "due"
      : "fresh";
  }
  const lastActivity = Math.max(
    row.lastSyncedAt ?? 0,
    row.updatedAt ?? 0,
    row.lastAttemptAt ?? 0,
  );
  return now - lastActivity >= MAILBOX_POLL_INTERVAL_MS ? "due" : "fresh";
}

async function readSyncRow(
  ownerEmail: string,
  accountEmail: string,
): Promise<SyncRow | undefined> {
  const [row] = await getDb()
    .select({
      lastSyncedAt: mailSyncAccounts.lastSyncedAt,
      updatedAt: mailSyncAccounts.updatedAt,
      claimExpiresAt: mailSyncAccounts.claimExpiresAt,
      status: mailSyncAccounts.status,
      lastAttemptAt: mailSyncAccounts.lastAttemptAt,
      historyId: mailSyncAccounts.historyId,
      historyPageToken: mailSyncAccounts.historyPageToken,
      pendingHistoryId: mailSyncAccounts.pendingHistoryId,
      pendingThreadIds: mailSyncAccounts.pendingThreadIds,
    })
    .from(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
      ),
    )
    .limit(1);
  return row;
}

/**
 * Ask for the mailbox's sync from a request. Never throws and never fails the
 * request: a refused or failed kick leaves the work to the sweep.
 */
export async function kickMailboxSync(input: {
  ownerEmail: string;
  accountEmail: string;
  reason: MailboxSyncKickReason;
  now?: number;
  /** Test seams. */
  run?: typeof runMailboxSync;
  invalidate?: typeof recordInboxPushInvalidation;
  readRow?: typeof readSyncRow;
}): Promise<MailboxSyncKick> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const now = input.now ?? Date.now();
  const run = input.run ?? runMailboxSync;
  try {
    if (input.reason === "send") {
      // Same signal a Gmail push records: a lease holder mid-sync sees the
      // generation move and runs again before it lets go.
      await (input.invalidate ?? recordInboxPushInvalidation)(
        ownerEmail,
        accountEmail,
      );
    } else {
      const disposition = pollKickDisposition(
        await (input.readRow ?? readSyncRow)(ownerEmail, accountEmail),
        now,
      );
      if (disposition !== "due") return disposition;
    }
  } catch (error) {
    console.warn(
      `[mail2-sync] ${input.reason} kick skipped (${gmailFailureCause(error, "sync-kick")})`,
    );
    return "busy";
  }
  const work = runWithProviderInteractiveScope(
    false,
    gmailWorker(`sync-${input.reason}`, () =>
      run({
        ownerEmail,
        accountEmail,
        deadlineAt: Date.now() + KICK_SYNC_BUDGET_MS,
        backfill: false,
      }),
    ),
    { action: false },
  ).catch((error: unknown): MailboxSyncOutcome => {
    console.warn(
      `[mail2-sync] ${input.reason} kick failed (${gmailFailureCause(error, "sync-kick")})`,
    );
    return "failed";
  });
  try {
    // Keeps the sync (and its database pool) alive past the response. The
    // action route only forwards `event.req.waitUntil`, which Nitro's Netlify
    // entry drops; without the Netlify context's own waitUntil the function
    // freezes at the response and the sync never finishes there.
    const waitUntil = getRequestRunContext()?.waitUntil ?? platformWaitUntil();
    waitUntil?.(work);
  } catch {
    // No host hook: the sync still runs while the instance lives.
  }
  return "started";
}
