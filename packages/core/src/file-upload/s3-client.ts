/**
 * The S3-compatible request layer every S3 provider shares: AWS Signature V4
 * signing for header-signed requests and presigned GET links, plus an
 * SSRF-guarded fetch with connect and idle timeouts.
 *
 * Paths are path-style (`/<bucket>/<key>`), which S3, R2, MinIO and Supabase
 * all accept.
 */

import {
  isBlockedExtensionUrlWithDns,
  ssrfSafeFetch,
} from "../extensions/url-safety.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";

export interface S3ClientConfig {
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
}

export type S3Method = "DELETE" | "GET" | "HEAD" | "POST" | "PUT";

export interface SignedS3RequestOptions {
  method: S3Method;
  query?: Record<string, string>;
  body?: Uint8Array;
  contentType?: string;
  /** An HTTP Range header value, such as `bytes=0-1023`. */
  range?: string | undefined;
  timeoutMs: number;
  signal?: AbortSignal | undefined;
  /**
   * The deployment configured this endpoint and its keys (not a workspace),
   * so it may sit on a private network or use plain HTTP. Without it, only
   * the `S3_ENDPOINT`/`R2_ENDPOINT` endpoint with the deployment's own keys
   * may.
   */
  trustedEndpoint?: boolean;
}

export interface PresignS3GetOptions {
  /** Seconds until the link stops working: 1 to 604800 (seven days). */
  expiresInSeconds: number;
  /** Overrides the Content-Type the bucket sends with the object. */
  responseContentType?: string | undefined;
  /** Overrides the Content-Disposition the bucket sends with the object. */
  responseContentDisposition?: string | undefined;
  /** Overrides the Cache-Control the bucket sends with the object. */
  responseCacheControl?: string | undefined;
  /** Signing time; tests pin it. Defaults to now. */
  now?: Date;
  /**
   * The deployment configured this endpoint and its keys (not a workspace),
   * so the link may use plain HTTP, as a local MinIO does. Without it, links
   * need HTTPS.
   */
  trustedEndpoint?: boolean;
}

const MAX_PRESIGN_SECONDS = 7 * 24 * 60 * 60;
const UNSIGNED_PAYLOAD = "UNSIGNED-PAYLOAD";

function cleanValue(value: string | null | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

/**
 * The env-configured S3 endpoint origin, when `endpoint` is exactly it. The
 * deployment chose that endpoint, so it may sit on a private network (a
 * self-hosted MinIO, for example); endpoints saved in workspace settings may
 * not.
 */
export function trustedDeploymentS3Origin(
  endpoint: string,
): string | undefined {
  const configuredEndpoint =
    cleanValue(readDeployCredentialEnv("S3_ENDPOINT")) ??
    cleanValue(readDeployCredentialEnv("R2_ENDPOINT"));
  if (!configuredEndpoint) return undefined;
  if (!URL.canParse(endpoint) || !URL.canParse(configuredEndpoint)) {
    return undefined;
  }
  const endpointUrl = new URL(endpoint);
  const configuredUrl = new URL(configuredEndpoint);
  const normalizePath = (path: string) => path.replace(/\/+$/, "") || "/";
  if (
    endpointUrl.origin !== configuredUrl.origin ||
    normalizePath(endpointUrl.pathname) !==
      normalizePath(configuredUrl.pathname) ||
    endpointUrl.search !== configuredUrl.search ||
    endpointUrl.username !== configuredUrl.username ||
    endpointUrl.password !== configuredUrl.password
  ) {
    return undefined;
  }
  return endpointUrl.origin;
}

/**
 * True when `config` holds the deployment's own S3 settings: the env
 * `S3_ENDPOINT`/`R2_ENDPOINT` and the env keys. A workspace that saved the
 * same endpoint with its own keys doesn't count, so it can't reach that
 * endpoint on a private network or send its keys over plain HTTP.
 */
export function usesDeploymentS3Keys(config: S3ClientConfig): boolean {
  const envAccessKeyId =
    cleanValue(readDeployCredentialEnv("S3_ACCESS_KEY_ID")) ??
    cleanValue(readDeployCredentialEnv("R2_ACCESS_KEY_ID"));
  const envSecretAccessKey =
    cleanValue(readDeployCredentialEnv("S3_SECRET_ACCESS_KEY")) ??
    cleanValue(readDeployCredentialEnv("R2_SECRET_ACCESS_KEY"));
  return (
    trustedDeploymentS3Origin(config.endpoint) !== undefined &&
    envAccessKeyId !== undefined &&
    config.accessKeyId === envAccessKeyId &&
    config.secretAccessKey === envSecretAccessKey
  );
}

/**
 * The slowest an upload may send its body: 32 KiB/s, about 256 kbps. A slow
 * link still finishes, and a hung endpoint still times out.
 */
const MIN_UPLOAD_BYTES_PER_SECOND = 32 * 1024;
/** The most extra time any upload gets, however large its body. */
const MAX_UPLOAD_ALLOWANCE_MS = 15 * 60_000;

function uploadAllowanceMs(body: RequestInit["body"]): number {
  const bytes =
    body instanceof ArrayBuffer || ArrayBuffer.isView(body)
      ? body.byteLength
      : 0;
  return Math.min(
    Math.ceil((bytes / MIN_UPLOAD_BYTES_PER_SECOND) * 1000),
    MAX_UPLOAD_ALLOWANCE_MS,
  );
}

/** Lets the process exit while `timer` waits, where timers support it. */
function unrefTimer(timer: unknown): void {
  if (
    typeof timer === "object" &&
    timer !== null &&
    "unref" in timer &&
    typeof timer.unref === "function"
  ) {
    timer.unref();
  }
}

/**
 * Fetches an S3 URL through the SSRF guard. `timeoutMs` bounds the wait for
 * response headers and then each gap between body chunks, so a hung endpoint
 * can't hold a request open forever. Headers only arrive once an upload's
 * body is sent, so the header wait also allows the body time at 32 KiB/s, up
 * to 15 more minutes.
 */
export async function fetchS3WithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  trustedPrivateOrigin?: string,
): Promise<Response> {
  const controller = new AbortController();
  const signal = init.signal
    ? AbortSignal.any([controller.signal, init.signal])
    : controller.signal;
  signal.throwIfAborted();
  const headersTimeoutMs = timeoutMs + uploadAllowanceMs(init.body);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const createTimeoutError = (elapsedMs: number) => {
    const error = new Error(
      `S3 request timed out after ${elapsedMs}ms: ${init.method ?? "GET"} ${url}`,
    );
    error.name = "TimeoutError";
    return error;
  };
  const clearTimeoutIfRunning = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = undefined;
    }
  };
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      const timeoutError = createTimeoutError(headersTimeoutMs);
      controller.abort(timeoutError);
      reject(timeoutError);
    }, headersTimeoutMs);
  });

  let abortHeaders: (() => void) | undefined;
  const abortPromise = new Promise<never>((_, reject) => {
    abortHeaders = () => reject(signal.reason);
    signal.addEventListener("abort", abortHeaders, { once: true });
  });

  try {
    const request = (async () => {
      const isPrivateDestination = await isBlockedExtensionUrlWithDns(url);
      signal.throwIfAborted();
      const allowedPrivateOrigins =
        isPrivateDestination &&
        trustedPrivateOrigin === new URL(url).origin &&
        trustedPrivateOrigin
          ? [trustedPrivateOrigin]
          : [];
      if (isPrivateDestination && allowedPrivateOrigins.length === 0) {
        throw new Error(
          `SSRF blocked: refusing to fetch private/internal S3 endpoint (${url})`,
        );
      }
      return ssrfSafeFetch(
        url,
        {
          ...init,
          signal,
        },
        {
          followRedirects: false,
          requireDispatcher: true,
          allowedPrivateOrigins,
        },
      );
    })();
    void request.then(
      (response) => {
        if (signal.aborted) void response.body?.cancel().catch(() => {});
      },
      () => {},
    );
    const response = await Promise.race([
      request,
      timeoutPromise,
      abortPromise,
    ]);
    clearTimeoutIfRunning();
    if (abortHeaders) signal.removeEventListener("abort", abortHeaders);
    if (signal.aborted) {
      await response.body?.cancel().catch(() => {});
      throw signal.reason;
    }
    if (!response.body) {
      return response;
    }

    const reader = response.body.getReader();
    let idleTimeout: ReturnType<typeof setTimeout> | undefined;
    let bodyController: ReadableStreamDefaultController<Uint8Array> | undefined;
    let bodySettled = false;
    const clearIdleTimeout = () => {
      if (idleTimeout) {
        clearTimeout(idleTimeout);
        idleTimeout = undefined;
      }
    };
    const abortBody = () => {
      if (bodySettled) return;
      bodySettled = true;
      clearIdleTimeout();
      signal.removeEventListener("abort", abortBody);
      bodyController?.error(signal.reason);
      void reader.cancel(signal.reason).catch(() => {});
    };
    signal.addEventListener("abort", abortBody, { once: true });
    const timeOutBody = () => {
      if (bodySettled) return;
      controller.abort(createTimeoutError(timeoutMs));
    };
    const resetIdleTimeout = () => {
      clearIdleTimeout();
      idleTimeout = setTimeout(timeOutBody, timeoutMs);
      unrefTimer(idleTimeout);
    };
    const body = new ReadableStream<Uint8Array>(
      {
        start(streamController) {
          bodyController = streamController;
          if (signal.aborted) abortBody();
          else resetIdleTimeout();
        },
        async pull(streamController) {
          try {
            signal.throwIfAborted();
            const { done, value } = await reader.read();
            if (bodySettled) return;
            signal.throwIfAborted();
            if (done) {
              bodySettled = true;
              clearIdleTimeout();
              signal.removeEventListener("abort", abortBody);
              streamController.close();
            } else {
              streamController.enqueue(value);
              resetIdleTimeout();
            }
          } catch (error) {
            if (bodySettled) return;
            bodySettled = true;
            clearIdleTimeout();
            signal.removeEventListener("abort", abortBody);
            streamController.error(signal.aborted ? signal.reason : error);
          }
        },
        async cancel(reason) {
          bodySettled = true;
          clearIdleTimeout();
          signal.removeEventListener("abort", abortBody);
          await reader.cancel(reason);
        },
      },
      { highWaterMark: 0 },
    );
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } catch (err) {
    clearTimeoutIfRunning();
    if (abortHeaders) signal.removeEventListener("abort", abortHeaders);
    if (err instanceof Error && err.name === "TimeoutError") {
      throw createTimeoutError(headersTimeoutMs);
    }
    if (err instanceof Error && err.name === "AbortError") {
      const abortError = new Error(
        `S3 request aborted (timeout ${headersTimeoutMs}ms): ${init.method ?? "GET"} ${url}`,
      );
      abortError.name = "AbortError";
      throw abortError;
    }
    throw err;
  }
}

/** Releases a response body the caller doesn't need. */
export async function cancelS3ResponseBody(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}

/**
 * The start of an S3 error response's body, for an error message. It reads
 * at most `maxBytes` and cancels the rest, so an endpoint can't make the app
 * hold a huge or endless error body in memory. If the body fails partway, it
 * returns what arrived, so the caller's error still reports the status.
 */
export async function readS3ErrorText(
  response: Response,
  maxBytes = 1024,
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let remaining = maxBytes;
  try {
    while (remaining > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, remaining);
      remaining -= chunk.byteLength;
      text += decoder.decode(chunk, { stream: true });
    }
  } catch {
    // coercion-ok: the body only adds detail to a failure the caller reports.
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return text + decoder.decode();
}

async function hmac(key: ArrayBuffer, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(message),
  );
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  return toHex(await crypto.subtle.digest("SHA-256", buffer));
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function deriveSigningKey(
  secret: string,
  dateStamp: string,
  region: string,
): Promise<ArrayBuffer> {
  const dateKey = await hmac(
    new TextEncoder().encode(`AWS4${secret}`).buffer as ArrayBuffer,
    dateStamp,
  );
  const regionKey = await hmac(dateKey, region);
  const serviceKey = await hmac(regionKey, "s3");
  return hmac(serviceKey, "aws4_request");
}

/** URI-encodes one value the way SigV4 requires (RFC 3986 unreserved set). */
export function rfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** The canonical path-style URI for an object, refusing dot segments. */
export function s3ObjectUri(
  config: Pick<S3ClientConfig, "bucket">,
  key: string,
) {
  const keySegments = key.split("/");
  if (
    config.bucket.includes("/") ||
    config.bucket.includes("\\") ||
    config.bucket === "." ||
    config.bucket === ".." ||
    keySegments.some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error("S3 object path contains an unsafe URL path segment");
  }
  return `/${rfc3986(config.bucket)}/${keySegments.map(rfc3986).join("/")}`;
}

function canonicalQueryString(query: Record<string, string>): string {
  return Object.entries(query)
    .map(([key, value]) => [rfc3986(key), rfc3986(value)] as const)
    .sort(([leftKey, leftValue], [rightKey, rightValue]) => {
      const left = leftKey === rightKey ? leftValue : leftKey;
      const right = leftKey === rightKey ? rightValue : rightKey;
      return left < right ? -1 : left > right ? 1 : 0;
    })
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
}

function amzTimestamp(now: Date): { amzDate: string; dateStamp: string } {
  const amzDate =
    now
      .toISOString()
      .replace(/[:-]|\.\d{3}/g, "")
      .slice(0, 15) + "Z";
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

/** The endpoint's base path (for endpoints mounted under a path), no trailing slash. */
function endpointBase(config: S3ClientConfig): {
  origin: string;
  path: string;
} {
  const url = new URL(config.endpoint);
  return { origin: url.origin, path: url.pathname.replace(/\/+$/, "") };
}

export interface SignedS3Headers {
  url: string;
  headers: Record<string, string>;
}

/** Signs a request with an `Authorization` header (SigV4). */
export async function signS3Request(
  config: S3ClientConfig,
  key: string,
  options: Omit<SignedS3RequestOptions, "timeoutMs"> & { now?: Date },
): Promise<SignedS3Headers> {
  const { amzDate, dateStamp } = amzTimestamp(options.now ?? new Date());
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const base = endpointBase(config);
  const host = new URL(config.endpoint).host;
  const canonicalUri = `${base.path}${s3ObjectUri(config, key)}`;
  const canonicalQuery = canonicalQueryString(options.query ?? {});
  const payloadHash = await sha256Hex(options.body ?? new Uint8Array(0));

  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (options.contentType) headers["content-type"] = options.contentType;
  if (options.range?.startsWith("bytes=")) headers.range = options.range;

  const signedHeaderKeys = Object.keys(headers).sort();
  const signedHeaders = signedHeaderKeys.join(";");
  const canonicalHeaders =
    signedHeaderKeys
      .map((header) => `${header}:${headers[header]}`)
      .join("\n") + "\n";
  const canonicalRequest = [
    options.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(new TextEncoder().encode(canonicalRequest)),
  ].join("\n");
  const signature = toHex(
    await hmac(
      await deriveSigningKey(config.secretAccessKey, dateStamp, config.region),
      stringToSign,
    ),
  );
  headers.Authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `${base.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`,
    headers,
  };
}

async function signS3RequestWithSignal(
  config: S3ClientConfig,
  key: string,
  options: SignedS3RequestOptions,
): Promise<SignedS3Headers> {
  const signal = options.signal;
  if (!signal) return signS3Request(config, key, options);
  signal.throwIfAborted();
  let abort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([signS3Request(config, key, options), aborted]);
  } finally {
    if (abort) signal.removeEventListener("abort", abort);
  }
}

/**
 * Sends a SigV4-signed request through the SSRF guard. Requests carry signed
 * credentials and private bytes, so only the deployment's own endpoint and
 * keys may sit on a private network or use plain HTTP.
 */
export async function signedS3Request(
  config: S3ClientConfig,
  key: string,
  options: SignedS3RequestOptions,
): Promise<Response> {
  options.signal?.throwIfAborted();
  const trustedOrigin = options.trustedEndpoint
    ? new URL(config.endpoint).origin
    : usesDeploymentS3Keys(config)
      ? trustedDeploymentS3Origin(config.endpoint)
      : undefined;
  if (new URL(config.endpoint).protocol !== "https:" && !trustedOrigin) {
    throw new Error("Storage endpoints saved in settings must use HTTPS");
  }
  const { url, headers } = await signS3RequestWithSignal(config, key, options);
  options.signal?.throwIfAborted();
  return fetchS3WithTimeout(
    url,
    {
      method: options.method,
      headers,
      signal: options.signal,
      ...(options.body
        ? {
            body: options.body.buffer.slice(
              options.body.byteOffset,
              options.body.byteOffset + options.body.byteLength,
            ) as BodyInit,
          }
        : {}),
    },
    options.timeoutMs,
    trustedOrigin,
  );
}

/**
 * Returns a GET link for one object that works without credentials until it
 * expires (SigV4 query signing). Anyone holding the link can read the object
 * until then, so keep the expiry short.
 */
export async function presignS3GetUrl(
  config: S3ClientConfig,
  key: string,
  options: PresignS3GetOptions,
): Promise<string> {
  // Whoever opens the link fetches it directly, so the signature and bytes
  // would cross the network in the clear over plain HTTP.
  if (
    new URL(config.endpoint).protocol !== "https:" &&
    !options.trustedEndpoint
  ) {
    throw new Error("S3 presigned links need an HTTPS endpoint");
  }
  const expires = Math.floor(options.expiresInSeconds);
  if (
    !Number.isFinite(expires) ||
    expires < 1 ||
    expires > MAX_PRESIGN_SECONDS
  ) {
    throw new Error(
      `S3 presigned links expire after 1 to ${MAX_PRESIGN_SECONDS} seconds`,
    );
  }
  const { amzDate, dateStamp } = amzTimestamp(options.now ?? new Date());
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const base = endpointBase(config);
  const host = new URL(config.endpoint).host;
  const canonicalUri = `${base.path}${s3ObjectUri(config, key)}`;

  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  };
  if (options.responseContentType) {
    query["response-content-type"] = options.responseContentType;
  }
  if (options.responseContentDisposition) {
    query["response-content-disposition"] = options.responseContentDisposition;
  }
  if (options.responseCacheControl) {
    query["response-cache-control"] = options.responseCacheControl;
  }
  const canonicalQuery = canonicalQueryString(query);
  const canonicalRequest = [
    "GET",
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    "host",
    UNSIGNED_PAYLOAD,
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(new TextEncoder().encode(canonicalRequest)),
  ].join("\n");
  const signature = toHex(
    await hmac(
      await deriveSigningKey(config.secretAccessKey, dateStamp, config.region),
      stringToSign,
    ),
  );
  return `${base.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
