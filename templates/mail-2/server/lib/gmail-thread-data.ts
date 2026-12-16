import { z } from "zod";

import {
  GmailReadError,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";

const conversationDataSchema = z
  .object({
    id: z.string().min(1),
    messages: z.array(z.unknown()),
  })
  .passthrough();

const SOURCE_BYTE_LIMIT = 32 * 1024 * 1024;
const HTML_BODY_BYTE_LIMIT = 5 * 1024 * 1024;
const ATTACHMENT_RESPONSE_BYTE_LIMIT = 8 * 1024 * 1024;
const HTML_HYDRATION_CONCURRENCY = 3;

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function invalidConversationData(
  message = "Gmail returned invalid conversation data. Refresh Mail and try again.",
): never {
  throw new GmailReadError(message, "gmail_invalid_response", 502);
}

function conversationSourceTooLarge(): never {
  return invalidConversationData(
    "This conversation is too large to display as raw data. Choose another conversation.",
  );
}

async function fillConversationHtml(
  conversation: { messages: unknown[] },
  connection: Awaited<ReturnType<typeof requireMail2GmailReadConnection>>,
): Promise<void> {
  let usedBytes = Buffer.byteLength(JSON.stringify(conversation), "utf8");
  if (usedBytes > SOURCE_BYTE_LIMIT) conversationSourceTooLarge();
  const targets: Array<{
    messageId: string;
    attachmentId: string;
    body: Record<string, unknown>;
  }> = [];
  for (const value of conversation.messages) {
    const message = objectValue(value);
    const payload = objectValue(message?.payload);
    if (!message || !payload) continue;
    const pending: unknown[] = Array.isArray(payload.parts)
      ? [...payload.parts]
      : [payload];
    for (let index = 0; index < pending.length; index++) {
      const part = objectValue(pending[index]);
      if (!part) continue;
      const body = objectValue(part.body);
      const headers = Array.isArray(part.headers)
        ? part.headers.map(objectValue).filter((header) => header !== undefined)
        : [];
      const attachmentDisposition = headers.some(
        (header) =>
          typeof header.name === "string" &&
          header.name.toLowerCase() === "content-disposition" &&
          typeof header.value === "string" &&
          header.value.toLowerCase().includes("attachment"),
      );
      const wrappedContent = headers.some(
        (header) =>
          typeof header.name === "string" &&
          header.name.toLowerCase().startsWith("content-type") &&
          typeof header.value === "string" &&
          header.value.toLowerCase().includes("application/ms-tnef"),
      );
      const normalizedMimeType =
        typeof part.mimeType === "string"
          ? part.mimeType.trim().toLowerCase()
          : "";
      if (
        typeof message.id === "string" &&
        message.id &&
        normalizedMimeType === "text/html" &&
        (!attachmentDisposition || wrappedContent) &&
        body &&
        !body.data &&
        typeof body.attachmentId === "string" &&
        body.attachmentId &&
        typeof body.size === "number" &&
        body.size <= HTML_BODY_BYTE_LIMIT
      ) {
        targets.push({
          messageId: message.id,
          attachmentId: body.attachmentId,
          body,
        });
      }
      if (
        normalizedMimeType.startsWith("multipart/") &&
        Array.isArray(part.parts)
      ) {
        for (const child of part.parts) pending.push(child);
      }
    }
  }
  if (targets.length > 0) {
    let nextIndex = 0;
    let aborted = false;
    const worker = async () => {
      while (!aborted && nextIndex < targets.length) {
        const target = targets[nextIndex++];
        if (!target) break;
        const availableBytes = SOURCE_BYTE_LIMIT - usedBytes;
        if (availableBytes <= 0) {
          aborted = true;
          conversationSourceTooLarge();
        }
        let attachment: Record<string, unknown> | undefined;
        try {
          attachment = objectValue(
            await requestGmailJson(
              connection,
              "/users/me/messages/" +
                encodeURIComponent(target.messageId) +
                "/attachments/" +
                encodeURIComponent(target.attachmentId),
              {},
              Math.min(ATTACHMENT_RESPONSE_BYTE_LIMIT, availableBytes),
            ),
          );
        } catch (error) {
          aborted = true;
          throw error;
        }
        if (aborted) return;
        if (!attachment || typeof attachment.data !== "string") {
          aborted = true;
          invalidConversationData();
        }
        if (attachment.data) {
          const dataBytes = Buffer.byteLength(
            JSON.stringify(attachment.data),
            "utf8",
          );
          const remainingBytes = SOURCE_BYTE_LIMIT - usedBytes;
          if (
            dataBytes > remainingBytes ||
            dataBytes > ATTACHMENT_RESPONSE_BYTE_LIMIT
          ) {
            aborted = true;
            conversationSourceTooLarge();
          }
          usedBytes += dataBytes;
          target.body.data = attachment.data;
        }
      }
    };
    await Promise.all(
      Array.from(
        { length: Math.min(HTML_HYDRATION_CONCURRENCY, targets.length) },
        worker,
      ),
    );
  }
  if (
    Buffer.byteLength(JSON.stringify(conversation), "utf8") > SOURCE_BYTE_LIMIT
  ) {
    conversationSourceTooLarge();
  }
}

/** Reads the provider representation without persisting message content. */
export async function readGmailThreadData(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  expectedConnectionId?: string;
}): Promise<{ accountEmail: string; threadId: string; source: string }> {
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  if (
    input.expectedConnectionId !== undefined &&
    connection.id !== input.expectedConnectionId
  ) {
    throw new GmailReadError(
      "The Gmail connection changed. Refresh Mail to continue.",
      "gmail_connection_changed",
      409,
    );
  }

  const response = await requestGmailJson(
    connection,
    "/users/me/threads/" + encodeURIComponent(input.threadId),
    { format: "full" },
    SOURCE_BYTE_LIMIT,
  );
  const parsed = conversationDataSchema.safeParse(response);
  if (!parsed.success || parsed.data.id !== input.threadId) {
    throw new GmailReadError(
      "Gmail returned invalid conversation data. Refresh Mail and try again.",
      "gmail_invalid_response",
      502,
    );
  }

  await fillConversationHtml(parsed.data, connection);

  const currentConnection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  if (currentConnection.id !== connection.id) {
    throw new GmailReadError(
      "The Gmail connection changed. Refresh Mail to continue.",
      "gmail_connection_changed",
      409,
    );
  }

  return {
    accountEmail: connection.accountId,
    threadId: input.threadId,
    source: JSON.stringify(response, null, 4),
  };
}
