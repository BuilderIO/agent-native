import { createHash, randomUUID } from "node:crypto";

import {
  cancelS3ResponseBody,
  rfc3986,
  signedS3Request,
  type FileUploadProvider,
  type SignedS3RequestOptions,
} from "@agent-native/core/file-upload";
import {
  type PrivateBlobHandle,
  type PrivateBlobProvider,
} from "@agent-native/core/private-blob";
import { readAppSecret } from "@agent-native/core/secrets";
import {
  getAppConfig,
  getRequestOrgId,
  prefetchSecrets,
  resolveClipsHostedStorageConfig,
  resolveSecretDetailed,
  type ResolvedSecretDetail,
} from "@agent-native/core/server";

import {
  legacyOrganizationLogoObjectKey,
  ORGANIZATION_LOGO_PURPOSE,
} from "../../shared/organization-logo.js";
import {
  clearStaged,
  clearStagedBefore,
  readStagedRange,
  stageChunk,
  sweepExpiredStaging,
  type MultipartUploadState,
  type StagingObjectStore,
  type StagingUpload,
} from "./multipart-staging.js";
import { checkpointMediaUpload } from "./recording-media-production-context.js";
import {
  CLIPS_HOSTED_UPLOAD_PROVIDER_ID,
  S3_UPLOAD_PROVIDER_ID,
} from "./s3-upload-provider-ids.js";

interface S3Config {
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
  publicBaseUrl: string | null;
  /** The deployment's hosted bucket, not one a workspace saved. */
  hosted?: true;
}

function cleanValue(value: string | null | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

// A hung S3-compatible endpoint (flaky VPN, misconfigured security group that
// accepts the TCP connection but never responds, etc.) would otherwise leave
// finalize-recording — and the request that triggered it — waiting forever.
// PUT gets a generous budget since it uploads the full recording; DELETE is a
// small best-effort cleanup call and can fail fast.
const S3_PUT_TIMEOUT_MS = 120_000;
const S3_DELETE_TIMEOUT_MS = 30_000;
const S3_MULTIPART_MIN_PART_BYTES = 5 * 1024 * 1024;
const S3_MULTIPART_MAX_PARTS = 10_000;
const S3_ORGANIZATION_LOGO_PROVIDER_ID = "clips-s3-organization-logos";

export class S3StorageError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "S3StorageError";
  }
}

function buildS3Config(values: {
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  region?: string;
  publicBaseUrl?: string;
}): S3Config | null {
  const bucket = cleanValue(values.bucket);
  const accessKeyId = cleanValue(values.accessKeyId);
  const secretAccessKey = cleanValue(values.secretAccessKey);
  const endpoint = cleanValue(values.endpoint);
  if (!bucket || !accessKeyId || !secretAccessKey || !endpoint) return null;
  return {
    region: cleanValue(values.region) ?? "auto",
    bucket,
    accessKeyId,
    secretAccessKey,
    endpoint: endpoint.replace(/\/+$/, ""),
    publicBaseUrl:
      cleanValue(values.publicBaseUrl)?.replace(/\/+$/, "") ?? null,
  };
}

function readS3EnvConfig(): S3Config | null {
  return buildS3Config({
    bucket: readS3EnvSecret("S3_BUCKET", "R2_BUCKET"),
    accessKeyId: readS3EnvSecret("S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"),
    secretAccessKey: readS3EnvSecret(
      "S3_SECRET_ACCESS_KEY",
      "R2_SECRET_ACCESS_KEY",
    ),
    endpoint: readS3EnvSecret("S3_ENDPOINT", "R2_ENDPOINT"),
    region: readS3EnvSecret("S3_REGION", "R2_REGION"),
    publicBaseUrl: readS3EnvSecret("S3_PUBLIC_BASE_URL", "R2_PUBLIC_BASE_URL"),
  });
}

function readS3EnvSecret(
  primary: string,
  fallback: string,
): string | undefined {
  return cleanValue(process.env[primary]) ?? cleanValue(process.env[fallback]);
}

const S3_SECRET_KEYS = [
  "S3_BUCKET",
  "R2_BUCKET",
  "S3_ACCESS_KEY_ID",
  "R2_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "R2_SECRET_ACCESS_KEY",
  "S3_ENDPOINT",
  "R2_ENDPOINT",
  "S3_REGION",
  "R2_REGION",
  "S3_PUBLIC_BASE_URL",
  "R2_PUBLIC_BASE_URL",
] as const;

/**
 * Storage settings come from one place: the user, org or workspace that saved
 * the bucket, else the deployment's env. Mixing places field by field could
 * send the deployment's keys to an endpoint a workspace saved, so a setting
 * saved anywhere else leaves storage unconfigured.
 */
function assertS3ReadDeadline(deadline?: number): void {
  if (deadline !== undefined && Date.now() >= deadline) {
    const error = new Error("Recording storage setup timed out.");
    error.name = "TimeoutError";
    throw error;
  }
}

async function readS3Config(deadline?: number): Promise<S3Config | null> {
  assertS3ReadDeadline(deadline);
  await prefetchSecrets(S3_SECRET_KEYS);
  assertS3ReadDeadline(deadline);
  const found = new Map<string, ResolvedSecretDetail>();
  const lookups = S3_SECRET_KEYS.map(async (key) => {
    const detail = await resolveSecretDetailed(key);
    // A self-hosted runtime answers a failed lookup with the env value,
    // which could stand in for a bucket the workspace saved.
    if (detail.lookupFailed) {
      throw detail.cause instanceof Error
        ? detail.cause
        : new Error(`Unable to read configured ${key}`);
    }
    if (cleanValue(detail.value)) found.set(key, detail);
  });
  if (deadline === undefined) {
    await Promise.all(lookups);
  } else {
    const results = await Promise.allSettled(lookups);
    const failed = results.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") throw failed.reason;
    assertS3ReadDeadline(deadline);
  }
  const saved = (detail: ResolvedSecretDetail | undefined) =>
    detail !== undefined && detail.source !== "env";
  const bucket =
    [found.get("S3_BUCKET"), found.get("R2_BUCKET")].find(saved) ??
    found.get("S3_BUCKET") ??
    found.get("R2_BUCKET");
  if (!bucket) return null;
  const fromBucketPlace = (detail: ResolvedSecretDetail | undefined) =>
    detail !== undefined &&
    detail.source === bucket.source &&
    detail.scopeId === bucket.scopeId;
  if (
    [...found.values()].some(
      (detail) => saved(detail) && !fromBucketPlace(detail),
    )
  ) {
    return null;
  }
  const read = (primary: string, fallback: string) =>
    [found.get(primary), found.get(fallback)].find(fromBucketPlace)?.value ??
    undefined;
  return buildS3Config({
    bucket: read("S3_BUCKET", "R2_BUCKET"),
    accessKeyId: read("S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"),
    secretAccessKey: read("S3_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY"),
    endpoint: read("S3_ENDPOINT", "R2_ENDPOINT"),
    region: read("S3_REGION", "R2_REGION"),
    publicBaseUrl: read("S3_PUBLIC_BASE_URL", "R2_PUBLIC_BASE_URL"),
  });
}

function readHostedClipS3Config(): S3Config | null {
  const hostedStorage = getAppConfig().clips.hostedStorage;
  // The flag gates new grants, while pinned hosted recordings still need their
  // bucket credentials for playback, deletion, and uploads already in flight.
  const config = resolveClipsHostedStorageConfig({
    ...hostedStorage,
    enabled: true,
  });
  if (!config) return null;
  const s3Config = buildS3Config({
    bucket: config.bucket,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    endpoint: config.endpoint,
    region: config.region,
  });
  return s3Config ? { ...s3Config, hosted: true } : null;
}

type ClipsS3StorageMode = "own" | "hosted";

function cleanupStorageFingerprint(cfg: S3Config): string {
  return createHash("sha256")
    .update(`${cfg.endpoint}\n${cfg.bucket}`)
    .digest("hex");
}

export async function s3MediaCleanupFingerprint(
  url: string,
  mode: ClipsS3StorageMode,
): Promise<string | null> {
  const cfg = await readS3ConfigForMode(mode);
  return cfg && objectKeyFromUrl(cfg, url)
    ? cleanupStorageFingerprint(cfg)
    : null;
}

export async function deleteS3MediaForCleanup(
  url: string,
  options: {
    storageMode: ClipsS3StorageMode;
    recordingId: string;
    objectKey: string;
    fingerprint?: string | null;
  },
  checkpoint: (fingerprint: string) => Promise<void>,
): Promise<{
  phase: "complete" | "pending" | "blocked";
  reason?: string;
  httpStatus?: number;
}> {
  const cfg = await readS3ConfigForMode(options.storageMode);
  if (!cfg) return { phase: "blocked", reason: "credential_unavailable" };
  if (!options.fingerprint)
    return { phase: "blocked", reason: "storage_binding_unavailable" };
  const key = objectKeyFromUrl(cfg, url);
  if (
    !key ||
    options.objectKey !== `s3:${key}` ||
    !/^clips\/[^/]+(?:\/[^/]+)?$/.test(key) ||
    !isCompletedClipObjectKey(key) ||
    !isRecordingObjectKey(key, options.recordingId)
  )
    return { phase: "blocked", reason: "object_identity_mismatch" };
  const fingerprint = cleanupStorageFingerprint(cfg);
  if (fingerprint !== options.fingerprint)
    return { phase: "blocked", reason: "credential_space_mismatch" };
  await checkpoint(fingerprint);
  const removed = await s3Request(cfg, key, {
    method: "DELETE",
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });
  await cancelS3ResponseBody(removed);
  if (!removed.ok && removed.status !== 404)
    return {
      phase:
        removed.status === 401 || removed.status === 403
          ? "blocked"
          : "pending",
      reason: "delete_unconfirmed",
      httpStatus: removed.status,
    };
  const head = await s3Request(cfg, key, {
    method: "HEAD",
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });
  await cancelS3ResponseBody(head);
  if (head.status !== 404)
    return {
      phase: "pending",
      reason: head.ok ? "still_stored" : "storage_state_unavailable",
      httpStatus: head.status,
    };
  const endpoint = new URL(cfg.endpoint);
  // R2 has neither object versions nor a GetBucketVersioning operation.
  if (
    endpoint.protocol === "https:" &&
    endpoint.hostname.endsWith(".r2.cloudflarestorage.com")
  )
    return { phase: "complete", httpStatus: head.status };
  const versions = await s3Request(cfg, "", {
    method: "GET",
    query: { versioning: "" },
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });
  if (!versions.ok) {
    await cancelS3ResponseBody(versions);
    return {
      phase: "blocked",
      reason: "versioning_unconfirmed",
      httpStatus: versions.status,
    };
  }
  const xml = await versions.text();
  if (/<(?:[A-Za-z0-9_]+:)?Status>\s*(Enabled|Suspended)\s*</.test(xml))
    return { phase: "blocked", reason: "retained_versions" };
  if (
    !/^<(?:[A-Za-z0-9_]+:)?VersioningConfiguration(?:\s[^>]*)?(?:\s*\/>|>\s*<\/(?:[A-Za-z0-9_]+:)?VersioningConfiguration>)$/.test(
      xml.trim().replace(/^<\?xml[^>]*\?>\s*/, ""),
    )
  )
    return { phase: "blocked", reason: "versioning_unconfirmed" };
  return { phase: "complete", httpStatus: head.status };
}

function readS3ConfigForMode(
  mode: ClipsS3StorageMode,
  deadline?: number,
): Promise<S3Config | null> | S3Config | null {
  return mode === "hosted" ? readHostedClipS3Config() : readS3Config(deadline);
}

/** Core's error for a saved secret this process can't decrypt. */
function isUnreadableSecretError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { errorCode?: unknown }).errorCode === "app_secret_unreadable"
  );
}

/**
 * A workspace's logo storage comes from one place: the settings it saved,
 * when it saved any, else the deployment's env. Mixing them field by field
 * could send the deployment's keys to an endpoint the workspace chose. A
 * saved setting that can't be decrypted (its encryption key changed, for
 * example) leaves no logo storage, rather than passing for unsaved.
 */
async function readOrganizationLogoS3Config(
  organizationId: string,
): Promise<S3Config | null> {
  const saved = new Map<string, string>();
  const unreadable: string[] = [];
  await Promise.all(
    S3_SECRET_KEYS.map(async (key) => {
      try {
        const secret = await readAppSecret({
          key,
          scope: "workspace",
          scopeId: organizationId,
        });
        const value = cleanValue(secret?.value);
        if (value) saved.set(key, value);
      } catch (error) {
        if (!isUnreadableSecretError(error)) throw error;
        unreadable.push(key);
      }
    }),
  );
  if (unreadable.length > 0) return null;
  if (saved.size === 0) return readS3EnvConfig();
  const read = (primary: string, fallback: string) =>
    saved.get(primary) ?? saved.get(fallback);
  return buildS3Config({
    bucket: read("S3_BUCKET", "R2_BUCKET"),
    accessKeyId: read("S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"),
    secretAccessKey: read("S3_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY"),
    endpoint: read("S3_ENDPOINT", "R2_ENDPOINT"),
    region: read("S3_REGION", "R2_REGION"),
    publicBaseUrl: read("S3_PUBLIC_BASE_URL", "R2_PUBLIC_BASE_URL"),
  });
}

/**
 * Sends a signed request. The hosted bucket's endpoint is the deployment's
 * own, so like an env endpoint it may use plain HTTP or a private network;
 * endpoints a workspace saved may not.
 */
function s3Request(
  cfg: S3Config,
  key: string,
  options: Omit<SignedS3RequestOptions, "trustedEndpoint">,
): Promise<Response> {
  return signedS3Request(cfg, key, {
    ...options,
    trustedEndpoint: cfg.hosted === true,
  });
}

export class S3MultipartStartError extends Error {
  constructor(readonly status: number) {
    super(`S3 CreateMultipartUpload failed (${status})`);
    this.name = "S3MultipartStartError";
  }
}

async function putObject(
  cfg: S3Config,
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<string> {
  const res = await s3Request(cfg, key, {
    method: "PUT",
    body,
    contentType,
    timeoutMs: S3_PUT_TIMEOUT_MS,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `S3 PutObject failed (${res.status}): ${text || res.statusText}`,
    );
  }
  await cancelS3ResponseBody(res);

  return cfg.publicBaseUrl
    ? `${cfg.publicBaseUrl}/${key}`
    : `${cfg.endpoint}/${cfg.bucket}/${key}`;
}

function withTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function decodeUrlPathSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function keyFromUrlPrefix(rawUrl: URL, rawBase: string): string | null {
  const base = new URL(withTrailingSlash(rawBase));
  if (rawUrl.origin !== base.origin) return null;
  const basePath = withTrailingSlash(base.pathname);
  if (!rawUrl.pathname.startsWith(basePath)) return null;
  const encodedKey = rawUrl.pathname.slice(basePath.length);
  if (!encodedKey) return null;
  return decodeUrlPathSegment(encodedKey);
}

function objectKeyFromUrl(cfg: S3Config, rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  if (cfg.publicBaseUrl) {
    const key = keyFromUrlPrefix(url, cfg.publicBaseUrl);
    if (key) return key;
  }

  const endpoint = new URL(withTrailingSlash(cfg.endpoint));
  if (url.origin !== endpoint.origin) return null;
  const endpointPath = withTrailingSlash(endpoint.pathname);
  const bucketPath = `${endpointPath}${rfc3986(cfg.bucket)}/`;
  if (!url.pathname.startsWith(bucketPath)) return null;
  const encodedKey = url.pathname.slice(bucketPath.length);
  if (!encodedKey) return null;
  return decodeUrlPathSegment(encodedKey);
}

function isCompletedClipObjectKey(key: string): boolean {
  if (!key.startsWith("clips/") || key.length > 1024) return false;
  if (key.includes("\\") || key.includes("\0")) return false;
  const segments = key.split("/");
  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    return false;
  }
  return !key.startsWith("clips/.multipart/") && !key.endsWith(".pending");
}

function safeClipFilename(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function isRecordingObjectKey(key: string, recordingId: string): boolean {
  const safeRecordingId = safeClipFilename(recordingId);
  if (key.startsWith(`clips/${safeRecordingId}/`)) return true;
  const directObjectPrefix = `clips/${safeRecordingId}.`;
  if (!key.startsWith(directObjectPrefix)) return false;
  const extension = key.slice(directObjectPrefix.length);
  return /^[a-zA-Z0-9_-]+$/.test(extension);
}

function isLegacyUnscopedObjectKey(key: string): boolean {
  return /^clips\/\d{13}-[a-z0-9]{8}\.[a-zA-Z0-9_-]+$/.test(key);
}

async function deleteObject(cfg: S3Config, key: string): Promise<void> {
  const res = await s3Request(cfg, key, {
    method: "DELETE",
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });

  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `S3 DeleteObject failed (${res.status}): ${text || res.statusText}`,
    );
  }
  await cancelS3ResponseBody(res);
}

async function getObject(cfg: S3Config, key: string): Promise<Uint8Array> {
  const res = await s3Request(cfg, key, {
    method: "GET",
    timeoutMs: S3_PUT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new S3StorageError(
      `S3 GetObject failed (${res.status}): ${text || res.statusText}`,
      res.status,
    );
  }
  return new Uint8Array(await res.arrayBuffer());
}

function privateLogoKey(organizationId: string, objectId: string): string {
  return `clips/organization-branding/${Buffer.from(organizationId).toString("base64url")}/${objectId}`;
}

function privateLogoHandleKey(handle: PrivateBlobHandle): string | null {
  const organizationId = handle.metadata?.organizationId;
  if (
    typeof organizationId !== "string" ||
    !organizationId ||
    handle.metadata?.purpose !== ORGANIZATION_LOGO_PURPOSE ||
    typeof handle.id !== "string"
  ) {
    return null;
  }
  const prefix = privateLogoKey(organizationId, "").slice(0, -1);
  if (!handle.id.startsWith(`${prefix}/`)) return null;
  const objectId = handle.id.slice(prefix.length + 1);
  return /^[0-9a-f-]{36}\.(?:png|jpe?g|gif|webp)$/i.test(objectId)
    ? handle.id
    : null;
}

const PRIVATE_LOGO_EXTENSIONS: Record<string, string> = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const clipsOrganizationLogoPrivateBlobProvider: PrivateBlobProvider = {
  id: S3_ORGANIZATION_LOGO_PROVIDER_ID,
  name: "Clips organization logo storage",
  // Only logo uploads land here; every other private blob goes to the
  // general provider.
  handles: (request) => request.metadata?.purpose === ORGANIZATION_LOGO_PURPOSE,
  isConfigured: () => readS3EnvConfig() !== null,
  isConfiguredForRequest: async () => {
    const organizationId = getRequestOrgId();
    return organizationId
      ? (await readOrganizationLogoS3Config(organizationId)) !== null
      : false;
  },
  async put(input) {
    const organizationId = input.metadata?.organizationId;
    const extension = input.mimeType
      ? PRIVATE_LOGO_EXTENSIONS[input.mimeType]
      : undefined;
    if (typeof organizationId !== "string" || !organizationId || !extension) {
      throw new Error(
        "Clips logo storage requires an organization and image MIME type",
      );
    }
    const cfg = await readOrganizationLogoS3Config(organizationId);
    if (!cfg) {
      throw new S3StorageError("S3 credentials are not configured", 503);
    }
    const bytes =
      input.data instanceof Uint8Array
        ? input.data
        : new Uint8Array(input.data);
    const objectId = `${crypto.randomUUID()}.${extension}`;
    const id = privateLogoKey(organizationId, objectId);
    await putObject(cfg, id, bytes, input.mimeType!);
    return {
      id,
      provider: S3_ORGANIZATION_LOGO_PROVIDER_ID,
      opaque: true,
      encrypted: false,
      mimeType: input.mimeType,
      size: bytes.byteLength,
      createdAt: new Date().toISOString(),
      metadata: input.metadata,
    };
  },
  async read(handle) {
    const organizationId = handle.metadata?.organizationId;
    const key = privateLogoHandleKey(handle);
    if (!key || typeof organizationId !== "string") {
      throw new Error("Clips organization logo handle is invalid");
    }
    const cfg = await readOrganizationLogoS3Config(organizationId);
    if (!cfg) {
      throw new S3StorageError("S3 credentials are not configured", 503);
    }
    return {
      data: await getObject(cfg, key),
      mimeType: handle.mimeType,
      metadata: handle.metadata,
      handle,
    };
  },
  async delete(handle) {
    const organizationId = handle.metadata?.organizationId;
    const key = privateLogoHandleKey(handle);
    if (!key || typeof organizationId !== "string") {
      throw new Error("Clips organization logo handle is invalid");
    }
    const cfg = await readOrganizationLogoS3Config(organizationId);
    if (!cfg) {
      throw new S3StorageError("S3 credentials are not configured", 503);
    }
    await deleteObject(cfg, key);
    return { deleted: true, provider: S3_ORGANIZATION_LOGO_PROVIDER_ID };
  },
};

export async function fetchS3OrganizationLogoByLegacyUrl(
  url: string,
  organizationId: string,
): Promise<Response | null> {
  const key = legacyOrganizationLogoObjectKey(url);
  if (!key) return null;
  const cfg = await readOrganizationLogoS3Config(organizationId);
  if (!cfg) {
    throw new S3StorageError("S3 credentials are not configured", 503);
  }
  return s3Request(cfg, key, {
    method: "GET",
    timeoutMs: S3_PUT_TIMEOUT_MS,
  });
}

function xmlElement(xml: string, name: string): string | null {
  const match = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  if (!match?.[1]) return null;
  return match[1]
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface S3MultipartPart {
  partNumber: number;
  etag: string;
  sizeBytes?: number;
}

interface S3MultipartMeta {
  storageFingerprint?: string;
  objectKey: string;
  stagingKey: string;
  mimeType: string;
  maxBytes: number;
  pendingBytes: number;
  parts: S3MultipartPart[];
}

function readMultipartMeta(meta: Record<string, unknown>): S3MultipartMeta {
  const objectKey = typeof meta.objectKey === "string" ? meta.objectKey : "";
  const stagingKey = typeof meta.stagingKey === "string" ? meta.stagingKey : "";
  const mimeType = typeof meta.mimeType === "string" ? meta.mimeType : "";
  const maxBytes =
    typeof meta.maxBytes === "number" &&
    Number.isSafeInteger(meta.maxBytes) &&
    meta.maxBytes > 0
      ? meta.maxBytes
      : -1;
  const pendingBytes =
    typeof meta.pendingBytes === "number" &&
    Number.isSafeInteger(meta.pendingBytes) &&
    meta.pendingBytes >= 0
      ? meta.pendingBytes
      : -1;
  const parts = Array.isArray(meta.parts)
    ? meta.parts.filter(
        (part): part is S3MultipartPart =>
          Boolean(part) &&
          typeof part === "object" &&
          Number.isSafeInteger((part as S3MultipartPart).partNumber) &&
          (part as S3MultipartPart).partNumber >= 1 &&
          (part as S3MultipartPart).partNumber <= S3_MULTIPART_MAX_PARTS &&
          typeof (part as S3MultipartPart).etag === "string" &&
          (part as S3MultipartPart).etag.length > 0 &&
          ((part as S3MultipartPart).sizeBytes === undefined ||
            (Number.isSafeInteger((part as S3MultipartPart).sizeBytes) &&
              (part as S3MultipartPart).sizeBytes! > 0)),
      )
    : [];
  if (
    !objectKey.startsWith("clips/") ||
    !stagingKey.startsWith("clips/.multipart/") ||
    !mimeType ||
    maxBytes < 0 ||
    pendingBytes < 0 ||
    parts.length !== (Array.isArray(meta.parts) ? meta.parts.length : -1)
  ) {
    throw new Error("S3 resumable upload session metadata is invalid");
  }
  if (
    meta.storageFingerprint !== undefined &&
    (typeof meta.storageFingerprint !== "string" ||
      !/^[a-f0-9]{64}$/.test(meta.storageFingerprint))
  )
    throw new Error("S3 resumable storage binding is invalid");
  return {
    objectKey,
    stagingKey,
    mimeType,
    maxBytes,
    pendingBytes,
    parts,
    ...(typeof meta.storageFingerprint === "string"
      ? { storageFingerprint: meta.storageFingerprint }
      : {}),
  };
}

function readBoundMultipartMeta(
  cfg: S3Config,
  raw: Record<string, unknown>,
): S3MultipartMeta {
  const meta = readMultipartMeta(raw);
  if (
    meta.storageFingerprint &&
    meta.storageFingerprint !== cleanupStorageFingerprint(cfg)
  )
    throw new Error("S3 resumable storage bucket binding changed");
  return meta;
}

/** Start offset of a data range ("bytes a-b/*"); null for "bytes *\/N". */
function contentRangeStart(contentRange: string): number | null {
  const dataRange = contentRange.match(/^bytes (\d+)-\d+\/(?:\*|\d+)$/);
  if (!dataRange) return null;
  const start = Number(dataRange[1]);
  return Number.isSafeInteger(start) && start >= 0 ? start : null;
}

function contentRangeEndExclusive(contentRange: string): number | null {
  const dataRange = contentRange.match(/^bytes (\d+)-(\d+)\/(?:\*|\d+)$/);
  if (dataRange) {
    const start = Number(dataRange[1]);
    const end = Number(dataRange[2]);
    if (
      Number.isSafeInteger(start) &&
      Number.isSafeInteger(end) &&
      start >= 0 &&
      end >= start
    ) {
      return end + 1;
    }
    return null;
  }
  const closeRange = contentRange.match(/^bytes \*\/(\d+)$/);
  if (!closeRange) return null;
  const total = Number(closeRange[1]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  const combined = new Uint8Array(left.byteLength + right.byteLength);
  combined.set(left, 0);
  combined.set(right, left.byteLength);
  return combined;
}

async function uploadMultipartPart(
  cfg: S3Config,
  uploadId: string,
  meta: S3MultipartMeta,
  bytes: Uint8Array,
): Promise<S3MultipartPart> {
  const partNumber = meta.parts.length + 1;
  if (partNumber > S3_MULTIPART_MAX_PARTS) {
    throw new Error("S3 multipart upload exceeds the 10,000 part limit");
  }
  const res = await s3Request(cfg, meta.objectKey, {
    method: "PUT",
    query: { partNumber: String(partNumber), uploadId },
    body: bytes,
    timeoutMs: S3_PUT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `S3 UploadPart failed (${res.status}): ${text || res.statusText}`,
    );
  }
  const etag = res.headers.get("etag");
  await cancelS3ResponseBody(res);
  if (!etag) throw new Error("S3 UploadPart did not return an ETag");
  return { partNumber, etag, sizeBytes: bytes.byteLength };
}

/** Pending chunks are staged as objects in the upload's own bucket. */
function stagingObjectStore(
  cfg: S3Config,
  contentType: string,
): StagingObjectStore {
  return {
    putObject: async (key, bytes) => {
      await putObject(cfg, key, bytes, contentType);
    },
    getObject: (key) => getObject(cfg, key),
    deleteObject: (key) => deleteObject(cfg, key),
  };
}

function stagingUpload(
  cfg: S3Config,
  uploadId: string,
  meta: S3MultipartMeta,
): StagingUpload {
  return {
    stagingKey: meta.stagingKey,
    uploadId,
    targetKey: meta.objectKey,
    storageFingerprint:
      meta.storageFingerprint ?? cleanupStorageFingerprint(cfg),
  };
}

/**
 * Whether the bucket still holds a multipart upload (ListParts). "gone" means
 * it was completed, aborted, or expired by a lifecycle rule, so it can never
 * resume; anything unclear is "unknown" and keeps its staged chunks.
 */
async function probeMultipartUpload(
  cfg: S3Config,
  targetKey: string,
  uploadId: string,
): Promise<MultipartUploadState> {
  const res = await s3Request(cfg, targetKey, {
    method: "GET",
    query: { "max-parts": "1", uploadId },
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });
  // An unreadable body throws; the sweep then keeps the chunks.
  const body = await res.text();
  if (res.ok && !/<Error(?:\s|>)/.test(body)) return "active";
  if (res.status === 404 || xmlElement(body, "Code") === "NoSuchUpload") {
    return "gone";
  }
  return "unknown";
}

const STAGING_SWEEP_INTERVAL_MS = 10 * 60 * 1000;
const lastStagingSweepAt = new Map<string, number>();

/**
 * Drops pending multipart chunks whose upload storage no longer holds. Runs
 * on session start at most every few minutes per bucket; never throws.
 */
export async function sweepS3MultipartStaging(
  storageMode: ClipsS3StorageMode,
  now: number = Date.now(),
): Promise<{ checked: number; cleared: number }> {
  try {
    const cfg = await readS3ConfigForMode(storageMode);
    if (!cfg) return { checked: 0, cleared: 0 };
    return await sweepExpiredStaging({
      store: stagingObjectStore(cfg, "application/octet-stream"),
      storageFingerprint: cleanupStorageFingerprint(cfg),
      probe: (targetKey, uploadId) =>
        probeMultipartUpload(cfg, targetKey, uploadId),
      now,
    });
  } catch (error) {
    console.warn(
      "[s3-upload] multipart staging sweep failed:",
      error instanceof Error ? error.message : String(error),
    );
    return { checked: 0, cleared: 0 };
  }
}

function scheduleStagingSweep(
  cfg: S3Config,
  storageMode: ClipsS3StorageMode,
): void {
  const fingerprint = cleanupStorageFingerprint(cfg);
  const now = Date.now();
  if (
    now - (lastStagingSweepAt.get(fingerprint) ?? 0) <
    STAGING_SWEEP_INTERVAL_MS
  )
    return;
  lastStagingSweepAt.set(fingerprint, now);
  void sweepS3MultipartStaging(storageMode, now);
}

function publicObjectUrl(cfg: S3Config, key: string): string {
  return cfg.publicBaseUrl
    ? `${cfg.publicBaseUrl}/${key}`
    : `${cfg.endpoint}/${cfg.bucket}/${key}`;
}

async function verifyCompletedMultipartObject(
  cfg: S3Config,
  meta: S3MultipartMeta,
): Promise<boolean> {
  const res = await s3Request(cfg, meta.objectKey, {
    method: "HEAD",
    timeoutMs: S3_DELETE_TIMEOUT_MS,
  });
  if (res.status === 404) {
    await cancelS3ResponseBody(res);
    return false;
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `S3 HeadObject failed (${res.status}): ${text || res.statusText}`,
    );
  }

  // Older sessions lack part sizes, so object existence is their only completion signal.
  const hasAllPartSizes = meta.parts.every(
    (part) => typeof part.sizeBytes === "number",
  );
  if (!hasAllPartSizes) return true;

  const expectedBytes = meta.parts.reduce(
    (total, part) => total + (part.sizeBytes ?? 0),
    0,
  );
  const contentLength = Number(res.headers.get("content-length"));
  await cancelS3ResponseBody(res);
  return Number.isSafeInteger(contentLength) && contentLength === expectedBytes;
}

export async function deleteS3ObjectByUrl(
  url: string,
  options: { storageMode?: ClipsS3StorageMode; recordingId?: string } = {},
): Promise<boolean> {
  const storageMode = options.storageMode ?? "own";
  const cfg = await readS3ConfigForMode(storageMode);
  if (!cfg) return false;
  const key = objectKeyFromUrl(cfg, url);
  if (!key) return false;
  if (
    storageMode === "hosted" &&
    (!options.recordingId ||
      !isCompletedClipObjectKey(key) ||
      !isRecordingObjectKey(key, options.recordingId))
  ) {
    return false;
  }
  await deleteObject(cfg, key);
  return true;
}

/**
 * Whether a URL points inside the configured bucket at all. `false` means an
 * external URL (e.g. an imported Loom thumbnail) that no bucket call can serve
 * or delete; `null` means storage is not configured, so ownership is unknown.
 */
export async function isUrlInS3Storage(
  url: string,
  options: { storageMode?: ClipsS3StorageMode } = {},
): Promise<boolean | null> {
  const cfg = await readS3ConfigForMode(options.storageMode ?? "own");
  if (!cfg) return null;
  return objectKeyFromUrl(cfg, url) !== null;
}

export async function isS3ObjectUrlBoundToRecording(
  url: string,
  recordingId: string,
  options: { storageMode?: ClipsS3StorageMode } = {},
): Promise<boolean | null> {
  const cfg = await readS3ConfigForMode(options.storageMode ?? "own");
  if (!cfg) return null;
  const key = objectKeyFromUrl(cfg, url);
  if (!key) return null;
  return (
    isCompletedClipObjectKey(key) && isRecordingObjectKey(key, recordingId)
  );
}

export async function openS3Recording(
  url: string,
  options: {
    recordingId: string;
    storageMode: ClipsS3StorageMode;
    deadline?: number;
  },
): Promise<
  | ((
      range: string,
      timeoutMs: number,
      signal?: AbortSignal,
    ) => Promise<Response>)
  | null
> {
  assertS3ReadDeadline(options.deadline);
  const cfg = await readS3ConfigForMode(options.storageMode, options.deadline);
  assertS3ReadDeadline(options.deadline);
  if (!cfg) return null;
  const key = objectKeyFromUrl(cfg, url);
  if (
    !key ||
    !options.recordingId ||
    !isCompletedClipObjectKey(key) ||
    !isRecordingObjectKey(key, options.recordingId)
  )
    return null;
  return (range, timeoutMs, signal) =>
    s3Request(cfg, key, { method: "GET", range, timeoutMs, signal });
}

export async function fetchS3ObjectByUrl(
  url: string,
  options: {
    range?: string;
    timeoutMs?: number;
    recordingId: string;
    allowLegacyObjectKey?: boolean;
    storageMode?: ClipsS3StorageMode;
  },
): Promise<Response | null> {
  const cfg = await readS3ConfigForMode(options.storageMode ?? "own");
  if (!cfg) return null;
  const key = objectKeyFromUrl(cfg, url);
  if (
    !key ||
    !isCompletedClipObjectKey(key) ||
    !options.recordingId ||
    (!isRecordingObjectKey(key, options.recordingId) &&
      !(options.allowLegacyObjectKey && isLegacyUnscopedObjectKey(key)))
  ) {
    return null;
  }
  return s3Request(cfg, key, {
    method: "GET",
    range: options.range,
    timeoutMs: options.timeoutMs ?? S3_PUT_TIMEOUT_MS,
  });
}

/**
 * Stored size of a recording-bound object, or null when it cannot be read: an
 * object that is already gone is "unknown", not zero, so a retry never
 * refunds bytes twice.
 */
export async function s3ObjectSizeBytesByUrl(
  url: string,
  options: { recordingId: string; storageMode?: ClipsS3StorageMode },
): Promise<number | null> {
  const response = await fetchS3ObjectByUrl(url, {
    ...options,
    range: "bytes=0-0",
  });
  if (!response) return null;
  await cancelS3ResponseBody(response);
  const total =
    response.status === 206
      ? Number(response.headers.get("content-range")?.match(/\/(\d+)$/)?.[1])
      : response.status === 200
        ? Number(response.headers.get("content-length"))
        : Number.NaN;
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

function createS3FileUploadProvider(
  storageMode: ClipsS3StorageMode,
): FileUploadProvider {
  const id =
    storageMode === "hosted"
      ? CLIPS_HOSTED_UPLOAD_PROVIDER_ID
      : S3_UPLOAD_PROVIDER_ID;
  const name =
    storageMode === "hosted" ? "Clips hosted storage" : "S3-compatible storage";
  return {
    id,
    name,
    // Clips reads objects back through signed requests (`fetchS3ObjectByUrl`),
    // so storage settings can leave the public base URL blank.
    publicBaseUrlOptional: true,
    isConfigured: () =>
      storageMode === "hosted"
        ? readHostedClipS3Config() !== null
        : readS3EnvConfig() !== null,
    isConfiguredForRequest: async () =>
      (await readS3ConfigForMode(storageMode)) !== null,
    upload: async ({ data, filename, mimeType }) => {
      const cfg = await readS3ConfigForMode(storageMode);
      if (!cfg) throw new Error("S3 credentials are not configured");

      const ext = filename?.split(".").pop() ?? "bin";
      const basename = filename?.slice(0, -(ext.length + 1)) || "file";
      const safeBasename = safeClipFilename(basename);
      const stamp = Date.now();
      const objectKey = `clips/${safeBasename}/${stamp}-${randomUUID()}.${ext}`;
      const contentType = mimeType || "application/octet-stream";

      const bytes =
        data instanceof Uint8Array
          ? data
          : new Uint8Array(data as unknown as ArrayBuffer);

      const reference = {
        url: publicObjectUrl(cfg, objectKey),
        provider: id,
        storageFingerprint: cleanupStorageFingerprint(cfg),
      };
      await checkpointMediaUpload({ ...reference, uploadConfirmed: false });
      const publicUrl = await putObject(cfg, objectKey, bytes, contentType);
      await checkpointMediaUpload({ ...reference, uploadConfirmed: true });
      return { url: publicUrl, provider: id };
    },
    resumable: {
      async startSession(filename, mimeType, maxBytes) {
        const cfg = await readS3ConfigForMode(storageMode);
        if (!cfg) throw new Error("S3 credentials are not configured");

        const safeFilename = safeClipFilename(filename);
        if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
          throw new Error("S3 resumable upload requires a positive byte limit");
        }
        scheduleStagingSweep(cfg, storageMode);
        const objectKey = `clips/${safeFilename}`;
        const stagingKey = `clips/.multipart/${safeFilename}.pending`;
        const res = await s3Request(cfg, objectKey, {
          method: "POST",
          query: { uploads: "" },
          contentType: mimeType,
          timeoutMs: S3_PUT_TIMEOUT_MS,
        });
        const body = await res.text();
        if (!res.ok) {
          throw new S3MultipartStartError(res.status);
        }
        const uploadId = xmlElement(body, "UploadId");
        if (!uploadId) {
          throw new Error(
            "S3 CreateMultipartUpload did not return an UploadId",
          );
        }
        return {
          sessionId: uploadId,
          meta: {
            storageFingerprint: cleanupStorageFingerprint(cfg),
            objectKey,
            stagingKey,
            mimeType,
            maxBytes,
            pendingBytes: 0,
            parts: [],
          },
        };
      },

      async relayChunk(session, contentRange, bytes) {
        const cfg = await readS3ConfigForMode(storageMode);
        if (!cfg) throw new Error("S3 credentials are not configured");
        const meta = readBoundMultipartMeta(cfg, session.meta);
        const isFinal = !contentRange.endsWith("/*");
        const rangeEnd = contentRangeEndExclusive(contentRange);
        if (rangeEnd === null) {
          throw new Error(
            "S3 resumable upload received an invalid Content-Range",
          );
        }
        if (rangeEnd > meta.maxBytes) {
          throw new Error(
            `S3 resumable upload exceeds its ${meta.maxBytes} byte limit`,
          );
        }

        // Pending bytes below one part are staged one object per chunk, with
        // references in SQL (see multipart-staging.ts).
        const store = stagingObjectStore(cfg, meta.mimeType);
        const upload = stagingUpload(cfg, session.sessionId, meta);
        const chunkStart = contentRangeStart(contentRange) ?? rangeEnd;
        const pendingStart = chunkStart - meta.pendingBytes;
        if (pendingStart < 0) {
          throw new Error(
            "S3 resumable upload has more pending bytes than its range",
          );
        }
        let pending: Uint8Array = new Uint8Array(0);
        let pendingFromBucket = false;
        if (meta.pendingBytes > 0) {
          const staged = await readStagedRange(
            store,
            upload,
            pendingStart,
            chunkStart,
          );
          if (staged) {
            pending = staged;
          } else {
            // Sessions started before chunk staging kept one staging object.
            pending = await getObject(cfg, meta.stagingKey);
            pendingFromBucket = true;
          }
          if (pending.byteLength !== meta.pendingBytes) {
            throw new Error(
              `S3 resumable staging has ${pending.byteLength} bytes; expected ${meta.pendingBytes}`,
            );
          }
        }
        const combined = concatBytes(pending, bytes);

        if (combined.byteLength === 0) {
          return { ok: true, status: 200 };
        }

        if (!isFinal && combined.byteLength < S3_MULTIPART_MIN_PART_BYTES) {
          if (pendingFromBucket) {
            await stageChunk(store, upload, pendingStart, combined);
          } else {
            await stageChunk(store, upload, chunkStart, bytes);
          }
          if (meta.pendingBytes === 0) {
            await clearStagedBefore(store, upload, chunkStart);
          }
          return {
            ok: true,
            status: 200,
            updatedMeta: { pendingBytes: combined.byteLength },
          };
        }

        const part = await uploadMultipartPart(
          cfg,
          session.sessionId,
          meta,
          combined,
        );
        // Keep this part's own rows until the session records it, so a retry
        // after a failed session write can rebuild the same part. Rows before
        // it already belong to parts the session has recorded.
        await clearStagedBefore(store, upload, pendingStart);
        return {
          ok: true,
          status: 200,
          updatedMeta: {
            pendingBytes: 0,
            parts: [...meta.parts, part],
          },
        };
      },

      async completeSession(session) {
        const cfg = await readS3ConfigForMode(storageMode);
        if (!cfg) throw new Error("S3 credentials are not configured");
        const meta = readBoundMultipartMeta(cfg, session.meta);
        const clearPendingChunks = () =>
          clearStaged(
            stagingObjectStore(cfg, meta.mimeType),
            stagingUpload(cfg, session.sessionId, meta),
          );
        const reference = {
          url: publicObjectUrl(cfg, meta.objectKey),
          provider: id,
          ...(meta.storageFingerprint
            ? { storageFingerprint: meta.storageFingerprint }
            : {}),
        };
        const completed = async () => {
          await checkpointMediaUpload({ ...reference, uploadConfirmed: true });
          return reference.url;
        };
        if (meta.pendingBytes > 0) {
          throw new Error(
            "S3 multipart upload still has an uncommitted final part",
          );
        }
        if (meta.parts.length === 0) {
          throw new Error("Cannot complete an empty S3 multipart upload");
        }
        const manifest =
          "<CompleteMultipartUpload>" +
          meta.parts
            .map(
              (part) =>
                `<Part><PartNumber>${part.partNumber}</PartNumber><ETag>${xmlEscape(part.etag)}</ETag></Part>`,
            )
            .join("") +
          "</CompleteMultipartUpload>";
        await checkpointMediaUpload({ ...reference, uploadConfirmed: false });
        // CompleteMultipartUpload is not idempotent; retries verify the deterministic object instead.
        // A lost response body is as ambiguous as a failed request: S3 may have completed.
        let res: Response;
        let body: string;
        try {
          res = await s3Request(cfg, meta.objectKey, {
            method: "POST",
            query: { uploadId: session.sessionId },
            body: new TextEncoder().encode(manifest),
            contentType: "application/xml",
            timeoutMs: S3_PUT_TIMEOUT_MS,
          });
          body = await res.text();
        } catch (error) {
          try {
            if (await verifyCompletedMultipartObject(cfg, meta)) {
              await clearPendingChunks();
              await deleteObject(cfg, meta.stagingKey).catch((cleanupError) => {
                console.warn(
                  "[s3-upload] failed to delete multipart staging object:",
                  cleanupError instanceof Error
                    ? cleanupError.message
                    : String(cleanupError),
                );
              });
              return completed();
            }
          } catch (verificationError) {
            console.warn(
              "[s3-upload] completion reconciliation failed:",
              verificationError,
            );
          }
          throw new Error(
            `S3 CompleteMultipartUpload failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        if (!res.ok || /<Error(?:\s|>)/.test(body)) {
          if (
            xmlElement(body, "Code") === "NoSuchUpload" &&
            (await verifyCompletedMultipartObject(cfg, meta))
          ) {
            await clearPendingChunks();
            await deleteObject(cfg, meta.stagingKey).catch((err) => {
              console.warn(
                "[s3-upload] failed to delete multipart staging object:",
                err instanceof Error ? err.message : String(err),
              );
            });
            return completed();
          }
          throw new Error(
            `S3 CompleteMultipartUpload failed (${res.status}): ${body || res.statusText}`,
          );
        }
        await clearPendingChunks();
        await deleteObject(cfg, meta.stagingKey).catch((err) => {
          console.warn(
            "[s3-upload] failed to delete multipart staging object:",
            err instanceof Error ? err.message : String(err),
          );
        });
        return completed();
      },

      async abortSession(session) {
        const cfg = await readS3ConfigForMode(storageMode);
        if (!cfg) throw new Error("S3 credentials are not configured");
        const meta = readBoundMultipartMeta(cfg, session.meta);
        const clearPendingChunks = () =>
          clearStaged(
            stagingObjectStore(cfg, meta.mimeType),
            stagingUpload(cfg, session.sessionId, meta),
          );
        const abortRes = await s3Request(cfg, meta.objectKey, {
          method: "DELETE",
          query: { uploadId: session.sessionId },
          timeoutMs: S3_DELETE_TIMEOUT_MS,
        });
        if (!abortRes.ok && abortRes.status !== 404) {
          const body = await abortRes.text();
          throw new Error(
            `S3 AbortMultipartUpload failed (${abortRes.status}): ${body || abortRes.statusText}`,
          );
        }
        await cancelS3ResponseBody(abortRes);
        // A 404 also means CompleteMultipartUpload already consumed this
        // session; its object then sits at the deterministic key, unlinked.
        if (
          abortRes.status === 404 &&
          (await verifyCompletedMultipartObject(cfg, meta))
        ) {
          await deleteObject(cfg, meta.objectKey);
        }
        await clearPendingChunks();
        await deleteObject(cfg, meta.stagingKey).catch((err) => {
          console.warn(
            "[s3-upload] failed to delete aborted multipart staging object:",
            err instanceof Error ? err.message : String(err),
          );
        });
      },
    },
  };
}

export const s3FileUploadProvider = createS3FileUploadProvider("own");
export const clipsHostedFileUploadProvider =
  createS3FileUploadProvider("hosted");
