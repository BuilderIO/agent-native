import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { mailInboxThreads } from "../server/db/schema.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { getGmailInboxThreadMetadata } from "../server/lib/gmail-inbox.js";
import { getScheduledGmailReminders } from "../server/lib/gmail-outbox.js";
import { readDurableThreadMetadata } from "../server/lib/gmail-thread-metadata-cache.js";
import {
  isCacheableSyncThreadRead,
  storeSyncThreadRead,
} from "../server/lib/mail-cache-sync.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import type { InboxThreadItem } from "../shared/inbox-threads.js";
import type { SelectedGmailThreadMetadataResult } from "../shared/selected-gmail-thread-metadata.js";

async function readStoredThreadMetadata(
  ownerEmail: string,
  accountEmail: string,
  threadId: string,
): Promise<{ item: InboxThreadItem } | undefined> {
  const [row] = await getDb()
    .select()
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail.trim().toLowerCase()),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.threadId, threadId),
      ),
    )
    .limit(1);
  if (!row) return undefined;
  return {
    item: {
      id: row.threadId,
      threadId: row.threadId,
      from: row.fromName,
      fromEmail: row.fromEmail,
      toEmails: row.toEmails,
      ccEmails: row.ccEmails,
      participantCount: row.participantCount,
      messageCount: row.messageCount,
      subject: row.subject,
      snippet: "",
      date: new Date(row.latestDate).toISOString(),
      isUnread: row.isUnread,
      isStarred: row.isStarred,
      listIdsByMessage: row.listIdsByMessage,
      rfc822MessageIdsByMessage: row.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: row.messageSizeEstimatesBytes,
      labels: row.labelIds,
    },
  };
}

export default defineAction({
  description:
    "Read metadata for the explicitly opened Gmail conversation through the authorized connection. The action requires the active Mail view and the selected thread, returns no message bodies or snippets, and does not store anything server-side or expose data to AgentKit or MCP.",
  schema: z.object({
    accountEmail: z.string().email(),
    threadId: z.string().min(1).max(256),
    connectionId: z.string().min(1).max(256),
    requestId: z.string().uuid(),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, threadId, connectionId, requestId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view this conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    const assertSelectedThread = async () => {
      const [navigation, selection] = await Promise.all([
        readAppStateForCurrentTab("navigation"),
        readAppStateForCurrentTab("mail-selection"),
      ]);
      if (
        !navigationAllowsMailRead(navigation) ||
        selection?.selectedThreadId !== threadId
      ) {
        fail("Select this conversation before loading its metadata.", {
          errorCode: "mail_thread_not_selected",
          statusCode: 409,
        });
      }
    };

    await assertSelectedThread();

    const normalizedAccountEmail = accountEmail.trim().toLowerCase();

    try {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        normalizedAccountEmail,
      );
      if (connection.id !== connectionId) {
        fail("The selected Gmail connection changed. Try again.", {
          errorCode: "mail_connection_changed",
          statusCode: 409,
        });
      }

      const durable = (
        await readDurableThreadMetadata({
          ownerEmail,
          accountEmail: normalizedAccountEmail,
          threadIds: [threadId],
        })
      ).get(threadId);
      let metadata: { item: InboxThreadItem } | undefined =
        durable && !durable.deleted && durable.thread
          ? durable.thread
          : await readStoredThreadMetadata(
              ownerEmail,
              normalizedAccountEmail,
              threadId,
            );
      if (!metadata) {
        if (durable?.deleted) {
          fail("You can’t open this conversation anymore.", {
            errorCode: "mail_thread_not_found",
            statusCode: 404,
          });
        }
        const provider = await getGmailInboxThreadMetadata(
          connection,
          threadId,
        );
        if (isCacheableSyncThreadRead(provider))
          await storeSyncThreadRead(connection, provider, ownerEmail);
        metadata = { item: provider.item };
      }
      if (metadata.item.threadId !== threadId) {
        fail("The selected conversation changed. Try again.", {
          errorCode: "mail_thread_changed",
          statusCode: 409,
        });
      }

      await assertSelectedThread();

      const reconnected = await requireMail2GmailReadConnection(
        ownerEmail,
        normalizedAccountEmail,
      );
      if (reconnected.id !== connection.id) {
        fail("The selected Gmail connection changed. Try again.", {
          errorCode: "mail_connection_changed",
          statusCode: 409,
        });
      }

      await assertSelectedThread();
      const source = metadata.item;
      const item: InboxThreadItem = {
        id: source.id,
        threadId: source.threadId,
        from: source.from,
        fromEmail: source.fromEmail,
        participantCount: source.participantCount,
        messageCount: source.messageCount,
        subject: source.subject,
        snippet: "",
        date: source.date,
        isUnread: source.isUnread,
        isStarred: source.isStarred,
        labels: source.labels,
      };
      const optionalFields = [
        "toEmails",
        "ccEmails",
        "draftRecipient",
        "senders",
        "copyableSubject",
        "reminder",
        "reminderAt",
        "hasAttachments",
        "attachmentMetadata",
        "listIdsByMessage",
        "rfc822MessageIdsByMessage",
        "messageDatesByMessage",
        "messageIdsByMessage",
        "messageLabelIdsByMessage",
        "sizeBytes",
        "messageSizeEstimatesBytes",
        "categories",
      ] as const satisfies ReadonlyArray<keyof InboxThreadItem>;
      for (const key of optionalFields) {
        if (source[key] !== undefined)
          Object.assign(item, { [key]: source[key] });
      }

      await ensureMail2Database();
      const replyRules = new Map<string, "if-no-reply" | "regardless">();
      const scheduledAt = (
        await getScheduledGmailReminders({
          ownerEmail,
          accountEmail: normalizedAccountEmail,
          threadIds: [threadId],
          replyRules,
        })
      ).get(threadId);
      const replyRule = replyRules.get(threadId);
      if (scheduledAt)
        Object.assign(item, {
          reminder: {
            kind: "scheduled" as const,
            scheduledAt,
            ...(replyRule ? { replyRule } : {}),
          },
          reminderAt: scheduledAt,
        });

      return {
        accountEmail: normalizedAccountEmail,
        threadId,
        connectionId,
        requestId,
        item,
      } satisfies SelectedGmailThreadMetadataResult;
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
