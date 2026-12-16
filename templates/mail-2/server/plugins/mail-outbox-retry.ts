import { registerRecurringSweepHandler } from "@agent-native/core/server";

import { flushDueGmailOutbox } from "../lib/gmail-outbox.js";
import { runAsMailboxOwner } from "../lib/mail-sync-worker.js";
import { ensureMail2Database } from "../lib/mail2-database.js";

let unregisterSweepHandler: (() => void) | undefined;

/**
 * Retries queued Gmail changes (archive, mark read, labels) once their backoff
 * has elapsed, so a change does not wait for the person to touch the same
 * conversation again. Under the foreground-only Gmail pause this sweep is a
 * background caller and does nothing; the open app flushes instead.
 */
export default function registerMailOutboxRetry(): void {
  unregisterSweepHandler ??= registerRecurringSweepHandler(
    "mail2-outbox-retry",
    async ({ signal }) => {
      await ensureMail2Database();
      await flushDueGmailOutbox({
        runAs: runAsMailboxOwner,
        ...(signal !== undefined ? { signal } : {}),
      });
    },
  );
}
