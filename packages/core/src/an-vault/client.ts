import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto";

/** One host: the data plane, the approval API and the console, split by path. */
export const AN_VAULT_DEFAULT_URL = "https://vault.agent-native.com";

/** Ids the vault accepts for apps, orgs and item keys. */
export const AN_VAULT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/**
 * Names the CLI writes to an app's env file. The runtime reads the per-app
 * ones with a `__<APP>` suffix (see `an-vault/config.ts`), so one env can hold
 * every app of a workspace.
 */
export const AN_VAULT_ENV = {
  url: "AGENT_NATIVE_VAULT_URL",
  workspaceId: "AGENT_NATIVE_VAULT_WORKSPACE_ID",
  appId: "AGENT_NATIVE_VAULT_APP_ID",
  appKey: "AGENT_NATIVE_VAULT_APP_KEY",
  enrollmentCode: "AGENT_NATIVE_VAULT_ENROLLMENT_CODE",
  enrollToken: "AGENT_NATIVE_VAULT_ENROLL_TOKEN",
  branch: "AGENT_NATIVE_VAULT_BRANCH",
} as const;

export interface AppKey {
  /** Raw 32-byte Ed25519 public key, standard base64: the only half the vault sees. */
  publicKeyB64: string;
  /** PKCS#8 DER, standard base64: what goes in the env. */
  privateKeyB64: string;
}

export function generateAppKey(): AppKey {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    publicKeyB64: rawPublicKey(publicKey),
    privateKeyB64: privateKey
      .export({ format: "der", type: "pkcs8" })
      .toString("base64"),
  };
}

export function importAppKey(privateKeyB64: string): KeyObject {
  const key = createPrivateKey({
    key: Buffer.from(privateKeyB64, "base64"),
    format: "der",
    type: "pkcs8",
  });
  if (key.asymmetricKeyType !== "ed25519") {
    throw new Error("The AN Vault app key must be an Ed25519 key");
  }
  return key;
}

export function publicKeyOf(privateKeyB64: string): string {
  return rawPublicKey(createPublicKey(importAppKey(privateKeyB64)));
}

function rawPublicKey(key: KeyObject): string {
  const { x } = key.export({ format: "jwk" });
  if (!x) throw new Error("Ed25519 key export returned no public key");
  return Buffer.from(x, "base64url").toString("base64");
}

/** `SHA256:` and the unpadded base64 of the raw key's hash, as the approval page shows it. */
export function publicKeyFingerprint(publicKeyB64: string): string {
  const digest = createHash("sha256")
    .update(Buffer.from(publicKeyB64, "base64"))
    .digest("base64");
  return `SHA256:${digest.replace(/=+$/, "")}`;
}

export interface VaultClaims {
  subjectId?: string;
  org?: string;
  role?: string;
}

const sha256Hex = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

/**
 * Headers for one data-plane request, signed as AN-VAULT-SIG-V1: the method, path and query,
 * workspace id, app id, timestamp, nonce, body hash, claims header and bearer-token hash, one per line.
 */
export function signRequest(input: {
  workspaceId: string;
  appId: string;
  privateKey: KeyObject;
  method: string;
  pathAndQuery: string;
  body?: string;
  claims?: VaultClaims;
  accessToken?: string;
  now: Date;
  nonce?: string;
}): Record<string, string> {
  const timestamp = String(Math.floor(input.now.getTime() / 1000));
  const nonce = input.nonce ?? randomBytes(18).toString("base64url");
  const claims = input.claims
    ? Buffer.from(JSON.stringify(input.claims), "utf8").toString("base64url")
    : "";
  const canonical = [
    "AN-VAULT-SIG-V1",
    input.method.toUpperCase(),
    input.pathAndQuery,
    input.workspaceId,
    input.appId,
    timestamp,
    nonce,
    sha256Hex(input.body ?? ""),
    claims,
    input.accessToken ? sha256Hex(input.accessToken) : "",
  ].join("\n");
  const headers: Record<string, string> = {
    "AN-Vault-Workspace": input.workspaceId,
    "AN-Vault-App": input.appId,
    "AN-Vault-Timestamp": timestamp,
    "AN-Vault-Nonce": nonce,
    "AN-Vault-Signature": sign(
      null,
      Buffer.from(canonical, "utf8"),
      input.privateKey,
    ).toString("base64url"),
  };
  if (claims) headers["AN-Vault-Claims"] = claims;
  if (input.accessToken) headers.authorization = `Bearer ${input.accessToken}`;
  return headers;
}

export class AnVaultError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** From `Retry-After` on a 429 or 503: how long the vault asks callers to wait. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "AnVaultError";
  }
}

/** `Retry-After` as milliseconds from now: delta-seconds or an HTTP date. */
function retryAfterMs(response: Response): number | undefined {
  if (response.status !== 429 && response.status !== 503) return undefined;
  const value = response.headers.get("retry-after")?.trim();
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(at - Date.now(), 0) : undefined;
}

export async function readVaultResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    throw new AnVaultError(
      response.status,
      "invalid_response",
      `AN Vault returned HTTP ${response.status} with a body that isn't JSON`,
      retryAfterMs(response),
    );
  }
  if (!response.ok) {
    const error = (
      json as { error?: { code?: string; message?: string } } | undefined
    )?.error;
    throw new AnVaultError(
      response.status,
      error?.code ?? "http_error",
      error?.message ?? `AN Vault returned HTTP ${response.status}`,
      retryAfterMs(response),
    );
  }
  return json as T;
}

export interface AppTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface AppCredential {
  url: string;
  workspaceId: string;
  appId: string;
  privateKeyB64: string;
}

/** Signed calls to the data plane as one app. */
export class AppClient {
  private readonly privateKey: KeyObject;

  constructor(
    private readonly credential: AppCredential,
    private readonly deps: { fetchImpl: typeof fetch; now: () => Date },
  ) {
    this.privateKey = importAppKey(credential.privateKeyB64);
  }

  async request<T>(
    method: string,
    path: string,
    options: {
      json?: unknown;
      claims?: VaultClaims;
      accessToken?: string;
    } = {},
  ): Promise<T> {
    const url = new URL(path, this.credential.url);
    const signing: Parameters<typeof signRequest>[0] = {
      workspaceId: this.credential.workspaceId,
      appId: this.credential.appId,
      privateKey: this.privateKey,
      method,
      pathAndQuery: url.pathname + url.search,
      now: this.deps.now(),
    };
    if (options.claims) signing.claims = options.claims;
    if (options.accessToken) signing.accessToken = options.accessToken;
    const init: RequestInit = { method, signal: AbortSignal.timeout(30_000) };
    if (options.json !== undefined) {
      signing.body = JSON.stringify(options.json);
      init.body = signing.body;
    }
    const headers = signRequest(signing);
    if (init.body !== undefined) headers["content-type"] = "application/json";
    init.headers = headers;
    const response = await this.deps.fetchImpl(url, init);
    return readVaultResponse<T>(response);
  }

  enroll(code: string): Promise<AppTokens> {
    return this.request("POST", "/v1/auth/enroll", { json: { code } });
  }

  refresh(refreshToken: string): Promise<AppTokens> {
    return this.request("POST", "/v1/auth/refresh", { json: { refreshToken } });
  }
}

/**
 * Creates an app with an enroll-only token. In a dev account a branch app
 * (`<app>--<branch>`) is active at once, and asking again with a new key
 * re-keys a token-made branch app the vault hasn't blocked.
 */
export async function createAppWithToken(
  input: {
    url: string;
    token: string;
    workspaceId: string;
    appId: string;
    publicKeyB64: string;
  },
  deps: { fetchImpl: typeof fetch },
): Promise<{ enrollmentCode: string }> {
  const response = await deps.fetchImpl(new URL("/v1/manage/apps", input.url), {
    method: "POST",
    // A redirect would carry the token to another host.
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
    headers: {
      authorization: `Bearer ${input.token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      workspaceId: input.workspaceId,
      appId: input.appId,
      publicKey: input.publicKeyB64,
    }),
  });
  const created = await readVaultResponse<
    { enrollmentCode?: unknown } | undefined
  >(response);
  if (typeof created?.enrollmentCode !== "string" || !created.enrollmentCode) {
    throw new AnVaultError(
      response.status,
      "invalid_response",
      "AN Vault created the app but returned no enrollment code",
    );
  }
  return { enrollmentCode: created.enrollmentCode };
}
