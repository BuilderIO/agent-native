import { and, eq } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailSyncAccounts } from "../db/schema.js";

/**
 * A Gmail 401/403 means the grant is revoked or insufficient. Re-asking the
 * provider on every poll turns one broken mailbox into a stream of 403s (the
 * OAuth log's 1,544 non-200s in 24h), so the failing account is marked
 * "reconnect required". `listMail2GmailConnections` reports a marked connection
 * as `needs_reauth`, so `resolveGmailInboxConnection` and the read helpers
 * short-circuit before any Gmail call. The marker clears itself once a
 * reconnect rewrites the connection (its `updatedAt` becomes newer than the
 * marker) or a sync succeeds (the account status returns to "ready").
 */

const RECONNECT_REQUIRED_CODE = "gmail_reconnect_required";

/**
 * Applies the stored marker to a connection. A connection rewritten after the
 * 403 was re-established, so it is trusted again; anything else marked is
 * reported `needs_reauth`. An unparseable `updatedAt` keeps the marker (fail
 * toward not calling a mailbox whose grant failed).
 */
export function applyGmailReconnectMarker<
  T extends { status: string; accountId: string | null; updatedAt: string },
>(connection: T, markedAt: number | undefined): T {
  if (
    connection.status !== "connected" ||
    !connection.accountId ||
    markedAt === undefined
  ) {
    return connection;
  }
  const parsed = Date.parse(connection.updatedAt);
  const updatedAt = Number.isFinite(parsed)
    ? parsed
    : Number(connection.updatedAt);
  if (Number.isFinite(updatedAt) && updatedAt > markedAt) return connection;
  return { ...connection, status: "needs_reauth" } as T;
}

/**
 * Best effort: a marker write never changes the read result, and the next real
 * 403 marks again. A missing sync-account row leaves the account unmarked
 * (status quo, never worse).
 */
export async function markGmailReconnectRequired(
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  const owner = ownerEmail.trim().toLowerCase();
  const account = accountEmail.trim().toLowerCase();
  if (!owner || !account) return;
  try {
    await getDb()
      .update(mailSyncAccounts)
      .set({
        status: "needs_reauth",
        lastErrorCode: RECONNECT_REQUIRED_CODE,
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(mailSyncAccounts.ownerEmail, owner),
          eq(mailSyncAccounts.accountEmail, account),
        ),
      );
  } catch {
    // Never fail the read that surfaced the 403.
  }
}

/** Account (lowercased) -> marker time (ms), for the owner's marked accounts. */
export async function readGmailReconnectRequired(
  ownerEmail: string,
): Promise<Map<string, number>> {
  const owner = ownerEmail.trim().toLowerCase();
  if (!owner) return new Map();
  const rows = await getDb()
    .select({
      accountEmail: mailSyncAccounts.accountEmail,
      updatedAt: mailSyncAccounts.updatedAt,
    })
    .from(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, owner),
        eq(mailSyncAccounts.status, "needs_reauth"),
      ),
    );
  return new Map(
    rows.map((row) => [row.accountEmail.trim().toLowerCase(), row.updatedAt]),
  );
}
