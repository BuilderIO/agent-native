import { getRequestRunContext } from "@agent-native/core/server";

import { gmailWorker } from "./gmail-call-source.js";
import { GmailReadError, type GmailConnection } from "./gmail-connection.js";
import { registerMailboxSync, syncGmailInbox } from "./gmail-sync.js";

/**
 * Hands a mailbox the store has not synced yet to the background owner. The
 * registration is durable (the sync worker's sweep picks it up within a
 * minute); the first sync also starts now, outside the request's Gmail scope,
 * kept alive past the response where the host supports it. The sync's lease
 * makes repeated polls join one run instead of starting more.
 */
export function startInitialMailboxSync(
  ownerEmail: string,
  connection: GmailConnection,
): void {
  const run = gmailWorker("initial-sync", async () => {
    await registerMailboxSync({
      ownerEmail,
      accountEmail: connection.accountId,
      connectionId: connection.id,
    });
    await syncGmailInbox({
      ownerEmail,
      connection,
      continueInitialPage: false,
    });
  })().catch((error: unknown) => {
    console.warn("[mail-2] initial mailbox sync did not complete", {
      error:
        error instanceof GmailReadError
          ? error.errorCode
          : error instanceof Error
            ? error.name
            : "unknown",
    });
  });
  getRequestRunContext()?.waitUntil?.(run);
}
