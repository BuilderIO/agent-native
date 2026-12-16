import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  invalidGmailPayload,
  requireMail2GmailReadConnection,
  requestGmailJson,
} from "../server/lib/gmail-connection.js";
import {
  buildMimePartsFields,
  GMAIL_MIME_PARTS_DEPTH,
  getGmailThread,
} from "../server/lib/gmail-inbox.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const attachmentBody = z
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
const messagePart: z.ZodType<MessagePart> = z.lazy(() =>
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
      parts: z.array(messagePart).optional(),
    })
    .strict(),
);

function findPart(part: MessagePart, id: string): MessagePart | undefined {
  if (part.partId === id) return part;
  for (const child of part.parts ?? []) {
    const match = findPart(child, id);
    if (match) return match;
  }
  return undefined;
}

export default defineAction({
  description:
    "Read one attachment's bytes (base64url) belonging to a Gmail conversation. List a conversation's attachments with read-mail-thread and pass the message id and partId it returns. Returns the file name, MIME type and data.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      threadId: z.string().min(1).max(256),
      messageId: z.string().min(1).max(256),
      partId: z.string().min(1).max(256),
    })
    .strict(),
  http: { method: "POST" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, threadId, messageId, partId }, ctx) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to view this attachment.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const fromFrontend = (ctx?.caller ?? "frontend") === "frontend";
    const assertSelectedThread = async () => {
      if (!fromFrontend) return;
      const [navigation, selection] = await Promise.all([
        readAppStateForCurrentTab("navigation"),
        readAppStateForCurrentTab("mail-selection"),
      ]);
      if (
        !navigationAllowsMailRead(navigation) ||
        selection?.selectedThreadId !== threadId
      )
        fail("Select this conversation before viewing its attachments.", {
          errorCode: "mail_thread_not_selected",
          statusCode: 409,
        });
    };
    await assertSelectedThread();
    try {
      await ensureMail2Database();
      const detail = await getGmailThread({
        ownerEmail,
        accountEmail,
        threadId,
      });
      const attachment = detail.messages
        .find((message) => message.id === messageId)
        ?.attachments?.find((file) => !file.inline && file.partId === partId);
      const providerAttachmentId = attachment?.attachmentId;
      if (!attachment)
        fail("This attachment is not available in the selected conversation.", {
          errorCode: "mail_attachment_not_found",
          statusCode: 404,
        });
      if (
        attachment.size !== undefined &&
        attachment.size > 3 * 1024 * 1024 - 1024
      )
        fail("This attachment is too large to open here.", {
          errorCode: "mail_attachment_too_large",
          statusCode: 413,
        });
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      let result: z.infer<typeof attachmentBody>;
      if (providerAttachmentId) {
        result = invalidGmailPayload(
          attachmentBody,
          await requestGmailJson(
            connection,
            `/users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(providerAttachmentId)}`,
            {},
            MAX_RESPONSE_BYTES,
          ),
        );
      } else {
        const message = invalidGmailPayload(
          z
            .object({
              id: z.string(),
              threadId: z.string(),
              payload: messagePart,
            })
            .strict(),
          await requestGmailJson(
            connection,
            `/users/me/messages/${encodeURIComponent(messageId)}`,
            {
              format: "full",
              fields: `id,threadId,payload(${buildMimePartsFields(GMAIL_MIME_PARTS_DEPTH, "partId,body(data,size)")})`,
            },
            MAX_RESPONSE_BYTES,
          ),
        );
        if (message.id !== messageId || message.threadId !== threadId)
          fail(
            "This attachment is not available in the selected conversation.",
            { errorCode: "mail_attachment_not_found", statusCode: 404 },
          );
        result = invalidGmailPayload(
          attachmentBody,
          findPart(message.payload, partId)?.body,
        );
      }
      const decoded = Buffer.from(result.data, "base64url");
      if (
        decoded.length !== result.size ||
        decoded.toString("base64url") !== result.data.replace(/=+$/, "")
      )
        fail("The attachment could not be read completely.", {
          errorCode: "mail_attachment_invalid",
          statusCode: 502,
        });
      await assertSelectedThread();
      return {
        data: result.data,
        name: attachment.name,
        type: attachment.type,
      };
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
