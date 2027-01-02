import { ssrfSafeFetch } from "../extensions/url-safety.js";
import { parseBase64DataUrl } from "../shared/data-url.js";
import {
  normalizeImageMediaType,
  reconcileImageBytes,
  reconcilePdfBytes,
} from "./attachment-bytes.js";
import {
  isTextLikeMimeType,
  MAX_TEXT_ATTACHMENT_BYTES,
} from "./attachment-text.js";
import {
  formatBase64CharBudget,
  isInlineReadableDocumentType,
  MAX_INLINE_FILE_BASE64_CHARS,
} from "./inline-attachment-limits.js";
import { findFileUploadProviderOwningUrl } from "./registry.js";

export type OwnedUrlReadFailureCode =
  | "invalid-url"
  | "ownership-check-failed"
  | "unowned-url"
  | "fetch-failed"
  | "redirect-rejected"
  | "response-rejected"
  | "request-candidate-limit"
  | "request-byte-limit"
  | "request-time-limit"
  | "empty-response";

export type OwnedImageReadFailureCode =
  | OwnedUrlReadFailureCode
  | "image-too-large"
  | "invalid-image";

export type OwnedFileReadFailureCode =
  | OwnedUrlReadFailureCode
  | "file-too-large"
  | "invalid-file";

export type OwnedAttachmentReadFailureCode =
  | OwnedImageReadFailureCode
  | OwnedFileReadFailureCode;

export type OwnedAttachmentReadFailure =
  | {
      name: string;
      code: OwnedImageReadFailureCode;
      attachmentType: "image";
    }
  | {
      name: string;
      code: OwnedFileReadFailureCode;
      attachmentType: "file";
    };

export type OwnedImageHydrationResult =
  | {
      kind: "hydrated";
      dataUrl: string;
      mediaType: string;
      provider: string;
    }
  | { kind: "failed"; code: Exclude<OwnedImageReadFailureCode, "unowned-url"> }
  | { kind: "unowned"; code: "unowned-url" };

export type OwnedFileHydrationResult =
  | {
      kind: "hydrated";
      dataUrl: string;
      mediaType: string;
      provider: string;
    }
  | { kind: "failed"; code: Exclude<OwnedFileReadFailureCode, "unowned-url"> }
  | { kind: "unowned"; code: "unowned-url" };

// Fetch up to the upload cap, not the inline limit: the server downscales images over the inline limit, so storage-hosted ones stay readable.
export const MAX_OWNED_IMAGE_FETCH_BYTES = 25 * 1024 * 1024;
export const MAX_OWNED_INLINE_FILE_BYTES = Math.floor(
  (MAX_INLINE_FILE_BASE64_CHARS * 3) / 4,
);

export const MAX_OWNED_ATTACHMENT_HYDRATION_CANDIDATES = 6;
export const MAX_OWNED_IMAGE_HYDRATION_CANDIDATES =
  MAX_OWNED_ATTACHMENT_HYDRATION_CANDIDATES;
// The per-request budget must hold one full-size image or that image can never be fetched.
export const MAX_OWNED_ATTACHMENT_HYDRATION_BYTES = MAX_OWNED_IMAGE_FETCH_BYTES;
/**
 * Text and SVG are decoded and shown as a head plus a stored copy, never sent
 * whole, so they get their own per-file cap and request pool; sharing the
 * image/PDF pool would let one large text file starve its sibling images.
 * The composer's AGENT_PROMPT_MAX_TEXT_FILE_BYTES must match the per-file cap,
 * or its chip promises a read the server refuses.
 */
export const MAX_OWNED_TEXT_FILE_BYTES = MAX_TEXT_ATTACHMENT_BYTES;
export const MAX_OWNED_TEXT_HYDRATION_BYTES = 8 * 1024 * 1024;
export const MAX_OWNED_IMAGE_HYDRATION_BYTES =
  MAX_OWNED_ATTACHMENT_HYDRATION_BYTES;
export const OWNED_ATTACHMENT_HYDRATION_TIMEOUT_MS = 20_000;
export const OWNED_IMAGE_HYDRATION_TIMEOUT_MS =
  OWNED_ATTACHMENT_HYDRATION_TIMEOUT_MS;

export interface OwnedAttachmentHydrationBudget {
  deadlineAt: number;
  remainingCandidates: number;
  remainingBytes: number;
  remainingTextBytes: number;
}

export type OwnedAttachmentBytePool = "remainingBytes" | "remainingTextBytes";

export function ownedAttachmentBytePool(
  declaredMediaType: string | undefined,
): OwnedAttachmentBytePool {
  return isTextLikeMimeType(declaredMediaType)
    ? "remainingTextBytes"
    : "remainingBytes";
}

export type OwnedImageHydrationBudget = OwnedAttachmentHydrationBudget;

export function createOwnedAttachmentHydrationBudget(
  now = Date.now(),
): OwnedAttachmentHydrationBudget {
  return {
    deadlineAt: now + OWNED_ATTACHMENT_HYDRATION_TIMEOUT_MS,
    remainingCandidates: MAX_OWNED_ATTACHMENT_HYDRATION_CANDIDATES,
    remainingBytes: MAX_OWNED_ATTACHMENT_HYDRATION_BYTES,
    remainingTextBytes: MAX_OWNED_TEXT_HYDRATION_BYTES,
  };
}

export function claimOwnedAttachmentHydrationCandidate(
  budget: OwnedAttachmentHydrationBudget,
): boolean {
  if (budget.remainingCandidates <= 0) return false;
  budget.remainingCandidates -= 1;
  return true;
}

/** Return a slot claimed for a URL that turned out not to be ours, so foreign URLs never starve owned ones. */
export function releaseOwnedAttachmentHydrationCandidate(
  budget: OwnedAttachmentHydrationBudget,
): void {
  budget.remainingCandidates = Math.min(
    MAX_OWNED_ATTACHMENT_HYDRATION_CANDIDATES,
    budget.remainingCandidates + 1,
  );
}

export const createOwnedImageHydrationBudget =
  createOwnedAttachmentHydrationBudget;

class RequestDeadlineError extends Error {}

function raceWithDeadline<T>(
  value: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) {
    void value.catch(() => {});
    return Promise.reject(new RequestDeadlineError());
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new RequestDeadlineError());
    signal.addEventListener("abort", onAbort, { once: true });
    value.then(
      (result) => {
        signal.removeEventListener("abort", onAbort);
        resolve(result);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function parseOwnedHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) {
      return null;
    }
    return url;
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }
}

async function readResponseBytes(
  response: Response,
  budget: OwnedAttachmentHydrationBudget,
  signal: AbortSignal,
  maxInlineBytes: number,
  oversizedCode: "image-too-large" | "file-too-large",
  pool: OwnedAttachmentBytePool,
): Promise<Uint8Array> {
  const requestBytesAtStart = budget[pool];
  const maxBytes = Math.min(maxInlineBytes, requestBytesAtStart);
  const limitCode =
    requestBytesAtStart < maxInlineBytes
      ? ("request-byte-limit" as const)
      : oversizedCode;

  const contentLength = response.headers.get("content-length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      await response.body?.cancel().catch(() => {});
      throw Object.assign(
        new Error("Image response exceeds its hydration byte limit"),
        {
          code: limitCode,
        },
      );
    }
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("Image response has no body");
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const cancelOnAbort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancelOnAbort, { once: true });
  try {
    if (signal.aborted) cancelOnAbort();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const nextTotalBytes = totalBytes + value.byteLength;
      if (nextTotalBytes > maxBytes) {
        budget[pool] = Math.max(0, requestBytesAtStart - nextTotalBytes);
        await reader.cancel().catch(() => {});
        throw Object.assign(
          new Error("Image response exceeds its hydration byte limit"),
          {
            code: limitCode,
          },
        );
      }
      totalBytes = nextTotalBytes;
      budget[pool] = Math.max(0, requestBytesAtStart - totalBytes);
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener("abort", cancelOnAbort);
    reader.releaseLock();
  }
  if (totalBytes === 0) throw new Error("Attachment response is empty");

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

type OwnedUrlReadResult<
  TooLargeCode extends "image-too-large" | "file-too-large",
> =
  | {
      kind: "read";
      bytes: Uint8Array;
      provider: string;
      responseContentType: string | null;
    }
  | {
      kind: "failed";
      code: Exclude<OwnedUrlReadFailureCode, "unowned-url"> | TooLargeCode;
    }
  | { kind: "unowned"; code: "unowned-url" };

async function readOwnedUrlBytes<
  TooLargeCode extends "image-too-large" | "file-too-large",
>(args: {
  value: string;
  budget: OwnedAttachmentHydrationBudget;
  maxInlineBytes: number;
  oversizedCode: TooLargeCode;
  accept: string;
  /** A zero-byte body is a real empty file, not a failed read. */
  allowEmpty?: boolean;
  pool?: OwnedAttachmentBytePool;
  signal?: AbortSignal;
}): Promise<OwnedUrlReadResult<TooLargeCode>> {
  const pool = args.pool ?? "remainingBytes";
  if (args.signal?.aborted) {
    return { kind: "failed", code: "request-time-limit" };
  }
  const url = parseOwnedHttpsUrl(args.value);
  if (!url) return { kind: "failed", code: "invalid-url" };
  if (args.budget[pool] <= 0) {
    return { kind: "failed", code: "request-byte-limit" };
  }

  const remainingMs = args.budget.deadlineAt - Date.now();
  if (remainingMs <= 0) {
    return { kind: "failed", code: "request-time-limit" };
  }
  const ownershipController = new AbortController();
  const ownershipTimeout = setTimeout(
    () => ownershipController.abort(),
    remainingMs,
  );

  let provider;
  const ownershipSignal = args.signal
    ? AbortSignal.any([ownershipController.signal, args.signal])
    : ownershipController.signal;
  try {
    provider = await raceWithDeadline(
      Promise.resolve().then(() =>
        findFileUploadProviderOwningUrl(url.href, ownershipSignal),
      ),
      ownershipSignal,
    );
  } catch (error) {
    return {
      kind: "failed",
      code:
        error instanceof RequestDeadlineError
          ? "request-time-limit"
          : "ownership-check-failed",
    };
  } finally {
    clearTimeout(ownershipTimeout);
  }
  if (args.signal?.aborted) {
    return { kind: "failed", code: "request-time-limit" };
  }
  if (!provider) return { kind: "unowned", code: "unowned-url" };

  const fetchRemainingMs = args.budget.deadlineAt - Date.now();
  if (fetchRemainingMs <= 0) {
    return { kind: "failed", code: "request-time-limit" };
  }
  const fetchController = new AbortController();
  const fetchTimeout = setTimeout(
    () => fetchController.abort(),
    fetchRemainingMs,
  );

  let response: Response;
  const fetchSignal = args.signal
    ? AbortSignal.any([fetchController.signal, args.signal])
    : fetchController.signal;
  try {
    const trustedPrivateOrigins = provider.trustedPrivateOriginsForOwnedUrl;
    const allowedPrivateOrigins = trustedPrivateOrigins
      ? await raceWithDeadline(
          Promise.resolve().then(() =>
            trustedPrivateOrigins.call(provider, url.href, fetchSignal),
          ),
          fetchSignal,
        )
      : [];
    response = await raceWithDeadline(
      ssrfSafeFetch(
        url.href,
        {
          method: "GET",
          headers: { Accept: args.accept },
          credentials: "omit",
          redirect: "manual",
          signal: fetchSignal,
        },
        {
          followRedirects: false,
          requireDispatcher: true,
          allowedPrivateOrigins,
        },
      ),
      fetchSignal,
    );
  } catch (error) {
    return {
      kind: "failed",
      code:
        error instanceof RequestDeadlineError || fetchSignal.aborted
          ? "request-time-limit"
          : "fetch-failed",
    };
  } finally {
    clearTimeout(fetchTimeout);
  }

  if (response.status >= 300 && response.status < 400) {
    void response.body?.cancel().catch(() => {});
    return { kind: "failed", code: "redirect-rejected" };
  }
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    return { kind: "failed", code: "response-rejected" };
  }

  let bytes: Uint8Array;
  const bodyController = new AbortController();
  const bodyTimeout = setTimeout(
    () => bodyController.abort(),
    Math.max(0, args.budget.deadlineAt - Date.now()),
  );
  const bodySignal = args.signal
    ? AbortSignal.any([bodyController.signal, args.signal])
    : bodyController.signal;
  try {
    bytes = await raceWithDeadline(
      readResponseBytes(
        response,
        args.budget,
        bodySignal,
        args.maxInlineBytes,
        args.oversizedCode,
        pool,
      ),
      bodySignal,
    );
  } catch (error) {
    if (error instanceof RequestDeadlineError) {
      void response.body?.cancel().catch(() => {});
      return { kind: "failed", code: "request-time-limit" };
    }
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error.code === args.oversizedCode || error.code === "request-byte-limit")
    ) {
      return {
        kind: "failed",
        code: error.code as TooLargeCode | "request-byte-limit",
      };
    }
    if (
      error instanceof Error &&
      error.message === "Attachment response is empty"
    ) {
      if (args.allowEmpty) {
        return {
          kind: "read",
          bytes: new Uint8Array(0),
          provider: provider.id,
          responseContentType: response.headers.get("content-type"),
        };
      }
      return { kind: "failed", code: "empty-response" };
    }
    return { kind: "failed", code: "fetch-failed" };
  } finally {
    clearTimeout(bodyTimeout);
  }
  if (Date.now() >= args.budget.deadlineAt) {
    return { kind: "failed", code: "request-time-limit" };
  }

  return {
    kind: "read",
    bytes,
    provider: provider.id,
    responseContentType: response.headers.get("content-type"),
  };
}

/**
 * Hydrate only HTTPS URLs positively claimed by configured upload storage.
 * A public URL is still untrusted input: never follow redirects or send caller
 * credentials, and bound the streamed response before it reaches a model.
 */
export async function hydrateOwnedImageUrl(
  value: string,
  declaredMediaType?: string,
  budget?: OwnedAttachmentHydrationBudget,
  signal?: AbortSignal,
): Promise<OwnedImageHydrationResult> {
  const hydrationBudget = budget ?? createOwnedAttachmentHydrationBudget();
  const result = await readOwnedUrlBytes({
    value,
    budget: hydrationBudget,
    maxInlineBytes: MAX_OWNED_IMAGE_FETCH_BYTES,
    oversizedCode: "image-too-large",
    accept: "image/jpeg, image/png, image/gif, image/webp",
    signal,
  });
  if (result.kind !== "read") return result;

  const base64 = Buffer.from(result.bytes).toString("base64");
  const responseMediaType = normalizeImageMediaType(
    result.responseContentType ?? undefined,
  );
  const fallbackMediaType = normalizeImageMediaType(declaredMediaType);
  const declared = responseMediaType ?? fallbackMediaType ?? "unknown";
  const verdict = reconcileImageBytes({ base64, declared });
  if (verdict.kind !== "ok") {
    return { kind: "failed", code: "invalid-image" };
  }

  const parsed = parseBase64DataUrl(
    `data:${verdict.mediaType};base64,${base64}`,
  );
  if (!parsed) return { kind: "failed", code: "invalid-image" };

  return {
    kind: "hydrated",
    dataUrl: `data:${verdict.mediaType};base64,${parsed.data}`,
    mediaType: verdict.mediaType,
    provider: result.provider,
  };
}

export async function hydrateOwnedFileUrl(
  value: string,
  declaredMediaType: string | undefined,
  fileName: string | undefined,
  budget?: OwnedAttachmentHydrationBudget,
): Promise<OwnedFileHydrationResult> {
  const hydrationBudget = budget ?? createOwnedAttachmentHydrationBudget();
  const result = await readOwnedUrlBytes({
    value,
    budget: hydrationBudget,
    maxInlineBytes: isTextLikeMimeType(declaredMediaType)
      ? MAX_OWNED_TEXT_FILE_BYTES
      : MAX_OWNED_INLINE_FILE_BYTES,
    allowEmpty: isTextLikeMimeType(declaredMediaType),
    pool: ownedAttachmentBytePool(declaredMediaType),
    oversizedCode: "file-too-large",
    accept:
      "application/pdf, text/*, application/json, application/xml, application/yaml, application/x-yaml, image/svg+xml, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel",
  });
  if (result.kind !== "read") return result;

  const responseMediaType =
    result.responseContentType?.split(";", 1)[0]?.trim().toLowerCase() ||
    undefined;
  const declared = declaredMediaType?.split(";", 1)[0]?.trim().toLowerCase();
  // The size cap above was picked from the declared text type, so a
  // provider's own guess (application/x-sh for a .sh file) must not turn that
  // text into an unreadable document.
  const mediaType =
    responseMediaType === "application/octet-stream" ||
    (isTextLikeMimeType(declared) && !isTextLikeMimeType(responseMediaType))
      ? declared
      : (responseMediaType ?? declared);
  if (!mediaType || !isInlineReadableDocumentType(mediaType, fileName)) {
    return { kind: "failed", code: "invalid-file" };
  }

  const base64 = Buffer.from(result.bytes).toString("base64");
  if (
    mediaType === "application/pdf" &&
    reconcilePdfBytes({ base64, declared: mediaType }).kind !== "ok"
  ) {
    return { kind: "failed", code: "invalid-file" };
  }

  return {
    kind: "hydrated",
    dataUrl: `data:${mediaType};base64,${base64}`,
    mediaType,
    provider: result.provider,
  };
}

export function describeOwnedImageReadFailure(
  code: OwnedImageReadFailureCode,
): string {
  switch (code) {
    case "invalid-url":
      return "the storage URL was not a valid HTTPS URL";
    case "ownership-check-failed":
      return "the configured storage provider could not verify the URL";
    case "unowned-url":
      return "the URL does not belong to a configured upload provider";
    case "fetch-failed":
      return "the storage provider did not return readable image bytes";
    case "redirect-rejected":
      return "the storage provider redirected the image request";
    case "response-rejected":
      return "the storage provider rejected the image request";
    case "image-too-large":
      return `the image exceeds the ${MAX_OWNED_IMAGE_FETCH_BYTES / 1024 / 1024} MB upload limit`;
    case "request-candidate-limit":
      return "the request reached its limit for checking image attachments";
    case "request-byte-limit":
      return "the request reached its total downloaded image byte limit";
    case "request-time-limit":
      return "the shared image-reading time limit for this request expired";
    case "empty-response":
      return "the storage provider returned an empty image";
    case "invalid-image":
      return "the stored bytes were not a complete JPEG, PNG, GIF, or WebP image";
  }
}

export function describeOwnedFileReadFailure(
  code: OwnedFileReadFailureCode,
): string {
  switch (code) {
    case "invalid-url":
      return "the storage URL was not a valid HTTPS URL";
    case "ownership-check-failed":
      return "the configured storage provider could not verify the URL";
    case "unowned-url":
      return "the URL does not belong to a configured upload provider";
    case "fetch-failed":
      return "the storage provider did not return readable file bytes";
    case "redirect-rejected":
      return "the storage provider redirected the file request";
    case "response-rejected":
      return "the storage provider rejected the file request";
    case "file-too-large":
      // One code covers both caps, so name both rather than the one that
      // happens to apply to PDFs.
      return `the file exceeds its reading limit (${(MAX_OWNED_TEXT_FILE_BYTES / (1024 * 1024)).toFixed(1)} MB for text and SVG files, ${formatBase64CharBudget(MAX_INLINE_FILE_BASE64_CHARS)} for PDFs and spreadsheets)`;
    case "request-candidate-limit":
      return "the request reached its limit for checking attachment storage URLs";
    case "request-byte-limit":
      return "the request reached its total downloaded attachment byte limit";
    case "request-time-limit":
      return "the shared attachment-reading time limit for this request expired";
    case "empty-response":
      return "the storage provider returned an empty file";
    case "invalid-file":
      return "the stored bytes were not a supported readable document";
  }
}
