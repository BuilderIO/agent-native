import { z } from "zod";

/** Caps that keep a stored snapshot bounded no matter how large the thread is. */
export const SHARED_CONVERSATION_LIMITS = {
  messages: 100,
  attachmentsPerMessage: 20,
  attachmentName: 255,
  bodyChars: 20_000,
  totalBodyChars: 400_000,
  participants: 50,
  textField: 998,
  draftRecipients: 10_000,
} as const;

export const sharedConversationAttachmentRefSchema = z
  .object({
    name: z.string().max(SHARED_CONVERSATION_LIMITS.attachmentName),
    messageId: z.string().min(1).max(256),
    partId: z.string().min(1).max(256).optional(),
  })
  .strict();

export const sharedConversationMessageSchema = z
  .object({
    from: z.string().max(SHARED_CONVERSATION_LIMITS.textField),
    fromEmail: z.string().max(320),
    to: z.string().max(SHARED_CONVERSATION_LIMITS.draftRecipients).optional(),
    date: z.string().max(64),
    body: z.string().max(SHARED_CONVERSATION_LIMITS.bodyChars),
    truncated: z.boolean(),
    attachments: z
      .array(z.string().max(SHARED_CONVERSATION_LIMITS.attachmentName))
      .max(SHARED_CONVERSATION_LIMITS.attachmentsPerMessage)
      .optional(),
    attachmentRefs: z
      .array(sharedConversationAttachmentRefSchema)
      .max(SHARED_CONVERSATION_LIMITS.attachmentsPerMessage)
      .optional(),
    // A message that is the publisher's unsent draft, shared with the thread.
    draft: z.boolean().optional(),
  })
  .strict();

export const sharedConversationSnapshotSchema = z
  .object({
    subject: z.string().max(SHARED_CONVERSATION_LIMITS.textField),
    participants: z
      .array(z.string().max(320))
      .max(SHARED_CONVERSATION_LIMITS.participants),
    messages: z
      .array(sharedConversationMessageSchema)
      .max(SHARED_CONVERSATION_LIMITS.messages),
    omittedEarlier: z.number().int().min(0),
  })
  .strict();

export type SharedConversationSnapshot = z.infer<
  typeof sharedConversationSnapshotSchema
>;
export type SharedConversationMessage = z.infer<
  typeof sharedConversationMessageSchema
>;

export const sharedConversationCommentSchema = z
  .object({
    id: z.string(),
    threadId: z.string(),
    authorEmail: z.string(),
    body: z.string().max(4000),
    createdAt: z.number(),
    isPublic: z.boolean(),
  })
  .strict();

export type SharedConversationComment = z.infer<
  typeof sharedConversationCommentSchema
>;

export type SharedConversationKind = "thread" | "draft";

/** Where a shared conversation is viewed, relative to the app base path. */
export function sharedConversationPath(token: string): string {
  return `/shared/${encodeURIComponent(token)}`;
}

/** A token that cannot be a real one is a missing page, never a database read. */
export function isWellFormedShareToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(token);
}

export type SharedConversationResult =
  | {
      status: "found";
      kind: SharedConversationKind;
      snapshot: SharedConversationSnapshot;
      sharedAt: string;
      comments: SharedConversationComment[];
    }
  | { status: "revoked" }
  | { status: "not-found" };
