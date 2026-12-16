import { and, eq } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailThreadMessages } from "../db/schema.js";
import { GmailReadError } from "./gmail-connection.js";

type Mail2Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

function metadataUnavailable(): GmailReadError {
  return new GmailReadError(
    "The local Gmail cache is temporarily unavailable. Try again shortly.",
    "gmail_cache_unavailable",
    503,
  );
}

function checkedEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw metadataUnavailable();
  }
  return email;
}

export async function syncGmailThreadMessageMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  messages: Array<{
    id: string;
    from: string;
    fromEmail: string;
    to: string;
    date: string;
    labelIds?: string[] | null;
  }>;
  transaction?: Mail2Transaction;
}): Promise<void> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const db = input.transaction ?? getDb();

  try {
    await db
      .delete(mailThreadMessages)
      .where(
        and(
          eq(mailThreadMessages.ownerEmail, ownerEmail),
          eq(mailThreadMessages.accountEmail, accountEmail),
          eq(mailThreadMessages.threadId, input.threadId),
        ),
      );

    if (!input.messages.length) return;
    const updatedAt = Date.now();
    await db.insert(mailThreadMessages).values(
      input.messages.map((message) => ({
        ownerEmail,
        accountEmail,
        threadId: input.threadId,
        messageId: message.id,
        fromName: message.from,
        fromEmail: message.fromEmail,
        to: message.to,
        date: Date.parse(message.date),
        labelIds: message.labelIds ?? null,
        updatedAt,
      })),
    );
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    throw metadataUnavailable();
  }
}
