import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { writeTextFileAtomically } from "../cli/atomic-json-file.js";
import { findWorkspaceRoot } from "../mcp/workspace-resolve.js";
import {
  AnVaultError,
  AppClient,
  createAppWithToken,
  generateAppKey,
  importAppKey,
  publicKeyOf,
  type AppTokens,
  type VaultClaims,
} from "./client.js";
import {
  AnVaultConfigError,
  readAnVaultConfig,
  type AnVaultBranchFlow,
  type AnVaultConfig,
  type AnVaultStaticFlow,
} from "./config.js";
import { anVaultStaticEnvNames } from "./env.js";
import {
  anVaultAppTokensStore,
  claimLease,
  dropOtherVaultApps,
  readCredential,
  releaseLease,
  renewLease,
  writeCredential,
  type StoredCredential,
  type VaultIdentity,
} from "./tokens-store.js";

const REFRESH_MARGIN_MS = 60_000;
/**
 * A holder renews the lease before each vault call and bounds each call well
 * under it, so a lease only expires under a holder that died. The next holder
 * then retries the same refresh token inside the vault's 30 s grace period,
 * which returns the successor the dead holder never saved.
 */
const LEASE_MS = 20_000;
const CALL_TIMEOUT_MS = 10_000;
/** Retries a refresh that got no answer, inside the vault's 30 s grace period. */
const REFRESH_RETRY_WINDOW_MS = 20_000;
const REFRESH_ATTEMPTS = 3;
const LEASE_POLL_MS = 250;
const LEASE_WAIT_MS = 2 * LEASE_MS + 5_000;
/** After failures this process waits 5 s, 30 s, 3 min, then 10 min before asking again, so a refusal can't hit the vault's rate limit. */
const backoffMs = (failures: number) =>
  Math.min(5_000 * 6 ** (failures - 1), 600_000);

/** The vault saw a code or refresh token used twice, locked the app and alerted its owners. */
const REUSE_CODES = new Set(["refresh_token_reused", "enrollment_code_reused"]);
/**
 * A branch app the vault freed (idle expiry, branch revoke, an owner's "free
 * id") or someone else re-keyed: the branch container enrolls it again with
 * the enroll-only token and a new key.
 */
const BRANCH_REENROLL_CODES = new Set([
  "app_expired",
  "app_branch_revoked",
  "app_freed",
  "invalid_signature",
]);
/** The vault blocked the app (owner revoke, reuse suspension) or it isn't active: never enrolled around. */
const BLOCKED_CODES = new Set(["app_unavailable", "app_blocked"]);
/**
 * A deployed app's enroll that got no answer may still have redeemed the code,
 * and redeeming it again trips reuse detection, so it isn't retried unless the
 * request never left: these are refusals to connect.
 */
const NEVER_SENT_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
]);
const ENROLLMENT_UNANSWERED = "enrollment_unanswered";
/** Data-plane refusals worth renewing the access token for once. */
const RENEW_CODES = new Set([
  "invalid_token",
  ...BRANCH_REENROLL_CODES,
  ...BLOCKED_CODES,
]);
/** The longest `Retry-After` this process honors. */
const MAX_RETRY_AFTER_MS = 60 * 60_000;

export type AnVaultCredentialFailure =
  | "locked"
  | "blocked"
  | "no_enrollment_code"
  | "key_file"
  | "invalid_tokens"
  | "lease_lost"
  | "lease_timeout";

/** This app has no usable AN Vault credential. Requests fail closed until it is fixed. */
export class AnVaultCredentialError extends Error {
  constructor(
    message: string,
    readonly reason: AnVaultCredentialFailure,
    readonly vaultCode?: string,
  ) {
    super(message);
    this.name = "AnVaultCredentialError";
  }
}

/** Signed AN Vault calls as this app, with tokens kept live. Never exposes a token. */
export interface AnVaultClient {
  readonly workspaceId: string;
  readonly appId: string;
  request<T>(
    method: string,
    path: string,
    options?: { json?: unknown; claims?: VaultClaims },
  ): Promise<T>;
}

export interface AnVaultClientDeps {
  fetchImpl?: typeof fetch;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  /**
   * Where a branch container keeps its app keys. Default:
   * `.agent-native/an-vault` at the workspace root (the working directory
   * outside a workspace): with the project, so it survives restarts, and the
   * same for every process whatever its working directory, since a process
   * that found no key would re-key the app and stop everyone else's tokens.
   */
  keyDir?: string;
  log?: (message: string) => void;
}

type EnabledConfig = Extract<AnVaultConfig, { provider: "an-vault" }>;

let current: { fingerprint: string; client: AnVaultClient } | undefined;

/**
 * This app's AN Vault client. Throws `AnVaultConfigError` when the provider is
 * off or misconfigured. Enrollment and refresh happen on the first request
 * that needs them, never at startup.
 */
export function getAnVaultClient(): AnVaultClient {
  const config = readAnVaultConfig();
  if (config.provider !== "an-vault") {
    throw new AnVaultConfigError(
      "The AN Vault provider isn't on (AGENT_NATIVE_SECRETS_PROVIDER=an-vault).",
    );
  }
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(config))
    .digest("hex");
  if (current?.fingerprint !== fingerprint) {
    current = { fingerprint, client: createAnVaultClient(config) };
  }
  return current.client;
}

export function resetAnVaultClientForTests(): void {
  current = undefined;
}

export function createAnVaultClient(
  config: EnabledConfig,
  deps: AnVaultClientDeps = {},
): AnVaultClient {
  return new AppCredential(config, {
    fetchImpl: deps.fetchImpl ?? fetch,
    now: deps.now ?? (() => new Date()),
    sleep: deps.sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms))),
    keyDir:
      deps.keyDir ??
      path.join(
        findWorkspaceRoot(process.cwd()) ?? process.cwd(),
        ".agent-native",
        "an-vault",
      ),
    log: deps.log ?? ((message) => console.warn(`[an-vault] ${message}`)),
  });
}

interface Session {
  client: AppClient;
  accessToken: string;
  accessTokenExpiresAt: number;
}

class AppCredential implements AnVaultClient {
  readonly workspaceId: string;
  readonly appId: string;
  readonly #config: EnabledConfig;
  readonly #deps: Required<AnVaultClientDeps>;
  readonly #identity: VaultIdentity;
  #session: Session | undefined;
  #pending: Promise<Session> | undefined;
  #failure: { error: unknown; until: number; count: number } | undefined;

  constructor(config: EnabledConfig, deps: Required<AnVaultClientDeps>) {
    this.#config = config;
    this.#deps = deps;
    this.workspaceId = config.flow.workspaceId;
    this.appId = config.flow.appId;
    this.#identity = {
      vaultUrl: config.url,
      workspaceId: this.workspaceId,
      vaultAppId: this.appId,
      appId: config.frameworkAppId,
    };
  }

  async request<T>(
    method: string,
    path: string,
    options: { json?: unknown; claims?: VaultClaims } = {},
  ): Promise<T> {
    let session = await this.#live();
    try {
      return await session.client.request<T>(method, path, {
        ...options,
        accessToken: session.accessToken,
      });
    } catch (error) {
      if (!(error instanceof AnVaultError) || !RENEW_CODES.has(error.code)) {
        throw error;
      }
      session = await this.#live(session.accessToken);
      return session.client.request<T>(method, path, {
        ...options,
        accessToken: session.accessToken,
      });
    }
  }

  /** A session whose access token is fresh and isn't `rejected`. */
  #live(rejected?: string): Promise<Session> {
    const now = this.#now();
    const session = this.#session;
    if (session && session.accessToken !== rejected && fresh(session, now)) {
      return Promise.resolve(session);
    }
    if (this.#failure && now < this.#failure.until) {
      return Promise.reject(this.#failure.error);
    }
    this.#pending ??= this.#renew(rejected)
      .then(
        (renewed) => {
          this.#session = renewed;
          this.#failure = undefined;
          return renewed;
        },
        (error: unknown) => {
          // Renewal runs only for a stale or refused token: don't send it again.
          this.#session = undefined;
          const count = (this.#failure?.count ?? 0) + 1;
          const asked =
            error instanceof AnVaultError ? (error.retryAfterMs ?? 0) : 0;
          this.#failure = {
            error,
            until:
              this.#now() +
              Math.max(backoffMs(count), Math.min(asked, MAX_RETRY_AFTER_MS)),
            count,
          };
          throw error;
        },
      )
      .finally(() => {
        this.#pending = undefined;
      });
    return this.#pending;
  }

  async #renew(rejected: string | undefined): Promise<Session> {
    await anVaultAppTokensStore.ready();
    const id = this.#identity;
    const ready = this.#usable(await readCredential(id), rejected);
    if (ready) return ready;
    const deadline = this.#now() + LEASE_WAIT_MS;
    for (;;) {
      const owner = randomUUID();
      const now = this.#now();
      const claimed = await claimLease(id, owner, now, now + LEASE_MS);
      if (claimed !== "held") {
        try {
          return await this.#underLease(claimed.credential, owner, rejected);
        } finally {
          await releaseLease(id, owner).catch((error: unknown) => {
            this.#deps.log(
              `Could not release the token lease for ${this.appId}; it expires on its own: ${String(error)}`,
            );
          });
        }
      }
      await this.#deps.sleep(LEASE_POLL_MS);
      const settled = this.#usable(await readCredential(id), rejected);
      if (settled) return settled;
      if (this.#now() >= deadline) {
        throw new AnVaultCredentialError(
          `Timed out waiting for another instance to renew ${this.appId}'s AN Vault tokens.`,
          "lease_timeout",
        );
      }
    }
  }

  /** The stored session, if it is for the current key and fresh. */
  #usable(
    stored: StoredCredential | null,
    rejected: string | undefined,
  ): Session | undefined {
    if (!stored?.tokens || stored.lockedReason) return undefined;
    const privateKeyB64 = this.#currentKey();
    if (!privateKeyB64 || publicKeyOf(privateKeyB64) !== stored.publicKey) {
      return undefined;
    }
    const session = this.#toSession(privateKeyB64, stored.tokens);
    return session.accessToken !== rejected && fresh(session, this.#now())
      ? session
      : undefined;
  }

  async #underLease(
    stored: StoredCredential | null,
    owner: string,
    rejected: string | undefined,
  ): Promise<Session> {
    try {
      return await this.#flow(stored, owner, rejected);
    } catch (error) {
      if (error instanceof AnVaultError && BLOCKED_CODES.has(error.code)) {
        throw this.#blocked(error.code);
      }
      throw error;
    }
  }

  async #flow(
    stored: StoredCredential | null,
    owner: string,
    rejected: string | undefined,
  ): Promise<Session> {
    const flow = this.#config.flow;
    if (flow.kind === "static") {
      return this.#staticFlow(flow, stored, owner, rejected);
    }
    // A forked branch database carries the parent branch's tokens.
    const dropped = await dropOtherVaultApps(this.#identity);
    if (dropped.length) {
      this.#deps.log(
        `Dropped AN Vault tokens stored for ${dropped.join(", ")}: this app is ${this.appId}. They are never refreshed here.`,
      );
    }
    return this.#branchFlow(flow, stored, owner, rejected);
  }

  async #staticFlow(
    flow: AnVaultStaticFlow,
    stored: StoredCredential | null,
    owner: string,
    rejected: string | undefined,
  ): Promise<Session> {
    const publicKey = publicKeyOf(flow.privateKeyB64);
    const mine = stored?.publicKey === publicKey ? stored : null;
    if (mine?.lockedReason) throw this.#locked(mine.lockedReason);
    if (mine?.tokens) {
      return this.#refreshIfNeeded(
        flow.privateKeyB64,
        publicKey,
        mine.tokens,
        owner,
        rejected,
      );
    }
    if (!flow.enrollmentCode) {
      const names = anVaultStaticEnvNames(this.#config.frameworkAppId);
      throw new AnVaultCredentialError(
        `No AN Vault tokens for ${this.appId}'s key and no ${names.enrollmentCode} to enroll with. Re-enroll the app with the deploy command.`,
        "no_enrollment_code",
      );
    }
    return this.#enroll(flow.privateKeyB64, flow.enrollmentCode, owner, {
      lockIfUnanswered: true,
    });
  }

  async #branchFlow(
    flow: AnVaultBranchFlow,
    stored: StoredCredential | null,
    owner: string,
    rejected: string | undefined,
  ): Promise<Session> {
    const privateKeyB64 = this.#currentKey();
    if (!privateKeyB64) {
      if (stored?.tokens) {
        this.#deps.log(
          `No app key on disk for ${this.appId}; enrolling it again with the enroll-only token and a new key.`,
        );
      }
      return this.#createAndEnroll(flow, owner);
    }
    const publicKey = publicKeyOf(privateKeyB64);
    const mine = stored?.publicKey === publicKey ? stored : null;
    if (mine?.lockedReason) throw this.#locked(mine.lockedReason);
    if (!mine?.tokens) return this.#createAndEnroll(flow, owner);
    try {
      return await this.#refreshIfNeeded(
        privateKeyB64,
        publicKey,
        mine.tokens,
        owner,
        rejected,
      );
    } catch (error) {
      if (
        !(error instanceof AnVaultError) ||
        !BRANCH_REENROLL_CODES.has(error.code)
      ) {
        throw error;
      }
      this.#deps.log(
        `AN Vault refused ${this.appId}'s key or tokens (${error.code}): it was freed or re-keyed. Enrolling it again with the enroll-only token and a new key.`,
      );
      return this.#createAndEnroll(flow, owner);
    }
  }

  async #refreshIfNeeded(
    privateKeyB64: string,
    publicKey: string,
    stored: AppTokens,
    owner: string,
    rejected: string | undefined,
  ): Promise<Session> {
    const session = this.#toSession(privateKeyB64, stored);
    if (session.accessToken !== rejected && fresh(session, this.#now())) {
      return session;
    }
    const client = this.#vaultCallClient(privateKeyB64);
    const started = this.#now();
    let tokens: AppTokens | undefined;
    for (let attempt = 1; !tokens; attempt += 1) {
      await this.#renewLease(owner);
      try {
        tokens = checkTokens(await client.refresh(stored.refreshToken));
      } catch (error) {
        if (error instanceof AnVaultError && REUSE_CODES.has(error.code)) {
          throw await this.#lock(owner, publicKey, error.code);
        }
        const unanswered =
          !(error instanceof AnVaultError) || error.status >= 500;
        if (
          !unanswered ||
          attempt >= REFRESH_ATTEMPTS ||
          this.#now() - started >= REFRESH_RETRY_WINDOW_MS
        ) {
          throw error;
        }
      }
    }
    await this.#write(owner, {
      publicKey,
      tokens,
      lockedReason: null,
    });
    return this.#toSession(privateKeyB64, tokens);
  }

  async #enroll(
    privateKeyB64: string,
    code: string,
    owner: string,
    options: { lockIfUnanswered: boolean },
  ): Promise<Session> {
    const publicKey = publicKeyOf(privateKeyB64);
    await this.#renewLease(owner);
    let tokens: AppTokens;
    try {
      tokens = checkTokens(
        await this.#vaultCallClient(privateKeyB64).enroll(code),
      );
    } catch (error) {
      if (error instanceof AnVaultError && REUSE_CODES.has(error.code)) {
        throw await this.#lock(owner, publicKey, error.code);
      }
      const unanswered =
        !(error instanceof AnVaultError) || error.status >= 500;
      if (options.lockIfUnanswered && unanswered && !neverSent(error)) {
        throw await this.#lock(owner, publicKey, ENROLLMENT_UNANSWERED);
      }
      throw error;
    }
    await this.#write(owner, {
      publicKey,
      tokens,
      lockedReason: null,
    });
    return this.#toSession(privateKeyB64, tokens);
  }

  /** Branch flow: a new key on disk, then the app created (or re-keyed) with the enroll-only token. */
  async #createAndEnroll(
    flow: AnVaultBranchFlow,
    owner: string,
  ): Promise<Session> {
    const key = generateAppKey();
    // Only the lease holder may replace the key file.
    await this.#renewLease(owner);
    writeKeyFile(this.#keyFile(), key.privateKeyB64);
    // Whatever tokens were stored belong to a key that is gone now.
    await this.#write(owner, {
      publicKey: key.publicKeyB64,
      tokens: null,
      lockedReason: null,
    });
    await this.#renewLease(owner);
    const { enrollmentCode } = await createAppWithToken(
      {
        url: this.#config.url,
        token: flow.enrollToken,
        workspaceId: flow.workspaceId,
        appId: flow.appId,
        publicKeyB64: key.publicKeyB64,
      },
      { fetchImpl: this.#timedFetch },
    );
    // A lost answer here costs nothing: the next attempt makes a new key and code.
    return this.#enroll(key.privateKeyB64, enrollmentCode, owner, {
      lockIfUnanswered: false,
    });
  }

  async #lock(
    owner: string,
    publicKey: string,
    code: string,
  ): Promise<AnVaultCredentialError> {
    await this.#write(owner, { publicKey, tokens: null, lockedReason: code });
    return this.#locked(code);
  }

  #locked(code: string): AnVaultCredentialError {
    if (code === ENROLLMENT_UNANSWERED) {
      return new AnVaultCredentialError(
        `AN Vault didn't answer ${this.appId}'s enrollment, so its code may already be redeemed, and redeeming it again would lock the app. Re-enroll the app with the deploy command.`,
        "locked",
        code,
      );
    }
    const recovery =
      this.#config.flow.kind === "static"
        ? "Once its owners know why, re-enroll the app with the deploy command."
        : `Once an owner frees ${this.appId} in the AN Vault console, delete ${this.#keyFile()} so this container enrolls it again.`;
    return new AnVaultCredentialError(
      `AN Vault locked ${this.appId} (${code}) and alerted its owners. ${recovery}`,
      "locked",
      code,
    );
  }

  #blocked(code: string): AnVaultCredentialError {
    const recovery =
      this.#config.flow.kind === "static"
        ? "If it waits for approval, another owner can approve it in the AN Vault console; if it was revoked, re-enroll it with the deploy command."
        : `Once an owner frees ${this.appId} in the AN Vault console, this container enrolls it again on its own.`;
    return new AnVaultCredentialError(
      `AN Vault blocked ${this.appId} or it isn't active (${code}). ${recovery}`,
      "blocked",
      code,
    );
  }

  /** The app key: the env's in a deployed app, the key file's in a branch container (absent before first boot). */
  #currentKey(): string | undefined {
    const flow = this.#config.flow;
    return flow.kind === "static"
      ? flow.privateKeyB64
      : readKeyFile(this.#keyFile());
  }

  #keyFile(): string {
    return path.join(this.#deps.keyDir, `${this.appId}.key`);
  }

  async #write(owner: string, credential: StoredCredential): Promise<void> {
    const kept = await writeCredential(
      this.#identity,
      owner,
      credential,
      this.#now(),
    );
    if (!kept) throw this.#leaseLost();
  }

  async #renewLease(owner: string): Promise<void> {
    const kept = await renewLease(
      this.#identity,
      owner,
      this.#now() + LEASE_MS,
    );
    if (!kept) throw this.#leaseLost();
  }

  #leaseLost(): AnVaultCredentialError {
    return new AnVaultCredentialError(
      `Another instance took over renewing ${this.appId}'s AN Vault tokens.`,
      "lease_lost",
    );
  }

  #toSession(privateKeyB64: string, tokens: AppTokens): Session {
    return {
      client: this.#appClient(privateKeyB64, this.#deps.fetchImpl),
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: Date.parse(tokens.accessTokenExpiresAt),
    };
  }

  /** For enroll and refresh, which run under the lease and must finish well inside it. */
  #vaultCallClient(privateKeyB64: string): AppClient {
    return this.#appClient(privateKeyB64, this.#timedFetch);
  }

  #appClient(privateKeyB64: string, fetchImpl: typeof fetch): AppClient {
    return new AppClient(
      {
        url: this.#config.url,
        workspaceId: this.workspaceId,
        appId: this.appId,
        privateKeyB64,
      },
      { fetchImpl, now: this.#deps.now },
    );
  }

  readonly #timedFetch: typeof fetch = (input, init) => {
    const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS);
    return this.#deps.fetchImpl(input, {
      ...init,
      signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
    });
  };

  #now(): number {
    return this.#deps.now().getTime();
  }
}

function fresh(session: Session, now: number): boolean {
  return session.accessTokenExpiresAt - REFRESH_MARGIN_MS > now;
}

/** True when the request never reached the vault, so retrying can't redeem anything twice. */
function neverSent(error: unknown): boolean {
  const code = (error as { cause?: { code?: unknown } } | undefined)?.cause
    ?.code;
  return typeof code === "string" && NEVER_SENT_CODES.has(code);
}

/** The vault's answer as tokens, or a refusal: a body without them must never be stored. */
function checkTokens(body: Partial<AppTokens> | undefined): AppTokens {
  const accessToken = body?.accessToken;
  const accessTokenExpiresAt = body?.accessTokenExpiresAt;
  const refreshToken = body?.refreshToken;
  const refreshTokenExpiresAt = body?.refreshTokenExpiresAt;
  if (
    typeof accessToken !== "string" ||
    !accessToken ||
    typeof refreshToken !== "string" ||
    !refreshToken ||
    typeof accessTokenExpiresAt !== "string" ||
    !Number.isFinite(Date.parse(accessTokenExpiresAt)) ||
    typeof refreshTokenExpiresAt !== "string" ||
    !Number.isFinite(Date.parse(refreshTokenExpiresAt))
  ) {
    throw new AnVaultCredentialError(
      "AN Vault returned tokens this app can't read.",
      "invalid_tokens",
    );
  }
  return {
    accessToken,
    accessTokenExpiresAt,
    refreshToken,
    refreshTokenExpiresAt,
  };
}

/** The key in `file`, or undefined when there is none. Anything else unsafe or unreadable throws. */
function readKeyFile(file: string): string | undefined {
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(file);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw keyFileError(file, "can't be read", error);
  }
  if (!stat.isFile()) {
    throw keyFileError(file, "must be a regular file, not a link");
  }
  if (process.platform !== "win32" && (stat.mode & 0o077) !== 0) {
    throw keyFileError(file, "is readable by other users; set it to 0600");
  }
  let key: string;
  try {
    key = fs.readFileSync(file, "utf8").trim();
    importAppKey(key);
  } catch (error) {
    throw keyFileError(file, "isn't an Ed25519 app key", error);
  }
  return key;
}

function writeKeyFile(file: string, privateKeyB64: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeTextFileAtomically(file, `${privateKeyB64}\n`, { mode: 0o600 });
}

function keyFileError(
  file: string,
  problem: string,
  cause?: unknown,
): AnVaultCredentialError {
  const detail =
    cause instanceof Error && !(cause instanceof AnVaultError)
      ? ` (${cause.message})`
      : "";
  return new AnVaultCredentialError(
    `The AN Vault app key file ${file} ${problem}${detail}. Delete it to enroll this branch app again with a new key.`,
    "key_file",
  );
}
