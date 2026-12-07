/**
 * Shapes shared by the staged-upload routes and the browser client. Nothing
 * here may import Node or server modules: `client/staged-upload.ts` bundles it.
 */

export const STAGED_UPLOAD_ERROR_KINDS = [
  "storage_unavailable",
  "quota_exceeded",
  "expired",
  "not_found",
  "forbidden",
  "too_large",
  "incomplete",
  "hash_mismatch",
  "invalid_request",
] as const;

export type StagedUploadErrorKind = (typeof STAGED_UPLOAD_ERROR_KINDS)[number];

export function isStagedUploadErrorKind(
  value: unknown,
): value is StagedUploadErrorKind {
  return (
    typeof value === "string" &&
    (STAGED_UPLOAD_ERROR_KINDS as readonly string[]).includes(value)
  );
}

export const STAGED_UPLOAD_ROUTE = "/_agent-native/staged-uploads";

export const STAGED_UPLOAD_HANDLE_PREFIX = "staged-upload:";

const STAGED_UPLOAD_HANDLE =
  /^staged-upload:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

export function isStagedUploadHandle(value: unknown): value is string {
  return typeof value === "string" && STAGED_UPLOAD_HANDLE.test(value);
}

export interface StagedUploadLimits {
  /** Largest request body the host accepts, or null when it has no ceiling. */
  transportCeilingBytes: number | null;
  maxUploadBytes: number;
}

export interface StagedUploadStartRequest {
  byteLength: number;
  /** Lowercase hex SHA-256 of the whole file. */
  sha256: string;
  mimeType: string;
  purpose: string;
}

export type StagedUploadStartResponse = StagedUploadLimits &
  (
    | {
        uploadId: string;
        chunkBytes: number;
        chunkCount: number;
        expiresAt: number;
      }
    | { handle: string; expiresAt: number }
  );

export interface StagedUploadFinishResponse {
  handle: string;
  expiresAt: number;
}

export interface StagedUploadErrorBody {
  error: StagedUploadErrorKind;
  message: string;
}
