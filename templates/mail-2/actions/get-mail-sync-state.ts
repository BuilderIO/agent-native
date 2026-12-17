import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  countGmailOutboxWrites,
  listFailedGmailOutboxWriteGroups,
} from "../server/lib/gmail-outbox.js";
import { getGmailSyncMetadata } from "../server/lib/gmail-sync.js";
import { mailReadBackoff } from "../server/lib/mail-read-backoff.js";
import { kickMailboxSync } from "../server/lib/mail-sync-kick.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { deriveMailSyncState } from "../shared/mail-sync-state.js";

export default defineAction({
  description:
    "Read the mailbox's sync status: syncing, catching-up (history cursor behind Gmail, with lag and pages processed), stalled (cursor behind and not advancing, with reason), ready, paused-retrying (Gmail asked to slow down; retries by itself), error (with retry) or needs-reauth, plus pending and failed write counts. Reads the database; when the mailbox has not synced for a minute it also starts the mailbox's background sync (one leased sync, never on this request), so an open Mail client is the 60 s poll.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .describe("Connected Gmail account whose sync status to read."),
    })
    .strict(),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // sync status shown on the open screen
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read the mail sync status.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    const [sync, backoff, writes, failedWriteGroups] = await Promise.all([
      getGmailSyncMetadata({ ownerEmail, accountEmail }),
      mailReadBackoff(accountEmail),
      countGmailOutboxWrites({ ownerEmail, accountEmail }),
      listFailedGmailOutboxWriteGroups({ ownerEmail, accountEmail }),
    ]);
    // The status poll every open Mail client runs each minute doubles as the
    // fallback poll: the host's recurring sweep is staggered (minutes apart).
    // Kick last: this action's reads must not queue behind the sync it starts,
    // or the poll holds the store busy and the interactive selection write
    // behind it stalls every conversation open.
    await kickMailboxSync({ ownerEmail, accountEmail, reason: "poll" });
    return deriveMailSyncState({
      accountEmail,
      sync,
      backoff,
      pendingWrites: writes.pending,
      failedWrites: writes.failed,
      failedWriteGroups,
    });
  },
});
