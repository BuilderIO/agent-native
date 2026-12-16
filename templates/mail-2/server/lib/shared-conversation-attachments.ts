import { eq } from "drizzle-orm";
import { z } from "zod";

import { isWellFormedShareToken } from "../../shared/shared-conversation.js";
import { getDb } from "../db/index.js";
import { mailSharedConversations } from "../db/schema.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
  requestGmailJson,
} from "./gmail-connection.js";
import {
  buildMimePartsFields,
  GMAIL_MIME_PARTS_DEPTH,
  getGmailThread,
} from "./gmail-inbox.js";
import { hashShareToken } from "./shared-conversation-token.js";

const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024 - 1024;

const attachmentBodySchema = z
  .object({
    attachmentId: z.string().optional(),
    data: z.string().regex(/^[A-Za-z0-9_-]*={0,2}$/),
    size: z.number().int().nonnegative(),
  })
  .strict();

type MessagePart = {
  partId?: string | undefined;
  body?: { data?: string | undefined; size?: number | undefined } | undefined;
  parts?: MessagePart[] | undefined;
};

const messagePartSchema: z.ZodType<MessagePart> = z.lazy(() =>
  z
    .object({
      partId: z.string().optional(),
      body: z
        .object({
          data: z.string().optional(),
          size: z.number().int().nonnegative().optional(),
        })
        .strict()
        .optional(),
      parts: z.array(messagePartSchema).optional(),
    })
    .strict(),
);

function invalidAttachment(): never {
  throw new GmailReadError(
    "The attachment could not be read completely.",
    "gmail_invalid_response",
    502,
  );
}

function findPart(part: MessagePart, partId: string): MessagePart | undefined {
  if (part.partId === partId) return part;
  for (const child of part.parts ?? []) {
    const match = findPart(child, partId);
    if (match) return match;
  }
  return undefined;
}

export async function readSharedConversationAttachment(input: {
  token: string;
  messageId: string;
  partId: string;
}): Promise<
  | { status: "found"; name: string; data: Uint8Array }
  | { status: "not-found" | "revoked" }
> {
  if (!isWellFormedShareToken(input.token)) return { status: "not-found" };
  const [share] = await getDb()
    .select()
    .from(mailSharedConversations)
    .where(eq(mailSharedConversations.tokenHash, hashShareToken(input.token)))
    .limit(1);
  if (!share) return { status: "not-found" };
  if (share.revokedAt !== null) return { status: "revoked" };
  if (share.kind !== "thread") return { status: "not-found" };

  const thread = await getGmailThread({
    ownerEmail: share.ownerEmail,
    accountEmail: share.accountEmail,
    threadId: share.threadId,
  });
  const attachment = thread.messages
    .find((message) => message.id === input.messageId)
    ?.attachments?.find((file) => !file.inline && file.partId === input.partId);
  if (!attachment) return { status: "not-found" };
  if (attachment.size !== undefined && attachment.size > MAX_ATTACHMENT_BYTES) {
    throw new GmailReadError(
      "This attachment is too large to open here.",
      "gmail_message_too_large",
      413,
    );
  }

  const connection = await requireMail2GmailReadConnection(
    share.ownerEmail,
    share.accountEmail,
  );
  let result: z.infer<typeof attachmentBodySchema>;
  if (attachment.attachmentId) {
    const response = await requestGmailJson(
      connection,
      `/users/me/messages/${encodeURIComponent(input.messageId)}/attachments/${encodeURIComponent(attachment.attachmentId)}`,
      {},
      MAX_RESPONSE_BYTES,
    );
    const parsed = attachmentBodySchema.safeParse(response);
    if (!parsed.success) invalidAttachment();
    result = parsed.data;
  } else {
    const response = await requestGmailJson(
      connection,
      `/users/me/messages/${encodeURIComponent(input.messageId)}`,
      {
        format: "full",
        fields: `id,threadId,payload(${buildMimePartsFields(GMAIL_MIME_PARTS_DEPTH, "partId,body(data,size)")})`,
      },
      MAX_RESPONSE_BYTES,
    );
    const parsed = z
      .object({
        id: z.string(),
        threadId: z.string(),
        payload: messagePartSchema,
      })
      .strict()
      .safeParse(response);
    if (
      !parsed.success ||
      parsed.data.id !== input.messageId ||
      parsed.data.threadId !== share.threadId
    )
      return { status: "not-found" };
    const body = findPart(parsed.data.payload, input.partId)?.body;
    const attachmentData = attachmentBodySchema.safeParse(body);
    if (!attachmentData.success) invalidAttachment();
    result = attachmentData.data;
  }

  const data = Buffer.from(result.data, "base64url");
  if (
    result.size > MAX_ATTACHMENT_BYTES ||
    data.length !== result.size ||
    data.toString("base64url") !== result.data.replace(/=+$/, "")
  )
    invalidAttachment();
  return { status: "found", name: attachment.name, data };
}
