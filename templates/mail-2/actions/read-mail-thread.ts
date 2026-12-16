import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { getGmailThread } from "../server/lib/gmail-inbox.js";
import { listGmailSendAsForConnection } from "../server/lib/gmail-send-as.js";
import {
  buildSampleInbox,
  getSampleThread,
} from "../server/lib/inbox-fixtures.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import {
  InvalidMailIdentityAliasesError,
  parseMailIdentityAliases,
} from "../shared/mail-identity.js";
import { threadReplyRecipients } from "../shared/reply-recipients.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";
import { getSampleThreadPresentation } from "../shared/sample-thread-presentation.js";
import type {
  InboxThreadDetailResult,
  InboxThreadMessage,
} from "../shared/thread-detail.js";

const MAX_MESSAGES = 10;
const MAX_BODY_CHARS = 4000;
const SAMPLE_THREAD_ID = /^sample-(important|other)-\d{3}$/;

// Drops quoted reply history: "> " lines and everything from the
// "On ... wrote:" attribution line onward.
function stripQuotedHistory(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const kept: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const next = lines[index + 1] ?? "";
    if (/^\s*On .{5,200}wrote:\s*$/i.test(line)) break;
    if (/^\s*On .{5,200}$/i.test(line) && /^\s*.{0,200}wrote:\s*$/i.test(next))
      break;
    if (/^-{2,}\s*Original Message\s*-{2,}\s*$/i.test(line.trim())) break;
    if (/^\s*>/.test(line)) continue;
    kept.push(line);
  }
  return kept.join("\n").trim();
}

function isoDate(value: string): string | null {
  const stamp = Date.parse(value);
  return Number.isNaN(stamp) ? null : new Date(stamp).toISOString();
}

async function readIdentityAliases(ownerEmail: string, account: string) {
  try {
    const connection = await requireMail2GmailReadConnection(
      ownerEmail,
      account,
    );
    return parseMailIdentityAliases(
      await listGmailSendAsForConnection(connection),
      account,
    );
  } catch (error) {
    if (
      error instanceof GmailReadError ||
      error instanceof InvalidMailIdentityAliasesError
    )
      return undefined;
    throw error;
  }
}

function toReplySubject(subject: string): string {
  return /^\s*re:/i.test(subject) ? subject : `Re: ${subject}`;
}

// Agent-only: the conversation read behind "draft a reply"; the UI reads through get-gmail-thread.
export default defineAction({
  description: `Read one Gmail or fictional sample conversation's messages (oldest first, the newest ${MAX_MESSAGES} at most) so you can summarize it or draft a reply. Find the threadId with list-mail-for-chat first. Each message has from, to, cc, ISO date, subject, the RFC 822 messageId and references headers, the plain-text body with quoted history removed and cut at ${MAX_BODY_CHARS} characters (truncated: true when cut), and its attachments as metadata (name, type, size, partId, inline). Read a listed attachment with get-gmail-attachment and forward the message's files with get-gmail-forward-attachments. replyHint holds the fields to pass to manage-gmail-draft create for a reply. A paused or throttled Gmail fails with an error code for the read only; it is never an empty thread, and drafts and sends are still worth trying.`,
  schema: z
    .object({
      threadId: z
        .string()
        .min(1)
        .max(256)
        .describe("Gmail or sample thread ID returned by list-mail-for-chat."),
      accountEmail: z
        .string()
        .email()
        .optional()
        .describe(
          "Connected Gmail account for a Gmail thread. Omit for sample IDs or use you@sample.test.",
        ),
    })
    .strict(),
  http: { method: "POST" },
  readOnly: true,
  userTurn: "read",
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ threadId, accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read mail.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      let account: string;
      let thread: InboxThreadDetailResult;
      let sample = false;
      let sampleSubject: string | undefined;
      let samplePresentation: ReturnType<typeof getSampleThreadPresentation> =
        undefined;
      const sampleThreadId = SAMPLE_THREAD_ID.exec(threadId);
      if (threadId.startsWith("sample-") && !sampleThreadId) {
        fail("The sample conversation ID is invalid.", {
          errorCode: "sample_thread_not_found",
          statusCode: 404,
        });
      }
      if (sampleThreadId) {
        const requestedAccount = accountEmail?.trim().toLowerCase();
        if (requestedAccount && requestedAccount !== SAMPLE_MAIL_ACCOUNT) {
          fail("A fictional sample conversation cannot use a Gmail account.", {
            errorCode: "sample_account_mismatch",
            statusCode: 400,
          });
        }
        const splitId = threadId.startsWith("sample-important-")
          ? "important"
          : "other";
        const sampleItem = buildSampleInbox(splitId).items.find(
          (item) => item.threadId === threadId,
        );
        const sampleThread = getSampleThread(threadId);
        if (!sampleItem || !sampleThread) {
          fail("The sample conversation was not found.", {
            errorCode: "sample_thread_not_found",
            statusCode: 404,
          });
        }
        account = SAMPLE_MAIL_ACCOUNT;
        sample = true;
        samplePresentation = getSampleThreadPresentation(threadId);
        sampleSubject = samplePresentation?.title ?? sampleItem.subject;
        thread = {
          ...sampleThread,
          messages: sampleThread.messages.map((message, index) => ({
            ...message,
            subject: sampleItem.subject,
            ...(index === sampleThread.messages.length - 1 &&
            message.fromEmail === SAMPLE_MAIL_ACCOUNT &&
            sampleItem.toEmails?.length
              ? {
                  to: sampleItem.toEmails.join(", "),
                  cc: (sampleItem.ccEmails ?? []).join(", "),
                }
              : {}),
          })),
        };
      } else {
        account =
          accountEmail?.trim().toLowerCase() ??
          (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
        thread = await getGmailThread({
          ownerEmail,
          accountEmail: account,
          threadId,
        });
      }
      if (thread.messages.length === 0) {
        fail("The conversation has no readable messages.", {
          errorCode: "gmail_resource_not_found",
          statusCode: 404,
        });
      }
      const conversationMessages =
        samplePresentation?.messages ?? thread.messages;
      const omittedEarlier = Math.max(
        0,
        conversationMessages.length - MAX_MESSAGES,
      );
      const recent: InboxThreadMessage[] =
        conversationMessages.slice(-MAX_MESSAGES);
      const messages = recent.map((message) => {
        const body = stripQuotedHistory(message.bodyText ?? "");
        const truncated = body.length > MAX_BODY_CHARS;
        return {
          id: message.id,
          messageId: message.messageId || null,
          references: message.references || null,
          from: message.from,
          fromEmail: message.fromEmail,
          to: message.to,
          cc: message.cc ?? "",
          date: isoDate(message.date),
          subject: message.subject ?? sampleSubject ?? "",
          bodyText: truncated ? body.slice(0, MAX_BODY_CHARS) : body,
          truncated,
          attachments: (message.attachments ?? []).map((file) => ({
            id: file.id,
            name: file.name,
            type: file.type,
            size: file.size ?? null,
            partId: file.partId ?? null,
            inline: file.inline,
          })),
        };
      });
      const last = thread.messages[thread.messages.length - 1];
      const subject =
        sampleSubject ?? messages.find((m) => m.subject)?.subject ?? "";
      // Same rule as the reply composer, so the draft and the editor header agree.
      const aliases = last
        ? sample
          ? []
          : await readIdentityAliases(ownerEmail, account)
        : undefined;
      const recipients = threadReplyRecipients(
        thread.messages,
        account,
        aliases ?? [],
      );
      const references = last
        ? [last.references, last.messageId].filter(Boolean).join(" ").trim()
        : "";
      return {
        threadId: thread.threadId,
        accountEmail: account,
        subject,
        messageCount: conversationMessages.length,
        omittedEarlier,
        truncated:
          omittedEarlier > 0 || messages.some((message) => message.truncated),
        messages,
        replyHint: {
          to: recipients.to,
          replyAllCc: recipients.cc,
          ...(aliases === undefined
            ? { aliasesUnavailable: true as const }
            : {}),
          subject: toReplySubject(subject),
          threadId: thread.threadId,
          ...(last?.messageId ? { inReplyToRfc822Id: last.messageId } : {}),
          ...(references ? { references } : {}),
        },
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
