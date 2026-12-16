import { randomUUID } from "node:crypto";

import {
  currentActionApproval,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { getGmailInboxThreadMetadataBatch } from "../server/lib/gmail-inbox.js";
import { getSampleThread } from "../server/lib/inbox-fixtures.js";
import { archiveReviewChatUI } from "../server/lib/mail-archive-review-chat.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  isMailChat,
  stageMailChange,
} from "../server/lib/mail-pending-change.js";
import { recordMailPriorityFeedback } from "../server/lib/mail-priority-feedback.js";
import {
  applyGmailThreadOperation,
  sampleTriagePatch,
} from "../server/lib/mail-thread-write.js";
import { markMailUsedMute } from "../server/lib/mail-used-mute.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import {
  SampleThreadStateConflictError,
  updateSampleThreadTriageMany,
} from "../server/lib/sample-mail-state.js";
import {
  GmailOutboxOperationSchema,
  operationAddsMute,
  type GmailOutboxOperation,
} from "../shared/gmail-outbox.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

const SAMPLE_THREAD_ID = /^sample-(important|other)-\d{3}$/;

export const ManageGmailThreadSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Connected Gmail account for Gmail threads. Omit for sample IDs or use you@sample.test; otherwise defaults to the account last used in Mail.",
      ),
    clientMutationId: z
      .string()
      .uuid()
      .optional()
      .describe(
        "Optional client mutation UUID; generated automatically when omitted and used by Gmail outbox writes.",
      ),
    operation: GmailOutboxOperationSchema.refine(
      (operation) => operation.type !== "send",
      "Use send-gmail-message to send mail.",
    ),
  })
  .strict();

function isRoutineThreadChange(operation: GmailOutboxOperation): boolean {
  const isRoutineLabel = (labelId: string) =>
    labelId === "INBOX" ||
    labelId === "sample-projects" ||
    /^Label_\d+$/.test(labelId);

  switch (operation.type) {
    case "archive":
      return new Set(operation.threadIds).size === 1;
    case "set-starred":
      return true;
    case "set-unread":
      return !operation.readMessageIds && !operation.reminderUnread;
    case "set-label":
      return !operation.moveInbox && isRoutineLabel(operation.labelId);
    case "move-label":
      return [...operation.addLabelIds, ...operation.removeLabelIds].every(
        isRoutineLabel,
      );
    case "send":
    case "snooze":
    case "unsnooze":
      return false;
  }
}

function labelRevert(operation: GmailOutboxOperation) {
  if (operation.type === "archive")
    return {
      label: "Archived conversations",
      labelId: "INBOX",
      change: "add" as const,
    };
  if (
    operation.type !== "set-label" ||
    operation.moveInbox ||
    !isRoutineThreadChange(operation)
  )
    return undefined;
  return {
    label: operation.change === "add" ? "Applied label" : "Removed label",
    labelId: operation.labelId,
    change: operation.change === "add" ? ("remove" as const) : ("add" as const),
  };
}

function triageReceipt(
  revert: ReturnType<typeof labelRevert>,
  accountEmail: string,
  threadIds: string[],
) {
  if (!revert || threadIds.length === 0) return {};
  const { label, labelId, change } = revert;
  return {
    receipt: actionReceipt(label, {
      action: "manage-gmail-thread",
      args: {
        accountEmail,
        operation: { type: "set-label", labelId, change, threadIds },
      },
    }),
  };
}

export default defineAction({
  description:
    'Archive, unarchive, mark read or unread, star or unstar, add or remove a label, move labels (including Trash/Spam/Inbox), or snooze/unsnooze one or many threads (bulk up to 100 threadIds) in a connected Gmail account. For an automated-mail archive follow-up to an unread inbox catch-up, use the whole unread inbox across dates unless the user explicitly narrowed the scope. If the summary covered only one day or the listing was partial, verify the full set with list-mail-for-chat (folder: "inbox", query: "is:unread", collectAll: true; follow cursors if rows are clipped). For an automated-only archive, take IDs only from compact list-mail-for-chat rows marked automation: "automated" within the requested scope, regardless of priority. Keep personal and unclassified rows even if their sender or subject sounds automated. Pass all verified automated thread IDs in one mailbox with operation.type "archive" in a single call up to the bulk limit for one Undo receipt. For fictional sample thread IDs, supported triage is saved as local sample state; send and Gmail-only labels or options fail. A signed-in MCP connector with write access can archive one thread, mark whole threads read or unread, star, and change user labels. Bulk archives, Trash, Spam, and other thread changes require review through Mail. Keeps the user\'s current view unchanged and updates the open Mail list in place without a reload.',
  schema: ManageGmailThreadSchema,
  chatUI: archiveReviewChatUI,
  agentTool: true,
  mcpTool: true,
  mcpApp: { structuredContent: true },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  http: { method: "POST" },
  needsApproval: ({ operation }, ctx) =>
    ctx?.caller === "mcp" && !isRoutineThreadChange(operation),
  approvalProof: "review-page",
  allowPersistentApproval: false,
  authorize: (input, ctx) => {
    authorizeMailConnectorWrite(input, ctx);
    if (
      ctx?.caller === "mcp" &&
      !isRoutineThreadChange(input.operation) &&
      currentActionApproval() !== "mcp-review-page"
    ) {
      fail("Approve this mailbox change on the Mail review page.", {
        errorCode: "approval_required",
        statusCode: 403,
      });
    }
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async (
    {
      accountEmail: requestedAccountEmail,
      clientMutationId: requestedMutationId,
      operation,
    },
    ctx,
  ) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to manage Gmail threads.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (
      operation.type === "snooze" &&
      Date.parse(operation.until) <= Date.now()
    ) {
      fail("The snooze time is in the past. Choose a future time.", {
        errorCode: "snooze_time_in_past",
        statusCode: 400,
      });
    }
    const clientMutationId = requestedMutationId ?? randomUUID();
    try {
      await ensureMail2Database();
      const threadIds = "threadIds" in operation ? operation.threadIds : [];
      const revert = labelRevert(operation);
      const review =
        operation.type === "archive" &&
        new Set(threadIds).size > 1 &&
        isMailChat(ctx);
      const stageArchive = async (accountEmail: string) => {
        const ids = [...new Set(threadIds)];
        const id = await stageMailChange(ctx?.threadId, {
          kind: "archive",
          accountEmail,
          threadIds: ids,
        });
        ctx?.settle?.();
        return {
          archiveReview: { id, total: ids.length },
          status: "awaiting_approval" as const,
          message: `I selected ${ids.length} conversations in Mail, so say yes or click Mark Done.`,
        };
      };
      const hasSampleThread = threadIds.some((threadId) =>
        threadId.startsWith("sample-"),
      );
      if (hasSampleThread) {
        if (threadIds.some((threadId) => !threadId.startsWith("sample-"))) {
          fail("Sample and Gmail thread IDs cannot be managed together.", {
            errorCode: "mixed_mail_sources",
            statusCode: 400,
          });
        }
        const invalidSampleId = threadIds.find(
          (threadId) => !SAMPLE_THREAD_ID.test(threadId),
        );
        if (invalidSampleId) {
          fail("The sample conversation ID is invalid.", {
            errorCode: "sample_thread_not_found",
            statusCode: 404,
          });
        }
        const requestedAccount = requestedAccountEmail?.trim().toLowerCase();
        if (requestedAccount && requestedAccount !== SAMPLE_MAIL_ACCOUNT) {
          fail("A fictional sample conversation cannot use a Gmail account.", {
            errorCode: "sample_account_mismatch",
            statusCode: 400,
          });
        }
        const missingSampleId = threadIds.find(
          (threadId) => !getSampleThread(threadId),
        );
        if (missingSampleId) {
          fail("The sample conversation was not found.", {
            errorCode: "sample_thread_not_found",
            statusCode: 404,
          });
        }
        const updates = await updateSampleThreadTriageMany(
          threadIds,
          sampleTriagePatch(operation),
        );
        return {
          clientMutationId,
          accountEmail: SAMPLE_MAIL_ACCOUNT,
          operation: operation.type,
          status: "ok" as const,
          source: "sample" as const,
          threadIds,
          results: updates.map(({ previous, current }) => ({
            threadId: current.threadId,
            previous,
            current,
          })),
          ...triageReceipt(
            revert,
            SAMPLE_MAIL_ACCOUNT,
            updates.flatMap(({ previous, current }) => {
              if (!revert) return [];
              const before =
                revert.labelId === "INBOX"
                  ? previous?.isArchived !== true
                  : previous?.labelIds?.includes("sample-projects") === true;
              return before === (revert.change === "add")
                ? [current.threadId]
                : [];
            }),
          ),
          _receipt: {
            changed: true,
            verified: true,
            summary: `Updated ${threadIds.length} fictional sample conversation${
              threadIds.length === 1 ? "" : "s"
            }.`,
            subject: threadIds.join(", "),
          },
        };
      }
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      if (review) return stageArchive(accountEmail);
      if (operation.type === "set-unread") {
        const connection = await requireMail2GmailReadConnection(
          ownerEmail,
          accountEmail,
        );
        const verified = await getGmailInboxThreadMetadataBatch(
          connection,
          threadIds,
        );
        const invalid = verified.find(
          ({ error, metadata }) => error || !metadata?.messages.length,
        );
        if (invalid?.error) throw invalid.error;
        if (verified.length !== threadIds.length || invalid) {
          fail("The Gmail thread is invalid.", {
            errorCode: "gmail_resource_not_found",
            statusCode: 404,
          });
        }
      }
      if (operationAddsMute(operation)) {
        await markMailUsedMute(ownerEmail);
      }
      let undoThreads: string[] = [];
      if (
        revert &&
        (ctx?.caller === "mcp" ||
          ctx?.caller === "tool" ||
          ctx?.caller === "a2a")
      ) {
        try {
          const connection = await requireMail2GmailReadConnection(
            ownerEmail,
            accountEmail,
          );
          const facts = await getGmailInboxThreadMetadataBatch(
            connection,
            threadIds,
          );
          undoThreads = facts.flatMap(({ id, metadata }) => {
            const messages = metadata?.messages;
            return messages?.length &&
              messages.every(
                (message) =>
                  message.labelIds?.includes(revert.labelId) ===
                  (revert.change === "add"),
              )
              ? [id]
              : [];
          });
        } catch (err) {
          console.warn(
            "[mail-2] failed to read thread labels before mutation for undo receipt",
            err,
          );
        }
      }
      const write = await applyGmailThreadOperation({
        ownerEmail,
        accountEmail,
        clientMutationId,
        operation,
      });
      if (write.retrying) {
        const { queued, nextAttemptAt, errorCode } = write;
        return {
          ...queued,
          status: "queued" as const,
          retrying: true as const,
          nextAttemptAt,
          ...(errorCode ? { errorCode } : {}),
        };
      }
      const { queued, status, result } = write;
      if (status === "completed" && operation.type === "archive") {
        await Promise.all(
          operation.threadIds.map((threadId) =>
            recordMailPriorityFeedback(
              ownerEmail,
              threadId,
              "archive_without_open",
            ),
          ),
        );
      }
      return {
        ...queued,
        status,
        // Desktop forwards only this opaque id to the mounted Mail pane.
        ...(status === "completed" && operation.type === "archive"
          ? { writeId: clientMutationId }
          : {}),
        ...(status === "completed"
          ? triageReceipt(revert, accountEmail, undoThreads)
          : {}),
        ...(result ? { result } : {}),
      };
    } catch (error) {
      if (error instanceof SampleThreadStateConflictError) {
        fail(error.message, {
          errorCode: "sample_triage_concurrent_update",
          statusCode: 503,
        });
      }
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
