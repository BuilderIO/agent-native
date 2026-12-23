import {
  SimpleTextAttachmentAdapter,
  type PendingAttachment,
} from "@assistant-ui/react";

const BASE_DOCUMENT_ATTACHMENT_ACCEPT = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  ".pdf",
  ".pptx",
  ".docx",
  ".xlsx",
  ".xls",
];

export const PROMPT_DOCUMENT_ATTACHMENT_ACCEPT =
  BASE_DOCUMENT_ATTACHMENT_ACCEPT.join(",");

export const CHAT_DOCUMENT_ATTACHMENT_ACCEPT = [
  ...BASE_DOCUMENT_ATTACHMENT_ACCEPT,
  "image/svg+xml",
  ".svg",
].join(",");

export const IMAGE_ATTACHMENT_ACCEPT = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
  "image/bmp",
  "image/tiff",
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".heic",
  ".heif",
  ".avif",
  ".bmp",
  ".tif",
  ".tiff",
].join(",");

export const TEXT_ATTACHMENT_ACCEPT = [
  "text/plain",
  "text/html",
  "text/markdown",
  "text/csv",
  "text/xml",
  "text/json",
  "text/css",
  "text/yaml",
  "application/json",
  "application/x-yaml",
  "message/rfc822",
  ".txt",
  ".md",
  ".markdown",
  ".csv",
  ".json",
  ".html",
  ".htm",
  ".css",
  ".xml",
  ".yaml",
  ".yml",
  ".eml",
].join(",");

export const MAX_TEXT_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const MAX_REQUEST_BODY_BYTES = 4.5 * 1024 * 1024;
const MAX_NON_ATTACHMENT_BODY_BYTES = 1 * 1024 * 1024;

export const MAX_ESTIMATED_BODY_BYTES =
  MAX_REQUEST_BODY_BYTES - MAX_NON_ATTACHMENT_BODY_BYTES;

export function estimateAttachmentBodyBytes(values: string[]): number {
  const encodedBytes = new TextEncoder();
  const jsonBytes = values.reduce(
    (sum, value) => sum + encodedBytes.encode(JSON.stringify(value)).byteLength,
    0,
  );
  return jsonBytes * 1.15;
}

export function formatOversizedTextAttachmentError(
  name: string,
  size: number,
): string {
  const mb = (size / 1024 / 1024).toFixed(1);
  const maxMb = (MAX_TEXT_ATTACHMENT_BYTES / 1024 / 1024).toFixed(1);
  return `"${name}" is ${mb} MB - text attachments are capped at ${maxMb} MB to stay within message limits. Please reduce the file size or split it into smaller parts.`;
}

export function formatAttachmentError(
  error: unknown,
  fallback: string,
  unsupportedType = fallback,
): string {
  const message = error instanceof Error ? error.message.trim() : "";
  if (
    message === "No matching adapter found for file" ||
    /^File type .* is not accepted\. Accepted types: /.test(message)
  ) {
    return unsupportedType;
  }
  return message || fallback;
}

export class TextAttachmentAdapter extends SimpleTextAttachmentAdapter {
  public override accept = TEXT_ATTACHMENT_ACCEPT;

  public override async add(state: { file: File }): Promise<PendingAttachment> {
    if (state.file.size > MAX_TEXT_ATTACHMENT_BYTES) {
      throw new Error(
        formatOversizedTextAttachmentError(state.file.name, state.file.size),
      );
    }
    return { ...(await super.add(state)), id: crypto.randomUUID() };
  }

  public override async send(
    attachment: Parameters<SimpleTextAttachmentAdapter["send"]>[0],
  ) {
    if (attachment.file.size > MAX_TEXT_ATTACHMENT_BYTES) {
      throw new Error(
        formatOversizedTextAttachmentError(
          attachment.file.name,
          attachment.file.size,
        ),
      );
    }
    return super.send(attachment);
  }
}

const RASTER_IMAGE_TYPES_BY_EXTENSION: Readonly<Record<string, string>> = {
  avif: "image/avif",
  bmp: "image/bmp",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  tif: "image/tiff",
  tiff: "image/tiff",
  webp: "image/webp",
};

/**
 * The image type of a raster image file, or null for any other file. Falls
 * back to the file name when the browser gives no image type, and leaves SVG
 * out because a model reads it as text.
 */
export function rasterImageContentType(file: File): string | null {
  const type = file.type.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  if (type.startsWith("image/svg")) return null;
  if (type.startsWith("image/")) return type;
  const extension = /\.([a-z]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  return extension
    ? (RASTER_IMAGE_TYPES_BY_EXTENSION[extension] ?? null)
    : null;
}
