import { randomUUID } from "node:crypto";

import { and, desc, eq, isNull, or } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailThreadComments } from "../db/schema.js";

export const THREAD_COMMENT_MAX_LENGTH = 4000;
export const THREAD_COMMENT_LIST_LIMIT = 200;

export type ThreadComment = {
  id: string;
  threadId: string;
  authorEmail: string;
  body: string;
  createdAt: number;
  isPublic: boolean;
};

export async function addThreadComment(input: {
  ownerEmail: string;
  accountEmail?: string | undefined;
  authorEmail: string;
  threadId: string;
  body: string;
  isPublic?: boolean;
}): Promise<ThreadComment> {
  const row = {
    id: randomUUID(),
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail ?? null,
    authorEmail: input.authorEmail,
    threadId: input.threadId,
    body: input.body,
    createdAt: Date.now(),
    isPublic: input.isPublic ?? false,
  } satisfies typeof mailThreadComments.$inferInsert;
  await getDb().insert(mailThreadComments).values(row);
  return {
    id: row.id,
    threadId: row.threadId,
    authorEmail: row.authorEmail,
    body: row.body,
    createdAt: row.createdAt,
    isPublic: row.isPublic,
  };
}

export async function listThreadComments(input: {
  ownerEmail: string;
  accountEmail?: string | undefined;
  threadId: string;
}): Promise<ThreadComment[]> {
  const rows = await getDb()
    .select()
    .from(mailThreadComments)
    .where(
      and(
        eq(mailThreadComments.ownerEmail, input.ownerEmail),
        eq(mailThreadComments.threadId, input.threadId),
        input.accountEmail
          ? or(
              eq(mailThreadComments.accountEmail, input.accountEmail),
              isNull(mailThreadComments.accountEmail),
            )
          : isNull(mailThreadComments.accountEmail),
      ),
    )
    .orderBy(desc(mailThreadComments.createdAt))
    .limit(THREAD_COMMENT_LIST_LIMIT);
  return rows.reverse().map((row) => ({
    id: row.id,
    threadId: row.threadId,
    authorEmail: row.authorEmail,
    body: row.body,
    createdAt: row.createdAt,
    isPublic: row.isPublic,
  }));
}

export async function listSharedThreadComments(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
}): Promise<ThreadComment[]> {
  const rows = await getDb()
    .select()
    .from(mailThreadComments)
    .where(
      and(
        eq(mailThreadComments.ownerEmail, input.ownerEmail),
        eq(mailThreadComments.threadId, input.threadId),
        or(
          eq(mailThreadComments.accountEmail, input.accountEmail),
          isNull(mailThreadComments.accountEmail),
        ),
        eq(mailThreadComments.isPublic, true),
      ),
    )
    .orderBy(desc(mailThreadComments.createdAt))
    .limit(THREAD_COMMENT_LIST_LIMIT);
  return rows.reverse().map((row) => ({
    id: row.id,
    threadId: row.threadId,
    authorEmail: row.authorEmail,
    body: row.body,
    createdAt: row.createdAt,
    isPublic: row.isPublic,
  }));
}
