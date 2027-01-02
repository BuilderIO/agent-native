import {
  createHash,
  createPublicKey,
  generateKeyPairSync,
  verify,
} from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AN_VAULT_ENV, anVaultStaticEnvNames } from "../an-vault/env.js";
import { runVault } from "./vault.js";

const VAULT = "https://vault.example.test";
const NOW = new Date("2027-01-04T10:00:00.000Z");
const later = (ms: number) => new Date(NOW.getTime() + ms).toISOString();

const sha256Hex = (data: string) =>
  createHash("sha256").update(data).digest("hex");

function verifySignature(request: Request, body: string, publicKeyB64: string) {
  const url = new URL(request.url);
  const h = (name: string) => request.headers.get(name) ?? "";
  const bearer = /^Bearer (\S+)$/.exec(h("authorization"))?.[1] ?? "";
  const canonical = [
    "AN-VAULT-SIG-V1",
    request.method,
    url.pathname + url.search,
    h("AN-Vault-Workspace"),
    h("AN-Vault-App"),
    h("AN-Vault-Timestamp"),
    h("AN-Vault-Nonce"),
    sha256Hex(body),
    h("AN-Vault-Claims"),
    bearer ? sha256Hex(bearer) : "",
  ].join("\n");
  const key = createPublicKey({
    key: {
      kty: "OKP",
      crv: "Ed25519",
      x: Buffer.from(publicKeyB64, "base64").toString("base64url"),
    },
    format: "jwk",
  });
  return verify(
    null,
    Buffer.from(canonical),
    key,
    Buffer.from(h("AN-Vault-Signature"), "base64url"),
  );
}

interface FakeVault {
  requests: Array<{ path: string; body: Record<string, unknown> }>;
  dataCalls: Array<{ method: string; path: string; claims: unknown }>;
  publicKey?: string;
  /** Answers every signed data-plane call with this error, as for a pending or revoked app. */
  refusal?: { status: number; code: string };
  items: Map<string, string>;
  pollAnswers: Array<Record<string, unknown>>;
  refreshes: number;
  enrollments: number;
  fetch: typeof fetch;
}

function fakeVault(): FakeVault {
  let accessCounter = 0;
  const vault: FakeVault = {
    requests: [],
    dataCalls: [],
    items: new Map(),
    pollAnswers: [],
    refreshes: 0,
    enrollments: 0,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const body = await request.text();
      const json = body ? (JSON.parse(body) as Record<string, unknown>) : {};
      const reply = (status: number, data: unknown) =>
        new Response(JSON.stringify(data), { status });
      const tokens = () => {
        accessCounter++;
        return {
          accessToken: `access-${accessCounter}`,
          accessTokenExpiresAt: new Date(
            now.getTime() + 15 * 60_000,
          ).toISOString(),
          refreshToken: `refresh-${accessCounter}`,
          refreshTokenExpiresAt: later(30 * 86_400_000),
        };
      };

      if (url.origin !== VAULT) {
        return reply(404, { error: { code: "not_found", message: url.href } });
      }

      if (url.pathname.startsWith("/v1/app-requests")) {
        vault.requests.push({ path: url.pathname, body: json });
        if (url.pathname === "/v1/app-requests") {
          vault.publicKey = json.publicKey as string;
          const digest = createHash("sha256")
            .update(Buffer.from(vault.publicKey, "base64"))
            .digest("base64")
            .replace(/=+$/, "");
          return reply(201, {
            requestId: "dreq_1",
            userCode: "BCDF-GHJK",
            pollSecret: "poll-secret-placeholder",
            fingerprint: `SHA256:${digest}`,
            expiresAt: later(15 * 60_000),
            verificationUri: `${VAULT}/#/approve?code=BCDF-GHJK`,
          });
        }
        if (url.pathname === "/v1/app-requests/poll") {
          return reply(200, vault.pollAnswers.shift() ?? { status: "pending" });
        }
      }

      if (
        url.pathname.startsWith("/v1/auth/") ||
        url.pathname.startsWith("/v1/api/")
      ) {
        if (
          !vault.publicKey ||
          !verifySignature(request, body, vault.publicKey)
        ) {
          return reply(401, {
            error: { code: "invalid_signature", message: "bad signature" },
          });
        }
        if (vault.refusal) {
          return reply(vault.refusal.status, {
            error: { code: vault.refusal.code, message: "refused" },
          });
        }
        const claimsHeader = request.headers.get("AN-Vault-Claims");
        vault.dataCalls.push({
          method: request.method,
          path: url.pathname,
          claims: claimsHeader
            ? JSON.parse(Buffer.from(claimsHeader, "base64url").toString())
            : null,
        });
        if (url.pathname === "/v1/auth/enroll") {
          vault.enrollments++;
          if (json.code !== "anv_ec_placeholder") {
            return reply(401, {
              error: { code: "invalid_code", message: "bad code" },
            });
          }
          return reply(200, tokens());
        }
        if (url.pathname === "/v1/auth/refresh") {
          vault.refreshes++;
          return reply(200, tokens());
        }
        if (
          request.headers.get("authorization") !==
          `Bearer access-${accessCounter}`
        ) {
          return reply(401, {
            error: { code: "invalid_token", message: "stale token" },
          });
        }
        if (url.pathname === "/v1/api/principals") {
          return reply(200, { status: "exists" });
        }
        const key = url.pathname.replace("/v1/api/items/app/", "");
        if (request.method === "PUT") {
          vault.items.set(key, json.value as string);
          return reply(200, {
            scope: "app",
            key,
            version: 1,
            updatedAt: NOW.toISOString(),
          });
        }
        if (request.method === "GET" && url.pathname === "/v1/api/items/app") {
          return reply(200, {
            items: [...vault.items.keys()].map((k) => ({
              key: k,
              version: 1,
              updatedAt: NOW.toISOString(),
            })),
          });
        }
        if (request.method === "GET") {
          const value = vault.items.get(key);
          return value === undefined
            ? reply(404, {
                error: { code: "not_found", message: "Item not found" },
              })
            : reply(200, { scope: "app", key, version: 1, value });
        }
        if (request.method === "DELETE") {
          vault.items.delete(key);
          return reply(200, { key, deleted: true });
        }
      }
      return reply(404, {
        error: { code: "not_found", message: url.pathname },
      });
    },
  };
  return vault;
}

const APPROVED = {
  status: "approved",
  workspaceId: "ws_1",
  appId: "mail",
  activatesAt: NOW.toISOString(),
  enrollmentCode: "anv_ec_placeholder",
  enrollmentCodeExpiresAt: later(3_600_000),
};

let dir: string;
let out: string[];
let err: string[];
let opened: string[];
let now: Date;
let vault: FakeVault;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vault-cli-"));
  fs.writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "@acme/mail" }),
  );
  fs.writeFileSync(path.join(dir, ".env"), "OTHER=kept\n");
  out = [];
  err = [];
  opened = [];
  now = NOW;
  vault = fakeVault();
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  process.exitCode = undefined;
});

function run(...argv: string[]) {
  return runIn(dir, ...argv);
}

function runIn(cwd: string, ...argv: string[]) {
  return runVault(argv, {
    cwd,
    fetchImpl: vault.fetch,
    sleep: async () => {},
    now: () => now,
    openBrowser: (url) => opened.push(url),
    readStdin: async () => "from-stdin",
    logOut: (m) => out.push(m),
    logErr: (m) => err.push(m),
  });
}

const env = () => fs.readFileSync(path.join(dir, ".env"), "utf8");
const state = () =>
  JSON.parse(
    fs.readFileSync(path.join(dir, ".agent-native", "an-vault.json"), "utf8"),
  );
const connectArgs = ["--url", VAULT, "--workspace", "acme"];
const NAMES = anVaultStaticEnvNames("mail");
const CONNECTION_FIELDS = [
  "workspaceId",
  "appId",
  "appKey",
  "enrollmentCode",
] as const;
const escapeRegExp = (text = "") => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const keyIn = (text: string) =>
  new RegExp(`^${NAMES.appKey}=(\\S+)$`, "m").exec(text)?.[1];
/** Rewrites .env as a connect before the suffixed names wrote it. */
const toUnsuffixed = () =>
  fs.writeFileSync(path.join(dir, ".env"), env().replaceAll("__MAIL=", "="));

describe("vault connect", () => {
  it("sends only the public key, opens the approval page and enrolls once approved", async () => {
    vault.pollAnswers.push(
      { status: "pending", expiresAt: later(60_000) },
      APPROVED,
    );
    await run("connect", ...connectArgs);

    expect(err).toEqual([]);
    expect(vault.requests[0]).toEqual({
      path: "/v1/app-requests",
      body: { appId: "mail", workspace: "acme", publicKey: vault.publicKey },
    });
    expect(opened).toEqual([`${VAULT}/#/approve?code=BCDF-GHJK`]);
    expect(out.join("\n")).toContain("BCDF-GHJK");
    expect(out.join("\n")).toMatch(/Fingerprint: +SHA256:/);
    expect(out.join("\n")).toContain(
      "If acme already has mail, approving replaces its key",
    );

    const written = env();
    expect(written).toMatch(/^OTHER=kept$/m);
    expect(written).toMatch(new RegExp(`^${NAMES.workspaceId}=ws_1$`, "m"));
    expect(written).toMatch(new RegExp(`^${NAMES.appId}=mail$`, "m"));
    expect(written).toContain(`${AN_VAULT_ENV.url}=${VAULT}`);
    expect(written).toMatch(new RegExp(`^${NAMES.appKey}=\\S+$`, "m"));
    expect(written).not.toContain(NAMES.enrollmentCode);
    expect(written).not.toContain(String(vault.publicKey));

    expect(vault.enrollments).toBe(1);
    expect(state()).toMatchObject({
      workspaceId: "ws_1",
      appId: "mail",
      accessToken: "access-1",
    });
    expect(
      fs.statSync(path.join(dir, ".agent-native", "an-vault.json")).mode &
        0o777,
    ).toBe(0o600);
  });

  it("leaves the code in the env when the app waits out the delay, and enrolls later", async () => {
    vault.pollAnswers.push({ ...APPROVED, activatesAt: later(86_400_000) });
    await run("connect", ...connectArgs);
    expect(vault.enrollments).toBe(0);
    expect(env()).toContain(`${NAMES.enrollmentCode}=anv_ec_placeholder`);
    expect(out.join("\n")).toContain("agent-native vault status");

    now = new Date(NOW.getTime() + 86_400_000);
    out = [];
    await run("status");
    expect(err).toEqual([]);
    expect(vault.enrollments).toBe(1);
    expect(env()).not.toContain(NAMES.enrollmentCode);
    expect(out.join("\n")).toMatch(/App: +mail$/m);
    expect(out.join("\n")).toMatch(/Workspace: +ws_1$/m);
  });

  it("enrolls once when two commands start together after the delay", async () => {
    vault.pollAnswers.push({ ...APPROVED, activatesAt: later(86_400_000) });
    await run("connect", ...connectArgs);
    now = new Date(NOW.getTime() + 86_400_000);
    await Promise.all([run("status"), run("status")]);
    expect(err).toEqual([]);
    expect(vault.enrollments).toBe(1);
    expect(env()).not.toContain(NAMES.enrollmentCode);
  });

  it("writes nothing when the request is denied", async () => {
    vault.pollAnswers.push({ status: "denied" });
    await run("connect", ...connectArgs);
    expect(process.exitCode).toBe(1);
    expect(err.join("\n")).toContain("denied");
    expect(env()).toBe("OTHER=kept\n");
  });

  it("refuses to connect twice, and re-enrolls the connected app with a new key", async () => {
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    const firstKey = keyIn(env());
    expect(firstKey).toMatch(/\S/);

    await run("connect", ...connectArgs);
    expect(process.exitCode).toBe(1);
    expect(err.join("\n")).toContain("already connected as mail in ws_1");

    process.exitCode = undefined;
    err = [];
    vault.pollAnswers.push(APPROVED);
    await run("connect", "--reenroll", ...connectArgs);
    expect(err).toEqual([]);
    expect(vault.requests.at(-2)?.body).toMatchObject({
      appId: "mail",
      workspaceId: "ws_1",
    });
    expect(out.join("\n")).toContain("Re-enrolling mail in workspace acme");
    const secondKey = keyIn(env());
    expect(secondKey).not.toBe(firstKey);
    expect(vault.enrollments).toBe(2);
    expect(state().accessToken).toBe("access-2");
  });
});

describe("vault connect env names", () => {
  it("suffixes the vars with AGENT_NATIVE_APP_ID outside a workspace", async () => {
    fs.writeFileSync(
      path.join(dir, ".env"),
      "OTHER=kept\nAGENT_NATIVE_APP_ID=acme-mail\n",
    );
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    expect(err).toEqual([]);
    const names = anVaultStaticEnvNames("acme-mail");
    expect(env()).toMatch(new RegExp(`^${names.appId}=mail$`, "m"));
    expect(env()).not.toContain(NAMES.appId);

    await run("status");
    expect(err).toEqual([]);
    expect(out.join("\n")).toMatch(/App: +mail$/m);
  });

  it("prefers AGENT_NATIVE_WORKSPACE_APP_ID, as the runtime does", async () => {
    fs.writeFileSync(
      path.join(dir, ".env"),
      "AGENT_NATIVE_APP_ID=acme-mail\nAGENT_NATIVE_WORKSPACE_APP_ID=mail-app\n",
    );
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    expect(err).toEqual([]);
    expect(env()).toMatch(
      new RegExp(`^${anVaultStaticEnvNames("mail-app").appId}=mail$`, "m"),
    );
  });

  it("enrolls with the unsuffixed names an older connect wrote, then renames them, keeping the key", async () => {
    vault.pollAnswers.push({ ...APPROVED, activatesAt: later(86_400_000) });
    await run("connect", ...connectArgs);
    const key = keyIn(env());
    toUnsuffixed();
    expect(env()).toMatch(
      new RegExp(`^${AN_VAULT_ENV.appKey}=${escapeRegExp(key)}$`, "m"),
    );

    now = new Date(NOW.getTime() + 86_400_000);
    out = [];
    await run("status");
    expect(err).toEqual([]);
    expect(vault.enrollments).toBe(1);
    expect(out.join("\n")).toMatch(/App: +mail$/m);
    const written = env();
    expect(keyIn(written)).toBe(key);
    expect(written).toMatch(new RegExp(`^${NAMES.appId}=mail$`, "m"));
    expect(written).toMatch(new RegExp(`^${NAMES.workspaceId}=ws_1$`, "m"));
    expect(written).toMatch(/^OTHER=kept$/m);
    expect(written).not.toContain(NAMES.enrollmentCode);
    for (const field of CONNECTION_FIELDS) {
      expect(written).not.toMatch(new RegExp(`^${AN_VAULT_ENV[field]}=`, "m"));
    }
  });

  it("works from the unsuffixed names without rewriting them, and re-enrolls them under the suffixed ones", async () => {
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    toUnsuffixed();
    const unsuffixed = env();

    await run("set", "HELLO", "world");
    expect(err).toEqual([]);
    expect(env()).toBe(unsuffixed);

    await run("connect", ...connectArgs);
    expect(err.join("\n")).toContain("already connected as mail in ws_1");

    process.exitCode = undefined;
    err = [];
    vault.pollAnswers.push(APPROVED);
    await run("connect", "--reenroll", ...connectArgs);
    expect(err).toEqual([]);
    expect(vault.requests.at(-2)?.body).toMatchObject({ workspaceId: "ws_1" });
    const written = env();
    expect(keyIn(written)).toMatch(/\S/);
    expect(written).toMatch(new RegExp(`^${NAMES.appId}=mail$`, "m"));
    for (const field of CONNECTION_FIELDS) {
      expect(written).not.toMatch(new RegExp(`^${AN_VAULT_ENV[field]}=`, "m"));
    }
  });

  it("reads the suffixed names over unsuffixed ones left from another connect", async () => {
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    fs.appendFileSync(
      path.join(dir, ".env"),
      `${AN_VAULT_ENV.workspaceId}=ws_old\n${AN_VAULT_ENV.appId}=old\n`,
    );
    out = [];
    await run("status");
    expect(err).toEqual([]);
    expect(out.join("\n")).toMatch(/App: +mail$/m);
    expect(out.join("\n")).toMatch(/Workspace: +ws_1$/m);
  });
});

describe("vault connect in a workspace", () => {
  let root: string;
  let appDir: string;

  beforeEach(() => {
    root = path.join(dir, "acme-workspace");
    appDir = path.join(root, "apps", "mail");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "acme-workspace",
        "agent-native": { workspaceCore: "@acme/core" },
      }),
    );
    fs.writeFileSync(path.join(root, ".env"), "OTHER=kept\n");
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({ name: "mail" }),
    );
  });

  it("refuses to run at the workspace root and sends nothing", async () => {
    await runIn(root, "connect", "--url", VAULT);
    expect(process.exitCode).toBe(1);
    expect(err).toEqual([
      "This folder is the agent-native workspace root. Run `agent-native vault connect` from the app's folder, apps/<app-id>.",
    ]);
    expect(vault.requests).toEqual([]);
    expect(fs.readFileSync(path.join(root, ".env"), "utf8")).toBe(
      "OTHER=kept\n",
    );
  });

  it("refuses to run in a workspace folder that isn't apps/<app-id>", async () => {
    for (const folder of [
      path.join(root, "packages", "shared"),
      path.join(root, "apps"),
      path.join(appDir, "src"),
    ]) {
      fs.mkdirSync(folder, { recursive: true });
      err = [];
      process.exitCode = undefined;
      await runIn(folder, "connect", "--url", VAULT);
      expect(process.exitCode).toBe(1);
      expect(err).toEqual([
        "This folder isn't one of the workspace's apps. Run `agent-native vault connect` from the app's folder, apps/<app-id>.",
      ]);
      expect(fs.existsSync(path.join(folder, ".env"))).toBe(false);
    }
    expect(vault.requests).toEqual([]);
  });

  it("uses the workspace's configured apps directory", async () => {
    fs.writeFileSync(
      path.join(root, "agent-native.json"),
      JSON.stringify({
        deployment: { workspace: { appsDirectory: "services" } },
      }),
    );
    const serviceDir = path.join(root, "services", "mail");
    fs.mkdirSync(serviceDir, { recursive: true });
    fs.writeFileSync(
      path.join(serviceDir, "package.json"),
      JSON.stringify({ name: "mail" }),
    );

    await runIn(appDir, "connect", "--url", VAULT);
    expect(process.exitCode).toBe(1);
    expect(err).toEqual([
      "This folder isn't one of the workspace's apps. Run `agent-native vault connect` from the app's folder, services/<app-id>.",
    ]);
    expect(vault.requests).toEqual([]);

    process.exitCode = undefined;
    err = [];
    vault.pollAnswers.push(APPROVED);
    await runIn(serviceDir, "connect", "--url", VAULT);
    expect(err).toEqual([]);
    expect(vault.requests[0]?.body).toMatchObject({
      appId: "mail",
      workspace: "acme-workspace",
    });
  });

  it("suffixes the vars with the app's folder name, as its runtime reads them", async () => {
    const myAppDir = path.join(root, "apps", "my-app");
    fs.mkdirSync(myAppDir, { recursive: true });
    fs.writeFileSync(
      path.join(myAppDir, "package.json"),
      JSON.stringify({ name: "mail" }),
    );
    vault.pollAnswers.push(APPROVED);
    await runIn(myAppDir, "connect", "--url", VAULT);
    expect(err).toEqual([]);
    const written = fs.readFileSync(path.join(myAppDir, ".env"), "utf8");
    const names = anVaultStaticEnvNames("my-app");
    expect(names.appId).toBe("AGENT_NATIVE_VAULT_APP_ID__MY_APP");
    expect(written).toMatch(new RegExp(`^${names.appId}=mail$`, "m"));
    expect(written).toMatch(new RegExp(`^${names.workspaceId}=ws_1$`, "m"));
    expect(written).toMatch(new RegExp(`^${names.appKey}=\\S+$`, "m"));
  });

  it("connects from apps/<app-id>, naming the workspace after its root folder", async () => {
    vault.pollAnswers.push(APPROVED);
    await runIn(appDir, "connect", "--url", VAULT);
    expect(err).toEqual([]);
    expect(vault.requests[0]?.body).toMatchObject({
      appId: "mail",
      workspace: "acme-workspace",
    });
    expect(fs.readFileSync(path.join(appDir, ".env"), "utf8")).toMatch(
      new RegExp(`^${NAMES.appId}=mail$`, "m"),
    );
  });
});

describe("vault items", () => {
  beforeEach(async () => {
    vault.pollAnswers.push(APPROVED);
    await run("connect", ...connectArgs);
    out = [];
  });

  it("writes, reads, lists and deletes app items as the org's owner", async () => {
    await run("set", "HELLO", "world");
    await run("get", "HELLO");
    await run("set", "PIPED");
    await run("list");
    await run("delete", "HELLO", "--org", "acme-org");

    expect(err).toEqual([]);
    expect(out).toContain("world");
    expect(vault.items.get("PIPED")).toBe("from-stdin");
    expect(vault.items.has("HELLO")).toBe(false);
    expect(out.join("\n")).toMatch(/PIPED +\(version 1/);
    const itemCalls = vault.dataCalls.filter((c) =>
      c.path.startsWith("/v1/api/"),
    );
    expect(itemCalls.slice(0, 3)).toEqual([
      {
        method: "POST",
        path: "/v1/api/principals",
        claims: { org: "default", role: "owner" },
      },
      {
        method: "POST",
        path: "/v1/api/principals",
        claims: { org: "default", role: "owner" },
      },
      {
        method: "PUT",
        path: "/v1/api/items/app/HELLO",
        claims: { org: "default", role: "owner" },
      },
    ]);
    expect(itemCalls.at(-1)?.claims).toEqual({
      org: "acme-org",
      role: "owner",
    });
  });

  it("refreshes an expiring access token and saves the rotated refresh token first", async () => {
    now = new Date(NOW.getTime() + 15 * 60_000);
    await run("set", "HELLO", "world");
    expect(err).toEqual([]);
    expect(vault.refreshes).toBe(1);
    expect(state()).toMatchObject({
      accessToken: "access-2",
      refreshToken: "refresh-2",
    });
  });

  it("says how to recover when AN Vault stops taking the app's key", async () => {
    vault.publicKey = generateKeyPairSync("ed25519")
      .publicKey.export({ format: "der", type: "spki" })
      .subarray(-32)
      .toString("base64");
    await run("get", "HELLO");
    expect(process.exitCode).toBe(1);
    expect(err[0]).toBe("AN Vault refused: bad signature (invalid_signature)");
    expect(err[1]).toContain("`agent-native vault connect --reenroll`");
  });

  it("says what to do when the app isn't active", async () => {
    vault.refusal = { status: 403, code: "app_unavailable" };
    await run("list");
    expect(process.exitCode).toBe(1);
    expect(err[1]).toContain("Pending changes");
    expect(err[1]).toContain("`agent-native vault connect --reenroll`");
  });

  it("adds no hint to other refusals", async () => {
    await run("get", "MISSING");
    expect(err).toHaveLength(1);
  });

  it("still finds the connection in .env after an unrelated .env.local appears", async () => {
    fs.writeFileSync(path.join(dir, ".env.local"), "LOCAL_ONLY=1\n");
    await run("status");
    expect(err).toEqual([]);
    expect(out.join("\n")).toMatch(/App: +mail$/m);

    vault.pollAnswers.push(APPROVED);
    await run("connect", "--reenroll", ...connectArgs);
    expect(err).toEqual([]);
    expect(vault.enrollments).toBe(2);
    expect(env()).toMatch(new RegExp(`^${NAMES.appId}=mail$`, "m"));
    expect(env()).not.toContain(NAMES.enrollmentCode);
    expect(fs.readFileSync(path.join(dir, ".env.local"), "utf8")).toBe(
      "LOCAL_ONLY=1\n",
    );
  });

  it("refreshes once when two commands find the access token expiring together", async () => {
    now = new Date(NOW.getTime() + 15 * 60_000);
    await Promise.all([run("list"), run("list")]);
    expect(err).toEqual([]);
    expect(vault.refreshes).toBe(1);
    expect(state().accessToken).toBe("access-2");
    expect(
      fs.existsSync(path.join(dir, ".agent-native", "an-vault.json.lock")),
    ).toBe(false);
  });

  it("reports a missing item as a failure, not an empty value", async () => {
    await run("get", "MISSING");
    expect(process.exitCode).toBe(1);
    expect(out).toEqual([]);
    expect(err.join("\n")).toContain("not_found");
  });
});
