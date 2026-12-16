import { randomUUID } from "node:crypto";

import { sanitizeAttachmentFilename } from "../../shared/attachment-name.js";
import type { GmailSendOperation } from "../../shared/gmail-outbox.js";

function encodeSubject(subject: string): string {
  if (/^[\x20-\x7e]*$/.test(subject) && subject.length <= 980) return subject;
  const chunks: string[] = [];
  let current = "";
  for (const character of subject) {
    if (current && Buffer.byteLength(current + character, "utf8") > 42) {
      chunks.push(current);
      current = "";
    }
    current += character;
  }
  if (current) chunks.push(current);
  return chunks
    .map(
      (chunk) => `=?UTF-8?B?${Buffer.from(chunk, "utf8").toString("base64")}?=`,
    )
    .join("\r\n ");
}

function foldHeader(name: string, value: string): string {
  const prefix = `${name}:`;
  const lines: string[] = [];
  let line = prefix;

  for (const word of value.split(/[ \t]+/)) {
    const candidate = `${line} ${word}`;
    if (line !== prefix && candidate.length > 78) {
      lines.push(line);
      line = ` ${word}`;
    } else {
      line = candidate;
    }
  }

  lines.push(line);
  return lines.join("\r\n");
}

function attachmentFilename(filename: string): string {
  const safeFilename = Buffer.from(
    (sanitizeAttachmentFilename(filename) || "attachment")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .replace(/[\\/]+/g, "_")
      .replace(/\.\.+/g, "."),
    "utf8",
  ).toString("utf8");
  const encoded = encodeURIComponent(safeFilename).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  if (encoded.length <= 60) return `filename*=UTF-8''${encoded}`;
  const segments: string[] = [];
  let current = "";
  for (const token of encoded.match(/%[0-9A-F]{2}|./g) ?? []) {
    if (current.length + token.length > 60) {
      segments.push(current);
      current = "";
    }
    current += token;
  }
  if (current) segments.push(current);
  return segments
    .map(
      (segment, index) =>
        `filename*${index}*=${index === 0 ? "UTF-8''" : ""}${segment}`,
    )
    .join(";\r\n ");
}

export function createGmailRawMessage(
  input: GmailSendOperation,
  messageId?: string,
): string {
  const headers: string[] = [];
  if (messageId) {
    if (!/^<mail\.[0-9a-f-]{36}@agent-native\.invalid>$/.test(messageId))
      throw new Error("Invalid outgoing message identity.");
    headers.push(`Message-ID: ${messageId}`);
  }
  if (input.from) headers.push(foldHeader("From", input.from));
  if (input.to.length) headers.push(foldHeader("To", input.to.join(", ")));
  if (input.cc.length) headers.push(foldHeader("Cc", input.cc.join(", ")));
  if (input.bcc.length) headers.push(foldHeader("Bcc", input.bcc.join(", ")));
  const attachments = input.attachments ?? [];
  const boundary = attachments.length ? `mail-${randomUUID()}` : null;
  const alternativeBoundary =
    input.bodyHtml !== undefined ? `mail-alternative-${randomUUID()}` : null;
  headers.push(
    `Subject: ${encodeSubject(input.subject)}`,
    ...(input.inReplyToRfc822Id
      ? [`In-Reply-To: ${input.inReplyToRfc822Id}`]
      : []),
    ...(input.references ? [foldHeader("References", input.references)] : []),
    "MIME-Version: 1.0",
    ...(boundary
      ? [
          `Content-Type: multipart/mixed; boundary="${boundary}"`,
          "",
          `--${boundary}`,
        ]
      : []),
  );
  const appendTextPart = (
    mimeType: "text/plain" | "text/html",
    body: string,
  ) => {
    headers.push(
      `Content-Type: ${mimeType}; charset="UTF-8"`,
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(body, "utf8")
        .toString("base64")
        .replace(/.{1,76}/g, "$&\r\n")
        .trimEnd(),
    );
  };
  if (alternativeBoundary) {
    headers.push(
      `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,
      "",
      `--${alternativeBoundary}`,
    );
    appendTextPart("text/plain", input.bodyText);
    headers.push(`--${alternativeBoundary}`);
    appendTextPart("text/html", input.bodyHtml!);
    headers.push(`--${alternativeBoundary}--`);
  } else {
    appendTextPart("text/plain", input.bodyText);
  }
  if (boundary) {
    for (const attachment of attachments) {
      headers.push(
        `--${boundary}`,
        `Content-Type: ${attachment.mimeType}`,
        `Content-Disposition: attachment; ${attachmentFilename(attachment.filename)}`,
        "Content-Transfer-Encoding: base64",
        "",
        attachment.data.replace(/.{1,76}/g, "$&\r\n").trimEnd(),
      );
    }
    headers.push(`--${boundary}--`);
  }
  return Buffer.from(headers.join("\r\n"), "utf8").toString("base64url");
}
