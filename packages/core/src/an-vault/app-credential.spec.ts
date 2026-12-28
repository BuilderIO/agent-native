import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { __resetStoreLedgerSnapshotForTests } from "../db/store-registry.js";
import {
  AnVaultCredentialError,
  createAnVaultClient,
  getAnVaultClient,
  resetAnVaultClientForTests,
  type AnVaultClient,
} from "./app-credential.js";
import { AnVaultError, generateAppKey } from "./client.js";
import type {
  AnVaultBranchFlow,
  AnVaultConfig,
  AnVaultStaticFlow,
} from "./config.js";
import { anVaultAppTokensStore } from "./tokens-store.js";

type Pglite = Awaited<ReturnType<typeof createTestPglite>>;
const db = vi.hoisted(() => ({ exec: undefined as unknown }));

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => db.exec,
  isProductionServerlessFunctionRuntime: () => false,
  isLocalDatabase: () => true,
}));

const VAULT = "https://vault.example.test";
const TOKEN = "anv_et_placeholder";
const ACCESS_TTL_MS = 15 * 60_000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;
const GRACE_MS = 30_000;

/** An in-memory AN Vault with the data-plane and branch-app rules of the spec. */
class FakeVault {
  now = Date.parse("2027-01-04T10:00:00.000Z");
  readonly apps = new Map<
    string,
    {
      workspaceId: string;
      publicKey: string;
      status: "active" | "revoked" | "needs_reenroll";
      blocked: boolean;
      revokedCode?: string;
      generation: number;
    }
  >();
  readonly codes = new Map<string, { appId: string; redeemed: boolean }>();
  readonly refreshTokens = new Map<
    string,
    {
      appId: string;
      generation: number;
      expiresAt: number;
      retiredAt?: number;
      successor?: Tokens;
    }
  >();
  readonly accessTokens = new Map<
    string,
    { appId: string; generation: number; expiresAt: number }
  >();
  readonly issued: string[] = [];
  readonly calls: string[] = [];
  /** Lets a test drop a response after the vault handled it. */
  dropNext: string | undefined;
  /** Lets a test refuse the connection before the vault sees the request. */
  refuseNext: string | undefined;
  /** Lets a test rate-limit app creation until this time, answering with `Retry-After`. */
  rateLimitedUntil = 0;

  fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const route = `${init?.method ?? "GET"} ${url.pathname}`;
    if (this.refuseNext === route) {
      this.refuseNext = undefined;
      throw new TypeError("fetch failed", {
        cause: Object.assign(new Error("connect ECONNREFUSED"), {
          code: "ECONNREFUSED",
        }),
      });
    }
    this.calls.push(route);
    const body = typeof init?.body === "string" ? init.body : "";
    const headers = new Headers(init?.headers);
    const response = this.handle(route, url, headers, body);
    if (this.dropNext === route) {
      this.dropNext = undefined;
      throw new TypeError("fetch failed");
    }
    return response;
  };

  count(route: string): number {
    return this.calls.filter((call) => call === route).length;
  }

  app(appId: string) {
    const app = this.apps.get(appId);
    if (!app) throw new Error(`No fake app ${appId}`);
    return app;
  }

  /** Idle expiry, a branch revoke or an owner's "free id" free the id; an owner's revoke blocks it. */
  revoke(
    appId: string,
    why: "expired" | "branch_revoked" | "freed" | "owner",
  ): void {
    const app = this.app(appId);
    app.status = "revoked";
    app.blocked = why === "owner";
    app.revokedCode = why === "owner" ? undefined : `app_${why}`;
    app.generation += 1;
  }

  /** Someone else gave the app a new key, stopping its tokens. */
  rekey(appId: string): void {
    const app = this.app(appId);
    app.publicKey = generateAppKey().publicKeyB64;
    app.generation += 1;
  }

  private handle(
    route: string,
    url: URL,
    headers: Headers,
    body: string,
  ): Response {
    if (route === "POST /v1/manage/apps") return this.createApp(headers, body);
    const method = route.slice(0, route.indexOf(" "));
    const app = this.verifySigned(method, url, headers, body);
    if (app instanceof Response) return app;
    const [appId, row] = app;
    if (row.status !== "active")
      return row.revokedCode && !row.blocked
        ? error(403, row.revokedCode, "App id was freed")
        : error(403, "app_unavailable", "App is not active");
    if (route === "POST /v1/auth/enroll") {
      const code = this.codes.get(JSON.parse(body).code);
      if (!code || code.appId !== appId)
        return error(401, "invalid_code", "Enrollment code is invalid");
      if (code.redeemed) {
        row.status = "needs_reenroll";
        row.blocked = true;
        row.generation += 1;
        return error(401, "enrollment_code_reused", "Code already redeemed");
      }
      code.redeemed = true;
      return json(200, this.issue(appId, row.generation));
    }
    if (route === "POST /v1/auth/refresh") {
      const token = this.refreshTokens.get(JSON.parse(body).refreshToken);
      if (
        !token ||
        token.appId !== appId ||
        token.generation !== row.generation
      )
        return error(401, "invalid_token", "Refresh token is invalid");
      if (token.retiredAt !== undefined) {
        if (this.now - token.retiredAt <= GRACE_MS && token.successor)
          return json(200, token.successor);
        row.status = "needs_reenroll";
        row.blocked = true;
        row.generation += 1;
        return error(401, "refresh_token_reused", "Already used");
      }
      if (token.expiresAt <= this.now)
        return error(401, "token_expired", "Refresh token has expired");
      const next = this.issue(appId, row.generation);
      token.retiredAt = this.now;
      token.successor = next;
      return json(200, next);
    }
    const bearer = headers.get("authorization")?.replace(/^Bearer /, "");
    const access = bearer ? this.accessTokens.get(bearer) : undefined;
    if (
      !access ||
      access.appId !== appId ||
      access.generation !== row.generation ||
      access.expiresAt <= this.now
    )
      return error(401, "invalid_token", "Access token is invalid or expired");
    return json(200, { appId, path: url.pathname });
  }

  private createApp(headers: Headers, body: string): Response {
    if (headers.get("authorization") !== `Bearer ${TOKEN}`)
      return error(401, "unauthorized", "Bad token");
    const { workspaceId, appId, publicKey } = JSON.parse(body);
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*--[A-Za-z0-9][A-Za-z0-9._-]*$/.test(appId))
      return error(400, "branch_app_id_required", "Branch ids only");
    if (this.now < this.rateLimitedUntil) {
      const response = error(429, "rate_limited", "Too many app changes");
      response.headers.set(
        "retry-after",
        String(Math.ceil((this.rateLimitedUntil - this.now) / 1000)),
      );
      return response;
    }
    const existing = this.apps.get(appId);
    if (existing?.blocked) return error(409, "app_blocked", "Id is blocked");
    if (existing?.publicKey === publicKey)
      return error(409, "app_key_unchanged", "Use a new key");
    this.apps.set(appId, {
      workspaceId,
      publicKey,
      status: "active",
      blocked: false,
      generation: (existing?.generation ?? 0) + 1,
    });
    const code = `anv_ec_${randomBytes(6).toString("hex")}`;
    this.codes.set(code, { appId, redeemed: false });
    return json(201, { app: { appId }, enrollmentCode: code });
  }

  /** Static apps are made by a deploy command; this stands in for it. */
  register(appId: string, workspaceId: string, publicKey: string): string {
    this.apps.set(appId, {
      workspaceId,
      publicKey,
      status: "active",
      blocked: false,
      generation: 1,
    });
    const code = `anv_ec_${randomBytes(6).toString("hex")}`;
    this.codes.set(code, { appId, redeemed: false });
    return code;
  }

  private verifySigned(
    method: string,
    url: URL,
    headers: Headers,
    body: string,
  ): [string, NonNullable<ReturnType<FakeVault["apps"]["get"]>>] | Response {
    const appId = headers.get("AN-Vault-App") ?? "";
    const row = this.apps.get(appId);
    const badSignature = error(401, "invalid_signature", "Bad signature");
    if (!row || headers.get("AN-Vault-Workspace") !== row.workspaceId)
      return badSignature;
    const sha = (data: string) =>
      createHash("sha256").update(data).digest("hex");
    const bearer = headers.get("authorization")?.replace(/^Bearer /, "");
    const canonical = [
      "AN-VAULT-SIG-V1",
      method,
      url.pathname + url.search,
      row.workspaceId,
      appId,
      headers.get("AN-Vault-Timestamp"),
      headers.get("AN-Vault-Nonce"),
      sha(body),
      headers.get("AN-Vault-Claims") ?? "",
      bearer ? sha(bearer) : "",
    ].join("\n");
    const key = createPublicKey({
      key: {
        kty: "OKP",
        crv: "Ed25519",
        x: Buffer.from(row.publicKey, "base64").toString("base64url"),
      },
      format: "jwk",
    });
    const signature = Buffer.from(
      headers.get("AN-Vault-Signature") ?? "",
      "base64url",
    );
    return verify(null, Buffer.from(canonical), key, signature)
      ? [appId, row]
      : badSignature;
  }

  private issue(appId: string, generation: number): Tokens {
    const accessToken = `anv_at_${randomBytes(9).toString("hex")}`;
    const refreshToken = `anv_rt_${randomBytes(9).toString("hex")}`;
    this.issued.push(accessToken, refreshToken);
    this.accessTokens.set(accessToken, {
      appId,
      generation,
      expiresAt: this.now + ACCESS_TTL_MS,
    });
    this.refreshTokens.set(refreshToken, {
      appId,
      generation,
      expiresAt: this.now + REFRESH_TTL_MS,
    });
    return {
      accessToken,
      accessTokenExpiresAt: new Date(this.now + ACCESS_TTL_MS).toISOString(),
      refreshToken,
      refreshTokenExpiresAt: new Date(this.now + REFRESH_TTL_MS).toISOString(),
    };
  }
}

interface Tokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

function json(status: number, value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function error(status: number, code: string, message: string): Response {
  return json(status, { error: { code, message } });
}

let pglite: Pglite;
let vault: FakeVault;
let keyDir: string;
let logs: string[];

function staticConfig(flow: Partial<AnVaultStaticFlow> = {}) {
  return {
    provider: "an-vault",
    url: VAULT,
    frameworkAppId: "dispatch",
    flow: {
      kind: "static",
      workspaceId: "ws_1",
      appId: "dispatch",
      privateKeyB64: "",
      ...flow,
    },
  } satisfies AnVaultConfig;
}

function branchConfig(branch = "austral-3fa9c1d2e4") {
  const flow: AnVaultBranchFlow = {
    kind: "branch",
    workspaceId: "ws_dev",
    appId: `dispatch--${branch}`,
    branch,
    enrollToken: TOKEN,
  };
  return {
    provider: "an-vault",
    url: VAULT,
    frameworkAppId: "dispatch",
    flow,
  } satisfies AnVaultConfig;
}

function client(
  config: ReturnType<typeof staticConfig> | ReturnType<typeof branchConfig>,
): AnVaultClient {
  return createAnVaultClient(config, {
    fetchImpl: vault.fetch,
    now: () => new Date(vault.now),
    // Advances the fake clock and yields, so lease waiters interleave with the holder and still time out.
    sleep: (ms) => {
      vault.now += ms;
      return new Promise((done) => setImmediate(done));
    },
    keyDir,
    log: (message) => logs.push(message),
  });
}

/** A deployed app, registered by the deploy command, with its code in the env. */
function deployedApp(): {
  config: ReturnType<typeof staticConfig>;
  code: string;
} {
  const key = generateAppKey();
  const code = vault.register("dispatch", "ws_1", key.publicKeyB64);
  return {
    config: staticConfig({
      privateKeyB64: key.privateKeyB64,
      enrollmentCode: code,
    }),
    code,
  };
}

async function storedRow(): Promise<Record<string, unknown> | undefined> {
  const { rows } = await pglite.db.query(
    "SELECT * FROM an_vault_app_tokens WHERE app_id = 'dispatch'",
  );
  return rows[0] as Record<string, unknown> | undefined;
}

async function failure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected a failure");
}

const keyFile = (appId: string) => path.join(keyDir, `${appId}.key`);

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  db.exec = {
    async execute(input: string | { sql: string; args?: unknown[] }) {
      if (typeof input === "string") {
        await pglite.db.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, [...(input.args ?? [])]);
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
    transaction: pglite.transaction,
  };
  anVaultAppTokensStore.reset();
  __resetStoreLedgerSnapshotForTests();
  vault = new FakeVault();
  keyDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vault-keys-"));
  logs = [];
});

afterEach(async () => {
  await pglite.db.close();
  fs.rmSync(keyDir, { recursive: true, force: true });
});

describe("static flow", () => {
  it("redeems the enrollment code on first request and keeps the tokens in the database", async () => {
    const { config } = deployedApp();
    const app = client(config);
    expect(vault.calls).toEqual([]);
    await expect(app.request("GET", "/v1/items/app/x")).resolves.toEqual({
      appId: "dispatch",
      path: "/v1/items/app/x",
    });
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
    const row = await storedRow();
    expect(row).toMatchObject({
      vault_url: VAULT,
      workspace_id: "ws_1",
      vault_app_id: "dispatch",
      lease_owner: null,
      locked_reason: null,
    });
    expect(String(row?.access_token)).toMatch(/^anv_at_/);
  });

  it("never redeems the code again: other instances and later boots use the stored tokens", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/app/x");
    await client(config).request("GET", "/v1/items/app/x");
    await client(config).request("GET", "/v1/items/app/x");
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
  });

  it("redeems once when instances boot together", async () => {
    const { config } = deployedApp();
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => client(config).request("GET", "/v1/items/x")),
    );
    expect(results).toHaveLength(4);
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
  });

  it("fails closed with no tokens and no code, without calling the vault", async () => {
    const key = generateAppKey();
    vault.register("dispatch", "ws_1", key.publicKeyB64);
    const error = await failure(
      client(staticConfig({ privateKeyB64: key.privateKeyB64 })).request(
        "GET",
        "/v1/items/x",
      ),
    );
    expect(error).toBeInstanceOf(AnVaultCredentialError);
    expect((error as AnVaultCredentialError).reason).toBe("no_enrollment_code");
    expect((error as Error).message).toContain(
      "AGENT_NATIVE_VAULT_ENROLLMENT_CODE__DISPATCH",
    );
    expect(vault.calls).toEqual([]);
  });

  it("refreshes an access token about to expire, once across instances", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/x");
    const first = await storedRow();
    vault.now += ACCESS_TTL_MS - 30_000;
    await Promise.all(
      [1, 2, 3].map(() => client(config).request("GET", "/v1/items/x")),
    );
    expect(vault.count("POST /v1/auth/refresh")).toBe(1);
    const second = await storedRow();
    expect(second?.refresh_token).not.toBe(first?.refresh_token);
    expect(second?.lease_owner).toBeNull();
  });

  it("retries a refresh whose answer was lost and gets the same successor inside the grace period", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/x");
    vault.now += ACCESS_TTL_MS;
    vault.dropNext = "POST /v1/auth/refresh";
    await client(config).request("GET", "/v1/items/x");
    expect(vault.count("POST /v1/auth/refresh")).toBe(2);
    const row = await storedRow();
    expect(row?.locked_reason).toBeNull();
    expect(vault.apps.get("dispatch")?.status).toBe("active");
  });

  it("locks on reuse, fails closed without asking the vault again, and recovers with a re-enrolled key", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/x");
    const stale = String((await storedRow())?.refresh_token);
    vault.now += ACCESS_TTL_MS;
    await client(config).request("GET", "/v1/items/x");
    // A copy of the database still holds the retired token, long after the grace period.
    vault.now += GRACE_MS + 1;
    await pglite.db.query(
      "UPDATE an_vault_app_tokens SET refresh_token = $1, access_token_expires_at = 0",
      [stale],
    );
    const error = await failure(client(config).request("GET", "/v1/items/x"));
    expect(error).toMatchObject({
      reason: "locked",
      vaultCode: "refresh_token_reused",
    });
    expect((error as Error).message).toContain("re-enroll the app");
    const calls = vault.calls.length;
    vault.now += 60 * 60_000;
    expect(
      await failure(client(config).request("GET", "/v1/items/x")),
    ).toMatchObject({ reason: "locked" });
    expect(vault.calls.length).toBe(calls);

    const key = generateAppKey();
    const code = vault.register("dispatch", "ws_1", key.publicKeyB64);
    await expect(
      client(
        staticConfig({
          privateKeyB64: key.privateKeyB64,
          enrollmentCode: code,
        }),
      ).request("GET", "/v1/items/x"),
    ).resolves.toMatchObject({ appId: "dispatch" });
  });

  it("locks when its enrollment code was already redeemed elsewhere", async () => {
    const { config, code } = deployedApp();
    const redeemed = vault.codes.get(code);
    if (!redeemed) throw new Error("no code");
    redeemed.redeemed = true;
    expect(
      await failure(client(config).request("GET", "/v1/items/x")),
    ).toMatchObject({ reason: "locked", vaultCode: "enrollment_code_reused" });
    expect((await storedRow())?.locked_reason).toBe("enrollment_code_reused");
  });

  it("fails closed when the app was revoked, without creating anything", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/x");
    vault.revoke("dispatch", "owner");
    const error = await failure(client(config).request("GET", "/v1/items/x"));
    expect(error).toMatchObject({
      reason: "blocked",
      vaultCode: "app_unavailable",
    });
    expect((error as Error).message).toContain("deploy command");
    expect(vault.count("POST /v1/manage/apps")).toBe(0);
    expect((await storedRow())?.access_token).toBeTruthy();
  });

  it("renews once when the data plane refuses the access token", async () => {
    const { config } = deployedApp();
    const app = client(config);
    await app.request("GET", "/v1/items/x");
    vault.accessTokens.clear();
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId: "dispatch",
    });
    expect(vault.count("POST /v1/auth/refresh")).toBe(1);
  });

  it("backs off after a failure instead of asking the vault on every request", async () => {
    const { config } = deployedApp();
    const app = client(config);
    await app.request("GET", "/v1/items/x");
    vault.revoke("dispatch", "owner");
    vault.now += ACCESS_TTL_MS;
    await failure(app.request("GET", "/v1/items/x"));
    const calls = vault.calls.length;
    await failure(app.request("GET", "/v1/items/x"));
    expect(vault.calls.length).toBe(calls);
    vault.now += 5_001;
    await failure(app.request("GET", "/v1/items/x"));
    expect(vault.calls.length).toBe(calls + 1);
  });
});

describe("lost enrollment answers", () => {
  it("never redeems a deployed app's code again after its enroll got no answer", async () => {
    const { config } = deployedApp();
    vault.dropNext = "POST /v1/auth/enroll";
    expect(
      await failure(client(config).request("GET", "/v1/items/x")),
    ).toMatchObject({ reason: "locked", vaultCode: "enrollment_unanswered" });
    vault.now += 60 * 60_000;
    const error = await failure(client(config).request("GET", "/v1/items/x"));
    expect((error as Error).message).toContain("Re-enroll the app");
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
    expect(vault.app("dispatch").status).toBe("active");
  });

  it("retries an enroll that never reached the vault", async () => {
    const { config } = deployedApp();
    vault.refuseNext = "POST /v1/auth/enroll";
    const app = client(config);
    await failure(app.request("GET", "/v1/items/x"));
    vault.now += 5_001;
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId: "dispatch",
    });
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
  });

  it("makes a new key and code when a branch enroll got no answer", async () => {
    vault.dropNext = "POST /v1/auth/enroll";
    const app = client(branchConfig());
    await failure(app.request("GET", "/v1/items/x"));
    vault.now += 5_001;
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId: "dispatch--austral-3fa9c1d2e4",
    });
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
  });
});

describe("shared databases", () => {
  it("keeps each vault app's tokens apart when deployments share a database", async () => {
    const prod = deployedApp();
    await client(prod.config).request("GET", "/v1/items/x");
    const previewKey = generateAppKey();
    const previewCode = vault.register(
      "dispatch-preview",
      "ws_1",
      previewKey.publicKeyB64,
    );
    const preview = staticConfig({
      appId: "dispatch-preview",
      privateKeyB64: previewKey.privateKeyB64,
      enrollmentCode: previewCode,
    });
    await client(preview).request("GET", "/v1/items/x");
    vault.now += ACCESS_TTL_MS;
    await client(prod.config).request("GET", "/v1/items/x");
    await client(preview).request("GET", "/v1/items/x");
    expect(vault.count("POST /v1/auth/enroll")).toBe(2);
    expect(vault.app("dispatch").status).toBe("active");
    const { rows } = await pglite.db.query(
      "SELECT vault_app_id FROM an_vault_app_tokens ORDER BY vault_app_id",
    );
    expect(rows).toEqual([
      { vault_app_id: "dispatch" },
      { vault_app_id: "dispatch-preview" },
    ]);
  });
});

describe("forked databases", () => {
  it("drops tokens stored for another app id and never refreshes them", async () => {
    await client(branchConfig("parent-0000000001")).request(
      "GET",
      "/v1/items/x",
    );
    const parent = await storedRow();
    expect(parent?.vault_app_id).toBe("dispatch--parent-0000000001");
    vault.now += ACCESS_TTL_MS;
    const refreshes = vault.count("POST /v1/auth/refresh");

    await client(branchConfig("child-0000000002")).request(
      "GET",
      "/v1/items/x",
    );
    expect(vault.count("POST /v1/auth/refresh")).toBe(refreshes);
    expect((await storedRow())?.vault_app_id).toBe(
      "dispatch--child-0000000002",
    );
    expect(logs.join("\n")).toContain(
      "Dropped AN Vault tokens stored for dispatch--parent-0000000001",
    );
    expect(vault.apps.get("dispatch--parent-0000000001")?.status).toBe(
      "active",
    );
  });

  it("drops a deployed app's tokens when the same database boots as a branch", async () => {
    const { config } = deployedApp();
    await client(config).request("GET", "/v1/items/x");
    vault.now += ACCESS_TTL_MS;
    await client(branchConfig()).request("GET", "/v1/items/x");
    expect(vault.count("POST /v1/auth/refresh")).toBe(0);
    expect((await storedRow())?.vault_app_id).toBe(
      "dispatch--austral-3fa9c1d2e4",
    );
  });
});

describe("branch flow", () => {
  const appId = "dispatch--austral-3fa9c1d2e4";

  it("creates <app>--<branch> with the token on first boot, keeping the key in an owner-only file", async () => {
    await expect(
      client(branchConfig()).request("GET", "/v1/items/x"),
    ).resolves.toMatchObject({ appId });
    expect(vault.calls).toEqual([
      "POST /v1/manage/apps",
      "POST /v1/auth/enroll",
      "GET /v1/items/x",
    ]);
    const key = fs.readFileSync(keyFile(appId), "utf8").trim();
    expect(fs.statSync(keyFile(appId)).mode & 0o777).toBe(0o600);
    expect(fs.statSync(keyDir).mode & 0o077).toBe(0);
    const row = await storedRow();
    expect(Object.values(row ?? {}).join("\n")).not.toContain(key);
    expect(row?.workspace_id).toBe("ws_dev");
  });

  it("reuses the key and tokens across instances and restarts", async () => {
    await client(branchConfig()).request("GET", "/v1/items/x");
    await Promise.all(
      [1, 2, 3].map(() => client(branchConfig()).request("GET", "/v1/items/x")),
    );
    expect(vault.count("POST /v1/manage/apps")).toBe(1);
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
  });

  it.each(["expired", "branch_revoked", "freed"] as const)(
    "enrolls again with a new key after the vault freed the id (%s)",
    async (why) => {
      await client(branchConfig()).request("GET", "/v1/items/x");
      const oldKey = fs.readFileSync(keyFile(appId), "utf8");
      vault.revoke(appId, why);
      vault.now += ACCESS_TTL_MS;
      await expect(
        client(branchConfig()).request("GET", "/v1/items/x"),
      ).resolves.toMatchObject({ appId });
      expect(vault.count("POST /v1/manage/apps")).toBe(2);
      expect(fs.readFileSync(keyFile(appId), "utf8")).not.toBe(oldKey);
      expect(logs.join("\n")).toContain(`app_${why}`);
    },
  );

  it("enrolls again when a running instance's access token stops working after a revoke", async () => {
    const app = client(branchConfig());
    await app.request("GET", "/v1/items/x");
    vault.revoke(appId, "branch_revoked");
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId,
    });
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
  });

  it("enrolls again when someone else re-keyed the app", async () => {
    await client(branchConfig()).request("GET", "/v1/items/x");
    vault.rekey(appId);
    vault.now += ACCESS_TTL_MS;
    await client(branchConfig()).request("GET", "/v1/items/x");
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
    expect(logs.join("\n")).toContain("invalid_signature");
  });

  it("enrolls again with a new key when the key file is gone but tokens remain", async () => {
    await client(branchConfig()).request("GET", "/v1/items/x");
    fs.rmSync(keyFile(appId));
    await client(branchConfig()).request("GET", "/v1/items/x");
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
    expect(logs.join("\n")).toContain("No app key on disk");
    expect(fs.existsSync(keyFile(appId))).toBe(true);
  });

  it("fails closed while an owner keeps the id blocked, and enrolls again on its own once they free it", async () => {
    const app = client(branchConfig());
    await app.request("GET", "/v1/items/x");
    vault.revoke(appId, "owner");
    const error = await failure(app.request("GET", "/v1/items/x"));
    expect(error).toMatchObject({
      reason: "blocked",
      vaultCode: "app_unavailable",
    });
    expect((error as Error).message).toContain("frees");
    expect(vault.count("POST /v1/manage/apps")).toBe(1);

    vault.revoke(appId, "freed");
    vault.now += 5_001;
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId,
    });
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
  });

  it("fails closed when the vault refuses to re-key a blocked id", async () => {
    await client(branchConfig()).request("GET", "/v1/items/x");
    vault.revoke(appId, "owner");
    fs.rmSync(keyFile(appId));
    const error = await failure(
      client(branchConfig()).request("GET", "/v1/items/x"),
    );
    expect(error).toMatchObject({
      reason: "blocked",
      vaultCode: "app_blocked",
    });
    expect(vault.count("POST /v1/auth/enroll")).toBe(1);
  });

  it("waits as long as the vault's Retry-After asks before creating the app again", async () => {
    const app = client(branchConfig());
    vault.rateLimitedUntil = vault.now + 120_000;
    const error = await failure(app.request("GET", "/v1/items/x"));
    expect(error).toMatchObject({
      code: "rate_limited",
      retryAfterMs: 120_000,
    });
    vault.now += 60_000;
    await failure(app.request("GET", "/v1/items/x"));
    expect(vault.count("POST /v1/manage/apps")).toBe(1);
    vault.now += 60_000;
    await expect(app.request("GET", "/v1/items/x")).resolves.toMatchObject({
      appId,
    });
    expect(vault.count("POST /v1/manage/apps")).toBe(2);
  });

  it("locks on reuse and never re-enrolls on its own", async () => {
    await client(branchConfig()).request("GET", "/v1/items/x");
    const stale = String((await storedRow())?.refresh_token);
    vault.now += ACCESS_TTL_MS;
    await client(branchConfig()).request("GET", "/v1/items/x");
    vault.now += GRACE_MS + 1;
    await pglite.db.query(
      "UPDATE an_vault_app_tokens SET refresh_token = $1, access_token_expires_at = 0",
      [stale],
    );
    const error = await failure(
      client(branchConfig()).request("GET", "/v1/items/x"),
    );
    expect(error).toMatchObject({
      reason: "locked",
      vaultCode: "refresh_token_reused",
    });
    expect((error as Error).message).toContain(keyFile(appId));
    await failure(client(branchConfig()).request("GET", "/v1/items/x"));
    expect(vault.count("POST /v1/manage/apps")).toBe(1);
  });

  it("refuses a key file other users can read, without calling the vault", async () => {
    fs.writeFileSync(keyFile(appId), generateAppKey().privateKeyB64, {
      mode: 0o644,
    });
    fs.chmodSync(keyFile(appId), 0o644);
    const error = await failure(
      client(branchConfig()).request("GET", "/v1/items/x"),
    );
    expect(error).toMatchObject({ reason: "key_file" });
    expect(vault.calls).toEqual([]);
  });

  it("refuses a key file that isn't a key", async () => {
    fs.writeFileSync(keyFile(appId), "garbage", { mode: 0o600 });
    expect(
      await failure(client(branchConfig()).request("GET", "/v1/items/x")),
    ).toMatchObject({ reason: "key_file" });
    expect(vault.calls).toEqual([]);
  });

  it("surfaces the vault's refusal of the enroll-only token", async () => {
    const config = branchConfig();
    config.flow.enrollToken = "anv_et_revoked";
    const error = await failure(client(config).request("GET", "/v1/items/x"));
    expect(error).toBeInstanceOf(AnVaultError);
    expect((error as AnVaultError).code).toBe("unauthorized");
  });
});

describe("secrecy", () => {
  it("never puts a token in a log line, an error message or the client object", async () => {
    const app = client(branchConfig());
    await app.request("GET", "/v1/items/x");
    vault.rekey("dispatch--austral-3fa9c1d2e4");
    vault.now += ACCESS_TTL_MS;
    await app.request("GET", "/v1/items/x");
    vault.revoke("dispatch--austral-3fa9c1d2e4", "owner");
    vault.now += ACCESS_TTL_MS;
    const error = await failure(app.request("GET", "/v1/items/x"));
    const visible = [
      ...logs,
      (error as Error).message,
      JSON.stringify(app),
      String(app),
    ].join("\n");
    expect(vault.issued.length).toBeGreaterThan(0);
    for (const token of [...vault.issued, TOKEN])
      expect(visible).not.toContain(token);
  });
});

describe("getAnVaultClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetAnVaultClientForTests();
  });

  it("refuses when the provider isn't on", async () => {
    const { resetAppConfigForTests } = await import("../app-config/index.js");
    vi.stubEnv("AGENT_NATIVE_SECRETS_PROVIDER", "built-in");
    resetAppConfigForTests();
    expect(() => getAnVaultClient()).toThrow("The AN Vault provider isn't on");
  });
});
