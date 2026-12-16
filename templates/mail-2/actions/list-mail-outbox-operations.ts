import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  type GmailConnection,
} from "../server/lib/gmail-connection.js";
import { requireMail2GmailReadConnection } from "../server/lib/gmail-connection.js";
import { listGmailOutboxOperations } from "../server/lib/gmail-outbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

/**
 * The account's pending Gmail operations, oldest first.
 *
 * A conversation whose writes never run is otherwise undiagnosable: the browser only flushes the
 * mutation ids it still holds, so an operation nothing tracks can sit queued and hold the ordered
 * claim for later writes on the same conversation. This lists those rows so the one being waited on
 * can be named. Metadata only - operation kind, thread ids, status, attempt count, times and the
 * error code - never payload content.
 */
export default defineAction({
  description:
    "List this mailbox's pending or processing Gmail operations (kind, thread ids, status, attempt count, created and next attempt times, last error code), oldest first. Reads queue metadata only, never message content, and does not change anything. Agent-only: it has no in-app control by design - it exists so an operator or the assistant can name the operation that is holding a stalled conversation's queue.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .trim()
        .email()
        .describe("Connected Gmail account whose queued operations to list."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe("Maximum number of operations to return, oldest first."),
      includeFailed: z
        .boolean()
        .optional()
        .describe(
          "Also include failed operations, which no longer hold the queue.",
        ),
    })
    .strict(),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async ({ accountEmail, limit, includeFailed }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to list queued Gmail operations.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      // The connection check keeps this scoped to a mailbox this member may read.
      const connection: GmailConnection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const operations = await listGmailOutboxOperations({
        ownerEmail,
        accountEmail,
        ...(limit !== undefined ? { limit } : {}),
        // "retrying" is a flush-result label, never a persisted status, so
        // including it here would silently match nothing.
        ...(includeFailed
          ? { statuses: ["queued", "processing", "failed"] }
          : {}),
      });
      return {
        accountEmail,
        connectionId: connection.id,
        operations,
        counts: {
          queued: operations.filter((item) => item.status === "queued").length,
          processing: operations.filter((item) => item.status === "processing")
            .length,
        },
      };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});
