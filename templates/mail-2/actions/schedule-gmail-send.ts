import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailDraft } from "../server/lib/gmail-draft-list.js";
import { scheduleGmailSend } from "../server/lib/gmail-scheduled-send.js";
import {
  mailMessageReview,
  savedDraftReview,
} from "../server/lib/mail-send-review.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { GmailSendMessageSchema } from "../shared/gmail-outbox.js";

export const ScheduleGmailSendSchema = z
  .object({
    accountEmail: z.string().email(),
    clientMutationId: z
      .string()
      .uuid()
      .describe("Stable UUID used to deduplicate this schedule request."),
    sendAt: z
      .string()
      .datetime({ offset: true })
      .describe("When to send, as an ISO 8601 timestamp in the future."),
    message: GmailSendMessageSchema.optional().describe(
      "The message to send later. It is saved as a Gmail draft until it is due.",
    ),
    draftId: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "Alternatively, the id of an existing Gmail draft (from manage-gmail-draft) to send later.",
      ),
  })
  .strict()
  .refine(
    (input) => (input.message === undefined) !== (input.draftId === undefined),
    {
      message: "Provide exactly one of message or draftId.",
      path: ["draftId"],
    },
  );

export default defineAction({
  title: "Schedule this email",
  description:
    'Schedule a Gmail message to send later ("send later"). Pass either a message or the draftId of a saved draft, plus the future sendAt time. The message stays in Gmail Drafts until it is due, then goes out; list-scheduled-gmail-sends shows what is pending and cancel-scheduled-gmail-send unschedules it. Returns the scheduled send id.',
  schema: ScheduleGmailSendSchema,
  outputSchema: z.object({
    id: z.string(),
    draftId: z.string(),
    sendAt: z.string(),
    deduplicated: z.boolean(),
  }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  needsApproval: true,
  approvalNotice: async ({ accountEmail, message, draftId }, ctx) => {
    if (message) return mailMessageReview(accountEmail, message);
    const ownerEmail = ctx.userEmail ?? getRequestUserEmail();
    if (!ownerEmail || !draftId)
      fail("Sign in to schedule Gmail messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    await ensureMail2Database();
    return savedDraftReview(
      accountEmail,
      await getGmailDraft({
        ownerEmail,
        accountEmail,
        draftId,
        includeAttachmentData: true,
      }),
    );
  },
  allowPersistentApproval: false,
  approvalProof: "review-page",
  userTurn: "approval",
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async ({ accountEmail, clientMutationId, sendAt, message, draftId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to schedule a Gmail send.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      const { scheduled, deduplicated } = await scheduleGmailSend({
        ownerEmail,
        accountEmail,
        clientMutationId,
        sendAt: Date.parse(sendAt),
        ...(message ? { message } : {}),
        ...(draftId ? { draftId } : {}),
      });
      return {
        id: scheduled.id,
        draftId: scheduled.draftId,
        sendAt: scheduled.sendAt,
        deduplicated,
      };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details ? { details: error.details } : {}),
      });
    }
  },
});
