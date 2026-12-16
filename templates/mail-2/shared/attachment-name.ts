/**
 * Attachment identity for message parts.
 *
 * Provider parts can carry a `Content-Disposition: attachment` header without a
 * filename, so the read model used to surface an attachment with an empty name.
 * We derive a stable, type-based default name so the attachment UI and the
 * download path have a usable label. The forward-compose path resolves its own
 * names and does not consume this helper.
 */

import { decodeRfc2047 } from "./mime-encoding.js";

const EXTENSION_BY_MIME_TOKEN: Record<string, string> = {
  json: "json",
  pdf: "pdf",
  html: "html",
  jpeg: "jpg",
  jpg: "jpg",
  gif: "gif",
  plain: "txt",
  png: "png",
  rfc822: "eml",
};

// A MIME type can contain several known tokens (for example
// `application/ld+json`), so the lookup follows a fixed precedence order
// instead of relying on object key order.
const MIME_TOKEN_PRECEDENCE = [
  "json",
  "pdf",
  "html",
  "jpeg",
  "jpg",
  "gif",
  "plain",
  "png",
  "rfc822",
] as const;

const DEFAULT_ATTACHMENT_STEM = "untitled";

export function attachmentExtensionForMimeType(
  mimeType: string | null | undefined,
): string {
  if (!mimeType) return "";
  // Only the `type/subtype` media type carries extension semantics. A `;`
  // begins the parameter list (for example `name="report.pdf"`), whose names
  // and quoted values must never influence the derived extension.
  const mediaType = mimeType.split(";")[0] ?? "";
  const tokens = new Set(
    mediaType
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );
  for (const token of MIME_TOKEN_PRECEDENCE) {
    if (tokens.has(token)) return EXTENSION_BY_MIME_TOKEN[token] ?? "";
  }
  return "";
}

export function defaultAttachmentName(
  mimeType: string | null | undefined,
): string {
  const extension = attachmentExtensionForMimeType(mimeType);
  return extension
    ? `${DEFAULT_ATTACHMENT_STEM}.${extension}`
    : DEFAULT_ATTACHMENT_STEM;
}

export function sanitizeAttachmentFilename(
  filename: string | null | undefined,
): string {
  if (!filename) return "";
  const cleaned = decodeRfc2047(filename)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .replace(/[/\\]+$/, "");
  if (!cleaned) return "";
  const segments = cleaned.split(/[/\\]/);
  const basename = (segments[segments.length - 1] ?? "")
    .replace(/^[A-Za-z]:/, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  return basename;
}

export function resolvedAttachmentName(
  filename: string | null | undefined,
  mimeType: string | null | undefined,
): string {
  const safe = sanitizeAttachmentFilename(filename)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/]+/g, "_")
    .replace(/\.\.+/g, ".");
  return safe || defaultAttachmentName(mimeType);
}
