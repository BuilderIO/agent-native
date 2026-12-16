import { and, eq, inArray, sql } from "drizzle-orm";

import { MAIL_IMPORTANCE_BATCH_SIZE } from "../../shared/mail-importance.js";
import { getDb } from "../db/index.js";
import { mailInboxThreads } from "../db/schema.js";
import { ensureMail2Database } from "./mail2-database.js";

export async function readImportanceThreads(
  ownerEmail: string,
  accountEmail: string,
  threadIds: readonly string[],
) {
  await ensureMail2Database();
  return getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      priority: mailInboxThreads.priority,
      priorityScore: mailInboxThreads.priorityScore,
      priorityReason: mailInboxThreads.priorityReason,
      isImportant: mailInboxThreads.isImportant,
      labelIds: mailInboxThreads.labelIds,
      fromName: mailInboxThreads.fromName,
      fromEmail: mailInboxThreads.fromEmail,
      subject: mailInboxThreads.subject,
    })
    .from(mailInboxThreads)
    .where(
      and(
        sql`lower(${mailInboxThreads.ownerEmail}) = ${ownerEmail.trim().toLowerCase()}`,
        sql`lower(${mailInboxThreads.accountEmail}) = ${accountEmail.trim().toLowerCase()}`,
        eq(mailInboxThreads.inInbox, true),
        inArray(mailInboxThreads.threadId, [...threadIds]),
      ),
    )
    .limit(MAIL_IMPORTANCE_BATCH_SIZE);
}
