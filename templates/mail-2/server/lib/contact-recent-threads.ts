import { and, desc, eq, ne, or, sql } from "drizzle-orm";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import { getDb } from "../db/index.js";
import { mailInboxThreads } from "../db/schema.js";
import { readDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";

const RECENT_THREAD_LIMIT = 5;

type StoredRow = typeof mailInboxThreads.$inferSelect;

export function contactThreadRowToItem(row: StoredRow): InboxThreadItem {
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

export const contactThreadRowScope = (
  ownerEmail: string,
  accountEmail: string,
) =>
  and(
    eq(mailInboxThreads.ownerEmail, ownerEmail.trim().toLowerCase()),
    eq(mailInboxThreads.accountEmail, accountEmail.trim().toLowerCase()),
  );

function listsAddress(
  column: typeof mailInboxThreads.toEmails | typeof mailInboxThreads.ccEmails,
  email: string,
) {
  return sql`exists (select 1 from jsonb_array_elements_text(${column}) as addr where lower(addr) = ${email})`;
}

export async function readRecentContactThreads(
  ownerEmail: string,
  accountEmail: string,
  email: string,
  excludeThreadId?: string,
): Promise<InboxThreadItem[]> {
  const rows = await getDb()
    .select()
    .from(mailInboxThreads)
    .where(
      and(
        contactThreadRowScope(ownerEmail, accountEmail),
        excludeThreadId
          ? ne(mailInboxThreads.threadId, excludeThreadId)
          : undefined,
        or(
          sql`lower(${mailInboxThreads.fromEmail}) = ${email}`,
          listsAddress(mailInboxThreads.toEmails, email),
          listsAddress(mailInboxThreads.ccEmails, email),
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
      return cached && !cached.deleted
        ? cached.thread
        : { item: contactThreadRowToItem(row), firstMessageSubject: undefined };
    });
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
  items.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  return items;
}
