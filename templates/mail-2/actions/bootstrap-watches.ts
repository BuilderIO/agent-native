import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { mailSyncAccounts } from "../server/db/schema.js";
import { listMail2GmailConnections } from "../server/lib/gmail-connection.js";
import { registerMailboxSync } from "../server/lib/gmail-sync.js";
import { startGmailWatch } from "../server/lib/gmail-watch.js";

export default defineAction({
  description:
    "Agent-only operations action (no browser control by design; the six-hourly renewal job and this manual recovery path are the only callers). Start or renew a Gmail push-notification watch for every connected Google account. The app's renewal job runs this automatically every six hours; run it manually to bootstrap push immediately after setting GMAIL_WATCH_TOPIC or to recover from a lapsed watch.",
  schema: z.object({}),
  http: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false, // maintenance tooling that registers Gmail push watches
  run: async () => {
    // guard:allow-env-credential — deployment-level Pub/Sub topic config, shared by all users, not a user credential
    if (!process.env.GMAIL_WATCH_TOPIC) {
      return "Skipped: GMAIL_WATCH_TOPIC is not set. Push notifications are not configured in this environment.";
    }

    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      return "Gmail watch bootstrap requires a signed-in user.";
    }

    const connections = (await listMail2GmailConnections(ownerEmail)).filter(
      (connection) => connection.status === "connected",
    );

    if (connections.length === 0) {
      return "No connected Google accounts found.";
    }

    const results: string[] = [];
    let ok = 0;
    let failed = 0;
    const now = Date.now();
    const watchableConnections = connections.filter(
      (connection): connection is typeof connection & { accountId: string } =>
        Boolean(connection.accountId),
    );
    const BATCH_SIZE = 4;

    for (let i = 0; i < watchableConnections.length; i += BATCH_SIZE) {
      const batch = watchableConnections.slice(i, i + BATCH_SIZE);
      const settled = await Promise.all(
        batch.map(async (connection) => {
          const { accountId } = connection;
          try {
            await registerMailboxSync({
              ownerEmail,
              accountEmail: accountId,
              connectionId: connection.id,
            });
            const watch = await startGmailWatch({ ...connection, accountId });
            if (watch) {
              await getDb()
                .update(mailSyncAccounts)
                .set({ lastWatchRenewedAt: now, updatedAt: now })
                .where(eq(mailSyncAccounts.accountEmail, accountId));
              const expiresAt = new Date(
                Number(watch.expiration),
              ).toISOString();
              return {
                ok: true,
                line: `  ${connection.accountId}: ok (historyId=${watch.historyId}, expires=${expiresAt})`,
              };
            }
            return {
              ok: false,
              line: `  ${connection.accountId}: startWatch returned null`,
            };
          } catch (err: unknown) {
            const message =
              err instanceof Error ? err.message : "unknown error";
            return {
              ok: false,
              line: `  ${connection.accountId}: ${message}`,
            };
          }
        }),
      );
      for (const item of settled) {
        if (item.ok) ok += 1;
        else failed += 1;
        results.push(item.line);
      }
    }

    return [
      `Bootstrapped Gmail watches: ${ok} ok, ${failed} failed, ${connections.length} total`,
      ...results,
    ].join("\n");
  },
});
