import { builderGatewayRequest, describeErrorBody } from "./builder-gateway.js";
import type {
  FileUploadProvider,
  FileUploadInput,
  FileUploadResult,
  ResumableUploadSession,
  ResumableChunkResult,
} from "./types.js";

const DEFAULT_BUILDER_APP_HOST = "https://builder.io";

const LARGE_FILE_THRESHOLD_BYTES = 30 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 120_000;
const SMALL_FILE_RETRY_DELAYS_MS = [600, 1800];

function builderUploadHost(): string {
  return (
    process.env.BUILDER_APP_HOST ||
    process.env.BUILDER_PUBLIC_APP_HOST ||
    DEFAULT_BUILDER_APP_HOST
  );
}

function makeBody(bytes: Uint8Array, mimeType: string): BodyInit {
  return typeof Blob !== "undefined"
    ? new Blob([bytes as unknown as BlobPart], { type: mimeType })
    : (bytes as unknown as BodyInit);
}

// Builder's `/api/v1/upload` endpoint sniffs these two Content-Types as a
// JSON-bodied request (its legacy `{ image: "data:..." }` upload shape)
// instead of raw file bytes, so it responds 400 "No image specified" for any
// real `application/json` or `text/plain` file — even though every other
// mimetype in `UPLOAD_ALLOWED_MIME_PREFIXES` (csv, pdf, zip, docs, video,
// octet-stream, other text/* subtypes) uploads through it without issue. The
// signed-URL flow PUTs raw bytes straight to GCS, so it never hits that
// body-sniffing path.
function builderMisparsesContentTypeAsJsonBody(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase();
  return normalized === "application/json" || normalized === "text/plain";
}

function shouldUseSignedUrlUpload(
  bytes: Uint8Array,
  mimeType: string,
): boolean {
  return (
    bytes.byteLength > LARGE_FILE_THRESHOLD_BYTES ||
    /^video\//i.test(mimeType) ||
    builderMisparsesContentTypeAsJsonBody(mimeType)
  );
}

function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  return fetch(url, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

function setStableUrlQueryParam(url: URL): void {
  url.searchParams.set("stableUrl", "true");
}

function setRecordAssetQueryParam(
  url: URL,
  recordAsset: boolean | undefined,
): void {
  if (recordAsset === false) {
    url.searchParams.set("record", "false");
  }
}

async function assertOk(res: Response, label: string): Promise<void> {
  if (!res.ok) {
    const { detail } = await describeErrorBody(res);
    throw Object.assign(new Error(`${label} (${res.status}): ${detail}`), {
      status: res.status,
    });
  }
}

type AssetAuthorization = {
  authorization: string;
  source: "oauth" | "legacy";
  apiKey?: string;
};

function confirmedBuilderAuthorizationFailure(
  error: unknown,
  credentialSource: AssetAuthorization["source"],
): Error {
  const cause = error instanceof Error ? error : new Error(String(error));
  return Object.assign(new Error(cause.message, { cause }), {
    status: 401,
    errorCode: "builder_credentials_rejected",
    credentialSource,
  });
}

/**
 * Run a Builder asset API call, and on a 401 refresh the OAuth access token
 * once and retry. A token can be revoked or rotated before its stated
 * expiry; only a 401 after a real refresh means the connection needs
 * reconnecting. `held` carries a refreshed token to the caller's next step.
 */
async function withAssetAuthorization<T>(
  run: (auth: AssetAuthorization) => Promise<T>,
  held: { auth?: AssetAuthorization } = {},
): Promise<T> {
  const auth = held.auth ?? (held.auth = await assetAuthorization());
  try {
    return await run(auth);
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status !== 401) throw error;
    const refreshed = await assetAuthorization({ forceRefresh: true });
    // A refresh that hands back the same token (no refresh token, a key
    // credential) cannot change the outcome: Builder has refused the only
    // credential we hold, so the connection needs reconnecting.
    if (refreshed.authorization === auth.authorization) {
      throw confirmedBuilderAuthorizationFailure(error, auth.source);
    }
    held.auth = refreshed;
    try {
      return await run(refreshed);
    } catch (retryError) {
      if ((retryError as { status?: unknown } | null)?.status !== 401) {
        throw retryError;
      }
      throw confirmedBuilderAuthorizationFailure(retryError, refreshed.source);
    }
  }
}

async function uploadViaSignedUrl(
  input: FileUploadInput,
  held: { auth?: AssetAuthorization },
  bareMimeType: string,
  bytes: Uint8Array,
): Promise<FileUploadResult> {
  const name = input.filename ?? "upload";
  const mb = (bytes.byteLength / (1024 * 1024)).toFixed(1);

  console.log(
    `[builder-upload] signed-url path: ${name} ${mb}MB ${bareMimeType}`,
  );

  console.log(`[builder-upload] step 1: requesting signed URL`);
  const { uploadUrl, assetId, requiredHeaders } = await withAssetAuthorization(
    ({ authorization, apiKey }) =>
      requestBuilderSignedUrl(
        authorization,
        apiKey,
        name,
        bareMimeType,
        bytes.byteLength,
      ),
    held,
  );
  console.log(`[builder-upload] step 1 ok: assetId=${assetId}`);

  console.log(`[builder-upload] step 2 [${assetId}]: PUT ${mb}MB to GCS`);
  const step2Res = await fetchWithTimeout(uploadUrl, {
    method: "PUT",
    headers: requiredHeaders,
    body: makeBody(bytes, bareMimeType),
  });
  await assertOk(step2Res, "GCS upload failed");
  console.log(
    `[builder-upload] step 2 ok [${assetId}]: GCS ${step2Res.status} etag=${step2Res.headers.get("etag") ?? "none"}`,
  );

  console.log(
    `[builder-upload] step 3: registering asset - ${assetId}, ${input.filename}`,
  );
  const { url, id } = await withAssetAuthorization(
    ({ authorization, apiKey }) =>
      completeBuilderUpload(authorization, apiKey, assetId, input.filename, {
        stableUrl: input.stableUrl,
        recordAsset: input.recordAsset,
      }),
    held,
  );
  console.log(`[builder-upload] done [${assetId}]: ${url}`);
  return { url, id, provider: "builder" };
}

async function requestBuilderSignedUrl(
  authorization: string,
  apiKey: string | undefined,
  filename: string,
  mimeType: string,
  size: number,
  resumable = false,
): Promise<{
  uploadUrl: string;
  assetId: string;
  requiredHeaders: Record<string, string>;
}> {
  const host = builderUploadHost();
  const url = new URL("/api/v1/upload/signed-url", host);
  if (apiKey) url.searchParams.set("apiKey", apiKey);
  const res = await builderGatewayRequest("signed_url", url.toString(), {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileName: filename,
      contentType: mimeType,
      size,
      resumable,
    }),
  });
  const json = (await res.json()) as {
    uploadUrl?: string;
    assetId?: string;
    requiredHeaders?: Record<string, string>;
  };
  if (!json.uploadUrl || !json.assetId || !json.requiredHeaders) {
    throw new Error(
      `Builder.io signed-URL response missing required fields: ${JSON.stringify(Object.keys(json))}`,
    );
  }
  return {
    uploadUrl: json.uploadUrl,
    assetId: json.assetId,
    requiredHeaders: json.requiredHeaders,
  };
}

async function completeBuilderUpload(
  authorization: string,
  apiKey: string | undefined,
  assetId: string,
  filename: string | undefined,
  options?: { stableUrl?: boolean; recordAsset?: boolean },
): Promise<{ url: string; id?: string }> {
  const host = builderUploadHost();
  const url = new URL("/api/v1/upload/complete", host);
  if (apiKey) url.searchParams.set("apiKey", apiKey);
  if (options?.stableUrl) {
    setStableUrlQueryParam(url);
  }
  setRecordAssetQueryParam(url, options?.recordAsset);
  const res = await builderGatewayRequest("complete", url.toString(), {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      assetId,
      name: filename,
      ...(options?.recordAsset === false ? { record: false } : {}),
    }),
  });
  const json = (await res.json()) as { url?: string; id?: string };
  if (!json.url) throw new Error("Builder.io upload/complete returned no URL");
  return { url: json.url, id: json.id };
}

async function uploadSmallFile(url: URL, init: RequestInit): Promise<Response> {
  let response: Response | null = null;
  let lastErrorBody = "";

  for (
    let attempt = 0;
    attempt <= SMALL_FILE_RETRY_DELAYS_MS.length;
    attempt++
  ) {
    const retryDelay = SMALL_FILE_RETRY_DELAYS_MS[attempt];
    try {
      response = await fetchWithTimeout(url.toString(), init);
    } catch (err) {
      if (!retryDelay) throw err;
      await new Promise((r) => setTimeout(r, retryDelay));
      continue;
    }
    if (response.ok) return response;
    lastErrorBody = await response.text().catch(() => "");
    const isTransient = response.status >= 500 && response.status !== 501;
    if (!isTransient || !retryDelay) break;
    await new Promise((r) => setTimeout(r, retryDelay));
  }

  const status = response?.status ?? 0;
  const statusText = response?.statusText ?? "no response";
  throw Object.assign(
    new Error(
      `Builder.io upload failed (${status}): ${lastErrorBody || statusText}`,
    ),
    { status },
  );
}

async function assetAuthorization(
  options: { forceRefresh?: boolean } = {},
): Promise<AssetAuthorization> {
  const [auth, { BUILDER_ASSETS_WRITE_SCOPE }] = await Promise.all([
    import("../server/builder-api-auth.js"),
    import("../server/builder-oauth.js"),
  ]);
  const { authorization, source } =
    await auth.resolveBuilderApiAuthorizationWithSource(
      BUILDER_ASSETS_WRITE_SCOPE,
      options,
    );
  if (!/^Bearer\s+btk-/i.test(authorization)) return { authorization, source };

  const { resolveBuilderCredentialsDetailed } =
    await import("../server/credential-provider.js");
  const credentials = await resolveBuilderCredentialsDetailed();
  if (credentials.lookupFailed) {
    throw (
      credentials.cause ??
      new Error(
        "Could not read saved Builder credentials. Try again in a moment.",
      )
    );
  }
  const privateKey = credentials.privateKey?.trim();
  const publicKey = credentials.publicKey?.trim();
  if (!privateKey || !publicKey) {
    throw Object.assign(
      new Error(
        "Builder personal access token connection is missing its space id. Sign in to Builder.io again to continue.",
      ),
      { errorCode: "builder_storage_configuration" },
    );
  }
  const authorized = authorization.replace(/^Bearer\s+/i, "").trim();
  if (privateKey !== authorized) {
    throw Object.assign(
      new Error(
        "Builder credential scope mismatch: the connection holding the upload space is not the one authorized for this request. Sign in to Builder.io again to continue.",
      ),
      { errorCode: "builder_storage_configuration" },
    );
  }
  return { authorization, source, apiKey: publicKey };
}

export const builderFileUploadProvider: FileUploadProvider = {
  id: "builder",
  name: "Builder.io",
  isConfigured: () => !!process.env.BUILDER_PRIVATE_KEY,
  isOwnedUrl: (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "cdn.builder.io";
    } catch {
      // coercion-ok: malformed URLs are an explicit not-owned result.
      return false;
    }
  },
  upload: async (input: FileUploadInput) => {
    const { data, filename, mimeType } = input;
    const held = { auth: await assetAuthorization() };

    const bareMimeType = (mimeType || "application/octet-stream")
      .split(";")[0]
      .trim();

    const bytes =
      data instanceof Uint8Array ? data : new Uint8Array(data as any);
    const mb = (bytes.byteLength / (1024 * 1024)).toFixed(1);

    if (shouldUseSignedUrlUpload(bytes, bareMimeType)) {
      return uploadViaSignedUrl(input, held, bareMimeType, bytes);
    }

    console.log(
      `[builder-upload] small-file path: ${filename ?? "upload"} ${mb}MB ${bareMimeType}`,
    );

    const response = await withAssetAuthorization(
      ({ authorization, apiKey }) => {
        const url = new URL("/api/v1/upload", builderUploadHost());
        if (apiKey) url.searchParams.set("apiKey", apiKey);
        if (filename) url.searchParams.set("name", filename);
        if (input.stableUrl) {
          setStableUrlQueryParam(url);
        }
        setRecordAssetQueryParam(url, input.recordAsset);
        return uploadSmallFile(url, {
          method: "POST",
          headers: {
            Authorization: authorization,
            "Content-Type": bareMimeType,
          },
          body: makeBody(bytes, bareMimeType),
        });
      },
      held,
    );

    const json = (await response.json().catch(() => ({}))) as {
      url?: string;
      id?: string;
    };
    if (!json.url) throw new Error("Builder.io upload returned no URL");

    console.log(`[builder-upload] done: ${json.url}`);
    return { url: json.url, id: json.id, provider: "builder" };
  },

  delete: async ({ url }) => {
    const assetUrl = new URL(url);
    if (assetUrl.hostname !== "cdn.builder.io") return false;
    assetUrl.search = "";
    assetUrl.hash = "";

    const [auth, { BUILDER_ASSETS_WRITE_SCOPE }] = await Promise.all([
      import("../server/builder-api-auth.js"),
      import("../server/builder-oauth.js"),
    ]);
    const authorization = await auth.resolveBuilderRequestAuthorization({
      requiredScope: BUILDER_ASSETS_WRITE_SCOPE,
    });
    if (
      !authorization ||
      (authorization.source === "legacy" && !authorization.legacyPublicKey)
    ) {
      return false;
    }

    const deleteUrl = new URL(
      "/api/v1/assets/by-url",
      "https://cdn.builder.io",
    );
    deleteUrl.searchParams.set("url", assetUrl.toString());
    if (authorization.legacyPublicKey) {
      deleteUrl.searchParams.set("apiKey", authorization.legacyPublicKey);
    }
    const response = await fetchWithTimeout(deleteUrl.toString(), {
      method: "DELETE",
      headers: { Authorization: authorization.authorization },
    });
    if (response.ok) return true;
    if (response.status === 404) return true;
    await assertOk(response, "Builder.io asset delete failed");
    return false;
  },

  resumable: {
    async startSession(filename, mimeType, maxBytes) {
      console.log(
        `[builder-resumable] starting session: ${filename} ${mimeType} ${maxBytes} bytes`,
      );
      const { uploadUrl, assetId, requiredHeaders } =
        await withAssetAuthorization(({ authorization, apiKey }) =>
          requestBuilderSignedUrl(
            authorization,
            apiKey,
            filename,
            mimeType,
            maxBytes,
            true,
          ),
        );
      console.log(`[builder-resumable] session step 1 ok: assetId=${assetId}`);

      const initHeaders: Record<string, string> = {
        "Content-Type": mimeType,
        "x-goog-resumable": "start",
      };
      const contentLengthRange =
        requiredHeaders?.["x-goog-content-length-range"];
      if (contentLengthRange)
        initHeaders["x-goog-content-length-range"] = contentLengthRange;

      console.log(`[builder-resumable] session step 2: initiating GCS session`);
      const initRes = await builderGatewayRequest("session_start", uploadUrl, {
        method: "POST",
        headers: initHeaders,
        body: new Uint8Array(0),
      });
      const sessionUri = initRes.headers.get("location");
      if (!sessionUri)
        throw new Error(
          "GCS did not return a Location header for the resumable session",
        );

      console.log(`[builder-resumable] session ready: assetId=${assetId}`);
      return {
        sessionId: sessionUri,
        meta: { assetId, filename, mimeType },
      } satisfies ResumableUploadSession;
    },

    async relayChunk(session, contentRange, bytes, options) {
      const sessionUri = session.sessionId;
      const MAX_ATTEMPTS = 4;
      const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
      const delayMs = (attempt: number) =>
        Math.min(2000, 300 * 2 ** (attempt - 1));

      let lastError: unknown = null;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const headers: Record<string, string> = {
            "Content-Range": contentRange,
          };
          if (options?.mimeType) headers["Content-Type"] = options.mimeType;
          const res = await fetch(sessionUri, {
            method: "PUT",
            headers,
            body: bytes as unknown as BodyInit,
          });
          if (res.status === 308 || res.ok)
            return {
              ok: true,
              status: res.status,
            } satisfies ResumableChunkResult;
          if (RETRYABLE.has(res.status) && attempt < MAX_ATTEMPTS) {
            await res.text().catch(() => "");
            console.warn(
              `[builder-resumable] transient ${res.status} on attempt ${attempt}, retrying`,
            );
            await new Promise((r) => setTimeout(r, delayMs(attempt)));
            continue;
          }
          return {
            ok: false,
            status: res.status,
          } satisfies ResumableChunkResult;
        } catch (err) {
          lastError = err;
          if (attempt >= MAX_ATTEMPTS) break;
          console.warn(
            `[builder-resumable] network error on attempt ${attempt}:`,
            err instanceof Error ? err.message : String(err),
          );
          await new Promise((r) => setTimeout(r, delayMs(attempt)));
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error("GCS PUT failed after retries");
    },

    async completeSession(session, filename, options) {
      const assetId = session.meta.assetId as string;
      console.log(`[builder-resumable] completing upload: assetId=${assetId}`);
      const { url } = await withAssetAuthorization(
        ({ authorization, apiKey }) =>
          completeBuilderUpload(authorization, apiKey, assetId, filename, {
            stableUrl: options?.stableUrl || session.meta.stableUrl === true,
            recordAsset:
              options?.recordAsset ??
              (session.meta.recordAsset === false ? false : undefined),
          }),
      );
      console.log(`[builder-resumable] upload complete: ${url}`);
      return url;
    },

    async abortSession(session) {
      const response = await fetchWithTimeout(session.sessionId, {
        method: "DELETE",
        headers: { "Content-Length": "0" },
        body: new Uint8Array(0),
      });
      if (
        response.ok ||
        response.status === 404 ||
        response.status === 410 ||
        response.status === 499
      ) {
        return;
      }
      const body = await response.text();
      throw new Error(
        `GCS resumable session cancellation failed (${response.status}): ${body || response.statusText}`,
      );
    },
  },
};
