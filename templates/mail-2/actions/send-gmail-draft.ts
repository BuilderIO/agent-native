import { createHash } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  isSendOutcomeUnknown,
  retireAgentSentMail,
} from "../server/lib/agent-sent-reply.js";
import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailDraft } from "../server/lib/gmail-draft-list.js";
import { deleteGmailDraft } from "../server/lib/gmail-drafts.js";
import { sendGmailMessageForeground } from "../server/lib/gmail-outbox.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { showDraftInCompose } from "../server/lib/mail-draft-navigation.js";
import {
  isMailChat,
  reopenDraftReview,
  stageMailChange,
} from "../server/lib/mail-pending-change.js";
import { savedDraftReview } from "../server/lib/mail-send-review.js";
import { kickMailboxSync } from "../server/lib/mail-sync-kick.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export const SendGmailDraftSchema = z
  .object({
    draftId: z
      .string()
      .min(1)
      .max(256)
      .describe(
        "Gmail draft id, as returned by manage-gmail-draft or view-screen's composer.",
      ),
    messageId: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "The draft's messageId, as returned by manage-gmail-draft or view-screen's composer. Always pass it: the approval covers that exact version, and a draft edited since is refused. Without it the call fails and names the current one.",
      ),
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Connected Gmail account that owns the draft. Omit it to use the account last used in Mail (else the first connected account); use the accountEmail manage-gmail-draft returned when you have it.",
      ),
  })
  .strict();

// One draft revision always maps to one send id, so a retry of an approved
// call can never send the same draft twice.
function sendMutationId(
  ownerEmail: string,
  accountEmail: string,
  draftId: string,
  messageId: string,
): string {
  const bytes = createHash("sha256")
    .update(
      `send-gmail-draft:${ownerEmail}:${accountEmail}:${draftId}:${messageId}`,
    )
    .digest()
    .subarray(0, 16);
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x40, 6);
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type SendGmailDraftInput = z.infer<typeof SendGmailDraftSchema>;

async function readDraftToSend(
  { draftId, messageId, accountEmail: requestedAccount }: SendGmailDraftInput,
  ownerEmail: string,
  versionRequired: boolean,
  approvalId?: string,
) {
  const defaulted = requestedAccount
    ? undefined
    : await resolveDefaultMailAccount(ownerEmail);
  const chosenAccount = requestedAccount ?? defaulted?.accountEmail;
  if (!chosenAccount) {
    fail("Connect a Gmail account before sending a draft.", {
      errorCode: "gmail_not_connected",
      statusCode: 409,
    });
  }
  const accountEmail = chosenAccount.trim().toLowerCase();
  await ensureMail2Database();
  const draft = await getGmailDraft({
    ownerEmail,
    accountEmail,
    draftId,
    includeAttachmentData: true,
  }).catch(async (error: unknown) => {
    if (approvalId) await reopenDraftReview(approvalId, accountEmail, draftId);
    if (
      error instanceof GmailReadError &&
      error.errorCode === "gmail_resource_not_found"
    ) {
      fail(
        `Draft ${draftId} could not be found. This attempt did not send a message. A prior attempt may already have delivered it. Check Sent and Drafts before resending.`,
        { errorCode: error.errorCode, statusCode: error.statusCode },
      );
    }
    throw error;
  });
  if (versionRequired && !messageId) {
    fail(
      `Nothing was sent. Check that this draft says what the user asked for, then call again with messageId "${draft.messageId}".`,
      { errorCode: "gmail_draft_version_required", statusCode: 422 },
    );
  }
  if (messageId && draft.messageId !== messageId) {
    fail(
      "This draft changed after it was reviewed. Nothing was sent. Read it again and ask the user to review the new version.",
      { errorCode: "gmail_draft_changed", statusCode: 409 },
    );
  }
  if (draft.to.length + draft.cc.length + draft.bcc.length === 0) {
    fail("This draft has no recipients. Add one before sending.", {
      errorCode: "gmail_draft_no_recipients",
      statusCode: 422,
    });
  }
  if (
    draft.hasAttachments &&
    (!draft.preservationSupported || !draft.attachments)
  ) {
    fail(
      "This draft's attachments cannot be sent from here. Send it from the Mail window.",
      { errorCode: "gmail_draft_attachments_unsupported", statusCode: 422 },
    );
  }
  return { draft, accountEmail, defaulted };
}

function failGmailRead(error: unknown): never {
  if (!(error instanceof GmailReadError)) throw error;
  fail(error.message, {
    errorCode: error.errorCode,
    statusCode: error.statusCode,
    ...(error.details ? { details: error.details } : {}),
  });
}

async function reviewSavedGmailDraft(
  input: SendGmailDraftInput,
  ownerEmail: string | undefined,
): Promise<string> {
  if (!ownerEmail) {
    fail("Sign in to send Gmail drafts.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  const { draft, accountEmail } = await readDraftToSend(
    input,
    ownerEmail,
    true,
  ).catch(failGmailRead);
  return savedDraftReview(accountEmail, draft);
}

export default defineAction({
  title: "Send this email",
  description:
    "Stage a saved Gmail draft in the Mail composer for the user to review and send. Use the draft id and messageId returned by manage-gmail-draft or view-screen. Reply with the result's message alone when it asks for confirmation. Never send an existing draft the user did not ask to send.",
  schema: SendGmailDraftSchema,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: true,
  needsApproval: (_input, ctx) => !isMailChat(ctx),
  approvalNotice: (input, ctx) =>
    reviewSavedGmailDraft(input, ctx.userEmail ?? getRequestUserEmail()),
  approvalProof: "review-page",
  userTurn: "approval",
  allowPersistentApproval: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async (input, ctx) => {
    if (isMailChat(ctx)) {
      const ownerEmail = getRequestUserEmail();
      if (!ownerEmail)
        fail("Sign in to review Gmail drafts.", {
          errorCode: "unauthenticated",
          statusCode: 401,
        });
      const { draft, accountEmail } = await readDraftToSend(
        input,
        ownerEmail,
        true,
      ).catch(failGmailRead);
      const shown = await showDraftInCompose({
        accountEmail,
        draftId: draft.draftId,
        messageId: draft.messageId,
        threadId: draft.threading?.threadId,
      });
      if (!shown.shown)
        fail("I could not open the draft in Mail.", {
          errorCode: "mail_review_tab_required",
          statusCode: 409,
        });
      await stageMailChange(ctx?.threadId, {
        kind: "send",
        accountEmail,
        draftId: draft.draftId,
        messageId: draft.messageId,
      });
      return {
        status: "awaiting_approval" as const,
        message: "I opened the draft in Mail, so say yes or click Send.",
      };
    }
    return sendSavedGmailDraft(
      input,
      ctx?.caller === "mcp" || ctx?.caller === "tool" || ctx?.caller === "a2a",
      ctx?.caller !== "frontend" && ctx?.caller !== "http",
    );
  },
});

export async function sendSavedGmailDraft(
  input: SendGmailDraftInput,
  versionRequired: boolean,
  sentByAgent: boolean,
  approvedMutationId?: string,
) {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) {
    fail("Sign in to send Gmail drafts.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  try {
    const { draft, accountEmail, defaulted } = await readDraftToSend(
      input,
      ownerEmail,
      versionRequired,
      approvedMutationId,
    );
    const mutationId =
      approvedMutationId ??
      sendMutationId(ownerEmail, accountEmail, draft.draftId, draft.messageId);
    const retireCopy = async (outcome: "sent" | "unknown") => {
      if (!sentByAgent) return;
      await retireAgentSentMail({
        ownerEmail,
        accountEmail,
        mutationId,
        outcome,
        draftId: draft.draftId,
        message: {
          to: draft.to,
          cc: draft.cc,
          bcc: draft.bcc,
          subject: draft.subject,
          bodyText: draft.bodyText,
          attachments: draft.attachments,
          threadId: draft.threading?.threadId,
        },
      });
    };
    let sent: Awaited<ReturnType<typeof sendGmailMessageForeground>>;
    try {
      sent = await sendGmailMessageForeground({
        ownerEmail,
        accountEmail,
        clientMutationId: mutationId,
        message: {
          to: draft.to,
          cc: draft.cc,
          bcc: draft.bcc,
          subject: draft.subject,
          bodyText: draft.bodyText,
          ...(draft.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
          ...(draft.attachments ? { attachments: draft.attachments } : {}),
          expectedDraft: { id: draft.draftId, messageId: draft.messageId },
          ...(draft.threading
            ? {
                threadId: draft.threading.threadId,
                inReplyToRfc822Id: draft.threading.inReplyToRfc822Id,
                references: draft.threading.references,
              }
            : {}),
        },
      });
    } catch (error) {
      if (isSendOutcomeUnknown(error)) await retireCopy("unknown");
      if (
        (error as { errorCode?: unknown } | null)?.errorCode !==
        "gmail_send_in_progress"
      )
        throw error;
      return {
        status: "queued" as const,
        accountEmail,
        ...(defaulted ? { accountSource: defaulted.source } : {}),
        draftId: draft.draftId,
        draftRemoved: false,
      };
    }
    await retireCopy("sent");
    let draftRemoved = true;
    try {
      await deleteGmailDraft({
        ownerEmail,
        accountEmail,
        draftId: draft.draftId,
        expectedMessageId: draft.messageId,
      });
    } catch {
      draftRemoved = false;
    }
    await kickMailboxSync({ ownerEmail, accountEmail, reason: "send" });
    return {
      status: sent.status,
      accountEmail,
      ...(defaulted ? { accountSource: defaulted.source } : {}),
      draftId: draft.draftId,
      draftRemoved,
      sent: {
        to: draft.to,
        cc: draft.cc,
        bcc: draft.bcc,
        subject: draft.subject,
      },
      ...(sent.result.sentMessageId
        ? { sentMessageId: sent.result.sentMessageId }
        : {}),
      ...(sent.result.sentThreadId
        ? { sentThreadId: sent.result.sentThreadId }
        : {}),
    };
  } catch (error) {
    failGmailRead(error);
  }
}
