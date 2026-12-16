import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { requireMail2GmailReadConnection } from "../server/lib/gmail-connection.js";
import { readImportanceThreads } from "../server/lib/mail-importance-store.js";
import {
  MAIL_IMPORTANCE_BATCH_SIZE,
  mailImportanceInputSchema,
  mailImportanceOutputSchema,
  type MailImportanceOutput,
} from "../shared/mail-importance.js";
import { priorityStatus, summarizePriority } from "../shared/mail-priority.js";

export default defineAction({
  description:
    "Read the same saved Inbox priority scores and sorting reasons that Mail uses. Reports threads still awaiting a sorting decision.",
  schema: mailImportanceInputSchema,
  outputSchema: mailImportanceOutputSchema,
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ accountEmail, threadIds }): Promise<MailImportanceOutput> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to sort Mail by importance.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    await requireMail2GmailReadConnection(ownerEmail, accountEmail);
    const ids = [...new Set(threadIds)];
    const rows = (
      await readImportanceThreads(ownerEmail, accountEmail, ids)
    ).filter(({ labelIds }) => {
      const labels = labelIds.map((label) => label.toUpperCase());
      return (
        labels.includes("INBOX") &&
        !labels.includes("TRASH") &&
        !labels.includes("SPAM")
      );
    });
    const byId = new Map(rows.map((row) => [row.threadId, row]));
    const scores: MailImportanceOutput["scores"] = [];
    const failures: MailImportanceOutput["failures"] = [];
    for (const emailId of ids) {
      const row = byId.get(emailId);
      if (!row) {
        failures.push({ emailId, reason: "thread_unavailable" });
      } else if (
        row.priorityScore === null ||
        row.priority === null ||
        row.priorityReason === null ||
        priorityStatus(row.priorityReason) !== "ok"
      ) {
        failures.push({
          emailId,
          reason:
            row.priorityReason === "failed" ||
            row.priorityReason === "not_configured"
              ? row.priorityReason
              : "sorting_pending",
        });
      } else {
        scores.push({
          emailId,
          accountEmail,
          score: row.priorityScore / 100,
          priority: row.priority,
          priorityReason: row.priorityReason,
          important: row.isImportant,
        });
      }
    }
    return {
      accountEmail,
      status: summarizePriority(
        rows.map((row) => priorityStatus(row.priorityReason)),
      ),
      scores,
      failures,
      eligibleCount: rows.length,
      evaluatedCount: scores.length,
      failedCount: failures.length,
      limit: MAIL_IMPORTANCE_BATCH_SIZE,
      model: null,
    };
  },
});
