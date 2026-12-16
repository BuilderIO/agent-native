import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailOutboxThreadState } from "../server/lib/gmail-outbox-thread-state.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export const GmailOutboxThreadStateInputSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .describe("Connected account that owns the queued operation."),
    clientMutationId: z
      .string()
      .uuid()
      .describe(
        "Persisted client mutation UUID whose thread labels to verify.",
      ),
  })
  .strict();

export const GmailOutboxThreadStateOutputSchema = z
  .object({
    accountEmail: z.string().email(),
    clientMutationId: z.string().uuid(),
    connectionId: z.string().min(1),
    completedArchiveCreatedAt: z.number().int().nonnegative().optional(),
    facts: z
      .array(
        z
          .object({
            threadId: z.string().min(1).max(256),
            exists: z.boolean(),
            inInbox: z.boolean().optional(),
            discarded: z.boolean().optional(),
            messageIds: z
              .array(z.string().min(1).max(256))
              .max(10000)
              .optional(),
            messageLabels: z
              .array(z.array(z.string().min(1).max(256)).max(1000))
              .max(10000)
              .optional(),
          })
          .strict(),
      )
      .max(100),
  })
  .strict();
export type GmailOutboxThreadState = z.infer<
  typeof GmailOutboxThreadStateOutputSchema
>;

const errorCodes = [
  "unauthenticated",
  "gmail_connection_required",
  "gmail_reconnect_required",
  "gmail_connection_unavailable",
  "gmail_connection_lookup_failed",
  "gmail_rate_limited",
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_response_truncated",
  "gmail_response_too_large",
  "gmail_invalid_response",
  "gmail_resource_not_found",
  "gmail_request_rejected",
  "gmail_outbox_unavailable",
] as const;
const errors = defineActionErrors(...errorCodes);

export default defineAction({
  description:
    "Verify thread state for one queued Gmail operation using metadata only.",
  schema: GmailOutboxThreadStateInputSchema,
  outputSchema: GmailOutboxThreadStateOutputSchema,
  errors,
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  audit: { recordInputs: false },
  run: async ({ accountEmail, clientMutationId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      return errors.noWrite(
        "Sign in to verify the Gmail operation.",
        "unauthenticated",
        { statusCode: 401 },
      );
    try {
      await ensureMail2Database();
      return await getGmailOutboxThreadState({
        ownerEmail,
        accountEmail,
        clientMutationId,
      });
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      const code =
        errorCodes.find((code) => code === error.errorCode) ??
        "gmail_outbox_unavailable";
      return errors.noWrite(error.message, code, {
        statusCode: error.statusCode,
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});
