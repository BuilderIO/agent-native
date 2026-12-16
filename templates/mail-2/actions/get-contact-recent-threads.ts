import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { mailInboxThreads } from "../server/db/schema.js";
import {
  selectThreadContact,
  visibleContactMessages,
} from "../server/lib/contact-selection.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readDurableThreadMetadata } from "../server/lib/gmail-thread-metadata-cache.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import type { InboxThreadItem } from "../shared/inbox-threads.js";
import {
  isAccountMailIdentity,
  MailIdentityAliasSchema,
  parseMailIdentityAliases,
} from "../shared/mail-identity.js";
import type { MailSyncThread } from "../shared/mail-local-types.js";

const RECENT_THREAD_LIMIT = 5;

type StoredRow = typeof mailInboxThreads.$inferSelect;

function rowToItem(row: StoredRow): InboxThreadItem {
  return {
    id: row.threadId,
    threadId: row.threadId,
    from: row.fromName,
    fromEmail: row.fromEmail,
    participantCount: row.participantCount,
    messageCount: row.messageCount,
    subject: row.subject,
    snippet: row.snippet,
    date: new Date(row.latestDate).toISOString(),
    isUnread: row.isUnread,
    isStarred: row.isStarred,
    labels: row.labelIds,
  };
}

const rowScope = (ownerEmail: string, accountEmail: string) =>
  and(
    eq(mailInboxThreads.ownerEmail, ownerEmail.trim().toLowerCase()),
    eq(mailInboxThreads.accountEmail, accountEmail.trim().toLowerCase()),
  )!;

function listsAddress(
  column: typeof mailInboxThreads.toEmails | typeof mailInboxThreads.ccEmails,
  email: string,
) {
  return sql`exists (select 1 from jsonb_array_elements_text(${column}) as addr where lower(addr) = ${email})`;
}

export default defineAction({
  description:
    "Read up to five recent conversations for the sender of the selected Mail conversation.",
  schema: z.object({
    accountEmail: z.string().email(),
    threadId: z.string().min(1).max(256),
    contactEmail: z.string().email(),
    ownAliases: z.array(MailIdentityAliasSchema).max(1000).optional(),
    folder: z.enum(["spam", "trash"]).optional(),
    messageId: z.string().min(1).max(256).optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({
    accountEmail,
    threadId,
    contactEmail,
    ownAliases,
    folder,
    messageId,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view contact messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    const [navigation, selection] = await Promise.all([
      readAppStateForCurrentTab("navigation"),
      readAppStateForCurrentTab("mail-selection"),
    ]);
    if (
      !navigationAllowsMailRead(navigation) ||
      selection?.selectedThreadId !== threadId
    ) {
      fail("Select a conversation before viewing contact messages.", {
        errorCode: "mail_thread_not_selected",
        statusCode: 409,
      });
    }

    try {
      await requireMail2GmailReadConnection(ownerEmail, accountEmail);
      // Store-only reads: the synced mailbox in Postgres, never Gmail.
      const [selectedDurable, selectedRows] = await Promise.all([
        readDurableThreadMetadata({
          ownerEmail,
          accountEmail,
          threadIds: [threadId],
        }),
        getDb()
          .select()
          .from(mailInboxThreads)
          .where(
            and(
              rowScope(ownerEmail, accountEmail),
              eq(mailInboxThreads.threadId, threadId),
            ),
          )
          .limit(1),
      ]);
      const durable = selectedDurable.get(threadId);
      const selected: Pick<
        MailSyncThread,
        "item" | "messages" | "firstMessageSubject"
      > | null =
        durable && !durable.deleted && durable.thread
          ? durable.thread
          : selectedRows[0]
            ? { item: rowToItem(selectedRows[0]), messages: [] }
            : null;
      if (!selected) {
        fail("This conversation has not synced yet. Try again shortly.", {
          errorCode: "mailbox_syncing",
          statusCode: 404,
        });
      }
      const senderEmail = z
        .string()
        .email()
        .safeParse(selected.item.fromEmail.trim().toLowerCase());
      if (!senderEmail.success) return { items: [] };
      let aliases;
      try {
        aliases = parseMailIdentityAliases(
          ownAliases?.length ? ownAliases : undefined,
          accountEmail,
        );
      } catch {
        fail("The selected account identity changed. Try again.", {
          errorCode: "mail_identity_changed",
          statusCode: 409,
        });
      }
      const isOwn = (email: string) =>
        isAccountMailIdentity(aliases, accountEmail, email);
      const allMessages = selected.messages ?? [];
      const toContactMessage = (message: (typeof allMessages)[number]) => ({
        id: message.id,
        sender: message.fromEmail
          ? { email: message.fromEmail, name: message.from }
          : null,
        recipients: [
          ...message.toEmails.map((email) => ({
            email,
            name:
              message.toEmails.length === 1
                ? (message.recipientContacts?.find(
                    (contact) =>
                      contact.email.toLowerCase() === email.toLowerCase(),
                  )?.name ?? undefined)
                : undefined,
          })),
          ...message.ccEmails.map((email) => ({ email })),
          ...(message.bccEmails ?? []).map((email) => ({ email })),
        ],
        unread: message.labelIds?.includes("UNREAD") ?? false,
        hasDraft: false,
      });
      const selectedContact = selectThreadContact(
        visibleContactMessages(allMessages, folder).map(toContactMessage),
        isOwn,
        messageId,
        allMessages.map(toContactMessage),
      ) ?? { email: senderEmail.data, name: selected.item.from };
      const resolved = z
        .string()
        .email()
        .safeParse(selectedContact.email.trim().toLowerCase());
      if (!resolved.success) return { items: [] };
      // The row's latest sender changes the moment a reply lands, so the caller
      // may still name an earlier participant; any participant of this
      // conversation is the same selection, an outside address is not.
      const requested = contactEmail.trim().toLowerCase();
      const selectedRow = selectedRows[0];
      const participants = new Set(
        [
          senderEmail.data,
          resolved.data,
          ...(selectedRow?.toEmails ?? []),
          ...(selectedRow?.ccEmails ?? []),
          ...allMessages.flatMap((message) => [
            message.fromEmail,
            ...message.toEmails,
            ...message.ccEmails,
          ]),
        ].map((address) => (address ?? "").trim().toLowerCase()),
      );
      if (!participants.has(requested) && !isOwn(requested)) {
        fail("The selected contact changed. Try again.", {
          errorCode: "mail_contact_changed",
          statusCode: 409,
        });
      }
      // Without synced messages the store can only name the account itself as
      // the latest sender; keep the participant the caller is showing.
      const keepRequested = isOwn(resolved.data) && !isOwn(requested);
      const email = keepRequested
        ? { success: true as const, data: requested }
        : resolved;
      const contact = {
        email: email.data,
        name: keepRequested ? requested : selectedContact.name || email.data,
      };
      if (isOwn(email.data)) {
        const [currentNavigation, currentSelection] = await Promise.all([
          readAppStateForCurrentTab("navigation"),
          readAppStateForCurrentTab("mail-selection"),
        ]);
        if (
          !navigationAllowsMailRead(currentNavigation) ||
          currentSelection?.selectedThreadId !== threadId
        ) {
          fail("Select a conversation before viewing contact messages.", {
            errorCode: "mail_thread_not_selected",
            statusCode: 409,
          });
        }
        return { contact, items: [] };
      }
      const rows = await getDb()
        .select()
        .from(mailInboxThreads)
        .where(
          and(
            rowScope(ownerEmail, accountEmail),
            or(
              sql`lower(${mailInboxThreads.fromEmail}) = ${email.data}`,
              listsAddress(mailInboxThreads.toEmails, email.data),
              listsAddress(mailInboxThreads.ccEmails, email.data),
            ),
          ),
        )
        .orderBy(desc(mailInboxThreads.latestDate), mailInboxThreads.threadId)
        .limit(RECENT_THREAD_LIMIT);
      const durableById = await readDurableThreadMetadata({
        ownerEmail,
        accountEmail,
        threadIds: rows.map((row) => row.threadId),
      });
      const results = rows
        .filter((row) => !durableById.get(row.threadId)?.deleted)
        .map((row) => {
          const cached = durableById.get(row.threadId);
          return cached && !cached.deleted && cached.thread
            ? cached.thread
            : { item: rowToItem(row), firstMessageSubject: undefined };
        });
      const [currentNavigation, currentSelection] = await Promise.all([
        readAppStateForCurrentTab("navigation"),
        readAppStateForCurrentTab("mail-selection"),
      ]);
      if (
        !navigationAllowsMailRead(currentNavigation) ||
        currentSelection?.selectedThreadId !== threadId
      ) {
        fail("Select a conversation before viewing contact messages.", {
          errorCode: "mail_thread_not_selected",
          statusCode: 409,
        });
      }
      const items: InboxThreadItem[] = results.map(
        ({ item, firstMessageSubject }) => ({
          id: item.id,
          threadId: item.threadId,
          from: item.from,
          fromEmail: item.fromEmail,
          participantCount: item.participantCount,
          messageCount: item.messageCount,
          subject: firstMessageSubject ?? item.subject,
          snippet: item.snippet,
          date: item.date,
          isUnread: item.isUnread,
          isStarred: item.isStarred,
          ...(item.hasAttachments !== undefined
            ? { hasAttachments: item.hasAttachments }
            : {}),
          labels: item.labels,
        }),
      );
      items.sort(
        (a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0),
      );
      return { contact, items };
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
