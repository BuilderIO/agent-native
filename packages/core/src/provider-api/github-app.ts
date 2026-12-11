import { createPrivateKey, createSign, type KeyObject } from "node:crypto";
import { inspect } from "node:util";

import { readDeployCredentialEnv } from "../server/credential-provider.js";
import {
  GITHUB_API_BASE_URL,
  GITHUB_WEB_BASE_URL,
  gitHubHeaders,
  readRecord,
  readString,
  repositoryPath,
  trimBaseUrl,
  type FetchLike,
  type GitHubRepositoryName,
} from "./github-api.js";

export type { GitHubRepositoryName } from "./github-api.js";

const TOKEN_REFRESH_BUFFER_MS = 60_000;
const DEFAULT_REPOSITORY_PERMISSIONS: Readonly<
  Record<string, GitHubAppPermissionLevel>
> = { contents: "write", pull_requests: "write" };

/** A deploy setting the GitHub App sign-in reads. */
export type GitHubAppSettingName =
  | "GITHUB_APP_ID"
  | "GITHUB_APP_PRIVATE_KEY"
  | "GITHUB_APP_SLUG";

export type GitHubAppPermissionLevel = "read" | "write";

/**
 * A GitHub App's identity. The private key is a `KeyObject`, which prints and
 * serializes without its key material.
 */
export interface GitHubAppCredentials {
  appId: string;
  privateKey: KeyObject;
  /** The App's URL name, used for its install page. */
  slug: string | null;
}

/**
 * The GitHub App settings of this deployment. Only `configured` carries
 * credentials; the other results name settings, never their values.
 */
export type GitHubAppSettings =
  | { status: "configured"; credentials: GitHubAppCredentials }
  | {
      status: "not-configured";
      missing: GitHubAppSettingName[];
      message: string;
    }
  | { status: "invalid"; setting: GitHubAppSettingName; message: string };

export type GitHubAppErrorCode =
  | "invalid-private-key"
  | "installation-lookup-failed"
  | "token-request-failed"
  | "unexpected-response";

/**
 * A GitHub App sign-in failure. Its message carries an HTTP status at most,
 * never a key, a signed request or a token.
 */
export class GitHubAppError extends Error {
  readonly code: GitHubAppErrorCode;
  readonly status: number | null;

  constructor(
    code: GitHubAppErrorCode,
    message: string,
    status: number | null = null,
  ) {
    super(message);
    this.name = "GitHubAppError";
    this.code = code;
    this.status = status;
  }
}

/**
 * An installation access token. The value comes out only through `reveal()`;
 * printing, logging or serializing the token shows a redacted placeholder.
 */
export class GitHubAppToken {
  readonly #value: string;
  readonly expiresAt: number;
  readonly installationId: string;

  constructor(value: string, expiresAt: number, installationId: string) {
    this.#value = value;
    this.expiresAt = expiresAt;
    this.installationId = installationId;
  }

  reveal(): string {
    return this.#value;
  }

  toJSON(): { token: string; expiresAt: string; installationId: string } {
    return {
      token: "[redacted]",
      expiresAt: new Date(this.expiresAt).toISOString(),
      installationId: this.installationId,
    };
  }

  toString(): string {
    return "[redacted GitHub App token]";
  }

  [inspect.custom](): string {
    return `GitHubAppToken { installationId: ${this.installationId}, expiresAt: ${new Date(this.expiresAt).toISOString()}, token: [redacted] }`;
  }
}

/** Where a GitHub App stands on one repository. */
export type GitHubAppInstallation =
  | { status: "installed"; installationId: string }
  | { status: "suspended"; installationId: string }
  | { status: "not-installed" };

/** Whether the App can write to one repository, with a token when it can. */
export type GitHubRepositoryAccess =
  | { status: "ready"; token: GitHubAppToken }
  | { status: "suspended" }
  | { status: "not-installed"; installUrl: string | null };

export interface GitHubAppSigner {
  appId: string;
  privateKey: KeyObject | string;
}

export interface GitHubAppRequestOptions {
  fetchImpl?: FetchLike | undefined;
  baseUrl?: string | undefined;
  signal?: AbortSignal | undefined;
  now?: number | undefined;
}

export interface GitHubAppInstallationTokenRequest
  extends GitHubAppSigner, GitHubAppRequestOptions {
  installationId: string | number;
  /** Repository names in the installation's account to narrow the token to. */
  repositories?: readonly string[] | undefined;
  permissions?: Readonly<Record<string, GitHubAppPermissionLevel>> | undefined;
}

export type GitHubAppInstallationRequest = GitHubAppSigner &
  GitHubAppRequestOptions &
  GitHubRepositoryName;

export interface GitHubAppClientOptions {
  credentials: GitHubAppCredentials;
  fetchImpl?: FetchLike | undefined;
  apiBaseUrl?: string | undefined;
  webBaseUrl?: string | undefined;
  now?: (() => number) | undefined;
  /** Defaults to writing contents and pull requests. */
  permissions?: Readonly<Record<string, GitHubAppPermissionLevel>> | undefined;
}

export interface GitHubAppClient {
  readonly appId: string;
  findInstallation(
    repository: GitHubRepositoryName,
    signal?: AbortSignal,
  ): Promise<GitHubAppInstallation>;
  /**
   * A token for one repository only, reused until a minute before it
   * expires. Answers without a token when the App is not installed there or
   * its installation is suspended.
   */
  repositoryAccess(
    repository: GitHubRepositoryName,
    signal?: AbortSignal,
  ): Promise<GitHubRepositoryAccess>;
  /** The App's install page, or null when `GITHUB_APP_SLUG` is unset. */
  installUrl(state?: string): string | null;
}

/**
 * Reads `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` and the optional
 * `GITHUB_APP_SLUG`. A private key stored on one line with `\n` escapes is
 * accepted.
 */
export function readGitHubAppSettings(
  read: (name: GitHubAppSettingName) => string | undefined = (name) =>
    readDeployCredentialEnv(name),
): GitHubAppSettings {
  const appId = read("GITHUB_APP_ID")?.trim() ?? "";
  const privateKey = read("GITHUB_APP_PRIVATE_KEY")?.trim() ?? "";
  const missing: GitHubAppSettingName[] = [];
  if (!appId) missing.push("GITHUB_APP_ID");
  if (!privateKey) missing.push("GITHUB_APP_PRIVATE_KEY");
  if (missing.length > 0) {
    return {
      status: "not-configured",
      missing,
      message: `GitHub App sign-in is not configured; set ${missing.join(" and ")}.`,
    };
  }
  if (!/^[1-9]\d*$/.test(appId)) {
    return {
      status: "invalid",
      setting: "GITHUB_APP_ID",
      message: "GITHUB_APP_ID must be a positive integer.",
    };
  }
  const unreadableKey: GitHubAppSettings = {
    status: "invalid",
    setting: "GITHUB_APP_PRIVATE_KEY",
    message: "GITHUB_APP_PRIVATE_KEY is not a readable RSA private key.",
  };
  let key: KeyObject;
  try {
    key = createPrivateKey(privateKey.replace(/\\n/g, "\n"));
  } catch {
    return unreadableKey;
  }
  if (key.asymmetricKeyType !== "rsa") return unreadableKey;
  return {
    status: "configured",
    credentials: {
      appId,
      privateKey: key,
      slug: read("GITHUB_APP_SLUG")?.trim() || null,
    },
  };
}

function base64Url(value: string): string {
  return Buffer.from(value).toString("base64url");
}

/**
 * The short-lived RS256 token a GitHub App signs to call `/app` endpoints:
 * issued a minute in the past for clock drift, and valid for nine minutes.
 */
export function createGitHubAppJwt(
  signer: GitHubAppSigner,
  now: number = Date.now(),
): string {
  const seconds = Math.floor(now / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      iat: seconds - 60,
      exp: seconds + 540,
      iss: signer.appId,
    }),
  );
  let signature: string;
  try {
    const sign = createSign("RSA-SHA256");
    sign.update(`${header}.${payload}`);
    signature = sign.sign(signer.privateKey, "base64url");
  } catch {
    throw new GitHubAppError(
      "invalid-private-key",
      "The GitHub App private key could not sign a request",
    );
  }
  return `${header}.${payload}.${signature}`;
}

/** Exchanges the App's signed token for an installation access token. */
export async function requestGitHubAppInstallationToken(
  request: GitHubAppInstallationTokenRequest,
): Promise<GitHubAppToken> {
  const fetchImpl = request.fetchImpl ?? fetch;
  const baseUrl = trimBaseUrl(request.baseUrl ?? GITHUB_API_BASE_URL);
  const installationId = String(request.installationId);
  const narrowing = {
    ...(request.repositories
      ? { repositories: [...request.repositories] }
      : {}),
    ...(request.permissions ? { permissions: { ...request.permissions } } : {}),
  };
  const hasBody = Object.keys(narrowing).length > 0;
  const response = await fetchImpl(
    `${baseUrl}/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
    {
      method: "POST",
      headers: gitHubHeaders(createGitHubAppJwt(request, request.now), hasBody),
      ...(hasBody ? { body: JSON.stringify(narrowing) } : {}),
      ...(request.signal ? { signal: request.signal } : {}),
    },
  );
  if (!response.ok) {
    throw new GitHubAppError(
      "token-request-failed",
      `GitHub App installation token request failed: HTTP ${response.status}`,
      response.status,
    );
  }
  const body = readRecord(await response.json());
  if (!body) {
    throw new GitHubAppError(
      "unexpected-response",
      "GitHub response was not an object",
    );
  }
  const value = readString(body.token);
  if (!value) {
    throw new GitHubAppError(
      "unexpected-response",
      "GitHub response is missing GitHub App installation token",
    );
  }
  const expiry = readString(body.expires_at);
  if (!expiry) {
    throw new GitHubAppError(
      "unexpected-response",
      "GitHub response is missing GitHub App token expiry",
    );
  }
  const expiresAt = Date.parse(expiry);
  if (!Number.isFinite(expiresAt)) {
    throw new GitHubAppError(
      "unexpected-response",
      "GitHub App token expiry is invalid",
    );
  }
  return new GitHubAppToken(value, expiresAt, installationId);
}

/** Looks up the App's installation on one repository. */
export async function findGitHubAppInstallation(
  request: GitHubAppInstallationRequest,
): Promise<GitHubAppInstallation> {
  const fetchImpl = request.fetchImpl ?? fetch;
  const baseUrl = trimBaseUrl(request.baseUrl ?? GITHUB_API_BASE_URL);
  const response = await fetchImpl(
    `${baseUrl}${repositoryPath(request)}/installation`,
    {
      headers: gitHubHeaders(createGitHubAppJwt(request, request.now), false),
      ...(request.signal ? { signal: request.signal } : {}),
    },
  );
  if (response.status === 404) return { status: "not-installed" };
  if (!response.ok) {
    throw new GitHubAppError(
      "installation-lookup-failed",
      `GitHub App installation lookup failed: HTTP ${response.status}`,
      response.status,
    );
  }
  const body = readRecord(await response.json());
  const id = body?.id;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
    throw new GitHubAppError(
      "unexpected-response",
      "GitHub response is missing GitHub App installation id",
    );
  }
  const installationId = String(id);
  return readString(body?.suspended_at)
    ? { status: "suspended", installationId }
    : { status: "installed", installationId };
}

/**
 * A GitHub App sign-in for one deployment's App. Tokens are cached per
 * repository in this client only.
 */
export function createGitHubAppClient(
  options: GitHubAppClientOptions,
): GitHubAppClient {
  const { credentials } = options;
  const now = options.now ?? Date.now;
  const webBaseUrl = trimBaseUrl(options.webBaseUrl ?? GITHUB_WEB_BASE_URL);
  const permissions = options.permissions ?? DEFAULT_REPOSITORY_PERMISSIONS;
  const tokens = new Map<string, GitHubAppToken>();
  const pending = new Map<string, Promise<GitHubRepositoryAccess>>();

  function requestOptions(signal: AbortSignal | undefined) {
    return {
      appId: credentials.appId,
      privateKey: credentials.privateKey,
      fetchImpl: options.fetchImpl,
      baseUrl: options.apiBaseUrl,
      signal,
      now: now(),
    };
  }

  function installUrl(state?: string): string | null {
    if (!credentials.slug) return null;
    const query = state ? `?state=${encodeURIComponent(state)}` : "";
    return `${webBaseUrl}/apps/${encodeURIComponent(credentials.slug)}/installations/new${query}`;
  }

  function findInstallation(
    repository: GitHubRepositoryName,
    signal?: AbortSignal,
  ): Promise<GitHubAppInstallation> {
    return findGitHubAppInstallation({
      ...requestOptions(signal),
      owner: repository.owner,
      repo: repository.repo,
    });
  }

  async function freshAccess(
    repository: GitHubRepositoryName,
    key: string,
    signal: AbortSignal | undefined,
  ): Promise<GitHubRepositoryAccess> {
    const installation = await findInstallation(repository, signal);
    if (installation.status === "not-installed") {
      tokens.delete(key);
      return { status: "not-installed", installUrl: installUrl() };
    }
    if (installation.status === "suspended") {
      tokens.delete(key);
      return { status: "suspended" };
    }
    const token = await requestGitHubAppInstallationToken({
      ...requestOptions(signal),
      installationId: installation.installationId,
      repositories: [repository.repo],
      permissions,
    });
    tokens.set(key, token);
    return { status: "ready", token };
  }

  return {
    appId: credentials.appId,
    findInstallation,
    installUrl,
    async repositoryAccess(repository, signal) {
      const key = `${repository.owner}/${repository.repo}`.toLowerCase();
      const cached = tokens.get(key);
      if (cached && cached.expiresAt > now() + TOKEN_REFRESH_BUFFER_MS) {
        return { status: "ready", token: cached };
      }
      const inFlight = pending.get(key);
      if (inFlight) return inFlight;
      const access = freshAccess(repository, key, signal).finally(() => {
        pending.delete(key);
      });
      pending.set(key, access);
      return access;
    },
  };
}
