import { registerRecurringSweepHandler } from "@agent-native/core/server";

import {
  listDueScheduledSendOwners,
  sendDueScheduledGmailSends,
} from "../lib/gmail-scheduled-send.js";
import { runAsMailboxOwner } from "../lib/mail-sync-worker.js";
import { ensureMail2Database } from "../lib/mail2-database.js";

const MAX_OWNERS_PER_SWEEP = 10;
let unregisterSweepHandler: (() => void) | undefined;

/**
 * Sends scheduled messages that came due while the app was closed. Under the
 * foreground-only Gmail pause this sweep is a background caller and is refused;
 * the rows stay queued and the open app sends them (`flush-scheduled-gmail-sends`).
 */
export default function registerMailScheduledSend(): void {
  unregisterSweepHandler ??= registerRecurringSweepHandler(
    "mail2-scheduled-send",
    async ({ signal }) => {
      await ensureMail2Database();
      const owners = await listDueScheduledSendOwners({
        limit: MAX_OWNERS_PER_SWEEP,
      });
      const failures: unknown[] = [];
      const OWNER_SWEEP_CONCURRENCY = 4;
      for (let i = 0; i < owners.length; i += OWNER_SWEEP_CONCURRENCY) {
        if (signal?.aborted) break;
        const batch = owners.slice(i, i + OWNER_SWEEP_CONCURRENCY);
        await Promise.all(
          batch.map(async (ownerEmail) => {
            try {
              await runAsMailboxOwner(ownerEmail, () =>
                sendDueScheduledGmailSends({
                  ownerEmail,
                  ...(signal !== undefined ? { signal } : {}),
                }),
              );
            } catch (error) {
              failures.push(error);
            }
          }),
        );
      }
      if (failures.length > 0)
        throw new AggregateError(failures, "Scheduled send sweep incomplete");
    },
  );
}
