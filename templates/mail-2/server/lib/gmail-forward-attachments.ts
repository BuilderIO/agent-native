import { z } from "zod";

import { sanitizeAttachmentFilename } from "../../shared/attachment-name.js";
import { GmailAttachmentsSchema } from "../../shared/gmail-outbox.js";
import { extractMimeFilename } from "../../shared/mime-encoding.js";
import { isBase64Url } from "./gmail-base64url.js";
import {
  GMAIL_ATTACHMENT_RESPONSE_BYTES,
  GmailReadError,
  invalidGmailPayload,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";

type Part = {
  filename?: string | undefined;
  mimeType?: string | undefined;
  headers?: Array<{ name: string; value: string }> | undefined;
  body?:
    | {
        data?: string | undefined;
        attachmentId?: string | undefined;
        size?: number | undefined;
      }
    | undefined;
  parts?: Part[] | undefined;
};
const PartSchema: z.ZodType<Part> = z.lazy(() =>
  z
    .object({
      filename: z.string().optional(),
      mimeType: z.string().optional(),
      headers: z
        .array(z.object({ name: z.string(), value: z.string() }))
        .optional(),
      body: z
        .object({
          data: z.string().optional(),
          attachmentId: z.string().optional(),
          size: z.number().int().nonnegative().optional(),
        })
        .optional(),
      parts: z.array(PartSchema).optional(),
    })
    .passthrough(),
);

function fileParts(part: Part): Part[] {
  const headers = part.headers ?? [];
  const disposition = headers
    .find((header) => header.name.toLowerCase() === "content-disposition")
    ?.value.toLowerCase();
  const contentId = headers.some(
    (header) => header.name.toLowerCase() === "content-id",
  );
  if (part.filename || disposition?.startsWith("attachment") || contentId)
    return [part];
  return (part.parts ?? []).flatMap(fileParts);
}

export async function getGmailForwardAttachments(input: {
  ownerEmail: string;
  accountEmail: string;
  messageId: string;
  threadId: string;
}) {
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  const message = invalidGmailPayload(
    z
      .object({ id: z.string(), threadId: z.string(), payload: PartSchema })
      .passthrough(),
    await requestGmailJson(
      connection,
      `/users/me/messages/${encodeURIComponent(input.messageId)}`,
      { format: "full" },
      GMAIL_ATTACHMENT_RESPONSE_BYTES,
    ),
  );
  if (message.id !== input.messageId || message.threadId !== input.threadId)
    throw new GmailReadError(
      "Gmail returned a mismatched message.",
      "gmail_invalid_response",
      502,
    );
  const parts = fileParts(message.payload);
  const ATTACHMENT_CONCURRENCY = 3;
  const attachments: Array<{
    filename: string;
    mimeType: string;
    data: string;
  }> = [];
  for (
    let offset = 0;
    offset < parts.length;
    offset += ATTACHMENT_CONCURRENCY
  ) {
    const batch = parts.slice(offset, offset + ATTACHMENT_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (part, batchIndex) => {
        const index = offset + batchIndex;
        let data = part.body?.data;
        let responseSize: number | undefined;
        if (data === undefined && part.body?.attachmentId) {
          const response = invalidGmailPayload(
            z
              .object({
                data: z.string(),
                size: z.number().int().nonnegative().optional(),
              })
              .passthrough(),
            await requestGmailJson(
              connection,
              `/users/me/messages/${encodeURIComponent(input.messageId)}/attachments/${encodeURIComponent(part.body.attachmentId)}`,
              {},
              GMAIL_ATTACHMENT_RESPONSE_BYTES,
            ),
          );
          data = response.data;
          responseSize = response.size;
        }
        if (data === undefined && part.body?.size === 0) data = "";
        if (data === undefined || !isBase64Url(data))
          throw new GmailReadError(
            "Gmail returned an unreadable attachment.",
            "gmail_invalid_response",
            502,
          );
        const bytes = Buffer.from(data, "base64url");
        if (
          (part.body?.size !== undefined && bytes.length !== part.body.size) ||
          (responseSize !== undefined && bytes.length !== responseSize)
        )
          throw new GmailReadError(
            "Gmail returned an incomplete attachment.",
            "gmail_invalid_response",
            502,
          );
        const rawFilename =
          part.filename || extractMimeFilename(part.headers) || "";
        return {
          filename:
            sanitizeAttachmentFilename(rawFilename) ||
            `attachment-${index + 1}`,
          mimeType:
            part.mimeType &&
            /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(part.mimeType)
              ? part.mimeType
              : "application/octet-stream",
          data: bytes.toString("base64"),
        };
      }),
    );
    attachments.push(...batchResults);
  }
  return invalidGmailPayload(GmailAttachmentsSchema, attachments);
}
