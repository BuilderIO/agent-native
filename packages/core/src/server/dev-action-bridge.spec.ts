import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const approvalAudit = vi.hoisted(() => vi.fn(async (_input: any) => {}));
vi.mock("../audit/store.js", () => ({ insertAuditEvent: approvalAudit }));

const mockNotifyActionChange = vi.hoisted(() => vi.fn(async () => {}));
const mockIsLoopbackRequest = vi.hoisted(() =>
  vi.fn((_event: unknown) => true),
);
const mockResolveDeployEnvironment = vi.hoisted(() => vi.fn(() => "local"));
const mockResolveDevUserEmail = vi.hoisted(() =>
  vi.fn(async () => undefined as string | undefined),
);

vi.mock("h3", () => ({
  createError: (input: { statusMessage?: string }) =>
    Object.assign(new Error(input.statusMessage), input),
  defineEventHandler: (handler: any) => handler,
  getHeader: (event: any, name: string) => event._headers?.[name.toLowerCase()],
  getRequestHeader: (event: any, name: string) =>
    event._headers?.[name.toLowerCase()],
  getRequestHeaders: (event: { _headers?: Record<string, string> }) =>
    event._headers ?? {},
  getRequestIP: () => "127.0.0.1",
  getRequestURL: (event: any) =>
    new URL(`http://${event._headers?.host ?? "localhost"}/`),
  readBody: async (event: any) => event._body,
  setResponseStatus: (event: any, status: number) => {
    event._status = status;
  },
}));
vi.mock("./framework-request-handler.js", () => ({
  getH3App: (app: any) => app,
}));
vi.mock("./action-change.js", () => ({
  actionCallIsReadOnly: (
    entry: { readOnly?: boolean },
    _params: unknown,
    fallback: boolean,
  ) => entry.readOnly ?? fallback,
  notifyActionChange: (...args: unknown[]) => mockNotifyActionChange(...args),
}));
vi.mock("./loopback.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./loopback.js")>()),
  isLoopbackPeerRequest: (event: unknown) => mockIsLoopbackRequest(event),
}));
vi.mock("./deploy-environment.js", () => ({
  resolveDeployEnvironment: () => mockResolveDeployEnvironment(),
}));
vi.mock("../scripts/dev-session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../scripts/dev-session.js")>()),
  resolveDevUserEmail: () => mockResolveDevUserEmail(),
}));
const mockResolveOrgIdForEmail = vi.hoisted(() =>
  vi.fn(async (_email: string) => null as string | null),
);
vi.mock("../org/context.js", () => ({
  resolveOrgIdForEmail: (email: string) => mockResolveOrgIdForEmail(email),
}));

const mockRunDbQuery = vi.hoisted(() => vi.fn());
vi.mock("../scripts/db/query.js", () => ({
  runDbQuery: (...args: unknown[]) => mockRunDbQuery(...args),
}));

const mockForwardedDbScripts = vi.hoisted(() => ({
  checkScoping: vi.fn(async (_args: string[]) => {}),
  exec: vi.fn(async (_args: string[]) => {}),
  patch: vi.fn(async (_args: string[]) => {}),
  resetDevOwner: vi.fn(async (_args: string[]) => {}),
  schema: vi.fn(async (_args: string[]) => {}),
  wipeLeakedBuilderKeys: vi.fn(async (_args: string[]) => {}),
}));
vi.mock("../scripts/db/check-scoping.js", () => ({
  default: (args: string[]) => mockForwardedDbScripts.checkScoping(args),
}));
vi.mock("../scripts/db/exec.js", () => ({
  default: (args: string[]) => mockForwardedDbScripts.exec(args),
}));
vi.mock("../scripts/db/patch.js", () => ({
  default: (args: string[]) => mockForwardedDbScripts.patch(args),
}));
vi.mock("../scripts/db/reset-dev-owner.js", () => ({
  default: (args: string[]) => mockForwardedDbScripts.resetDevOwner(args),
}));
vi.mock("../scripts/db/schema.js", () => ({
  default: (args: string[]) => mockForwardedDbScripts.schema(args),
}));
vi.mock("../scripts/db/wipe-leaked-builder-keys.js", () => ({
  default: (args: string[]) =>
    mockForwardedDbScripts.wipeLeakedBuilderKeys(args),
}));

const mockGetPgliteClient = vi.hoisted(() => vi.fn());
const mockDrizzle = vi.hoisted(() => vi.fn());
const mockMigrate = vi.hoisted(() => vi.fn());
vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getPgliteClient: (...args: unknown[]) => mockGetPgliteClient(...args),
}));
vi.mock("drizzle-orm/pglite", () => ({
  drizzle: (...args: unknown[]) => mockDrizzle(...args),
}));
vi.mock("drizzle-orm/pglite/migrator", () => ({
  migrate: (...args: unknown[]) => mockMigrate(...args),
}));

import type { H3Event } from "h3";

import { currentInvocationEvidence } from "../action-frame.js";
import { runActionInvocation } from "../action-invocation.js";
import { defineAction } from "../action.js";
import {
  DEV_ACTION_ROUTE,
  DEV_DB_MIGRATE_ROUTE,
  DEV_DB_QUERY_ROUTE,
  DEV_ACTION_ORG_HEADER,
  DEV_ACTION_ORG_SCOPE_HEADER,
  DEV_ACTION_TOKEN_HEADER,
  DEV_ACTION_USER_HEADER,
  getDevActionToken,
  hashDatabaseKey,
  isForwardedDevDbScript,
  isValidDevActionHandoffUrl,
  mountDevActionForwardRoute,
  mountDevDbMigrateForwardRoute,
  mountDevDbQueryForwardRoute,
  readDevActionDiscoveryFile,
  removeDevActionDiscoveryFile,
  writeDevActionDiscoveryFile,
} from "./dev-action-bridge.js";
import { devActionDiscoveryFilePath } from "./dev-action-discovery.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
} from "./request-context.js";

const { isLoopbackPeerRequest } =
  await vi.importActual<typeof import("./loopback.js")>("./loopback.js");

let fakeHome: string;

beforeEach(() => {
  fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-action-home-"));
  vi.spyOn(os, "homedir").mockReturnValue(fakeHome);
});

afterEach(() => {
  vi.mocked(os.homedir).mockRestore();
  fs.rmSync(fakeHome, { recursive: true, force: true });
});

interface ProxiedEvent {
  _headers: Record<string, string>;
  _body: unknown;
  _status?: number;
  node: { req: { headers: Record<string, string> } };
}

function proxiedEvent(
  extraHeaders: Record<string, string>,
  body?: unknown,
): ProxiedEvent {
  const headers = {
    host: "localhost:8080",
    [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() ?? "",
    ...extraHeaders,
  };
  return { _headers: headers, _body: body, node: { req: { headers } } };
}

describe("dev action browser handoff validation", () => {
  it("accepts only the relative embed path or a loopback APP_URL origin", () => {
    expect(
      isValidDevActionHandoffUrl("/_agent-native/embed/start?ticket=private"),
    ).toBe(true);
    expect(
      isValidDevActionHandoffUrl(
        "prefix /_agent-native/embed/start?ticket=private",
      ),
    ).toBe(false);
    expect(
      isValidDevActionHandoffUrl(
        "https://evil.example/_agent-native/embed/start?ticket=private",
        "http://127.0.0.1:8091",
      ),
    ).toBe(false);
    expect(
      isValidDevActionHandoffUrl(
        "http://127.0.0.1:8091/_agent-native/embed/start?ticket=private",
        "http://127.0.0.1:8091",
      ),
    ).toBe(true);
  });
});

function mountedHandler(actions: Record<string, any>, options?: any) {
  const mounted: Array<{ path: string; handler: any }> = [];
  const nitroApp = {
    use: (routePath: string, handler: any) =>
      mounted.push({ path: routePath, handler }),
  };
  mountDevActionForwardRoute(nitroApp, actions, options);
  return mounted[0]!.handler;
}

function mountedDbQueryHandler() {
  const mounted: Array<{ path: string; handler: any }> = [];
  const nitroApp = {
    use: (routePath: string, handler: any) =>
      mounted.push({ path: routePath, handler }),
  };
  mountDevDbQueryForwardRoute(nitroApp);
  return mounted[0]!.handler;
}

describe("dev action discovery file", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-action-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("writes 0600, is readable back, and removes cleanly", () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:4000", "db-key");
    const filePath = devActionDiscoveryFilePath(tmpDir);
    expect(fs.existsSync(filePath)).toBe(true);
    expect(fs.statSync(filePath).mode & 0o777).toBe(0o600);

    const discovery = readDevActionDiscoveryFile(tmpDir);
    expect(discovery).toMatchObject({
      origin: "http://127.0.0.1:4000",
      pid: process.pid,
      databaseKey: "db-key",
    });
    expect(discovery?.token).toBe(getDevActionToken());

    removeDevActionDiscoveryFile(tmpDir);
    expect(fs.existsSync(filePath)).toBe(false);
    expect(getDevActionToken()).toBeUndefined();
  });

  it("leaves a discovery file that a newer dev server has replaced", () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const filePath = devActionDiscoveryFilePath(tmpDir);
    const replaced = {
      origin: "http://127.0.0.1:2",
      pid: process.pid + 1,
      token: "newer",
      databaseKey: "k",
    };
    fs.writeFileSync(filePath, JSON.stringify(replaced));

    removeDevActionDiscoveryFile(tmpDir);
    expect(JSON.parse(fs.readFileSync(filePath, "utf8"))).toEqual(replaced);
    expect(getDevActionToken()).toBeUndefined();
  });

  it("keeps the token file out of the app root and deletes the legacy one", () => {
    const legacyPath = path.join(tmpDir, ".agent-native", "dev-server.json");
    fs.mkdirSync(path.dirname(legacyPath), { recursive: true });
    fs.writeFileSync(legacyPath, JSON.stringify({ token: "stale" }));

    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:4000", "db-key");

    const filePath = devActionDiscoveryFilePath(tmpDir);
    expect(path.relative(tmpDir, filePath).startsWith("..")).toBe(true);
    expect(filePath.startsWith(fakeHome + path.sep)).toBe(true);
    expect(fs.existsSync(legacyPath)).toBe(false);
    expect(fs.readdirSync(tmpDir, { recursive: true })).not.toContain(
      path.join(".agent-native", "dev-server.json"),
    );
    removeDevActionDiscoveryFile(tmpDir);
  });

  it("removing twice, or a directory that never had one, is a no-op", () => {
    expect(() => removeDevActionDiscoveryFile(tmpDir)).not.toThrow();
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    removeDevActionDiscoveryFile(tmpDir);
    expect(() => removeDevActionDiscoveryFile(tmpDir)).not.toThrow();
  });

  it("treats a missing file as absent, not as a live server", () => {
    expect(readDevActionDiscoveryFile(tmpDir)).toBeUndefined();
  });

  it("treats malformed JSON as absent rather than throwing", () => {
    fs.mkdirSync(path.dirname(devActionDiscoveryFilePath(tmpDir)), {
      recursive: true,
    });
    fs.writeFileSync(devActionDiscoveryFilePath(tmpDir), "{not valid json");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(readDevActionDiscoveryFile(tmpDir)).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("treats a file with the wrong shape as absent rather than throwing", () => {
    fs.mkdirSync(path.dirname(devActionDiscoveryFilePath(tmpDir)), {
      recursive: true,
    });
    fs.writeFileSync(
      devActionDiscoveryFilePath(tmpDir),
      JSON.stringify({ origin: "http://x" }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(readDevActionDiscoveryFile(tmpDir)).toBeUndefined();
    warn.mockRestore();
  });

  it("hashes a database URL deterministically and distinguishes different URLs", () => {
    expect(hashDatabaseKey("pglite:./data/pglite")).toBe(
      hashDatabaseKey("pglite:./data/pglite"),
    );
    expect(hashDatabaseKey("pglite:./data/pglite")).not.toBe(
      hashDatabaseKey("postgres://a/b"),
    );
  });
});

describe("mountDevActionForwardRoute", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-action-route-"));
    mockNotifyActionChange.mockReset();
    mockNotifyActionChange.mockResolvedValue(undefined);
    mockIsLoopbackRequest.mockReset();
    mockIsLoopbackRequest.mockReturnValue(true);
    mockResolveDeployEnvironment.mockReset();
    mockResolveDeployEnvironment.mockReturnValue("local");
    mockResolveDevUserEmail.mockReset();
    mockResolveDevUserEmail.mockResolvedValue(undefined);
    approvalAudit.mockClear();
    for (const mockScript of Object.values(mockForwardedDbScripts)) {
      mockScript.mockReset();
      mockScript.mockResolvedValue(undefined);
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    removeDevActionDiscoveryFile(tmpDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("refuses forwarded db script argv with a --db override or non-string args", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedHandler({});
    for (const cliArgs of [
      ["--db", "other"],
      ["--format", "json", "--db=other"],
      ["--sql", 1],
    ]) {
      const event = proxiedEvent({}, { name: "db-exec", cliArgs });
      expect(await handler(event)).toEqual({
        ok: false,
        error: 'Action "db-exec" not found.',
      });
      expect(event._status).toBe(404);
    }
  });

  it.each([undefined, "not-array", { sql: "select 1" }])(
    "rejects forwarded db script cliArgs that are not string arrays (%j)",
    async (cliArgs) => {
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const handler = mountedHandler({});
      const event = proxiedEvent({}, { name: "db-exec", cliArgs });

      expect(await handler(event)).toEqual({
        ok: false,
        error: 'Action "db-exec" not found.',
      });
      expect(event._status).toBe(404);
      expect(mockForwardedDbScripts.exec).not.toHaveBeenCalled();
    },
  );

  it("does not forward database scripts when the dev server database is not PGlite", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/db");
    const handler = mountedHandler({});
    const event = proxiedEvent({}, { name: "db-exec", cliArgs: [] });

    expect(await handler(event)).toEqual({
      ok: false,
      error: 'Action "db-exec" not found.',
    });
    expect(event._status).toBe(404);
    expect(mockForwardedDbScripts.exec).not.toHaveBeenCalled();
  });

  it("runs a forwarded db script and restores the server exit code", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedHandler({});
    const previousExitCode = process.exitCode;
    try {
      process.exitCode = 7;
      mockForwardedDbScripts.checkScoping.mockImplementationOnce(async () => {
        console.log("denied");
        process.exitCode = 2;
      });

      const response = await handler(
        proxiedEvent(
          {},
          { name: "db-check-scoping", cliArgs: ["--format", "json"] },
        ),
      );

      expect(response).toEqual({ ok: true, result: "denied", exitCode: 2 });
      expect(mockForwardedDbScripts.checkScoping).toHaveBeenCalledWith([
        "--format",
        "json",
      ]);
      expect(process.exitCode).toBe(7);
    } finally {
      process.exitCode = previousExitCode;
    }
  });

  it("runs every other forwarded db script with its cli args", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedHandler({});
    const cases: Array<[string, string[], ReturnType<typeof vi.fn>]> = [
      ["db-exec", ["--sql", "select 1"], mockForwardedDbScripts.exec],
      ["db-patch", ["--table", "notes"], mockForwardedDbScripts.patch],
      [
        "db-reset-dev-owner",
        ["--to", "owner@example.test"],
        mockForwardedDbScripts.resetDevOwner,
      ],
      ["db-schema", ["--format", "json"], mockForwardedDbScripts.schema],
      [
        "db-wipe-leaked-builder-keys",
        [],
        mockForwardedDbScripts.wipeLeakedBuilderKeys,
      ],
    ];

    for (const [name, cliArgs, mockScript] of cases) {
      const response = await handler(proxiedEvent({}, { name, cliArgs }));
      expect(response).toMatchObject({ ok: true, exitCode: 0 });
      expect(mockScript).toHaveBeenCalledWith(cliArgs);
    }
  });

  it("propagates a script failure and keeps the forwarded queue usable", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedHandler({});
    mockForwardedDbScripts.exec.mockRejectedValueOnce(
      new Error("script failed"),
    );

    const failedEvent = proxiedEvent({}, { name: "db-exec", cliArgs: [] });
    await expect(handler(failedEvent)).resolves.toEqual({
      ok: false,
      error: "script failed",
    });
    expect(failedEvent._status).toBe(500);

    const next = await handler(
      proxiedEvent({}, { name: "db-patch", cliArgs: ["--table", "notes"] }),
    );
    expect(next).toMatchObject({ ok: true, exitCode: 0 });
    expect(mockForwardedDbScripts.patch).toHaveBeenCalled();
  });

  it("runs an action registered under a forwarded db script name", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async () => "local");
    const handler = mountedHandler({
      "db-exec": defineAction({ schema: z.object({}).strict(), run }),
    });

    const response = await handler(
      proxiedEvent({}, { name: "db-exec", input: {} }),
    );

    expect(response).toMatchObject({ ok: true, result: "local" });
    expect(run).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ caller: "cli" }),
    );
    expect(mockForwardedDbScripts.exec).not.toHaveBeenCalled();
  });

  it("detects forwarded db script names and rejects --db overrides", () => {
    expect(isForwardedDevDbScript("db-exec", [])).toBe(true);
    expect(
      isForwardedDevDbScript("db-check-scoping", ["--format", "json"]),
    ).toBe(true);
    expect(isForwardedDevDbScript("db-schema", [])).toBe(true);
    expect(isForwardedDevDbScript("db-query", [])).toBe(false);
    expect(isForwardedDevDbScript("db-exec", ["--db", "other"])).toBe(false);
    expect(isForwardedDevDbScript("db-exec", ["--db=other"])).toBe(false);
  });

  it("rejects with 401 on a production deploy, before checking the token", async () => {
    mockResolveDeployEnvironment.mockReturnValue("production");
    const handler = mountedHandler({});
    const event: any = { _headers: {} };
    await expect(handler(event)).resolves.toMatchObject({ ok: false });
    expect(event._status).toBe(401);
  });

  it.each([undefined, false, "true", 1])(
    "refuses a gated action without boolean approval (%j)",
    async (approved) => {
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const run = vi.fn();
      const entry = defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      });
      const handler = mountedHandler({ "delete-data": entry });
      const event: any = {
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
        _body: { name: "delete-data", input: {}, approved },
      };
      expect(await handler(event)).toEqual({
        ok: false,
        errorCode: "approval_required",
        error:
          'Action "delete-data" requires human approval. Ask the person, then rerun with --approved.',
        arguments: { action: "delete" },
        argumentsHash: expect.any(String),
      });
      expect(event._status).toBe(409);
      expect(run).not.toHaveBeenCalled();
      expect(mockNotifyActionChange).not.toHaveBeenCalled();
      expect(approvalAudit).not.toHaveBeenCalled();
    },
  );

  it.each(["flag", "prompt"])(
    "runs an explicitly approved call and audits %s outside the input",
    async (approvalSource) => {
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const run = vi.fn(async (args) => args);
      const entry = defineAction({
        schema: z.object({ action: z.string().default("delete") }).strict(),
        needsApproval: true,
        run,
      });
      const handler = mountedHandler({ "delete-data": entry });
      const challenge = await handler({
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
        _body: { name: "delete-data", input: {} },
      });
      const response = await handler({
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
        _body: {
          name: "delete-data",
          input: {},
          approved: true,
          approvalSource,
          ...(approvalSource === "prompt"
            ? { approvalArgumentsHash: challenge.argumentsHash }
            : {}),
        },
      });
      expect(response).toEqual({ ok: true, result: { action: "delete" } });
      expect(run).toHaveBeenCalledWith(
        { action: "delete" },
        expect.objectContaining({ caller: "cli" }),
      );
      // One row per run: the approval rides on the action's own audit event.
      expect(approvalAudit).toHaveBeenCalledTimes(1);
      expect(approvalAudit.mock.calls[0]![0]).toMatchObject({
        caller: "cli",
        action: "delete-data",
        status: "success",
        approval: approvalSource === "flag" ? "cli-flag" : "cli-prompt",
      });
      expect(mockNotifyActionChange).toHaveBeenCalledWith({
        actionName: "delete-data",
      });
    },
  );

  it("runs the reviewed call on a prompted retry, once, after its dynamic defaults change", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    let destination = "reviewed@example.test";
    const run = vi.fn(async (args) => args);
    const handler = mountedHandler({
      send: defineAction({
        schema: z.object({
          destination: z.string().default(() => destination),
        }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      }),
    });
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const challenge = await handler({
      _headers: headers,
      _body: { name: "send", input: {} },
    });
    expect(challenge.arguments).toEqual({
      destination: "reviewed@example.test",
    });
    destination = "changed@example.test";
    const retry = (): any => ({
      _headers: headers,
      _body: {
        name: "send",
        input: {},
        approved: true,
        approvalSource: "prompt",
        approvalArgumentsHash: challenge.argumentsHash,
      },
    });
    expect(await handler(retry())).toEqual({
      ok: true,
      result: { destination: "reviewed@example.test" },
    });
    expect(run).toHaveBeenCalledTimes(1);

    // The reviewed call runs once.
    const replay = retry();
    expect(await handler(replay)).toMatchObject({
      ok: false,
      errorCode: "approval_expired",
    });
    expect(replay._status).toBe(409);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("refuses a replayed prompt approval whose arguments didn't change", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async (args) => args);
    const handler = mountedHandler({
      "delete-data": defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      }),
    });
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const challenge = await handler({
      _headers: headers,
      _body: { name: "delete-data", input: {} },
    });
    const retry = (): any => ({
      _headers: headers,
      _body: {
        name: "delete-data",
        input: {},
        approved: true,
        approvalSource: "prompt",
        approvalArgumentsHash: challenge.argumentsHash,
      },
    });
    expect(await handler(retry())).toEqual({
      ok: true,
      result: { action: "delete" },
    });
    const replay = retry();
    expect(await handler(replay)).toMatchObject({
      ok: false,
      errorCode: "approval_expired",
    });
    expect(replay._status).toBe(409);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("runs each of two identical refusals once", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async (args) => args);
    const handler = mountedHandler({
      "delete-data": defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      }),
    });
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const refuse = () =>
      handler({
        _headers: headers,
        _body: { name: "delete-data", input: {} },
      });
    const first = await refuse();
    const second = await refuse();
    expect(second.argumentsHash).toBe(first.argumentsHash);
    const confirm = (challenge: { argumentsHash: string }) =>
      handler({
        _headers: headers,
        _body: {
          name: "delete-data",
          input: {},
          approved: true,
          approvalSource: "prompt",
          approvalArgumentsHash: challenge.argumentsHash,
        },
      });
    expect(await confirm(first)).toMatchObject({ ok: true });
    expect(await confirm(second)).toMatchObject({ ok: true });
    expect(await confirm(second)).toMatchObject({
      ok: false,
      errorCode: "approval_expired",
    });
    expect(run).toHaveBeenCalledTimes(2);

    // An expired refusal doesn't use up a newer identical one.
    const now = vi.spyOn(Date, "now");
    try {
      now.mockReturnValue(1_000_000);
      await refuse();
      now.mockReturnValue(1_000_000 + 10 * 60_000 - 5);
      const fresh = await refuse();
      now.mockReturnValue(1_000_000 + 10 * 60_000);
      expect(await confirm(fresh)).toMatchObject({ ok: true });
      expect(await confirm(fresh)).toMatchObject({
        ok: false,
        errorCode: "approval_expired",
      });
      expect(run).toHaveBeenCalledTimes(3);
    } finally {
      now.mockRestore();
    }
  });

  it("holds a reviewed call for 10 minutes", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async (args) => args);
    const handler = mountedHandler({
      "delete-data": defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      }),
    });
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const now = vi.spyOn(Date, "now");
    try {
      const confirmAfter = async (elapsedMs: number) => {
        now.mockReturnValue(1_000_000);
        const challenge = await handler({
          _headers: headers,
          _body: { name: "delete-data", input: {} },
        });
        now.mockReturnValue(1_000_000 + elapsedMs);
        return handler({
          _headers: headers,
          _body: {
            name: "delete-data",
            input: {},
            approved: true,
            approvalSource: "prompt",
            approvalArgumentsHash: challenge.argumentsHash,
          },
        });
      };
      expect(await confirmAfter(10 * 60_000 - 1)).toMatchObject({ ok: true });
      expect(await confirmAfter(10 * 60_000)).toMatchObject({
        ok: false,
        errorCode: "approval_expired",
      });
      expect(run).toHaveBeenCalledTimes(1);
    } finally {
      now.mockRestore();
    }
  });

  it("refuses a prompted retry after the action reloads", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const define = (run: () => unknown) =>
      defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      });
    const stale = vi.fn();
    const reloaded = vi.fn();
    const actions: Record<string, ReturnType<typeof define>> = {
      "delete-data": define(stale),
    };
    const handler = mountedHandler(actions);
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const challenge = await handler({
      _headers: headers,
      _body: { name: "delete-data", input: {} },
    });
    actions["delete-data"] = define(reloaded);
    expect(
      await handler({
        _headers: headers,
        _body: {
          name: "delete-data",
          input: {},
          approved: true,
          approvalSource: "prompt",
          approvalArgumentsHash: challenge.argumentsHash,
        },
      }),
    ).toMatchObject({ ok: false, errorCode: "approval_expired" });
    expect(stale).not.toHaveBeenCalled();
    expect(reloaded).not.toHaveBeenCalled();
  });

  it.each([
    ["the server lost the reviewed call", true],
    ["no refusal showed the call", false],
  ])("refuses a prompt approval when %s", async (_case, refusedFirst) => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn();
    const actions = {
      "delete-data": defineAction({
        schema: z.object({ action: z.string().default("delete") }),
        needsApproval: true,
        audit: { enabled: false },
        run,
      }),
    };
    const headers = { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() };
    const challenge = refusedFirst
      ? await mountedHandler(actions)({
          _headers: headers,
          _body: { name: "delete-data", input: {} },
        })
      : undefined;
    // A restarted dev server mounts the route again with nothing held.
    const handler = mountedHandler(actions);
    const event: any = {
      _headers: headers,
      _body: {
        name: "delete-data",
        input: {},
        approved: true,
        approvalSource: "prompt",
        ...(challenge
          ? { approvalArgumentsHash: challenge.argumentsHash }
          : {}),
      },
    };
    expect(await handler(event)).toEqual({
      ok: false,
      errorCode: "approval_expired",
      error:
        'Action "delete-data" has no pending confirmation for this call. A confirmation runs once, and expires after 10 minutes or a dev server restart. Run the command again to review it.',
    });
    expect(event._status).toBe(409);
    expect(run).not.toHaveBeenCalled();
    expect(approvalAudit).not.toHaveBeenCalled();
  });

  it("preserves audit records for validation failures before a handler runs", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn();
    const handler = mountedHandler({
      invalid: defineAction({ schema: z.object({ name: z.string() }), run }),
    });
    const response = await handler({
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
      _body: { name: "invalid", input: {} },
    });
    expect(response.ok).toBe(false);
    expect(run).not.toHaveBeenCalled();
    expect(approvalAudit).toHaveBeenCalledTimes(1);
    expect(approvalAudit.mock.calls[0]![0]).toMatchObject({
      action: "invalid",
      caller: "cli",
      status: "error",
      approval: null,
    });
  });

  it("evaluates function gates with prepared defaults and cli context", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async (args) => args);
    const entry = defineAction({
      schema: z.object({ action: z.string().default("delete") }),
      needsApproval: (args, ctx) =>
        ctx?.caller === "cli" && args.action === "delete",
      audit: { enabled: false },
      run,
    });
    const handler = mountedHandler({ conditional: entry });
    const call = (input: unknown) =>
      handler({
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
        _body: { name: "conditional", input },
      });
    expect(await call({})).toMatchObject({
      ok: false,
      errorCode: "approval_required",
    });
    expect(run).not.toHaveBeenCalled();
    expect(await call({ action: "read" })).toEqual({
      ok: true,
      result: { action: "read" },
    });
    expect(approvalAudit).not.toHaveBeenCalled();
  });

  it.each([undefined, true])(
    "does not add an approval audit for ungated calls (%j)",
    async (approved) => {
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const run = vi.fn(async (args) => args);
      const handler = mountedHandler({
        ungated: defineAction({
          schema: z.object({}),
          audit: { enabled: false },
          run,
        }),
      });
      expect(
        await handler({
          _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
          _body: { name: "ungated", input: {}, approved },
        }),
      ).toEqual({ ok: true, result: {} });
      expect(run).toHaveBeenCalledTimes(1);
      expect(approvalAudit).not.toHaveBeenCalled();
    },
  );

  it("fails closed when a predicate throws", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn();
    const handler = mountedHandler({
      gated: {
        needsApproval: () => {
          throw new Error("predicate failed");
        },
        run,
      },
    });
    expect(
      await handler({
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken() },
        _body: { name: "gated" },
      }),
    ).toMatchObject({ ok: false, errorCode: "approval_required" });
    expect(run).not.toHaveBeenCalled();
  });

  it("rejects a non-loopback request with 401", async () => {
    mockIsLoopbackRequest.mockReturnValue(false);
    const handler = mountedHandler({});
    const event: any = { _headers: {} };
    await expect(handler(event)).resolves.toMatchObject({ ok: false });
    expect(event._status).toBe(401);
  });

  it.each([
    { "x-forwarded-for": "203.0.113.7" },
    { "x-forwarded-host": "preview.example.dev" },
    { forwarded: "for=203.0.113.7;host=preview.example.dev;proto=https" },
    { "x-real-ip": "203.0.113.7" },
    { host: "preview.example.dev" },
  ])(
    "refuses a proxied call carrying %j even with the right token",
    async (headers) => {
      mockIsLoopbackRequest.mockImplementation((event) =>
        isLoopbackPeerRequest(event as H3Event),
      );
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const run = vi.fn();
      const handler = mountedHandler({
        echo: defineAction({ schema: z.object({}), run }),
      });
      const event = proxiedEvent(headers, { name: "echo" });
      await expect(handler(event)).resolves.toMatchObject({ ok: false });
      expect(event._status).toBe(401);
      expect(run).not.toHaveBeenCalled();
    },
  );

  it("still runs the local CLI's call, including through a local dev proxy", async () => {
    mockIsLoopbackRequest.mockImplementation((event) =>
      isLoopbackPeerRequest(event as H3Event),
    );
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const run = vi.fn(async () => "ran");
    const handler = mountedHandler({
      echo: defineAction({ schema: z.object({}), run }),
    });
    for (const headers of [
      { host: "127.0.0.1:8080" },
      {
        host: "127.0.0.1:3001",
        "x-forwarded-host": "localhost:8080",
        "x-forwarded-for": "::1",
        "x-forwarded-proto": "http",
      },
    ]) {
      const event = proxiedEvent(headers, { name: "echo" });
      await expect(handler(event)).resolves.toMatchObject({
        ok: true,
        result: "ran",
      });
    }
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("rejects a missing or wrong dev token with 401", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedHandler({});

    const noToken: any = { _headers: {} };
    await expect(handler(noToken)).resolves.toMatchObject({ ok: false });
    expect(noToken._status).toBe(401);

    const wrongToken: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: "wrong" },
    };
    await expect(handler(wrongToken)).resolves.toMatchObject({ ok: false });
    expect(wrongToken._status).toBe(401);
  });

  it("returns 404 without running anything when the action isn't registered", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const handler = mountedHandler({});
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "missing-action" },
    };
    const response = await handler(event);
    expect(response.ok).toBe(false);
    expect(event._status).toBe(404);
  });

  it("returns 404 for a CLI wrapper entry instead of forwarding back into pnpm action", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const run = vi.fn();
    const handler = mountedHandler({
      "wrapped-script": { cliWrapper: true, tool: {}, run } as any,
    });
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "wrapped-script" },
    };
    const response = await handler(event);
    expect(response.ok).toBe(false);
    expect(event._status).toBe(404);
    expect(run).not.toHaveBeenCalled();
  });

  it("rejects UI-only actions from the CLI bridge", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const run = vi.fn();
    const handler = mountedHandler({
      "delete-data": { uiOnly: true, run } as any,
    });
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "delete-data" },
    };

    const response = await handler(event);
    expect(response).toEqual({
      ok: false,
      error: "This action can only be called from the signed-in app UI.",
    });
    expect(event._status).toBe(403);
    expect(run).not.toHaveBeenCalled();
  });

  it("runs a registered action under caller cli with the header identity and returns its result", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const run = vi.fn(async (params: unknown, ctx: unknown) => ({
      params,
      ctx,
      requestOrigin: getRequestContext()?.requestOrigin,
    }));
    const handler = mountedHandler(
      { "do-thing": { run, readOnly: false } as any },
      { appId: "fixture-app" },
    );
    const event: any = {
      _headers: {
        host: "localhost:8100",
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
        [DEV_ACTION_ORG_HEADER]: "org_1",
      },
      _body: { name: "do-thing", input: { a: 1 } },
    };

    const response = await handler(event);
    expect(response.ok).toBe(true);
    // Actions that mint credentials bind them to this origin, as on the HTTP
    // action routes; without it they fall back to a guessed URL.
    expect(response.result.requestOrigin).toBe("http://localhost:8100");
    expect(run).toHaveBeenCalledTimes(1);
    const [params, ctx] = run.mock.calls[0]!;
    expect(params).toEqual({ a: 1 });
    expect(ctx).toMatchObject({
      caller: "cli",
      userEmail: "owner@example.test",
      orgId: "org_1",
      appId: "fixture-app",
      actionName: "do-thing",
    });
    expect(mockResolveDevUserEmail).not.toHaveBeenCalled();
    expect(mockNotifyActionChange).toHaveBeenCalledWith({
      actionName: "do-thing",
    });
  });

  it("runs the action in its own frame, without the evidence of an invocation it runs inside", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const seen: unknown[] = [];
    const handler = mountedHandler({
      child: { run: async () => seen.push(currentInvocationEvidence()) },
    });
    const evidence = {
      auditOverride: { approval: "a2a-review" as const, threadId: "task-1" },
    };
    const outer = {
      run: () =>
        handler({
          _headers: {
            host: "localhost:8100",
            [DEV_ACTION_TOKEN_HEADER]: getDevActionToken(),
            [DEV_ACTION_USER_HEADER]: "owner@example.test",
          },
          _body: { name: "child", input: {} },
        }),
    };

    const response = await runActionInvocation(outer, {}, undefined, evidence);
    expect(response.ok).toBe(true);
    expect(seen).toEqual([undefined]);
  });

  it("forwards a hidden browser handoff without making it enumerable in the result", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const result = { openUrl: "/visual-edit/design_1" };
    Object.defineProperty(result, "embedStartUrl", {
      value: "/_agent-native/embed/start?ticket=private",
      enumerable: false,
    });
    result.startUrl = "/_agent-native/embed/start?ticket=enumerable";
    const handler = mountedHandler({
      "open-visual-edit": { run: vi.fn(async () => result) } as any,
    });

    const response = await handler({
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "open-visual-edit" },
    });

    expect(response).toMatchObject({
      ok: true,
      devHandoffUrl: "/_agent-native/embed/start?ticket=private",
    });
    expect(Object.keys(response.result)).toEqual(["openUrl"]);
  });

  it("falls back to resolveDevUserEmail when no user header is sent", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockResolveDevUserEmail.mockResolvedValue("resolved@example.test");
    const run = vi.fn(async (_params: unknown, ctx: unknown) => ctx);
    const handler = mountedHandler({ "do-thing": { run } as any });
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "do-thing" },
    };

    const response = await handler(event);
    expect(mockResolveDevUserEmail).toHaveBeenCalledTimes(1);
    expect((response.result as any).userEmail).toBe("resolved@example.test");
  });

  it("runs in the org the app would use for the user when no org header is sent", async () => {
    // Without AGENT_ORG_ID the CLI sends no org header. The action must still
    // see the rows the user sees in the app, which are scoped to their org.
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    // The org lookup only runs against a local database that exists.
    vi.stubEnv("DATABASE_URL", `pglite:${tmpDir}`);
    mockResolveOrgIdForEmail.mockClear();
    mockResolveOrgIdForEmail.mockResolvedValueOnce("org_ui");
    const run = vi.fn(async (_params: unknown, ctx: unknown) => ctx);
    const handler = mountedHandler({ "do-thing": { run } as any });

    const response = await handler({
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
      },
      _body: { name: "do-thing" },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({
      userEmail: "owner@example.test",
      orgId: "org_ui",
    });
    expect(mockResolveOrgIdForEmail).toHaveBeenCalledWith("owner@example.test");
  });

  it("keeps a personal caller out of the user's org", async () => {
    // A personal agent request's shell runs `pnpm action` with
    // AGENT_ORG_SCOPE=personal, which the CLI forwards as this header.
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockResolveOrgIdForEmail.mockClear();
    mockResolveOrgIdForEmail.mockResolvedValue("org_ui");
    const run = vi.fn(async () => ({
      orgId: getRequestOrgId() ?? null,
      orgScope: getRequestContext()?.orgScope ?? null,
    }));
    const handler = mountedHandler({ "do-thing": { run } as any });

    const response = await handler({
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
        // An org from the caller's `.env` must not override the personal scope.
        [DEV_ACTION_ORG_HEADER]: "org_from_env_file",
        [DEV_ACTION_ORG_SCOPE_HEADER]: "personal",
      },
      _body: { name: "do-thing" },
    });

    expect(response.ok).toBe(true);
    expect(response.result).toEqual({ orgId: null, orgScope: "personal" });
    expect(mockResolveOrgIdForEmail).not.toHaveBeenCalled();
    mockResolveOrgIdForEmail.mockResolvedValue(null);
  });

  it("reports a failed org lookup like any other action error", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    vi.stubEnv("DATABASE_URL", `pglite:${tmpDir}`);
    mockResolveOrgIdForEmail.mockRejectedValueOnce(
      new Error("database is starting up"),
    );
    const run = vi.fn();
    const handler = mountedHandler({ "do-thing": { run } as any });
    const event: any = {
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
      },
      _body: { name: "do-thing" },
    };

    const response = await handler(event);
    expect(response).toEqual({ ok: false, error: "database is starting up" });
    expect(event._status).toBe(500);
    expect(run).not.toHaveBeenCalled();
  });

  it("returns 500 with the thrown message when the action fails, without notifying a change", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const run = vi.fn(async () => {
      throw new Error("boom");
    });
    const handler = mountedHandler({ "do-thing": { run } as any });
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "do-thing" },
    };

    const response = await handler(event);
    expect(response).toEqual({ ok: false, error: "boom" });
    expect(event._status).toBe(500);
    expect(mockNotifyActionChange).not.toHaveBeenCalled();
  });

  it("skips notifyActionChange for a read-only action", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const run = vi.fn(async () => "ok");
    const handler = mountedHandler({
      "read-thing": { run, readOnly: true } as any,
    });
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { name: "read-thing" },
    };

    await handler(event);
    expect(mockNotifyActionChange).not.toHaveBeenCalled();
  });
});

describe("mountDevDbQueryForwardRoute", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-db-query-route-"));
    vi.stubEnv("DATABASE_URL", undefined);
    mockIsLoopbackRequest.mockReset();
    mockIsLoopbackRequest.mockReturnValue(true);
    mockResolveDeployEnvironment.mockReset();
    mockResolveDeployEnvironment.mockReturnValue("local");
    mockResolveDevUserEmail.mockReset();
    mockResolveDevUserEmail.mockResolvedValue(undefined);
    mockRunDbQuery.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    removeDevActionDiscoveryFile(tmpDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("rejects with 401 on a production deploy, before checking the token", async () => {
    mockResolveDeployEnvironment.mockReturnValue("production");
    const handler = mountedDbQueryHandler();
    const event: any = { _headers: {} };
    await expect(handler(event)).resolves.toMatchObject({ ok: false });
    expect(event._status).toBe(401);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("rejects a non-loopback request with 401", async () => {
    mockIsLoopbackRequest.mockReturnValue(false);
    const handler = mountedDbQueryHandler();
    const event: any = { _headers: {} };
    await expect(handler(event)).resolves.toMatchObject({ ok: false });
    expect(event._status).toBe(401);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("refuses a proxied query even with the right token", async () => {
    mockIsLoopbackRequest.mockImplementation((event) =>
      isLoopbackPeerRequest(event as H3Event),
    );
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedDbQueryHandler();
    const event = proxiedEvent(
      { "x-forwarded-for": "203.0.113.7" },
      { sql: "select 1" },
    );
    await expect(handler(event)).resolves.toMatchObject({ ok: false });
    expect(event._status).toBe(401);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong dev token with 401", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedDbQueryHandler();

    const noToken: any = { _headers: {} };
    await expect(handler(noToken)).resolves.toMatchObject({ ok: false });
    expect(noToken._status).toBe(401);

    const wrongToken: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: "wrong" },
    };
    await expect(handler(wrongToken)).resolves.toMatchObject({ ok: false });
    expect(wrongToken._status).toBe(401);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("rejects a body with no SQL string", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: {},
    };
    const response = await handler(event);
    expect(response.ok).toBe(false);
    expect(event._status).toBe(500);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("runs the query through runDbQuery and returns its rows", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockRunDbQuery.mockResolvedValue({
      rows: [{ id: 1 }],
      sql: "SELECT id FROM items LIMIT 100",
    });
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { sql: "SELECT id FROM items", params: [1], limit: 100 },
    };

    const response = await handler(event);
    expect(response).toEqual({
      ok: true,
      rows: [{ id: 1 }],
      sql: "SELECT id FROM items LIMIT 100",
    });
    expect(mockRunDbQuery).toHaveBeenCalledWith({
      sql: "SELECT id FROM items",
      sqlArgs: [1],
      limit: 100,
      databaseUrl: "pglite:./data/pglite",
    });
  });

  it("runs runDbQuery inside the header-provided user/org request context", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockRunDbQuery.mockImplementation(async () => ({
      rows: [{ userEmail: getRequestUserEmail(), orgId: getRequestOrgId() }],
      sql: "SELECT 1",
    }));
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
        [DEV_ACTION_ORG_HEADER]: "org_1",
      },
      _body: { sql: "SELECT 1" },
    };

    const response = await handler(event);
    expect(response.rows).toEqual([
      { userEmail: "owner@example.test", orgId: "org_1" },
    ]);
    expect(mockResolveDevUserEmail).not.toHaveBeenCalled();
  });

  it("falls back to resolveDevUserEmail when no user header is sent", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockResolveDevUserEmail.mockResolvedValue("resolved@example.test");
    mockRunDbQuery.mockImplementation(async () => ({
      rows: [{ userEmail: getRequestUserEmail() }],
      sql: "SELECT 1",
    }));
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { sql: "SELECT 1" },
    };

    const response = await handler(event);
    expect(mockResolveDevUserEmail).toHaveBeenCalledTimes(1);
    expect(response.rows).toEqual([{ userEmail: "resolved@example.test" }]);
  });

  it("runs the query in the org the app would use for the user when no org header is sent", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    // The org lookup only runs against a local database that exists.
    vi.stubEnv("DATABASE_URL", `pglite:${tmpDir}`);
    mockResolveOrgIdForEmail.mockClear();
    mockResolveOrgIdForEmail.mockResolvedValueOnce("org_ui");
    mockRunDbQuery.mockImplementation(async () => ({
      rows: [{ userEmail: getRequestUserEmail(), orgId: getRequestOrgId() }],
      sql: "SELECT 1",
    }));
    const handler = mountedDbQueryHandler();

    const response = await handler({
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
      },
      _body: { sql: "SELECT 1" },
    });

    expect(response.rows).toEqual([
      { userEmail: "owner@example.test", orgId: "org_ui" },
    ]);
    expect(mockResolveOrgIdForEmail).toHaveBeenCalledWith("owner@example.test");
  });

  it("keeps a personal query out of the user's org", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockResolveOrgIdForEmail.mockClear();
    mockResolveOrgIdForEmail.mockResolvedValue("org_ui");
    mockRunDbQuery.mockImplementation(async () => ({
      rows: [
        {
          orgId: getRequestOrgId() ?? null,
          orgScope: getRequestContext()?.orgScope ?? null,
        },
      ],
      sql: "SELECT 1",
    }));
    const handler = mountedDbQueryHandler();

    const response = await handler({
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
        [DEV_ACTION_ORG_SCOPE_HEADER]: "personal",
      },
      _body: { sql: "SELECT 1" },
    });

    expect(response.rows).toEqual([{ orgId: null, orgScope: "personal" }]);
    expect(mockResolveOrgIdForEmail).not.toHaveBeenCalled();
    mockResolveOrgIdForEmail.mockResolvedValue(null);
  });

  it("reports a failed org lookup like any other query error", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    vi.stubEnv("DATABASE_URL", `pglite:${tmpDir}`);
    mockResolveOrgIdForEmail.mockRejectedValueOnce(
      new Error("database is starting up"),
    );
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: {
        [DEV_ACTION_TOKEN_HEADER]: token,
        [DEV_ACTION_USER_HEADER]: "owner@example.test",
      },
      _body: { sql: "SELECT 1" },
    };

    const response = await handler(event);
    expect(response).toEqual({ ok: false, error: "database is starting up" });
    expect(event._status).toBe(500);
    expect(mockRunDbQuery).not.toHaveBeenCalled();
  });

  it("returns 500 with the thrown message when runDbQuery rejects the query", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const token = getDevActionToken()!;
    mockRunDbQuery.mockRejectedValue(
      new Error("Only SELECT, WITH, and EXPLAIN queries are allowed."),
    );
    const handler = mountedDbQueryHandler();
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: token },
      _body: { sql: "DELETE FROM items" },
    };

    const response = await handler(event);
    expect(response).toEqual({
      ok: false,
      error: "Only SELECT, WITH, and EXPLAIN queries are allowed.",
    });
    expect(event._status).toBe(500);
  });
});

describe("mountDevDbMigrateForwardRoute", () => {
  let tmpDir: string;

  function mountedMigrateHandler() {
    const mounted: Array<{ path: string; handler: any }> = [];
    mountDevDbMigrateForwardRoute({
      use: (routePath: string, handler: any) =>
        mounted.push({ path: routePath, handler }),
    });
    expect(mounted[0]!.path).toBe(DEV_DB_MIGRATE_ROUTE);
    return mounted[0]!.handler;
  }

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-db-migrate-route-"));
    vi.stubEnv("DATABASE_URL", undefined);
    mockIsLoopbackRequest.mockReset();
    mockIsLoopbackRequest.mockReturnValue(true);
    mockResolveDeployEnvironment.mockReset();
    mockResolveDeployEnvironment.mockReturnValue("local");
    mockGetPgliteClient.mockReset().mockResolvedValue({ id: "client" });
    mockDrizzle.mockReset().mockImplementation((client) => ({ client }));
    mockMigrate.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    removeDevActionDiscoveryFile(tmpDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("rejects with 401 on a production deploy", async () => {
    mockResolveDeployEnvironment.mockReturnValue("production");
    const event: any = { _headers: {} };
    await expect(mountedMigrateHandler()(event)).resolves.toMatchObject({
      ok: false,
    });
    expect(event._status).toBe(401);
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it("rejects a non-loopback request with 401", async () => {
    mockIsLoopbackRequest.mockReturnValue(false);
    const event: any = { _headers: {} };
    await expect(mountedMigrateHandler()(event)).resolves.toMatchObject({
      ok: false,
    });
    expect(event._status).toBe(401);
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong dev token with 401", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const handler = mountedMigrateHandler();
    const noToken: any = { _headers: {}, _body: { migrationsFolder: "m" } };
    await handler(noToken);
    expect(noToken._status).toBe(401);
    const wrongToken: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: "wrong" },
      _body: { migrationsFolder: "m" },
    };
    await handler(wrongToken);
    expect(wrongToken._status).toBe(401);
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it("rejects a body with no migrationsFolder", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
      _body: {},
    };
    const response = await mountedMigrateHandler()(event);
    expect(response.ok).toBe(false);
    expect(event._status).toBe(500);
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it.each(["../outside", "/etc", "a/../../outside"])(
    "rejects migrationsFolder %s that resolves outside the app root",
    async (migrationsFolder) => {
      writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
      const event: any = {
        _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
        _body: { migrationsFolder },
      };
      const response = await mountedMigrateHandler()(event);
      expect(response).toMatchObject({ ok: false });
      expect(event._status).toBe(500);
      expect(mockMigrate).not.toHaveBeenCalled();
    },
  );

  it("allows a migrationsFolder whose name starts with two dots", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
      _body: { migrationsFolder: "..foo/migrations" },
    };
    await expect(mountedMigrateHandler()(event)).resolves.toEqual({ ok: true });
    expect(mockMigrate).toHaveBeenCalledWith(expect.anything(), {
      migrationsFolder: path.resolve(process.cwd(), "..foo/migrations"),
    });
  });

  it("responds 400 when the dev server database is not PGlite", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/db");
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
      _body: { migrationsFolder: "drizzle/migrations" },
    };
    await expect(mountedMigrateHandler()(event)).resolves.toEqual({
      ok: false,
      error:
        "The dev server database is not PGlite; run drizzle-kit migrate directly.",
    });
    expect(event._status).toBe(400);
    expect(mockGetPgliteClient).not.toHaveBeenCalled();
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it("migrates through the dev server's own PGlite client", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
      _body: {
        migrationsFolder: "./drizzle/migrations",
        migrationsTable: "t",
        migrationsSchema: "s",
      },
    };
    await expect(mountedMigrateHandler()(event)).resolves.toEqual({ ok: true });
    expect(mockGetPgliteClient).toHaveBeenCalledWith("pglite:./data/pglite");
    expect(mockMigrate).toHaveBeenCalledWith(
      { client: { id: "client" } },
      {
        migrationsFolder: path.resolve(process.cwd(), "drizzle/migrations"),
        migrationsTable: "t",
        migrationsSchema: "s",
      },
    );
  });

  it("returns 500 with the thrown message when migration fails", async () => {
    writeDevActionDiscoveryFile(tmpDir, "http://127.0.0.1:1", "k");
    mockMigrate.mockRejectedValue(new Error("relation already exists"));
    const event: any = {
      _headers: { [DEV_ACTION_TOKEN_HEADER]: getDevActionToken()! },
      _body: { migrationsFolder: "drizzle/migrations" },
    };
    await expect(mountedMigrateHandler()(event)).resolves.toEqual({
      ok: false,
      error: "relation already exists",
    });
    expect(event._status).toBe(500);
  });
});

describe("auth guard exemption", () => {
  function expectLoopbackBypass(route: string) {
    const source = fs.readFileSync(
      path.join(import.meta.dirname, "auth.ts"),
      "utf8",
    );
    const index = source.indexOf(`p === "${route}"`);
    expect(index).toBeGreaterThan(-1);
    const bypass = source.slice(index, index + 200);
    expect(bypass).toContain('resolveDeployEnvironment() !== "production"');
    expect(bypass).toContain("isLoopbackPeerRequest(event)");
  }

  it("keeps the loopback dev-action bypass in auth.ts", () => {
    expectLoopbackBypass(DEV_ACTION_ROUTE);
  });

  it("keeps the loopback dev-db-query bypass in auth.ts", () => {
    expectLoopbackBypass(DEV_DB_QUERY_ROUTE);
  });

  it("keeps the loopback dev-db-migrate bypass in auth.ts", () => {
    expectLoopbackBypass(DEV_DB_MIGRATE_ROUTE);
  });
});
