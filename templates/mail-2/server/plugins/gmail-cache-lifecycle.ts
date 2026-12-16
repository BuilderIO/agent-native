import { registerRecurringSweepHandler } from "@agent-native/core/server";
import { registerWorkspaceConnectionLifecycleListener } from "@agent-native/core/workspace-connections";

import {
  cleanupInactiveMail2Metadata,
  deleteMail2ConnectionCache,
} from "../lib/gmail-cache-lifecycle.js";
import { ensureMail2Database } from "../lib/mail2-database.js";

const INACTIVE_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
let lastInactiveCleanupAt = 0;
let unregisterLifecycleListener: (() => void) | undefined;
let unregisterSweepHandler: (() => void) | undefined;

export default function registerGmailCacheLifecycle(): void {
  unregisterLifecycleListener ??= registerWorkspaceConnectionLifecycleListener(
    async (event) => {
      if (event.type === "grant-revoked" && event.appId !== "mail-2") return;
      await ensureMail2Database();
      await deleteMail2ConnectionCache({
        ownerEmail: event.ownerEmail,
        connectionId: event.connectionId,
      });
    },
  );

  unregisterSweepHandler ??= registerRecurringSweepHandler(
    "mail2-inactive-cache-cleanup",
    async ({ signal }) => {
      if (
        signal?.aborted ||
        Date.now() - lastInactiveCleanupAt < INACTIVE_CLEANUP_INTERVAL_MS
      ) {
        return;
      }
      lastInactiveCleanupAt = Date.now();
      try {
        await ensureMail2Database();
        await cleanupInactiveMail2Metadata();
      } catch (error) {
        lastInactiveCleanupAt = 0;
        throw error;
      }
    },
  );
}
