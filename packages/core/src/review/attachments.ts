import { fail } from "../action.js";
import { getActiveFileUploadProviderForRequest } from "../file-upload/registry.js";
import type { ReviewCommentPolicy } from "./types.js";

/** As many images as one comment keeps. */
export const MAX_REVIEW_IMAGE_ATTACHMENTS = 5;

interface ReviewAttachmentRecord {
  url: string;
  name: string;
  contentType?: string;
  provider?: string;
}

type ImagePolicy = "read" | NonNullable<ReviewCommentPolicy["invalidImages"]>;

export function normalizeReviewImageAttachment(
  value: unknown,
): ReviewAttachmentRecord | null {
  if (!value || typeof value !== "object") return null;
  const attachment = value as Record<string, unknown>;
  const url = attachmentUrl(value);
  if (!url) return null;
  const contentType =
    typeof attachment.contentType === "string"
      ? attachment.contentType.trim().toLowerCase()
      : undefined;
  if (!isReviewImageAttachmentContentType(contentType)) return null;
  const provider =
    typeof attachment.provider === "string"
      ? attachment.provider.trim()
      : undefined;
  const name =
    typeof attachment.name === "string"
      ? attachment.name.trim().slice(0, 200)
      : "";
  return {
    url,
    name: name || "image",
    ...(contentType ? { contentType } : {}),
    ...(provider ? { provider } : {}),
  };
}

function refuseInvalidImage(): never {
  fail("An image could not be saved. Upload it again or remove it and retry.", {
    errorCode: "invalid_comment_image",
  });
}

export async function sanitizeReviewCommentMetadata(
  metadata: Record<string, unknown> | null | undefined,
  policy: ImagePolicy = "read",
): Promise<Record<string, unknown> | null> {
  if (!metadata || !Array.isArray(metadata.attachments)) {
    if (policy === "reject" && metadata?.attachments !== undefined)
      refuseInvalidImage();
    return metadata ?? null;
  }

  let provider:
    | ReturnType<typeof getActiveFileUploadProviderForRequest>
    | undefined;
  const getProvider = () =>
    (provider ??= getActiveFileUploadProviderForRequest());
  const attachments: ReviewAttachmentRecord[] = [];
  for (const value of metadata.attachments) {
    if (policy === "reject" && value && typeof value === "object") {
      const fields = value as Record<string, unknown>;
      if (
        ["name", "contentType", "provider"].some(
          (key) => fields[key] !== undefined && typeof fields[key] !== "string",
        )
      )
        refuseInvalidImage();
    }
    const attachment = normalizeReviewImageAttachment(value);
    if (
      !attachment ||
      !(await isOwnedReviewAttachmentUrl(attachment, getProvider, policy))
    )
      continue;
    attachments.push(attachment);
    if (attachments.length >= MAX_REVIEW_IMAGE_ATTACHMENTS) break;
  }
  if (policy === "reject" && attachments.length !== metadata.attachments.length)
    refuseInvalidImage();

  const next = Object.fromEntries(
    Object.entries(metadata).filter(([key]) => key !== "attachments"),
  );
  if (attachments.length > 0) next.attachments = attachments;
  return next;
}

/**
 * The attachments an edit gives a comment, in the edit's order. Ones the
 * comment already keeps stay as stored, without their checks running again,
 * so a change of upload provider since never drops them. New ones are checked
 * as a new comment's are.
 *
 * An edit only takes out what its author could see. A stored attachment that
 * fails the checks now is left out of every comment list, so no one editing
 * can have taken it out: it stays, after the edit's own. A comment still keeps
 * at most five, and an edit that would leave more is refused.
 */
export async function sanitizeReviewCommentAttachmentEdit(
  attachments: readonly unknown[],
  storedMetadata: Record<string, unknown> | null | undefined,
  invalidImages: ReviewCommentPolicy["invalidImages"] = "omit",
): Promise<Record<string, unknown>[]> {
  const stored = attachmentsByUrl(storedMetadata?.attachments);
  const sanitized = await sanitizeReviewCommentMetadata(
    {
      attachments: attachments.filter((value) => {
        const url = attachmentUrl(value);
        return url === null || !stored.has(url);
      }),
    },
    invalidImages,
  );
  const checked = attachmentsByUrl(sanitized?.attachments);
  const next: Record<string, unknown>[] = [];
  const taken = new Set<string>();
  for (const value of attachments) {
    const url = attachmentUrl(value);
    const attachment = url ? (stored.get(url) ?? checked.get(url)) : undefined;
    if (!url || !attachment || taken.has(url)) continue;
    taken.add(url);
    next.push(attachment);
  }
  // The stored ones a comment list shows, as `list-review-comments` reads them.
  const listed = attachmentsByUrl(
    (await sanitizeReviewCommentMetadata({ attachments: [...stored.values()] }))
      ?.attachments,
  );
  for (const [url, attachment] of stored) {
    if (!listed.has(url) && !taken.has(url)) next.push(attachment);
  }
  if (next.length > MAX_REVIEW_IMAGE_ATTACHMENTS) {
    fail(
      `A comment keeps at most ${MAX_REVIEW_IMAGE_ATTACHMENTS} images, counting ones it already has that can't be shown.`,
      { errorCode: "too_many_images" },
    );
  }
  return next;
}

function attachmentUrl(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const url = (value as Record<string, unknown>).url;
  return typeof url === "string" && url.trim() ? url.trim() : null;
}

function attachmentsByUrl(
  values: unknown,
): Map<string, Record<string, unknown>> {
  const byUrl = new Map<string, Record<string, unknown>>();
  if (!Array.isArray(values)) return byUrl;
  for (const value of values) {
    const url = attachmentUrl(value);
    if (url && !byUrl.has(url)) {
      byUrl.set(url, value as Record<string, unknown>);
    }
  }
  return byUrl;
}

/**
 * Refuses a comment with nothing in it: no text, and no image left once its
 * attachments were checked. An image is a comment on its own.
 */
export function assertReviewCommentHasContent(
  body: string,
  metadata: Record<string, unknown> | null,
): void {
  const images = metadata?.attachments;
  if (body.trim() || (Array.isArray(images) && images.length > 0)) return;
  fail("A comment needs text or an image.", { errorCode: "empty_comment" });
}

function isReviewImageAttachmentContentType(
  contentType: string | undefined,
): boolean {
  return contentType === undefined || contentType.startsWith("image/");
}

async function isOwnedReviewAttachmentUrl(
  { url: value, provider: providerId }: ReviewAttachmentRecord,
  getProvider: () => ReturnType<typeof getActiveFileUploadProviderForRequest>,
  policy: ImagePolicy,
): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(value);
    // coercion-ok: malformed attachment URLs are untrusted and must be dropped.
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const builder =
    url.protocol === "https:" && url.hostname === "cdn.builder.io";
  if (
    builder &&
    (!providerId || (providerId === "builder" && policy !== "omit"))
  ) {
    return true;
  }
  const provider = await getProvider().catch((error: unknown) => {
    if (policy === "omit") throw error;
    return null;
  });
  if (providerId && providerId !== provider?.id) return false;
  if (builder) return true;
  if (!provider?.isOwnedUrl) return false;
  try {
    return Boolean(await provider.isOwnedUrl(value));
    // coercion-ok: provider ownership failures fail closed for persisted media.
  } catch {
    return false;
  }
}
