import { createHash } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail, recordChange } from "@agent-native/core/server";
import { z } from "zod";

import {
  isSendOutcomeUnknown,
  retireAgentSentMail,
} from "../server/lib/agent-sent-reply.js";
import {
  gmailFailureCause,
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import {
  enqueueGmailOutbox,
  flushGmailOutbox,
  getGmailOutboxStatus,
  sendGmailMessageForeground,
} from "../server/lib/gmail-outbox.js";
import { storeConfirmedSentThread } from "../server/lib/gmail-sync.js";
import { readMailAutoBcc } from "../server/lib/mail-auto-bcc.js";
import { recordMailPriorityFeedback } from "../server/lib/mail-priority-feedback.js";
import { mailMessageReview } from "../server/lib/mail-send-review.js";
import { kickMailboxSync } from "../server/lib/mail-sync-kick.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { GmailSendMessageSchema } from "../shared/gmail-outbox.js";
import { applyAutoBcc } from "../shared/mail-auto-bcc.js";

export const SendGmailMessageSchema = z
  .object({
    accountEmail: z.string().email(),
    clientMutationId: z.string().uuid(),
    message: GmailSendMessageSchema,
    reminder: z
      .object({
        until: z.string().datetime({ offset: true }),
        replyRule: z.enum(["if-no-reply", "regardless"]),
      })
      .strict()
      .optional(),
    autoBccManaged: z
      .array(z.string().min(1).max(320))
      .max(200)
      .optional()
      .describe(
        "Auto Bcc addresses the composer's user removed; the browser send has already resolved Auto Bcc, so these must stay out.",
      ),
  })
  .strict();

type ReminderStatus =
  | "scheduled"
  | "cancelled"
  | "completed"
  | "queued"
  | "processing"
  | "awaiting_send"
  | "failed";

async function publishConfirmedSend(
  ownerEmail: string,
  accountEmail: string,
  ids:
    | { sentThreadId?: string | undefined; sentMessageId?: string | undefined }
    | undefined,
) {
  let receipt = null;
  if (ids?.sentThreadId && ids.sentMessageId) {
    try {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      receipt = await storeConfirmedSentThread(
        ownerEmail,
        connection,
        ids.sentThreadId,
        ids.sentMessageId,
      );
      if (receipt)
        recordChange({
          source: "mail-inbox-push",
          type: "change",
          key: accountEmail,
          owner: ownerEmail,
          accountEmail,
        });
    } catch (error) {
      console.warn(
        "[mail2-send] Sent mirror refresh failed",
        gmailFailureCause(error, "sent-receipt"),
      );
    }
  }
  await kickMailboxSync({ ownerEmail, accountEmail, reason: "send" });
  return receipt;
}

/** Schedules the follow-up for a send that completed, whichever path sent it. */
async function scheduleSendReminder(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  reminder: NonNullable<z.infer<typeof SendGmailMessageSchema>["reminder"]>;
  threadId: string | undefined;
  // False while background Gmail work is paused: the reminder is left queued
  // for the retry sweep instead of dispatching a second item.
  dispatch: boolean;
  sent:
    | {
        sentThreadId?: string | undefined;
        sentMessageId?: string | undefined;
        preSendMessageIds?: string[] | undefined;
      }
    | undefined;
}): Promise<ReminderStatus> {
  const { ownerEmail, accountEmail, clientMutationId, reminder, sent } = input;
  const bytes = createHash("sha256")
    .update(`mail-reminder:${clientMutationId}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  const reminderId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  try {
    let reminderState = (
      await getGmailOutboxStatus({
        ownerEmail,
        accountEmail,
        clientMutationIds: [reminderId],
      })
    ).items[0]?.status;
    if (reminderState === "not_found" || !reminderState) {
      const threadId = input.threadId ?? sent?.sentThreadId;
      const validThread =
        threadId &&
        (!input.threadId ||
          !sent?.sentThreadId ||
          input.threadId === sent.sentThreadId);
      const baseline =
        reminder.replyRule === "if-no-reply" &&
        sent?.sentMessageId &&
        sent.preSendMessageIds
          ? [...new Set([...sent.preSendMessageIds, sent.sentMessageId])]
          : undefined;
      if (
        !validThread ||
        Date.parse(reminder.until) <= Date.now() ||
        (reminder.replyRule === "if-no-reply" && !baseline)
      )
        return "failed";
      await enqueueGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationId: reminderId,
        operation: {
          type: "snooze",
          threadIds: [threadId],
          until: reminder.until,
          replyRule: reminder.replyRule,
          markDone: false,
          ...(baseline ? { baselineMessageIds: baseline } : {}),
        },
      });
      if (!input.dispatch) return "queued";
      await flushGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationIds: [reminderId],
      });
      reminderState = (
        await getGmailOutboxStatus({
          ownerEmail,
          accountEmail,
          clientMutationIds: [reminderId],
        })
      ).items[0]?.status;
    }
    return reminderState === "scheduled" ||
      reminderState === "cancelled" ||
      reminderState === "completed" ||
      reminderState === "queued" ||
      reminderState === "processing"
      ? reminderState
      : "failed";
  } catch {
    return "failed";
  }
}

async function withAutoBcc(
  ownerEmail: string,
  {
    accountEmail,
    message,
    autoBccManaged,
  }: Pick<
    z.infer<typeof SendGmailMessageSchema>,
    "accountEmail" | "message" | "autoBccManaged"
  >,
) {
  const autoBcc = await readMailAutoBcc(ownerEmail, accountEmail);
  return {
    ...message,
    bcc: applyAutoBcc(
      { to: message.to, cc: message.cc, bcc: message.bcc },
      autoBcc.autoBccAddresses,
      autoBcc.autoBccExclusions,
      new Set(
        (autoBccManaged ?? []).map((value) => value.trim().toLowerCase()),
      ),
    ),
  };
}

export default defineAction({
  title: "Send this email",
  description:
    'Send a Gmail message from the connected account. Use ONLY when the user explicitly confirms sending an email; for requests like "email X", "email everyone in ...", or "heads up email to ...", open a fresh unsent composer with navigate ({ compose: "new", to, subject, body? }) instead so the user reviews and sends it. Threaded replies require the Gmail thread ID and RFC 822 reply headers.',
  schema: SendGmailMessageSchema,
  userTurn: "approval",
  http: { method: "POST" },
  agentTool: false,
  mcpTool: "search",
  needsApproval: true,
  approvalNotice: async (input, ctx) => {
    const ownerEmail = ctx.userEmail ?? getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to send Gmail messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return mailMessageReview(
      input.accountEmail,
      await withAutoBcc(ownerEmail, input),
    );
  },
  allowPersistentApproval: false,
  approvalProof: "review-page",
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async (
    { accountEmail, clientMutationId, message, reminder, autoBccManaged },
    ctx,
  ) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to send Gmail messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const retireCopy = async (outcome: "sent" | "unknown") => {
      if (ctx?.caller !== "frontend" && ctx?.caller !== "http")
        await retireAgentSentMail({
          ownerEmail,
          accountEmail,
          mutationId: clientMutationId,
          outcome,
          message,
        });
    };
    try {
      await ensureMail2Database();
      const resolvedMessage = await withAutoBcc(ownerEmail, {
        accountEmail,
        message,
        autoBccManaged,
      });
      const queued = await enqueueGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationId,
        operation: { type: "send" },
      });
      if (queued.foregroundSend) {
        const sent = await sendGmailMessageForeground({
          ownerEmail,
          accountEmail,
          clientMutationId,
          message: resolvedMessage,
          captureReminderBaseline: reminder?.replyRule === "if-no-reply",
        }).catch(async (error: unknown) => {
          if (isSendOutcomeUnknown(error)) await retireCopy("unknown");
          throw error;
        });
        await retireCopy("sent");
        if (message.threadId)
          await recordMailPriorityFeedback(
            ownerEmail,
            message.threadId,
            "replied",
          );
        const sentThread = await publishConfirmedSend(
          ownerEmail,
          accountEmail,
          sent.result,
        );
        return {
          ...sent,
          ...(sentThread ? { sentThread } : {}),
          ...(reminder
            ? {
                reminderStatus: await scheduleSendReminder({
                  ownerEmail,
                  accountEmail,
                  clientMutationId,
                  reminder,
                  threadId: message.threadId,
                  sent: sent.result,
                  dispatch: true,
                }),
              }
            : {}),
        };
      }
      const flushed = await flushGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationIds: [clientMutationId],
        clientSendMutationIds: [clientMutationId],
        clientSendOperations: [
          {
            clientMutationId,
            operation: {
              type: "send",
              ...resolvedMessage,
              ...(reminder?.replyRule === "if-no-reply"
                ? { captureReminderBaseline: true }
                : {}),
            },
          },
        ],
      });
      const status = (
        await getGmailOutboxStatus({
          ownerEmail,
          accountEmail,
          clientMutationIds: [clientMutationId],
        })
      ).items.at(0);
      if (status?.status === "completed") await retireCopy("sent");
      else if (status?.status !== "failed" && status?.status !== "cancelled")
        await retireCopy("unknown");
      if (!status || status.status === "not_found") {
        fail("The Gmail send status could not be confirmed.", {
          errorCode: "gmail_outbox_unavailable",
          statusCode: 503,
        });
      }
      const sent = flushed.results.find(
        (item) => item.clientMutationId === clientMutationId,
      );
      const sentThread =
        status.status === "completed"
          ? await publishConfirmedSend(ownerEmail, accountEmail, sent)
          : null;
      if (status.status === "completed" && message.threadId)
        await recordMailPriorityFeedback(
          ownerEmail,
          message.threadId,
          "replied",
        );
      let reminderStatus: ReminderStatus | undefined;
      if (reminder && status.status === "completed")
        reminderStatus = await scheduleSendReminder({
          ownerEmail,
          accountEmail,
          clientMutationId,
          reminder,
          threadId: message.threadId,
          dispatch: true,
          sent,
        });
      else if (
        reminder &&
        (status.status === "queued" ||
          status.status === "processing" ||
          status.status === "scheduled")
      )
        reminderStatus = "awaiting_send";
      // Spell the result out instead of spreading the enqueue row: a
      // deduplicated enqueue can carry the previous attempt's `errorCode`,
      // and an accepted send must not report an error code.
      return {
        outboxId: queued.outboxId,
        clientMutationId: queued.clientMutationId,
        status: status.status,
        deduplicated: queued.deduplicated,
        queuedAt: queued.queuedAt,
        result: sent,
        ...(sentThread ? { sentThread } : {}),
        ...(reminderStatus ? { reminderStatus } : {}),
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
