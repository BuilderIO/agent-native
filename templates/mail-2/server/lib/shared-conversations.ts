import { randomUUID } from "node:crypto";

import { and, eq, inArray, isNull } from "drizzle-orm";

import {
  SHARED_CONVERSATION_LIMITS as LIMITS,
  isWellFormedShareToken,
  sharedConversationSnapshotSchema,
  type SharedConversationKind,
  type SharedConversationMessage,
  type SharedConversationResult,
  type SharedConversationSnapshot,
} from "../../shared/shared-conversation.js";
import type { InboxThreadMessage } from "../../shared/thread-detail.js";
import { getDb } from "../db/index.js";
import { mailSharedConversations } from "../db/schema.js";
import { GmailReadError } from "./gmail-connection.js";
import { getGmailThread } from "./gmail-inbox.js";
import {
  hashShareToken,
  newShareToken,
  openShareToken,
  sealShareToken,
} from "./shared-conversation-token.js";
import {
  addThreadComment,
  listSharedThreadComments,
  type ThreadComment,
} from "./thread-comments.js";

export type ShareRecord = {
  token: string;
  kind: SharedConversationKind;
  createdAt: string;
};

export type SharedCommentPostResult =
  | { status: "posted"; comment: ThreadComment }
  | { status: "not-found" | "revoked" | "not-commentable" };

export type DraftShareInput = {
  subject: string;
  to: string;
  body: string;
  fromEmail: string;
};

function clip(value: string, max: number): string {
  if (value.length <= max) return value;
  const last = value.charCodeAt(max - 1);
  const end = last >= 0xd800 && last <= 0xdbff ? max - 1 : max;
  return value.slice(0, end);
}

function isoDate(value: string): string {
  const stamp = Date.parse(value);
  return Number.isNaN(stamp) ? "" : new Date(stamp).toISOString();
}

function displayFrom(from: string, email: string): string {
  const name = from
    .replace(/<[^>]*>/g, "")
    .replace(/"/g, "")
    .trim();
  return name || email;
}

/**
 * Builds the stored snapshot: plain text only, newest messages kept, every
 * field capped. A body that is only HTML contributes no text rather than markup.
 */
export function buildSharedConversationSnapshot(input: {
  messages: readonly InboxThreadMessage[];
  subject?: string;
  draft?: DraftShareInput;
  invitedParticipants?: readonly string[];
}): SharedConversationSnapshot {
  const reserved = input.draft ? 1 : 0;
  const kept = input.messages.slice(-(LIMITS.messages - reserved));
  let budget = LIMITS.totalBodyChars;
  const takeBody = (raw: string): { body: string; truncated: boolean } => {
    const text = raw.replace(/\r\n?/g, "\n").trim();
    const body = clip(text, Math.min(LIMITS.bodyChars, Math.max(0, budget)));
    budget -= body.length;
    return { body, truncated: body.length < text.length };
  };
  const newestFirst: SharedConversationMessage[] = [];
  if (input.draft) {
    const { body, truncated } = takeBody(input.draft.body);
    const to = clip(
      input.draft.to.replace(/\r\n?/g, "\n").trim(),
      LIMITS.textField,
    );
    newestFirst.push({
      from: clip(input.draft.fromEmail, LIMITS.textField),
      fromEmail: clip(input.draft.fromEmail, 320),
      date: new Date().toISOString(),
      body,
      truncated,
      draft: true,
      ...(to ? { to } : {}),
    });
  }
  for (let index = kept.length - 1; index >= 0; index -= 1) {
    const message = kept[index];
    if (!message) continue;
    const { body, truncated } = takeBody(message.bodyText);
    const attachments = message.attachments
      ?.filter((file) => !file.inline && file.name.trim())
      .slice(0, LIMITS.attachmentsPerMessage);
    newestFirst.push({
      from: clip(
        displayFrom(message.from, message.fromEmail),
        LIMITS.textField,
      ),
      fromEmail: clip(message.fromEmail, 320),
      date: isoDate(message.date),
      ...(attachments?.length
        ? {
            attachments: attachments.map((file) =>
              clip(file.name, LIMITS.attachmentName),
            ),
            attachmentRefs: attachments.map((file) => ({
              name: clip(file.name, LIMITS.attachmentName),
              messageId: clip(message.id, 256),
              ...(file.partId ? { partId: clip(file.partId, 256) } : {}),
            })),
          }
        : {}),
      body,
      truncated,
    });
  }
  const messages = newestFirst.reverse();
  const participants: string[] = [];
  for (const message of messages) {
    const email = message.fromEmail.trim().toLowerCase();
    if (email && !participants.includes(email)) participants.push(email);
  }
  for (const invited of input.invitedParticipants ?? []) {
    const email = invited.trim().toLowerCase();
    if (email && !participants.includes(email)) participants.push(email);
  }
  const subject =
    input.subject ??
    kept.find((message) => message.subject?.trim())?.subject ??
    input.draft?.subject ??
    "";
  return sharedConversationSnapshotSchema.parse({
    subject: clip(subject.trim(), LIMITS.textField),
    participants: participants.slice(0, LIMITS.participants),
    messages,
    omittedEarlier: Math.max(0, input.messages.length - kept.length),
  });
}

function postgresCode(error: unknown): string | undefined {
  let current = error;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object") return undefined;
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

function scopedTargetId(accountEmail: string, targetId: string): string {
  return `mail2-share:${Buffer.from(
    JSON.stringify([accountEmail, targetId]),
  ).toString("base64url")}`;
}

async function activeShare(
  ownerEmail: string,
  accountEmail: string,
  kind: SharedConversationKind,
  targetId: string,
) {
  const [row] = await getDb()
    .select()
    .from(mailSharedConversations)
    .where(
      and(
        eq(mailSharedConversations.ownerEmail, ownerEmail),
        eq(mailSharedConversations.accountEmail, accountEmail),
        eq(mailSharedConversations.kind, kind),
        inArray(mailSharedConversations.targetId, [
          scopedTargetId(accountEmail, targetId),
          targetId,
        ]),
        isNull(mailSharedConversations.revokedAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

function toRecord(
  row: typeof mailSharedConversations.$inferSelect,
): ShareRecord | null {
  if (!row.encryptedToken) return null;
  return {
    token: openShareToken(row.encryptedToken),
    kind: row.kind,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

export async function readOwnShare(input: {
  ownerEmail: string;
  accountEmail: string;
  kind: SharedConversationKind;
  targetId: string;
}): Promise<ShareRecord | null> {
  const row = await activeShare(
    input.ownerEmail,
    input.accountEmail,
    input.kind,
    input.targetId,
  );
  return row ? toRecord(row) : null;
}

/**
 * Returns the owner's live link for the target, creating it on first use. A
 * repeat call returns the same token so copying a link twice never mints two.
 */
export async function ensureShare(input: {
  ownerEmail: string;
  accountEmail: string;
  kind: SharedConversationKind;
  threadId: string;
  targetId: string;
  snapshot: SharedConversationSnapshot;
}): Promise<{ record: ShareRecord; created: boolean }> {
  const existing = await activeShare(
    input.ownerEmail,
    input.accountEmail,
    input.kind,
    input.targetId,
  );
  if (existing) {
    const previous = sharedConversationSnapshotSchema.parse(existing.snapshot);
    const snapshot = {
      ...input.snapshot,
      participants: [
        ...new Set([...input.snapshot.participants, ...previous.participants]),
      ].slice(0, LIMITS.participants),
    };
    const sealed = existing.encryptedToken
      ? null
      : sealShareToken(newShareToken());
    await getDb()
      .update(mailSharedConversations)
      .set({ snapshot, ...sealed })
      .where(eq(mailSharedConversations.id, existing.id));
    const record = toRecord({ ...existing, ...sealed });
    if (!record) throw new Error("Shared conversation link could not be read.");
    return { record, created: false };
  }
  try {
    const token = newShareToken();
    const row = {
      id: randomUUID(),
      ...sealShareToken(token),
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      kind: input.kind,
      threadId: input.threadId,
      targetId: scopedTargetId(input.accountEmail, input.targetId),
      snapshot: input.snapshot,
      createdAt: Date.now(),
      revokedAt: null,
    } satisfies typeof mailSharedConversations.$inferInsert;
    await getDb().insert(mailSharedConversations).values(row);
    return {
      record: {
        token,
        kind: row.kind,
        createdAt: new Date(row.createdAt).toISOString(),
      },
      created: true,
    };
  } catch (error) {
    // 23505: a concurrent share won the live-link index; return its link.
    if (postgresCode(error) !== "23505") throw error;
    const winner = await activeShare(
      input.ownerEmail,
      input.accountEmail,
      input.kind,
      input.targetId,
    );
    const record = winner ? toRecord(winner) : null;
    if (!record) throw error;
    return { record, created: false };
  }
}

/** Revokes only the caller's own live link. Returns whether one was revoked. */
export async function revokeShare(input: {
  ownerEmail: string;
  accountEmail: string;
  kind: SharedConversationKind;
  targetId: string;
}): Promise<boolean> {
  const revoked = await getDb()
    .update(mailSharedConversations)
    .set({ revokedAt: Date.now() })
    .where(
      and(
        eq(mailSharedConversations.ownerEmail, input.ownerEmail),
        eq(mailSharedConversations.accountEmail, input.accountEmail),
        eq(mailSharedConversations.kind, input.kind),
        inArray(mailSharedConversations.targetId, [
          scopedTargetId(input.accountEmail, input.targetId),
          input.targetId,
        ]),
        isNull(mailSharedConversations.revokedAt),
      ),
    )
    .returning({ id: mailSharedConversations.id });
  return revoked.length > 0;
}

type StoredShare =
  | {
      status: "found";
      row: typeof mailSharedConversations.$inferSelect;
      snapshot: SharedConversationSnapshot;
    }
  | { status: "not-found" }
  | { status: "revoked" };

async function loadStoredShare(token: string): Promise<StoredShare> {
  if (!isWellFormedShareToken(token)) return { status: "not-found" };
  const [row] = await getDb()
    .select()
    .from(mailSharedConversations)
    .where(eq(mailSharedConversations.tokenHash, hashShareToken(token)))
    .limit(1);
  if (!row) return { status: "not-found" };
  if (row.revokedAt !== null) return { status: "revoked" };
  const parsed = sharedConversationSnapshotSchema.safeParse(row.snapshot);
  if (!parsed.success) {
    throw new Error("Stored shared conversation snapshot is invalid.");
  }
  return { status: "found", row, snapshot: parsed.data };
}

function listStoredComments(
  row: typeof mailSharedConversations.$inferSelect,
): Promise<ThreadComment[]> {
  return row.kind === "thread"
    ? listSharedThreadComments({
        ownerEmail: row.ownerEmail,
        accountEmail: row.accountEmail,
        threadId: row.threadId,
      })
    : Promise.resolve([]);
}

/**
 * The stored snapshot and comments alone. The public page renders this so a
 * link viewer gets the conversation in the first HTML without a provider read.
 * `readSharedConversation` stays the live path for the API and agent reads.
 */
export async function readStoredSharedConversation(
  token: string,
): Promise<SharedConversationResult> {
  const stored = await loadStoredShare(token);
  if (stored.status !== "found") return stored;
  return {
    status: "found",
    kind: stored.row.kind,
    snapshot: stored.snapshot,
    sharedAt: new Date(stored.row.createdAt).toISOString(),
    comments: await listStoredComments(stored.row),
  };
}

/** Resolves a link token to its snapshot. No identity is involved. */
export async function readSharedConversation(
  token: string,
): Promise<SharedConversationResult> {
  const stored = await loadStoredShare(token);
  if (stored.status !== "found") return stored;
  const { row } = stored;
  const parsed = stored.snapshot;
  const thread = await getGmailThread({
    ownerEmail: row.ownerEmail,
    accountEmail: row.accountEmail,
    threadId: row.threadId,
  }).catch((error: unknown) => {
    if (
      error instanceof GmailReadError &&
      (error.errorCode === "gmail_connection_required" ||
        error.errorCode === "gmail_connection_unavailable" ||
        error.errorCode === "gmail_reconnect_required")
    ) {
      return null;
    }
    throw error;
  });
  if (thread?.messages.length === 0) {
    throw new Error("The shared conversation has no readable messages.");
  }
  const sharedDraft = parsed.messages.find((message) => message.draft);
  const refreshed = thread
    ? buildSharedConversationSnapshot({
        messages: thread.messages,
        subject: parsed.subject,
        invitedParticipants: parsed.participants,
        ...(sharedDraft
          ? {
              draft: {
                subject: parsed.subject,
                to: sharedDraft.to ?? "",
                body: sharedDraft.body,
                fromEmail: sharedDraft.fromEmail,
              },
            }
          : {}),
      })
    : parsed;
  const snapshot =
    sharedDraft && thread
      ? {
          ...refreshed,
          messages: refreshed.messages.map((message) =>
            message.draft ? { ...message, date: sharedDraft.date } : message,
          ),
        }
      : refreshed;
  return {
    status: "found",
    kind: row.kind,
    snapshot,
    sharedAt: new Date(row.createdAt).toISOString(),
    comments: await listStoredComments(row),
  };
}

export async function postSharedConversationComment(input: {
  token: string;
  body: string;
  guestId?: string;
}): Promise<SharedCommentPostResult> {
  if (!isWellFormedShareToken(input.token)) return { status: "not-found" };
  const [row] = await getDb()
    .select()
    .from(mailSharedConversations)
    .where(eq(mailSharedConversations.tokenHash, hashShareToken(input.token)))
    .limit(1);
  if (!row) return { status: "not-found" };
  if (row.revokedAt !== null) return { status: "revoked" };
  if (row.kind !== "thread") return { status: "not-commentable" };
  return {
    status: "posted",
    comment: await addThreadComment({
      ownerEmail: row.ownerEmail,
      accountEmail: row.accountEmail,
      authorEmail: input.guestId ? `Guest ${input.guestId}` : "Guest",
      threadId: row.threadId,
      body: input.body,
      isPublic: true,
    }),
  };
}
