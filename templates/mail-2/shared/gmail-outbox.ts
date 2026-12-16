import { z } from "zod";

import { isValidRecipientAddress } from "./mail-recipient.js";

export const MAX_GMAIL_THREADS_PER_OPERATION = 100;
export const GmailRecipientSchema = z
  .string()
  .max(320)
  .refine(isValidRecipientAddress);

const ThreadIdsSchema = z
  .array(z.string().min(1).max(256))
  .min(1)
  .max(MAX_GMAIL_THREADS_PER_OPERATION)
  .refine(
    (threadIds) => new Set(threadIds).size === threadIds.length,
    "threadIds must be unique: remove the repeated thread IDs.",
  );

const EmailListSchema = z.array(GmailRecipientSchema).max(100).default([]);

const Rfc822MessageIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(900)
  .refine((value) => /^[\x21-\x7e]+$/.test(value));

const Rfc822ReferencesSchema = z
  .string()
  .trim()
  .min(1)
  .max(8192)
  .refine((value) => /^[\x20-\x7e\t]+$/.test(value))
  .refine((value) => value.split(/[ \t]+/).every((item) => item.length <= 900));

const GmailLabelIdSchema = z.string().trim().min(1).max(256);

export const GmailAttachmentSchema = z
  .object({
    filename: z
      .string()
      .min(1)
      .max(255)
      .refine((value) => !/[\x00-\x1f\x7f]/.test(value)),
    mimeType: z
      .string()
      .max(255)
      .regex(/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i),
    data: z
      .string()
      .max(34_952_536)
      .refine(
        (value) =>
          value.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(value),
      ),
  })
  .strict();

export const GmailAttachmentsSchema = z
  .array(GmailAttachmentSchema)
  .max(100)
  .refine(
    (items) =>
      items.reduce(
        (total, item) =>
          total +
          (item.data.length / 4) * 3 -
          (item.data.endsWith("==") ? 2 : item.data.endsWith("=") ? 1 : 0),
        0,
      ) <=
      25 * 1024 * 1024,
  );

export const OUTGOING_BODY_MAX_CHARS = 250_000;

const GmailSendMessageObjectSchema = z
  .object({
    from: GmailRecipientSchema.optional(),
    to: z.array(GmailRecipientSchema).max(100),
    cc: EmailListSchema,
    bcc: EmailListSchema,
    subject: z
      .string()
      .max(998)
      .refine((value) => !/[\r\n]/.test(value)),
    bodyText: z.string().max(OUTGOING_BODY_MAX_CHARS),
    bodyHtml: z.string().max(OUTGOING_BODY_MAX_CHARS).optional(),
    attachments: GmailAttachmentsSchema.optional(),
    expectedDraft: z
      .object({
        id: z.string().min(1).max(256),
        messageId: z.string().min(1).max(256),
      })
      .strict()
      .optional(),
    threadId: z.string().trim().min(1).max(256).optional(),
    inReplyToRfc822Id: Rfc822MessageIdSchema.optional(),
    references: Rfc822ReferencesSchema.optional(),
    captureReminderBaseline: z.boolean().optional(),
  })
  .strict();

function hasCompleteGmailThreadHeaders(input: {
  threadId?: string | undefined;
  inReplyToRfc822Id?: string | undefined;
  references?: string | undefined;
}): boolean {
  const hasThreadMetadata = Boolean(
    input.threadId || input.inReplyToRfc822Id || input.references,
  );
  return (
    !hasThreadMetadata ||
    Boolean(input.threadId && input.inReplyToRfc822Id && input.references)
  );
}

const gmailThreadHeadersIssue = {
  path: ["threadId"],
  message:
    "Threaded Gmail sends require a thread ID and RFC 822 reply headers.",
};

const hasRecipients = (input: { to: string[]; cc: string[]; bcc: string[] }) =>
  input.to.length + input.cc.length + input.bcc.length > 0;

export const GmailSendMessageSchema = GmailSendMessageObjectSchema.refine(
  hasRecipients,
  { path: ["to"], message: "A recipient is required." },
).refine(hasCompleteGmailThreadHeaders, gmailThreadHeadersIssue);

export const GmailSendOperationSchema = GmailSendMessageObjectSchema.extend({
  type: z.literal("send"),
})
  .strict()
  .refine(hasRecipients, { path: ["to"], message: "A recipient is required." })
  .refine(hasCompleteGmailThreadHeaders, gmailThreadHeadersIssue);

export const GmailOutboxOperationSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("archive"),
      threadIds: ThreadIdsSchema,
      labelId: z
        .string()
        .regex(/^Label_\w+$/)
        .optional()
        .describe("User label ID to add in the same write."),
    })
    .strict(),
  z
    .object({
      type: z.literal("set-unread"),
      threadIds: ThreadIdsSchema,
      unread: z.boolean(),
      readMessageIds: z
        .array(z.string().min(1).max(256))
        .refine((ids) => new Set(ids).size === ids.length)
        .optional(),
      reminderUnread: z
        .object({
          labelId: GmailLabelIdSchema,
          messageIds: z
            .array(z.string().min(1).max(256))
            .min(1)
            .refine((ids) => new Set(ids).size === ids.length),
        })
        .strict()
        .optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("set-starred"),
      threadIds: ThreadIdsSchema,
      starred: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("set-label"),
      threadIds: ThreadIdsSchema,
      labelId: GmailLabelIdSchema,
      change: z.enum(["add", "remove"]),
      moveInbox: z.boolean().optional(),
    })
    .strict()
    .refine(
      (value) =>
        !value.moveInbox || ["TRASH", "SPAM", "MUTE"].includes(value.labelId),
      "Invalid folder label.",
    ),
  z
    .object({
      type: z.literal("move-label"),
      threadIds: ThreadIdsSchema,
      addLabelIds: z
        .array(GmailLabelIdSchema)
        .max(64)
        .refine((ids) => new Set(ids).size === ids.length),
      removeLabelIds: z
        .array(GmailLabelIdSchema)
        .max(64)
        .refine((ids) => new Set(ids).size === ids.length),
    })
    .strict()
    // Overlap is intentional: the same destination id may be added and removed
    // (Spam -> Spam, Trash -> Trash, label -> itself). The ordered executor
    // makes the destination add win, so no disjoint refine is applied here.
    .refine(
      (value) => value.addLabelIds.length + value.removeLabelIds.length > 0,
      "At least one label change is required.",
    ),
  z
    .object({
      type: z.literal("snooze"),
      threadIds: ThreadIdsSchema,
      until: z.string().datetime({ offset: true }),
      replyRule: z.enum(["if-no-reply", "regardless"]).optional(),
      markDone: z.boolean().optional(),
      baselineMessageIds: z
        .array(z.string().min(1).max(256))
        .min(1)
        .max(10000)
        .refine((ids) => new Set(ids).size === ids.length)
        .optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("unsnooze"),
      threadIds: ThreadIdsSchema,
      moveToInbox: z.boolean().optional(),
    })
    .strict(),
  z.object({ type: z.literal("send") }).strict(),
]);

export function folderSiblingLabel(labelId: string): "SPAM" | "TRASH" | null {
  return labelId === "TRASH" ? "SPAM" : labelId === "SPAM" ? "TRASH" : null;
}

export function setLabelFolderDelta(operation: {
  labelId: string;
  change: "add" | "remove";
  moveInbox?: boolean | undefined;
}): { addLabelIds: string[]; removeLabelIds: string[] } {
  const sibling = folderSiblingLabel(operation.labelId);
  if (operation.change === "remove")
    return {
      addLabelIds: operation.moveInbox ? ["INBOX"] : [],
      removeLabelIds: [
        operation.labelId,
        ...(operation.moveInbox && sibling ? [sibling] : []),
      ],
    };
  return {
    addLabelIds: [operation.labelId],
    removeLabelIds: operation.moveInbox
      ? ["INBOX", ...(sibling ? [sibling] : [])]
      : [],
  };
}

export function operationAddsMute(operation: GmailOutboxOperation): boolean {
  return (
    (operation.type === "set-label" &&
      operation.labelId === "MUTE" &&
      operation.change === "add") ||
    (operation.type === "move-label" && operation.addLabelIds.includes("MUTE"))
  );
}

export function partitionSnoozeThreadIds(
  threadIds: string[],
  unsnoozeThreadIds: readonly string[],
): { cancelledThreadIds: string[]; remainingThreadIds: string[] } {
  const unsnoozed = new Set(unsnoozeThreadIds);
  return {
    cancelledThreadIds: threadIds.filter((threadId) => unsnoozed.has(threadId)),
    remainingThreadIds: threadIds.filter(
      (threadId) => !unsnoozed.has(threadId),
    ),
  };
}

export const FlushGmailOutboxSchema = z
  .object({
    accountEmail: z.string().email(),
    clientMutationIds: z
      .array(z.string().uuid())
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    clientSendMutationIds: z
      .array(z.string().uuid())
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    clientSendOperations: z
      .array(
        z
          .object({
            clientMutationId: z.string().uuid(),
            operation: GmailSendOperationSchema,
          })
          .strict(),
      )
      .max(20)
      .optional(),
  })
  .strict()
  .refine((input) => {
    const requestedIds = new Set(input.clientSendMutationIds ?? []);
    return (input.clientSendOperations ?? []).every((item) =>
      requestedIds.has(item.clientMutationId),
    );
  });

export const EnqueueGmailOutboxSchema = z.object({
  accountEmail: z.string().email(),
  clientMutationId: z.string().uuid(),
  expectedConnectionId: z.string().trim().min(1).max(256).optional(),
  operation: GmailOutboxOperationSchema,
});

export type GmailOutboxOperation = z.infer<typeof GmailOutboxOperationSchema>;
export type GmailSendOperation = z.infer<typeof GmailSendOperationSchema>;

export type GmailOutboxStatus =
  | "queued"
  | "processing"
  | "scheduled"
  | "completed"
  | "failed"
  | "uncertain"
  | "cancelled";

/** Selections above one operation's worth of threads are "bulk": paced and announced. */
export const BULK_SELECTION_THRESHOLD = MAX_GMAIL_THREADS_PER_OPERATION;
/** Operations (up to 100 threads each) the client asks the server to run per flush request. */
export const BULK_FLUSH_OPERATIONS_PER_REQUEST = 1;
/** Per-thread Gmail writes one operation keeps in flight at once. */
export const THREAD_WRITE_CONCURRENCY = 8;
