import type { ChildProcess, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

const sentryMock = vi.hoisted(() => ({
  captureException: vi.fn(),
}));
const spawnSyncMock = vi.hoisted(() => vi.fn());

vi.mock("@sentry/node", () => sentryMock);
vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  spawnSync: spawnSyncMock,
}));

import { workspaceAppAddressProblem } from "../shared/workspace-links.js";
import {
  DEFAULT_PROXY_READY_TIMEOUT_MS,
  initialWorkspaceAppIds,
  isWorkspaceWatcherLimitError,
  pnpmSpawnTarget,
  runWorkspaceDev,
  shouldEagerStartWorkspaceApps,
  shouldOpenWorkspaceBrowser,
  shouldPrewarmWorkspaceApps,
  shouldUsePollingFileWatcher,
  workspaceGatewayUrl,
  workspacePrewarmConcurrency,
  type WorkspaceDevHandle,
} from "./workspace-dev.js";

let tmpDir: string | undefined;
let handle: WorkspaceDevHandle | undefined;

afterEach(() => {
  handle?.shutdown();
  vi.restoreAllMocks();
  spawnSyncMock.mockReset();
  handle = undefined;
  sentryMock.captureException.mockClear();
  if (tmpDir) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    tmpDir = undefined;
  }
});

describe("workspace dev startup", () => {
  it.each([
    ["127.0.0.1", "http://127.0.0.1:8080"],
    ["0.0.0.0", "http://127.0.0.1:8080"],
    ["::", "http://[::1]:8080"],
    ["::1", "http://[::1]:8080"],
  ])("advertises a usable URL for gateway host %s", (host, expected) => {
    expect(workspaceGatewayUrl(host, 8080)).toBe(expected);
  });

  it("discovers only configured template apps in output and the gateway", async () => {
    tmpDir = makeWorkspace(["alpha-app", "beta-app", "excluded"]);
    fs.renameSync(path.join(tmpDir, "apps"), path.join(tmpDir, "templates"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({
        deployment: {
          workspace: { appsDirectory: "templates", appInclude: ["*-app"] },
        },
      }),
    );
    let output = "";
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fakeSpawn().spawnProcess,
      openBrowser: false,
      stdout: { write: (chunk) => void (output += String(chunk)) },
    });
    const { url } = await handle.ready;
    const apps = (await (
      await fetch(`${url}/_workspace/apps`)
    ).json()) as Array<{ id: string }>;
    expect(apps.map((app) => app.id)).toEqual(["alpha-app", "beta-app"]);
    expect(output).toContain("[workspace] alpha-app:");
    expect(output).toContain("[workspace] beta-app:");
    expect(output).not.toContain("[workspace] excluded:");
  });

  it("protects the local manifest and rotates its private credential on restart", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter"]);
    const fake = fakeSpawn();
    let output = "";
    const start = () =>
      runWorkspaceDev({
        root: tmpDir,
        env: testEnv(),
        spawnProcess: fake.spawnProcess,
        openBrowser: false,
        stdout: { write: (chunk) => void (output += String(chunk)) },
      });
    handle = await start();
    const first = await handle.ready;
    const file = path.join(tmpDir, ".agent-native", "dev-gateway.json");
    const firstInfo = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(fs.statSync(file).mode & 0o777).toBe(0o600);
    expect(firstInfo.port).toBe(first.port);
    expect(firstInfo.pid).toBe(process.pid);
    expect(typeof firstInfo.startedAt).toBe("string");
    expect(handle.server.address()).toMatchObject({ address: "127.0.0.1" });
    expect((await fetch(`${first.url}/_workspace/manifest`)).status).toBe(401);
    expect(
      (
        await fetch(`${first.url}/_workspace/manifest`, {
          headers: { authorization: "Bearer wrong" },
        })
      ).status,
    ).toBe(401);
    const response = await fetch(`${first.url}/_workspace/manifest`, {
      headers: { authorization: `Bearer ${firstInfo.token}` },
    });
    expect(response.status).toBe(200);
    const manifest = (await response.json()) as {
      apps: Array<{ id: string; path: string; url: string }>;
    };
    expect(manifest.apps).toEqual([
      {
        id: "dispatch",
        name: "Dispatch",
        path: "/dispatch",
        url: `${first.url}/dispatch`,
      },
      {
        id: "starter",
        name: "Starter",
        path: "/starter",
        url: `${first.url}/starter`,
      },
    ]);
    expect(output.includes(firstInfo.token)).toBe(false);
    expect(
      fake
        .calls()
        .some((call) =>
          Object.values(call.options?.env ?? {}).includes(firstInfo.token),
        ),
    ).toBe(false);
    handle.shutdown();
    expect(fs.existsSync(file)).toBe(false);
    handle = await start();
    const second = await handle.ready;
    const secondInfo = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(firstInfo.token === secondInfo.token).toBe(false);
    expect(
      (
        await fetch(`${second.url}/_workspace/manifest`, {
          headers: { authorization: `Bearer ${firstInfo.token}` },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await fetch(`${second.url}/_workspace/manifest`, {
          headers: { authorization: `Bearer ${secondInfo.token}` },
        })
      ).status,
    ).toBe(200);
  });

  it("does not remove a newer gateway credential when an older gateway stops", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const start = () =>
      runWorkspaceDev({
        root: tmpDir,
        env: testEnv(),
        spawnProcess: fakeSpawn().spawnProcess,
        openBrowser: false,
      });
    const older = await start();
    await older.ready;
    handle = await start();
    await handle.ready;
    const file = path.join(tmpDir, ".agent-native", "dev-gateway.json");
    const newerToken = JSON.parse(fs.readFileSync(file, "utf8")).token;
    older.shutdown();
    expect(fs.existsSync(file)).toBe(true);
    expect(JSON.parse(fs.readFileSync(file, "utf8")).token === newerToken).toBe(
      true,
    );
  });

  it("rejects a non-loopback gateway bind", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    await expect(
      runWorkspaceDev({
        root: tmpDir,
        env: { ...testEnv(), WORKSPACE_HOST: "0.0.0.0" },
        spawnProcess: fakeSpawn().spawnProcess,
        openBrowser: false,
      }),
    ).rejects.toThrow(/loopback/i);
  });

  it("sends each app's own address in the workspace app list", async () => {
    tmpDir = makeWorkspace(["dispatch", "notes-app"]);
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fakeSpawn().spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const apps = (await (
      await fetch(`${url}/_workspace/apps`)
    ).json()) as Array<{ id: string; path: string; url: string }>;
    expect(apps.map((app) => app.url)).toEqual(
      apps.map((app) => `${url}${app.path}`),
    );
    for (const app of apps) {
      expect(workspaceAppAddressProblem(app)).toBeNull();
    }
  });

  it("uses manifest display names in workspace app responses", async () => {
    tmpDir = makeWorkspace(["notes-app"]);
    fs.mkdirSync(path.join(tmpDir, ".agent-native"));
    fs.writeFileSync(
      path.join(tmpDir, ".agent-native/workspace-apps.json"),
      JSON.stringify({
        apps: [
          {
            id: "notes-app",
            name: "Meetings",
            path: "/notes-app",
            url: "https://beta.example.test",
          },
        ],
      }),
    );
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fakeSpawn().spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const apps = await (await fetch(`${url}/_workspace/apps`)).json();
    expect(apps).toEqual([
      expect.objectContaining({ id: "notes-app", name: "Meetings" }),
    ]);
  });

  it("prints the workspace root and usable app URLs", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    let output = "";
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
      stdout: { write: (chunk) => void (output += String(chunk)) },
    });
    const { url } = await handle.ready;

    expect(output).toContain(`[workspace] Root: ${tmpDir}`);
    expect(output).toContain(`[workspace] dispatch: ${url}/dispatch`);
  });

  it("prints the actual URL when the requested gateway port is occupied", async () => {
    const occupied = http.createServer();
    await new Promise<void>((resolve, reject) => {
      occupied.once("error", reject);
      occupied.listen(0, "127.0.0.1", () => resolve());
    });
    try {
      const address = occupied.address();
      if (!address || typeof address === "string") {
        throw new Error("Expected the occupied server to expose a TCP port");
      }
      tmpDir = makeWorkspace(["dispatch"]);
      const fake = fakeSpawn();
      let output = "";
      handle = await runWorkspaceDev({
        root: tmpDir,
        env: { ...testEnv(), WORKSPACE_PORT: String(address.port) },
        spawnProcess: fake.spawnProcess,
        openBrowser: false,
        stdout: { write: (chunk) => void (output += String(chunk)) },
      });
      const { url, port } = await handle.ready;

      expect(port).toBe(address.port + 1);
      expect(output).toContain(
        `[workspace] Gateway port ${address.port} was in use; listening on ${port} instead`,
      );
      expect(output).toContain(`[workspace] dispatch: ${url}/dispatch`);
    } finally {
      await new Promise<void>((resolve) => occupied.close(() => resolve()));
    }
  });

  it("starts only Dispatch by default and starts other apps on first visit", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    expect(fake.startedApps()).toEqual(["dispatch"]);

    await fetch(`${url}/_workspace/apps`);
    expect(fake.startedApps()).toEqual(["dispatch"]);

    const res = await fetch(`${url}/starter`, {
      headers: { accept: "text/html" },
    });
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.text()).toContain("Starting Starter");
    expect(fake.startedApps()).toEqual(["dispatch", "starter"]);
  });

  it("starts every app in eager mode", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter", "todo"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--eager"],
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    expect(fake.startedApps()).toEqual(["dispatch", "starter", "todo"]);
  });

  it("keeps the wake page while the app port accepts TCP but does not answer HTTP", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "1000" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps[0];
    const hangingServer = http.createServer(() => {
      // Intentionally accept the request and never respond. This matches the
      // Vite limbo window where the TCP port is open before HTML is ready.
    });
    await new Promise<void>((resolve, reject) => {
      hangingServer.once("error", reject);
      hangingServer.listen(app.port, "127.0.0.1", () => resolve());
    });

    try {
      const first = await fetch(`${url}/dispatch`, {
        headers: { accept: "text/html" },
      });
      expect(await first.text()).toContain("Starting Dispatch");

      await new Promise((resolve) => setTimeout(resolve, 100));

      const second = await fetch(`${url}/dispatch`, {
        headers: { accept: "text/html" },
        signal: AbortSignal.timeout(500),
      });
      expect(await second.text()).toContain("Starting Dispatch");
      expect(app.ready).not.toBe(true);
    } finally {
      await new Promise<void>((resolve) =>
        hangingServer.close(() => resolve()),
      );
    }
  });

  it("falls back to the wake page when a ready app stalls before response headers", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        WORKSPACE_PROXY_READY_TIMEOUT_MS: "1000",
        WORKSPACE_PROXY_RESPONSE_TIMEOUT_MS: "50",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps[0];
    app.ready = true;
    const hangingServer = http.createServer(() => {
      // This simulates the real browser navigation getting handed to an
      // upstream server that accepted the socket but never sent headers.
    });
    await new Promise<void>((resolve, reject) => {
      hangingServer.once("error", reject);
      hangingServer.listen(app.port, "127.0.0.1", () => resolve());
    });

    try {
      const res = await fetch(`${url}/dispatch`, {
        headers: { accept: "text/html" },
        signal: AbortSignal.timeout(1_000),
      });
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(await res.text()).toContain("Starting Dispatch");
      expect(app.ready).not.toBe(true);
    } finally {
      await new Promise<void>((resolve) =>
        hangingServer.close(() => resolve()),
      );
    }
  });

  it("allows long non-HTML action responses through the gateway", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        WORKSPACE_PROXY_READY_TIMEOUT_MS: "1000",
        WORKSPACE_PROXY_RESPONSE_TIMEOUT_MS: "50",
        WORKSPACE_PROXY_NON_HTML_RESPONSE_TIMEOUT_MS: "300",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps[0];
    app.ready = true;
    const slowActionServer = http.createServer((_req, res) => {
      setTimeout(() => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      }, 100);
    });
    await new Promise<void>((resolve, reject) => {
      slowActionServer.once("error", reject);
      slowActionServer.listen(app.port, "127.0.0.1", () => resolve());
    });

    try {
      const res = await fetch(`${url}/dispatch/api/action`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(1_000),
      });
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toEqual({ ok: true });
    } finally {
      await new Promise<void>((resolve) =>
        slowActionServer.close(() => resolve()),
      );
    }
  });

  it("prewarms non-default apps in the background after the gateway is ready", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter", "todo"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--prewarm"],
      env: {
        ...testEnv(),
        WORKSPACE_PREWARM: "1",
        WORKSPACE_PREWARM_DELAY_MS: "0",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    expect(fake.startedApps().includes("dispatch")).toBe(true);

    await waitUntil(() => {
      const ids = new Set(fake.startedApps());
      return ids.has("starter") && ids.has("todo");
    });

    expect(new Set(fake.startedApps())).toEqual(
      new Set(["dispatch", "starter", "todo"]),
    );
  });

  it("does not prewarm when --no-prewarm is passed", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter", "todo"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--no-prewarm"],
      env: {
        ...testEnv(),
        WORKSPACE_PREWARM_DELAY_MS: "0",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fake.startedApps()).toEqual(["dispatch"]);
  });

  it("passes the public workspace OAuth origin separately from the local gateway", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        APP_URL: "https://workspace.example.test/dispatch",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const env = fake.calls()[0]?.options?.env;
    expect(env?.WORKSPACE_GATEWAY_URL).toMatch(/^http:\/\/127\.0\.0\.1:/);
    expect(env?.AGENT_NATIVE_DEV_SUPERVISOR).toBe("1");
    expect(env?.APP_URL).toBe(env?.WORKSPACE_GATEWAY_URL);
    expect(env?.VITE_WORKSPACE_GATEWAY_URL).toBe(env?.WORKSPACE_GATEWAY_URL);
    expect(env?.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON).toBe(
      env?.AGENT_NATIVE_WORKSPACE_APPS_JSON,
    );
    expect(env?.VITE_WORKSPACE_OAUTH_ORIGIN).toBe(
      "https://workspace.example.test",
    );
  });

  it("passes workspace app route access through local dev manifests and env", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    makeApp(tmpDir, "portal", {
      audience: "public",
      publicPaths: ["/", "/pricing"],
      protectedPaths: ["/admin"],
    });
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--eager"],
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const portalEnv = fake
      .calls()
      .find((call) => call.options?.env?.APP_NAME === "portal")?.options?.env;
    expect(portalEnv?.AGENT_NATIVE_WORKSPACE_APP_AUDIENCE).toBe("public");
    expect(portalEnv?.AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS).toBe(
      '["/","/pricing"]',
    );
    expect(portalEnv?.AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS).toBe(
      '["/admin"]',
    );
    expect(portalEnv?.VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE).toBe("public");
    expect(portalEnv?.VITE_AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS).toBe(
      '["/","/pricing"]',
    );
    expect(portalEnv?.VITE_AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS).toBe(
      '["/admin"]',
    );
    expect(
      JSON.parse(portalEnv?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]").find(
        (app: any) => app.id === "portal",
      ),
    ).toMatchObject({
      audience: "public",
      publicPaths: ["/", "/pricing"],
      protectedPaths: ["/admin"],
    });
  });

  it("passes configured home paths through the local dev manifest", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    makeApp(tmpDir, "portal", { homePath: "/inbox" });
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--eager"],
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const portalEnv = fake
      .calls()
      .find((call) => call.options?.env?.APP_NAME === "portal")?.options?.env;
    expect(
      JSON.parse(portalEnv?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]").find(
        (app: any) => app.id === "portal",
      ),
    ).toMatchObject({ homePath: "/inbox" });
  });

  it("infers a root home path when a local app has no home route", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    makeApp(tmpDir, "root-app", { rootRoute: true });
    makeApp(tmpDir, "standard", { homeRoute: true, rootRoute: true });
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--eager"],
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const dispatchEnv = fake
      .calls()
      .find((call) => call.options?.env?.APP_NAME === "dispatch")?.options?.env;
    const apps = JSON.parse(
      dispatchEnv?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]",
    );
    expect(apps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "root-app", homePath: "/" }),
        expect.objectContaining({ id: "standard", homePath: "/home" }),
      ]),
    );
  });

  it("keeps healthy apps discoverable when a sibling config or route tree is broken", async () => {
    tmpDir = makeWorkspace([
      "dispatch",
      "healthy",
      "config-broken",
      "routes-broken",
    ]);
    const configDir = path.join(
      tmpDir,
      "apps",
      "config-broken",
      "server",
      "plugins",
    );
    fs.mkdirSync(configDir, { recursive: true });
    fs.writeFileSync(
      path.join(configDir, "config.ts"),
      'import "missing-workspace-app-dependency";\n',
    );
    const brokenRoutes = path.join(
      tmpDir,
      "apps",
      "routes-broken",
      "app",
      "routes",
    );
    fs.mkdirSync(path.dirname(brokenRoutes), { recursive: true });
    fs.writeFileSync(brokenRoutes, "not a directory");

    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      args: ["--eager"],
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });

    expect(handle.apps.map((app) => app.id)).toEqual(["dispatch", "healthy"]);
  });

  it("uses polling watchers in Builder-style remote dev environments", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        BUILDER_PROJECT_ID: "builder-project",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const env = fake.calls()[0]?.options?.env;
    expect(env?.CHOKIDAR_USEPOLLING).toBe("1");
    expect(env?.CHOKIDAR_INTERVAL).toBe("1000");
    expect(env?.TSC_WATCHFILE).toBe("DynamicPriorityPolling");
    expect(env?.TSC_WATCHDIRECTORY).toBe("DynamicPriorityPolling");
  });

  it("strips inherited watcher env vars when polling is explicitly disabled", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        BUILDER_PROJECT_ID: "builder-project",
        AGENT_NATIVE_DEV_USE_POLLING: "0",
        CHOKIDAR_USEPOLLING: "1",
        CHOKIDAR_INTERVAL: "500",
        TSC_WATCHFILE: "DynamicPriorityPolling",
        TSC_WATCHDIRECTORY: "DynamicPriorityPolling",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const env = fake.calls()[0]?.options?.env;
    expect(env?.CHOKIDAR_USEPOLLING).toBeUndefined();
    expect(env?.CHOKIDAR_INTERVAL).toBeUndefined();
    expect(env?.TSC_WATCHFILE).toBeUndefined();
    expect(env?.TSC_WATCHDIRECTORY).toBeUndefined();
  });

  it("preserves user-set watcher env vars when polling is not explicitly disabled", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: {
        ...testEnv(),
        TSC_WATCHFILE: "UseFsEventsWithFallbackDynamicPolling",
      },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    await handle.ready;

    const env = fake.calls()[0]?.options?.env;
    expect(env?.TSC_WATCHFILE).toBe("UseFsEventsWithFallbackDynamicPolling");
    expect(env?.CHOKIDAR_USEPOLLING).toBeUndefined();
  });

  it("uses the root list as fallback when Dispatch is absent", async () => {
    tmpDir = makeWorkspace(["starter"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    const res = await fetch(url, { redirect: "manual" });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("Agent-Native Workspace");
    expect(fake.startedApps()).toEqual([]);
  });

  it("redirects root requests with query strings to Dispatch", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    const res = await fetch(`${url}/?builderPreview=1`, {
      redirect: "manual",
      headers: { accept: "text/html" },
    });

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/dispatch?builderPreview=1");
  });

  it("reads WORKSPACE_DEFAULT_APP from the workspace root .env without overriding the environment", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter", "other"]);
    fs.writeFileSync(
      path.join(tmpDir, ".env"),
      "WORKSPACE_DEFAULT_APP=starter\n",
    );
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const res = await fetch(`${url}/`, {
      redirect: "manual",
      headers: { accept: "text/html" },
    });
    expect(res.headers.get("location")).toBe("/starter");
    handle.shutdown();

    const overridden = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_DEFAULT_APP: "other" },
      spawnProcess: overridden.spawnProcess,
      openBrowser: false,
    });
    const second = await handle.ready;
    const res2 = await fetch(`${second.url}/`, {
      redirect: "manual",
      headers: { accept: "text/html" },
    });
    expect(res2.headers.get("location")).toBe("/other");
  });

  it("answers a non-HTML root request from the default app, not a redirect", async () => {
    tmpDir = makeWorkspace(["dispatch", "starter"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    const notServing = await fetch(`${url}/`, { redirect: "manual" });
    expect(notServing.status).toBeGreaterThanOrEqual(500);

    const dispatchPort = handle.apps.find((app) => app.id === "dispatch")!.port;
    const requestedPaths: string[] = [];
    const appServer = http.createServer((req, res) => {
      requestedPaths.push(req.url ?? "");
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("dispatch");
    });
    await new Promise<void>((resolve) =>
      appServer.listen(dispatchPort, "127.0.0.1", resolve),
    );
    try {
      const serving = await fetch(`${url}/?builderPreview=1`, {
        redirect: "manual",
      });
      expect(serving.status).toBe(200);
      expect(await serving.text()).toBe("dispatch");
      expect(requestedPaths).toContain("/dispatch/?builderPreview=1");
    } finally {
      await new Promise((resolve) => appServer.close(resolve));
    }
  });

  it("refreshes the root fallback app list before rendering", async () => {
    tmpDir = makeWorkspace(["starter"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    makeApp(tmpDir, "todo");

    const res = await fetch(`${url}/?fallback=1`);
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html).toContain("/todo");
    expect(html).toContain("Todo");
  });

  it("detects new apps without starting them until requested", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    makeApp(tmpDir, "todo", { homePath: "/inbox" });

    const apps = (await (
      await fetch(`${url}/_workspace/apps`)
    ).json()) as Array<{
      id: string;
      running: boolean;
      homePath: string;
    }>;
    expect(apps.map((app) => app.id)).toEqual(["dispatch", "todo"]);
    expect(apps.find((app) => app.id === "todo")?.running).toBe(false);
    expect(apps.find((app) => app.id === "todo")?.homePath).toBe("/inbox");
    expect(fake.startedApps()).toEqual(["dispatch"]);

    await fetch(`${url}/todo`, { headers: { accept: "text/html" } });
    expect(fake.startedApps()).toEqual(["dispatch", "todo"]);
  });

  it("does not report permission-denied app discovery syncs to Sentry", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const appsDir = path.join(tmpDir, "apps");
    const originalReaddirSync = fs.readdirSync.bind(fs);
    const permissionError = Object.assign(
      new Error("EPERM: operation not permitted, scandir"),
      {
        code: "EPERM",
        errno: -1,
        path: appsDir,
        syscall: "scandir",
      },
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const readdirSpy = vi.spyOn(fs, "readdirSync").mockImplementation(((
      dir: fs.PathLike,
      options?: unknown,
    ) => {
      if (dir === appsDir) throw permissionError;
      return originalReaddirSync(dir, options as never) as unknown;
    }) as typeof fs.readdirSync);

    try {
      await fetch(`${url}/_workspace/apps`);
      await fetch(`${url}/_workspace/apps`);

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(sentryMock.captureException).not.toHaveBeenCalled();
    } finally {
      readdirSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it("marks a cold app ready while serving the loading page", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "1000" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps.find((candidate) => candidate.id === "dispatch");
    expect(app).toBeDefined();

    const first = await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    expect(await first.text()).toContain("Starting Dispatch");

    const upstream = http.createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<h1>Dispatch ready</h1>");
    });
    await new Promise<void>((resolve) => {
      upstream.listen(app!.port, "127.0.0.1", resolve);
    });
    try {
      await waitUntil(() => app!.ready === true);

      const second = await fetch(`${url}/dispatch`, {
        headers: { accept: "text/html" },
      });
      expect(await second.text()).toContain("Dispatch ready");
    } finally {
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
    }
  });

  it("keeps probing while a cold app returns a Nitro startup 503", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "2000" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps.find((candidate) => candidate.id === "dispatch");
    expect(app).toBeDefined();

    const first = await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    expect(await first.text()).toContain("Starting Dispatch");

    let requests = 0;
    const upstream = http.createServer((_req, res) => {
      requests += 1;
      if (requests < 3) {
        res.writeHead(503, { "content-type": "text/plain" });
        res.end("Vite environment nitro is unavailable");
        return;
      }
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<h1>Dispatch ready</h1>");
    });
    await new Promise<void>((resolve) => {
      upstream.listen(app!.port, "127.0.0.1", resolve);
    });

    try {
      await waitUntil(() => requests >= 2);
      expect(app!.ready).not.toBe(true);
      await waitUntil(() => app!.ready === true);

      const second = await fetch(`${url}/dispatch`, {
        headers: { accept: "text/html" },
      });
      expect(await second.text()).toContain("Dispatch ready");
    } finally {
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
    }
  });

  it("shares one readiness probe among concurrent non-HTML requests to a cold app", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "5000" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps.find((candidate) => candidate.id === "dispatch");
    if (!app) throw new Error("dispatch app missing");

    const requests = Array.from({ length: 10 }, () =>
      fetch(`${url}/dispatch/api/ping`),
    );
    await until(() => app.readinessProbe !== undefined);

    let probes = 0;
    const upstream = http.createServer((req, res) => {
      if (req.url === "/dispatch") probes += 1;
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("pong");
    });
    await new Promise<void>((resolve) => {
      upstream.listen(app.port, "127.0.0.1", resolve);
    });
    try {
      const answers = await Promise.all(requests);
      expect(answers.map((r) => r.status)).toEqual(Array(10).fill(200));
      expect(probes).toBe(1);
    } finally {
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
    }
  });

  it("stops waiting for a cold app when its client disconnects", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "5000" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps.find((candidate) => candidate.id === "dispatch");
    if (!app) throw new Error("dispatch app missing");

    const abandoned = new AbortController();
    const gone = fetch(`${url}/dispatch/api/abandoned`, {
      signal: abandoned.signal,
    }).catch(() => undefined);
    await until(() => app.readinessProbe !== undefined);
    abandoned.abort();
    await gone;
    // fixed-sleep-ok: the gateway sees the disconnect only after the socket closes, with no event to await
    await new Promise((resolve) => setTimeout(resolve, 100));

    const paths: string[] = [];
    const upstream = http.createServer((req, res) => {
      paths.push(req.url ?? "");
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("ok");
    });
    await new Promise<void>((resolve) => {
      upstream.listen(app.port, "127.0.0.1", resolve);
    });
    try {
      await until(() => app.ready === true);
      const kept = await fetch(`${url}/dispatch/api/kept`);
      expect(kept.status).toBe(200);
      expect(paths).toContain("/dispatch/api/kept");
      expect(paths).not.toContain("/dispatch/api/abandoned");
    } finally {
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
    }
  });

  it("never lets a probe armed during a restart kill the restarted app early", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "1500" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    const app = handle.apps.find((candidate) => candidate.id === "dispatch");
    if (!app) throw new Error("dispatch app missing");
    const hanging = http.createServer(() => {});
    await new Promise<void>((resolve) => {
      hanging.listen(app.port, "127.0.0.1", resolve);
    });
    try {
      await fetch(`${url}/dispatch`, { headers: { accept: "text/html" } });
      await until(() => fake.calls()[0]?.child.killed === true);

      const waiter = fetch(`${url}/dispatch/api/ping`).catch(() => undefined);
      await until(() => fake.calls().length === 2);
      const restarted = fake.calls()[1].child;
      // fixed-sleep-ok: the restarted app must survive past the earlier probe's deadline
      await new Promise((resolve) => setTimeout(resolve, 1_100));
      expect(restarted.killed).toBe(false);
      await waiter;
    } finally {
      hanging.closeAllConnections();
      await new Promise<void>((resolve) => hanging.close(() => resolve()));
    }
  });

  it("gives each readiness probe attempt WORKSPACE_PROXY_PROBE_TIMEOUT_MS, not one second", async () => {
    for (const [probeTimeout, status] of [
      [undefined, 200],
      ["300", 502],
    ] as const) {
      tmpDir = makeWorkspace(["dispatch"]);
      const fake = fakeSpawn();
      handle = await runWorkspaceDev({
        root: tmpDir,
        env: {
          ...testEnv(),
          WORKSPACE_PROXY_READY_TIMEOUT_MS: "2500",
          ...(probeTimeout
            ? { WORKSPACE_PROXY_PROBE_TIMEOUT_MS: probeTimeout }
            : {}),
        },
        spawnProcess: fake.spawnProcess,
        openBrowser: false,
      });
      const { url } = await handle.ready;
      const app = handle.apps.find((candidate) => candidate.id === "dispatch");
      if (!app) throw new Error("dispatch app missing");
      const upstream = http.createServer((req, res) => {
        setTimeout(
          () => {
            res.writeHead(200, { "content-type": "text/plain" });
            res.end("ok");
          },
          req.url === "/dispatch" ? 1_200 : 0,
        );
      });
      await new Promise<void>((resolve) => {
        upstream.listen(app.port, "127.0.0.1", resolve);
      });
      try {
        const answer = await fetch(`${url}/dispatch/api/ping`);
        expect(answer.status).toBe(status);
      } finally {
        upstream.closeAllConnections();
        await new Promise<void>((resolve) => upstream.close(() => resolve()));
        handle.shutdown();
        handle = undefined;
        fs.rmSync(tmpDir, { recursive: true, force: true });
        tmpDir = undefined;
      }
    }
  });

  it("runs a workspace install before starting a newly generated app without installed bins", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    makeApp(tmpDir, "todo", { installVite: false });

    const res = await fetch(`${url}/todo`, {
      headers: { accept: "text/html" },
    });
    expect(await res.text()).toContain(
      "installing this app&#39;s dependencies",
    );

    const installCall = fake.calls().at(-1);
    expect(installCall).toMatchObject({
      command: "pnpm",
      args: [
        "--dir",
        tmpDir,
        "install",
        "--no-frozen-lockfile",
        "--prefer-offline",
        "--config.confirmModulesPurge=false",
      ],
    });
    expect(fake.startedApps()).toEqual(["dispatch"]);

    createViteBin(path.join(tmpDir, "apps", "todo"));
    installCall?.child.emit("exit", 0, null);

    expect(fake.startedApps()).toEqual(["dispatch", "todo"]);
  });

  it("runs one install for several new apps and starts each when it finishes", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    makeApp(tmpDir, "todo", { installVite: false });
    makeApp(tmpDir, "notes", { installVite: false });

    await fetch(`${url}/todo`, { headers: { accept: "text/html" } });
    const res = await fetch(`${url}/notes`, {
      headers: { accept: "text/html" },
    });
    expect(await res.text()).toContain(
      "installing this app&#39;s dependencies",
    );
    const installs = fake
      .calls()
      .filter((call) => call.args.includes("install"));
    expect(installs).toHaveLength(1);

    createViteBin(path.join(tmpDir, "apps", "todo"));
    createViteBin(path.join(tmpDir, "apps", "notes"));
    installs[0].child.emit("exit", 0, null);

    expect(fake.startedApps().sort()).toEqual(["dispatch", "notes", "todo"]);
    expect(
      fake.calls().filter((call) => call.args.includes("install")),
    ).toHaveLength(1);
  });

  it("lets waiting apps go when the running install fails to spawn", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    makeApp(tmpDir, "todo", { installVite: false });
    makeApp(tmpDir, "notes", { installVite: false });

    await fetch(`${url}/todo`, { headers: { accept: "text/html" } });
    await fetch(`${url}/notes`, { headers: { accept: "text/html" } });
    const installs = () =>
      fake.calls().filter((call) => call.args.includes("install"));
    expect(installs()).toHaveLength(1);

    const spawnError = Object.assign(new Error("spawn pnpm ENOENT"), {
      code: "ENOENT",
      syscall: "spawn pnpm",
    });
    installs()[0].child.emit("error", spawnError);

    expect(installs()).toHaveLength(2);
  });

  it("boots a named default app as soon as it is scaffolded, without Dispatch", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_DEFAULT_APP: "todo" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;
    expect(fake.calls()).toHaveLength(0);

    for (const accept of ["text/html", "*/*"]) {
      const root = await fetch(`${url}/`, {
        redirect: "manual",
        headers: { accept },
      });
      expect(root.status).toBe(200);
    }
    expect(fake.calls()).toHaveLength(0);

    makeApp(tmpDir, "todo", { installVite: false });
    await waitUntil(() => fake.calls().length > 0, 5_000);

    expect(fake.calls()[0].args).toContain("install");
    createViteBin(path.join(tmpDir, "apps", "todo"));
    fake.calls()[0].child.emit("exit", 0, null);
    expect(fake.startedApps()).toEqual(["todo"]);
  });

  it("shows the last child-process error while waiting to retry", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: testEnv(),
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    const appCall = fake.calls().at(-1);
    expect(appCall).toBeDefined();

    appCall?.child.stderr?.emit(
      "data",
      "Error: Cannot find module '@agent-native/example'\n",
    );
    appCall?.child.emit("exit", 1, null);

    const res = await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    const html = await res.text();

    expect(html).toContain("App failed to start: Dispatch");
    expect(html).toContain("Cannot find module");
    expect(html).toContain("@agent-native/example");
    expect(fake.startedApps()).toEqual(["dispatch"]);
  });

  it("turns a never-ready child process into a visible retrying failure", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    const killProcessGroup = vi.spyOn(process, "kill").mockReturnValue(true);
    handle = await runWorkspaceDev({
      root: tmpDir,
      env: { ...testEnv(), WORKSPACE_PROXY_READY_TIMEOUT_MS: "50" },
      spawnProcess: fake.spawnProcess,
      openBrowser: false,
    });
    const { url } = await handle.ready;

    const first = await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    expect(await first.text()).toContain("Starting Dispatch");
    const appCall = fake.calls().at(-1);
    expect(appCall?.options).toMatchObject({
      detached: process.platform !== "win32",
    });
    expect(appCall?.options?.shell).toBeUndefined();
    if (process.platform !== "win32") {
      Object.defineProperty(appCall?.child, "pid", {
        configurable: true,
        value: 489,
      });
    }

    await waitUntil(() => Boolean(handle?.apps[0]?.lastFailure), 500);

    const res = await fetch(`${url}/dispatch`, {
      headers: { accept: "text/html" },
    });
    const html = await res.text();

    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(html).toContain("App failed to start: Dispatch");
    expect(html).toContain("Timed out waiting 50ms");
    expect(html).toContain("127.0.0.1:");
    if (process.platform === "win32") {
      expect(appCall?.child.kill).toHaveBeenCalledWith("SIGTERM");
    } else {
      expect(killProcessGroup).toHaveBeenCalledWith(-489, "SIGTERM");
    }
    expect(handle.apps[0].restartTimer).toBeDefined();
    handle.shutdown();
    expect(handle.apps[0].restartTimer).toBeUndefined();
  });

  it("force-kills the Windows process tree when taskkill cannot kill it softly", async () => {
    const originalPlatform = Object.getOwnPropertyDescriptor(
      process,
      "platform",
    );
    Object.defineProperty(process, "platform", {
      configurable: true,
      value: "win32",
    });
    const killProcessGroup = vi.spyOn(process, "kill").mockReturnValue(true);
    spawnSyncMock
      .mockReturnValueOnce({ status: 1 })
      .mockReturnValueOnce({ status: 0 });

    try {
      tmpDir = makeWorkspace(["dispatch"]);
      const fake = fakeSpawn(489);
      handle = await runWorkspaceDev({
        root: tmpDir,
        env: {
          ...testEnv(),
          WORKSPACE_EAGER: "1",
        },
        spawnProcess: fake.spawnProcess,
        openBrowser: false,
      });
      await handle.ready;
      const appCall = fake.calls().at(-1);
      appCall?.child.kill.mockClear();
      handle.shutdown();

      expect(spawnSyncMock).toHaveBeenNthCalledWith(
        1,
        "taskkill",
        ["/pid", "489", "/T"],
        { stdio: "ignore" },
      );
      expect(spawnSyncMock).toHaveBeenNthCalledWith(
        2,
        "taskkill",
        ["/pid", "489", "/T", "/F"],
        { stdio: "ignore" },
      );
      expect(appCall?.child.kill).not.toHaveBeenCalled();
      expect(killProcessGroup).not.toHaveBeenCalled();
    } finally {
      if (originalPlatform) {
        Object.defineProperty(process, "platform", originalPlatform);
      }
    }
  });
});

describe("workspace dev helpers", () => {
  it("uses a 60-second default app readiness timeout", () => {
    expect(DEFAULT_PROXY_READY_TIMEOUT_MS).toBe(60_000);
  });

  it("parses eager mode from args or env", () => {
    expect(shouldEagerStartWorkspaceApps(["--eager"], {})).toBe(true);
    expect(shouldEagerStartWorkspaceApps([], { WORKSPACE_EAGER: "1" })).toBe(
      true,
    );
    expect(shouldEagerStartWorkspaceApps([], {})).toBe(false);
  });

  it("skips browser auto-open when headless or opted out", () => {
    expect(shouldOpenWorkspaceBrowser([], {}, "darwin")).toBe(true);
    expect(shouldOpenWorkspaceBrowser([], { DISPLAY: ":0" }, "linux")).toBe(
      true,
    );
    expect(shouldOpenWorkspaceBrowser([], {}, "linux")).toBe(false);
    expect(shouldOpenWorkspaceBrowser(["--no-open"], {}, "darwin")).toBe(false);
    expect(
      shouldOpenWorkspaceBrowser([], { WORKSPACE_NO_OPEN: "1" }, "darwin"),
    ).toBe(false);
    expect(
      shouldOpenWorkspaceBrowser([], { AGENT_NATIVE_NO_OPEN: "1" }, "darwin"),
    ).toBe(false);
    expect(shouldOpenWorkspaceBrowser([], { CI: "true" }, "darwin")).toBe(
      false,
    );
    expect(
      shouldOpenWorkspaceBrowser([], { CODESPACES: "true" }, "darwin"),
    ).toBe(false);
  });

  it("keeps the gateway running when the browser opener is missing", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    let errors = "";
    const env = { ...testEnv(), DISPLAY: ":0" };
    delete env.WORKSPACE_NO_OPEN;
    delete env.AGENT_NATIVE_NO_OPEN;
    delete env.CI;
    delete env.BUILDER_IO_DEV_SERVER;
    delete env.BUILDER_PROJECT_ID;
    delete env.CODESPACES;
    delete env.GITPOD_WORKSPACE_ID;
    delete env.REMOTE_CONTAINERS;
    delete env.DEVCONTAINER;
    handle = await runWorkspaceDev({
      root: tmpDir,
      env,
      spawnProcess: fake.spawnProcess,
      stdout: { write: () => true },
      stderr: { write: (chunk) => void (errors += String(chunk)) },
    });
    const { url } = await handle.ready;

    const opener = fake
      .calls()
      .find((call) => call.options?.detached && call.command !== "pnpm");
    expect(opener).toBeDefined();
    const err = Object.assign(new Error("spawn xdg-open ENOENT"), {
      code: "ENOENT",
    });
    expect(() => opener!.child.emit("error", err)).not.toThrow();
    expect(errors).toContain("Could not auto-open browser");
    expect((await fetch(`${url}/_workspace/apps`)).ok).toBe(true);
  });

  it("auto-opens the gateway root, not Dispatch, while the default app is being created", async () => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    const env = {
      ...testEnv(),
      DISPLAY: ":0",
      WORKSPACE_DEFAULT_APP: "todo",
    };
    delete env.WORKSPACE_NO_OPEN;
    delete env.AGENT_NATIVE_NO_OPEN;
    delete env.CI;
    delete env.BUILDER_IO_DEV_SERVER;
    delete env.BUILDER_PROJECT_ID;
    delete env.CODESPACES;
    delete env.GITPOD_WORKSPACE_ID;
    delete env.REMOTE_CONTAINERS;
    delete env.DEVCONTAINER;
    handle = await runWorkspaceDev({
      root: tmpDir,
      env,
      spawnProcess: fake.spawnProcess,
      stdout: { write: () => true },
      stderr: { write: () => true },
    });
    const { url } = await handle.ready;

    const opener = fake
      .calls()
      .find((call) => call.options?.detached && call.command !== "pnpm");
    expect(opener?.args).toContain(url);
    expect(opener?.args.join(" ")).not.toContain("/dispatch");
  });

  it.each([
    { code: 1, signal: null, exit: "exited with code 1" },
    {
      code: null,
      signal: "SIGTERM" as NodeJS.Signals,
      exit: "exited after SIGTERM",
    },
  ])("warns when the browser opener $exit", async ({ code, signal, exit }) => {
    tmpDir = makeWorkspace(["dispatch"]);
    const fake = fakeSpawn();
    let errors = "";
    const env = { ...testEnv(), DISPLAY: ":0" };
    delete env.WORKSPACE_NO_OPEN;
    delete env.AGENT_NATIVE_NO_OPEN;
    delete env.CI;
    delete env.BUILDER_IO_DEV_SERVER;
    delete env.BUILDER_PROJECT_ID;
    delete env.CODESPACES;
    delete env.GITPOD_WORKSPACE_ID;
    delete env.REMOTE_CONTAINERS;
    delete env.DEVCONTAINER;
    handle = await runWorkspaceDev({
      root: tmpDir,
      env,
      spawnProcess: fake.spawnProcess,
      stdout: { write: () => true },
      stderr: { write: (chunk) => void (errors += String(chunk)) },
    });
    const { url } = await handle.ready;

    const opener = fake
      .calls()
      .find((call) => call.options?.detached && call.command !== "pnpm");
    expect(opener).toBeDefined();
    opener!.child.emit("close", code, signal);

    expect(errors).toContain("Could not auto-open browser");
    expect(errors).toContain(exit);
    expect((await fetch(url + "/_workspace/apps")).ok).toBe(true);
  });

  it("defaults prewarm off in lazy mode and supports explicit opt-in", () => {
    expect(shouldPrewarmWorkspaceApps([], {})).toBe(false);
    expect(shouldPrewarmWorkspaceApps(["--prewarm"], {})).toBe(true);
    expect(shouldPrewarmWorkspaceApps([], { WORKSPACE_PREWARM: "1" })).toBe(
      true,
    );
    expect(shouldPrewarmWorkspaceApps(["--no-prewarm"], {})).toBe(false);
    expect(shouldPrewarmWorkspaceApps([], { WORKSPACE_NO_PREWARM: "1" })).toBe(
      false,
    );
    expect(shouldPrewarmWorkspaceApps(["--eager"], {})).toBe(false);
    expect(shouldPrewarmWorkspaceApps([], { WORKSPACE_EAGER: "1" })).toBe(
      false,
    );
  });

  it("parses prewarm concurrency from arg or env, falling back to 2", () => {
    expect(workspacePrewarmConcurrency([], {})).toBe(2);
    expect(workspacePrewarmConcurrency(["--prewarm-concurrency=4"], {})).toBe(
      4,
    );
    expect(
      workspacePrewarmConcurrency([], { WORKSPACE_PREWARM_CONCURRENCY: "3" }),
    ).toBe(3);
    expect(
      workspacePrewarmConcurrency([], { WORKSPACE_PREWARM_CONCURRENCY: "0" }),
    ).toBe(2);
    expect(
      workspacePrewarmConcurrency([], {
        WORKSPACE_PREWARM_CONCURRENCY: "nope",
      }),
    ).toBe(2);
    expect(
      workspacePrewarmConcurrency(["--prewarm-concurrency=5"], {
        WORKSPACE_PREWARM_CONCURRENCY: "9",
      }),
    ).toBe(5);
  });

  it("selects the boot app ids for lazy and eager startup", () => {
    const apps = [{ id: "dispatch" }, { id: "starter" }];
    expect(initialWorkspaceAppIds(apps, "dispatch", false)).toEqual([
      "dispatch",
    ]);
    expect(initialWorkspaceAppIds(apps, "starter", false, false)).toEqual([]);
    expect(initialWorkspaceAppIds(apps, "dispatch", true)).toEqual([
      "dispatch",
      "starter",
    ]);
  });

  it("treats file watcher limit errors as handled polling fallback", () => {
    expect(isWorkspaceWatcherLimitError({ code: "ENOSPC" })).toBe(true);
    expect(isWorkspaceWatcherLimitError({ code: "EMFILE" })).toBe(true);
    expect(isWorkspaceWatcherLimitError({ code: "EACCES" })).toBe(false);
  });

  it("enables polling watchers for managed remote dev unless explicitly disabled", () => {
    expect(shouldUsePollingFileWatcher({ BUILDER_PROJECT_ID: "1" })).toBe(true);
    expect(
      shouldUsePollingFileWatcher({
        BUILDER_PROJECT_ID: "1",
        AGENT_NATIVE_DEV_USE_POLLING: "false",
      }),
    ).toBe(false);
    expect(
      shouldUsePollingFileWatcher({
        CHOKIDAR_USEPOLLING: "1",
      }),
    ).toBe(true);
  });
});

function testEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    WORKSPACE_DEFAULT_APP: "",
    WORKSPACE_HOST: "127.0.0.1",
    WORKSPACE_PORT: "0",
    WORKSPACE_APP_PORT_START: "19100",
    WORKSPACE_NO_OPEN: "1",
    WORKSPACE_PROXY_READY_TIMEOUT_MS: "50",
    WORKSPACE_PREWARM: "0",
  };
}

function makeWorkspace(apps: string[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-workspace-dev-"));
  fs.mkdirSync(path.join(dir, "apps"), { recursive: true });
  for (const app of apps) makeApp(dir, app);
  return dir;
}

function makeApp(
  workspaceRoot: string,
  app: string,
  opts: {
    audience?: "internal" | "public";
    homeRoute?: boolean;
    homePath?: string;
    installVite?: boolean;
    protectedPaths?: string[];
    publicPaths?: string[];
    rootRoute?: boolean;
  } = {},
): void {
  const appDir = path.join(workspaceRoot, "apps", app);
  fs.mkdirSync(appDir, { recursive: true });
  const pkg: Record<string, unknown> = {
    name: app,
    displayName: app.charAt(0).toUpperCase() + app.slice(1),
  };
  if (opts.audience || opts.protectedPaths || opts.publicPaths) {
    pkg["agent-native"] = {
      workspaceApp: {
        ...(opts.audience ? { audience: opts.audience } : {}),
        ...(opts.publicPaths ? { publicPaths: opts.publicPaths } : {}),
        ...(opts.protectedPaths ? { protectedPaths: opts.protectedPaths } : {}),
      },
    };
  }
  fs.writeFileSync(path.join(appDir, "package.json"), JSON.stringify(pkg));
  if (opts.homePath) {
    const coreConfigPath = pathToFileURL(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "../app-config/index.ts",
      ),
    ).href;
    const pluginsDir = path.join(appDir, "server", "plugins");
    fs.mkdirSync(pluginsDir, { recursive: true });
    fs.writeFileSync(
      path.join(pluginsDir, "config.ts"),
      [
        `import { defineAppConfig } from ${JSON.stringify(coreConfigPath)};`,
        `export default defineAppConfig({ app: { homePath: ${JSON.stringify(opts.homePath)} } });`,
        "",
      ].join("\n"),
    );
  }
  if (opts.rootRoute || opts.homeRoute) {
    const routesDir = path.join(appDir, "app", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    if (opts.rootRoute) {
      fs.writeFileSync(
        path.join(routesDir, "_index.tsx"),
        "export default function RootRoute() { return null; }\n",
      );
    }
    if (opts.homeRoute) {
      fs.writeFileSync(
        path.join(routesDir, "_app.home.tsx"),
        "export default function HomeRoute() { return null; }\n",
      );
    }
  }
  if (opts.installVite !== false) createViteBin(appDir);
}

function createViteBin(appDir: string): void {
  const binDir = path.join(appDir, "node_modules", ".bin");
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(binDir, "vite"), "");
}

async function until(predicate: () => boolean): Promise<void> {
  while (!predicate()) await new Promise((resolve) => setImmediate(resolve));
}

async function waitUntil(
  predicate: () => boolean,
  timeoutMs = 1_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("Timed out waiting for condition");
}

function fakeSpawn(pid?: number): {
  spawnProcess: typeof spawn;
  calls: () => Array<{
    command: string;
    args: string[];
    options?: {
      detached?: boolean;
      env?: NodeJS.ProcessEnv;
      shell?: boolean | string;
    };
    child: ChildProcess & EventEmitter;
  }>;
  startedApps: () => string[];
} {
  const calls: Array<{
    command: string;
    args: string[];
    options?: {
      detached?: boolean;
      env?: NodeJS.ProcessEnv;
      shell?: boolean | string;
    };
    child: ChildProcess & EventEmitter;
  }> = [];
  const spawnProcess = vi.fn(
    (
      command: string,
      args: string[],
      options?: {
        detached?: boolean;
        env?: NodeJS.ProcessEnv;
        shell?: boolean | string;
      },
    ) => {
      const child = new EventEmitter() as ChildProcess;
      if (pid !== undefined) {
        Object.defineProperty(child, "pid", {
          configurable: true,
          value: pid,
        });
      }
      child.stdout = new EventEmitter() as ChildProcess["stdout"];
      child.stderr = new EventEmitter() as ChildProcess["stderr"];
      child.killed = false;
      child.kill = vi.fn(() => {
        child.killed = true;
        child.emit("exit", 0, null);
        return true;
      }) as ChildProcess["kill"];
      child.unref = vi.fn() as ChildProcess["unref"];
      calls.push({
        command,
        args,
        options,
        child: child as ChildProcess & EventEmitter,
      });
      return child;
    },
  ) as unknown as typeof spawn;

  return {
    spawnProcess,
    calls: () => calls,
    startedApps: () =>
      calls
        .filter(
          (call) =>
            call.command === "pnpm" &&
            call.args[0] === "--dir" &&
            call.args[2] === "exec",
        )
        .map((call) => path.basename(call.args[1])),
  };
}

describe("workspace app spawn on Windows", () => {
  it("runs pnpm through a shell so a pnpm.cmd shim resolves", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { value: "win32" });
    try {
      tmpDir = makeWorkspace(["dispatch"]);
      const fake = fakeSpawn();
      handle = await runWorkspaceDev({
        root: tmpDir,
        env: testEnv(),
        spawnProcess: fake.spawnProcess,
        openBrowser: false,
      });
      const { url } = await handle.ready;
      await fetch(`${url}/dispatch`, { headers: { accept: "text/html" } });
      const call = fake.calls().at(-1);
      expect(call?.options?.shell).toBe(true);
      expect(call?.command).toMatch(/^pnpm /);
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });
});

describe("pnpmSpawnTarget", () => {
  it("passes args through untouched off Windows", () => {
    expect(pnpmSpawnTarget(["a b"], "linux")).toEqual(["pnpm", ["a b"], false]);
  });

  it("quotes args with spaces on Windows", () => {
    const [command, args, shell] = pnpmSpawnTarget(
      ["--dir", "C:\\My Apps\\x"],
      "win32",
    );
    expect(command).toBe('pnpm --dir "C:\\My Apps\\x"');
    expect(args).toEqual([]);
    expect(shell).toBe(true);
  });

  it("refuses Windows args containing quotes", () => {
    expect(() => pnpmSpawnTarget(['C:\\x"y'], "win32")).toThrow(
      /path contains/,
    );
    expect(() => pnpmSpawnTarget(['a"b'], "win32")).toThrow(/path contains/);
  });

  it("passes a Windows arg with percent signs through an environment variable", () => {
    const dir = "C:\\Users\\%USERNAME%\\x";
    const [command, args, shell, shimEnv] = pnpmSpawnTarget(
      ["--dir", dir],
      "win32",
    );
    expect(command).toBe('pnpm --dir "%AGENT_NATIVE_SHIM_ARG_1%"');
    expect(args).toEqual([]);
    expect(shell).toBe(true);
    expect(shimEnv).toEqual({ AGENT_NATIVE_SHIM_ARG_1: dir });
  });

  it("doubles trailing backslashes so they cannot escape the closing quote", () => {
    const [command] = pnpmSpawnTarget(["C:\\My Apps\\"], "win32");
    expect(command).toBe('pnpm "C:\\My Apps\\\\"');
  });
});
