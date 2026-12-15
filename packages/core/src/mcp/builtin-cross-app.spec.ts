import fs from "node:fs";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as callerAuth from "../a2a/caller-auth.js";
import * as a2aClient from "../a2a/client.js";
import * as orgContext from "../org/context.js";
import { toAbsoluteOpenUrl } from "../server/deep-link.js";
import * as embedSession from "../server/embed-session.js";
import { runWithRequestContext } from "../server/request-context.js";
import { verifyAuth } from "./build-server.js";
import type { MCPConfig } from "./build-server.js";
import { getBuiltinCrossAppTools } from "./builtin-tools.js";
import * as orgDirectory from "./org-directory.js";
import * as workspaceResolve from "./workspace-resolve.js";

const ORIGINAL_ENV = { ...process.env };
const INVALID_HANDLE =
  /^Invalid or expired ask_app task handle\. To keep polling the same task, call ask_app_status with the app and taskId from the ask_app result and leave out taskHandle\. Do not resubmit ask_app; that can duplicate work\.$/;

let isolatedCwd: string;

beforeAll(() => {
  isolatedCwd = fs.mkdtempSync(
    path.join(os.tmpdir(), "builtin-cross-app-cwd-"),
  );
});

afterAll(() => {
  fs.rmSync(isolatedCwd, { recursive: true, force: true });
});

function resetEnv() {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.ACCESS_TOKEN;
  delete process.env.ACCESS_TOKENS;
  delete process.env.A2A_SECRET;
  delete process.env.AGENT_NATIVE_OWNER_EMAIL;
  delete process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
  delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
  delete process.env.APP_BASE_PATH;
  delete process.env.VITE_APP_BASE_PATH;
  vi.spyOn(process, "cwd").mockReturnValue(isolatedCwd);
}

beforeEach(resetEnv);
afterEach(() => {
  process.env = ORIGINAL_ENV;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("verifyAuth — static-token caller identity", () => {
  it("dev-open with no owner hint has no identity (unchanged behavior)", async () => {
    const res = await verifyAuth(undefined);
    expect(res.authed).toBe(true);
    expect(res.identity).toBeUndefined();
  });

  it("dev-open derives identity from AGENT_NATIVE_OWNER_EMAIL env", async () => {
    process.env.AGENT_NATIVE_OWNER_EMAIL = "owner@example.com";
    const res = await verifyAuth(undefined);
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("owner@example.com");
  });

  it("dev-open derives identity from the forwarded owner-email header", async () => {
    const res = await verifyAuth(undefined, "hdr@example.com", {
      allowLocalOwnerHint: true,
    });
    expect(res.identity?.userEmail).toBe("hdr@example.com");
  });

  it("rejects dev-open owner hints when the route is not loopback/local", async () => {
    const res = await verifyAuth(undefined, "hdr@example.com", {
      allowDevOpen: false,
    });
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
  });

  it("static ACCESS_TOKEN match derives identity from owner env", async () => {
    process.env.ACCESS_TOKEN = "tok-123";
    process.env.AGENT_NATIVE_OWNER_EMAIL = "env-owner@example.com";
    const res = await verifyAuth("Bearer tok-123");
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("env-owner@example.com");
  });

  it("server env wins over the forwarded header on the static-token path (no impersonation via a leaked token)", async () => {
    process.env.ACCESS_TOKEN = "tok-123";
    process.env.AGENT_NATIVE_OWNER_EMAIL = "env-owner@example.com";
    const res = await verifyAuth("Bearer tok-123", "attacker@evil.com");
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("env-owner@example.com");
  });

  it("forwarded header is used only as a fallback when the owner env is unset", async () => {
    process.env.ACCESS_TOKEN = "tok-123";
    delete process.env.AGENT_NATIVE_OWNER_EMAIL;
    const res = await verifyAuth("Bearer tok-123", "header-owner@example.com", {
      allowLocalOwnerHint: true,
    });
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("header-owner@example.com");
  });

  it("rejects a shared static bearer with no server pin or trusted local hint", async () => {
    process.env.ACCESS_TOKEN = "tok-123";
    const res = await verifyAuth("Bearer tok-123", "victim@example.com");
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
  });

  it("rejects an unknown token regardless of owner hint", async () => {
    process.env.ACCESS_TOKEN = "tok-123";
    const res = await verifyAuth("Bearer wrong", "owner@example.com");
    expect(res.authed).toBe(false);
    expect(res.identity).toBeUndefined();
  });

  it("a valid JWT identity is not overridden by the owner header", async () => {
    process.env.A2A_SECRET = "jwt-secret";
    vi.spyOn(
      orgContext,
      "resolveA2AOrganizationCredentialsByDomain",
    ).mockResolvedValue(null);
    vi.spyOn(
      orgContext,
      "resolveA2AOrganizationMetadataByDomain",
    ).mockResolvedValue({ orgId: "org-acme", orgDomain: "acme.com" });
    const jose = await import("jose");
    const token = await new jose.SignJWT({
      sub: "jwt-user@example.com",
      org_domain: "acme.com",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("jwt-secret"));
    const res = await verifyAuth(`Bearer ${token}`, "spoof@evil.com");
    expect(res.authed).toBe(true);
    expect(res.identity?.userEmail).toBe("jwt-user@example.com");
    expect(res.identity?.orgDomain).toBe("acme.com");
  });
});

function baseConfig(over: Partial<MCPConfig> = {}): MCPConfig {
  return {
    name: "Mail",
    appId: "mail",
    description: "test",
    actions: {},
    ...over,
  };
}

async function reserveUnusedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  const port =
    address && typeof address === "object" && typeof address.port === "number"
      ? address.port
      : 0;
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  return port;
}

describe("open_app — same-app / standalone keeps a relative deep link", () => {
  it("rejects unknown cross-app targets rather than returning a same-app path", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    await expect(
      tools.open_app.run({ app: "missing-app", path: "/record/1" }),
    ).rejects.toThrow(/unknown|unavailable/i);
  });

  it("names this app's own id in the app parameter and the unknown-app error", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([]);
    const tools = getBuiltinCrossAppTools(baseConfig({ appId: "mail-2" }));
    const schema = tools.open_app.tool.parameters as {
      properties: { app: { description: string } };
    };
    expect(schema.properties.app.description).toBe(
      'App id. Omit it to open this app ("mail-2"); call list_apps, if available, for other apps\' ids.',
    );
    await expect(tools.open_app.run({ app: "mail" })).rejects.toThrow(
      'Unknown or unavailable app "mail". This app is "mail-2": omit app to open it, or call list_apps, if available, for other apps\' ids.',
    );
  });

  it("opens a caller-scoped directory app using its registered base URL", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "calendar",
        name: "Calendar",
        url: "https://calendar.example/base",
        a2aUrl: "https://calendar.example/base/a2a",
      },
    ]);
    const tools = getBuiltinCrossAppTools(baseConfig());
    await expect(
      tools.open_app.run({ app: "calendar", path: "/event/1" }),
    ).resolves.toMatchObject({
      app: "calendar",
      url: "https://calendar.example/base/event/1",
    });
  });

  it("rejects unsafe paths rather than reporting a home-page success", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    await expect(
      tools.open_app.run({ app: "mail", path: "https://outside.example/path" }),
    ).rejects.toThrow(/path/i);
  });

  it("returns a relative /_agent-native/open path for the current app", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({
      app: "mail",
      view: "inbox",
      params: { threadId: "abc" },
    });
    expect(result.url).toBe(
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed",
    );
    expect(result.url.startsWith("/")).toBe(true);
  });

  it("can return a direct same-origin app path for full-app embeds", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({
      app: "mail",
      path: "/extensions/ext_123",
      params: { tab: "settings" },
      embed: true,
    });
    expect(result.url).toBe("/extensions/ext_123?tab=settings");
    expect(result.embed).toBe(true);
  });

  it("deep-links embedded view links instead of guessing /<view>", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({
      app: "mail",
      view: "inbox",
      params: { threadId: "abc" },
      embed: true,
    });
    expect(result.url).toBe(
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed",
    );
    expect(result.embedStartUrl).toBeUndefined();
    expect(result.deepLinkUrl).toBeUndefined();
    expect(result.embed).toBe(true);
  });

  it.each([
    ["design", "editor"],
    ["slides", "editor"],
    ["content", "editor"],
    ["brain", "capture"],
    ["analytics", "adhoc"],
  ])(
    "never fabricates an origin-relative route for %s view %s",
    async (app, view) => {
      const tools = getBuiltinCrossAppTools(baseConfig({ appId: app }));
      for (const embed of [true, false]) {
        const result: any = await tools.open_app.run({ app, view, embed });
        expect(result.url).not.toBe(`/${view}`);
        expect(result.url.split("?")[0]).toBe("/_agent-native/open");
        expect(result.url).toContain(`view=${view}`);
      }
    },
  );

  it("mints a same-app embed start URL for authenticated MCP app callers", async () => {
    const createTicket = vi
      .spyOn(embedSession, "createEmbedSessionTicket")
      .mockResolvedValue({
        ticket: "ticket-123",
        ticketHash: "hash-123",
        expiresAt: 123456,
      });
    const tools = getBuiltinCrossAppTools(baseConfig(), {
      origin: "https://mail.example.com",
    });

    const result: any = await runWithRequestContext(
      {
        userEmail: "owner@example.com",
        orgId: "org-123",
        requestOrigin: "https://mail.example.com",
      },
      () =>
        tools.open_app.run({
          app: "mail",
          view: "inbox",
          params: { threadId: "abc" },
          embed: true,
          chrome: "minimal",
        }),
    );

    const targetPath =
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed&__an_mcp_chat_bridge=1";
    expect(result.url).toBe(
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed",
    );
    expect(result.embedStartUrl).toBe(
      "https://mail.example.com/_agent-native/embed/start?ticket=ticket-123",
    );
    expect(result.embedTargetPath).toBe(targetPath);
    expect(result.embedExpiresAt).toBe(123456);
    expect(createTicket).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      orgId: "org-123",
      targetPath,
      scope: "minimal",
    });
  });

  it.each([
    [undefined, "full-app"],
    ["full", "full-app"],
    ["minimal", "minimal"],
  ] as const)(
    "gives a same-app panel with %s chrome the %s scope",
    async (chrome, scope) => {
      const createTicket = vi
        .spyOn(embedSession, "createEmbedSessionTicket")
        .mockResolvedValue({
          ticket: "ticket-123",
          ticketHash: "hash-123",
          expiresAt: 123456,
        });
      const tools = getBuiltinCrossAppTools(baseConfig(), {
        origin: "https://mail.example.com",
      });

      await runWithRequestContext(
        {
          userEmail: "owner@example.com",
          orgId: "org-123",
          requestOrigin: "https://mail.example.com",
        },
        () =>
          tools.open_app.run({
            app: "mail",
            view: "inbox",
            embed: true,
            ...(chrome ? { chrome } : {}),
          }),
      );

      expect(createTicket).toHaveBeenCalledWith(
        expect.objectContaining({ scope }),
      );
    },
  );

  it("requests the default app viewport for full-app MCP App embeds", () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const resource = tools.open_app.mcpApp?.resource;
    const html =
      typeof resource?.html === "function"
        ? resource.html({ actionName: "open_app", appId: "mail" })
        : resource?.html;

    expect(html).toContain("--agent-native-shell-height: 560px");
    expect(html).toContain("--agent-native-viewport-height: 516px");
  });

  it("accepts string embed:true from MCP clients that stringify arguments", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({
      app: "mail",
      view: "inbox",
      params: { threadId: "abc" },
      embed: "true",
    });
    expect(result.url).toBe(
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed",
    );
    expect(result.embed).toBe(true);
  });

  it("promotes embed and chrome from params for hosts that nest open options", async () => {
    const createTicket = vi
      .spyOn(embedSession, "createEmbedSessionTicket")
      .mockResolvedValue({
        ticket: "ticket-params",
        ticketHash: "hash-params",
        expiresAt: 987654,
      });
    const tools = getBuiltinCrossAppTools(baseConfig(), {
      origin: "https://mail.example.com",
    });

    const result: any = await runWithRequestContext(
      {
        userEmail: "owner@example.com",
        orgId: "org-123",
        requestOrigin: "https://mail.example.com",
      },
      () =>
        tools.open_app.run({
          app: "mail",
          view: "inbox",
          params: {
            embed: true,
            chrome: "minimal",
            threadId: "abc",
          },
        }),
    );

    expect(result.url).toBe(
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed",
    );
    expect(result.embed).toBe(true);
    expect(result.embedStartUrl).toBe(
      "https://mail.example.com/_agent-native/embed/start?ticket=ticket-params",
    );
    expect(createTicket).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      orgId: "org-123",
      targetPath:
        "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed&__an_mcp_chat_bridge=1",
      scope: "minimal",
    });
  });

  it("prefixes direct same-app paths with the configured app base path", async () => {
    process.env.APP_BASE_PATH = "/mail";
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({
      app: "mail",
      path: "/extensions/ext_123",
      params: { tab: "settings" },
      embed: true,
    });
    expect(result.url).toBe("/mail/extensions/ext_123?tab=settings");
    expect(result.embed).toBe(true);
  });

  it("keeps bare-view deep links base-relative while the open link carries the base path", async () => {
    process.env.APP_BASE_PATH = "/mail";
    const deepLink =
      "/_agent-native/open?app=mail&view=inbox&threadId=abc&agentSidebar=closed";
    const tools = getBuiltinCrossAppTools(baseConfig());

    const result: any = await tools.open_app.run({
      app: "mail",
      view: "inbox",
      params: { threadId: "abc" },
      embed: true,
    });

    expect(result.url).toBe(deepLink);
    expect(toAbsoluteOpenUrl(result.url, "https://mail.example.com")).toBe(
      `https://mail.example.com/mail${deepLink}`,
    );
    expect(
      embedSession.normalizeEmbedTargetPath(
        result.url,
        "https://mail.example.com",
      ),
    ).toBe(deepLink);
  });

  it("defaults to the app's home page when neither view nor path is given", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({ app: "mail" });
    expect(result.url).toMatch(/^\/$/);
    expect(result.app).toBe("mail");
  });

  it("opens the current app home when an entrypoint has no arguments", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({});
    expect(result).toMatchObject({ app: "mail", url: "/", embed: true });
  });

  it("honors embed false when an entrypoint opens the current app home", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.open_app.run({ embed: false });
    expect(result).toMatchObject({ app: "mail", url: "/", embed: false });
  });
});

describe("create_embed_session", () => {
  it.each(["open_app", "create_embed_session"])(
    "returns a public path from %s without minting from an originless context",
    async (name) => {
      const createTicket = vi.spyOn(embedSession, "createEmbedSessionTicket");
      const tools = getBuiltinCrossAppTools(baseConfig(), {
        origin: "https://mail.example.com",
        inlineMcpApps: true,
      });
      const result = await runWithRequestContext(
        { userEmail: "owner@example.com", orgId: "org-123" },
        () => tools[name]!.run({ path: "/inbox", embed: true }),
      );
      expect(result).toMatchObject({ url: "/inbox" });
      expect(result).not.toHaveProperty("startUrl");
      expect(result).not.toHaveProperty("embedStartUrl");
      expect(createTicket).not.toHaveBeenCalled();
    },
  );

  it("is write-scoped because the embed ticket becomes a browser session", () => {
    const tools = getBuiltinCrossAppTools(baseConfig(), {
      origin: "https://mail.example.com",
      inlineMcpApps: true,
    });
    expect(tools.create_embed_session.readOnly).toBe(false);
  });

  it("requires an authenticated MCP caller", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig(), {
      origin: "https://mail.example.com",
      inlineMcpApps: true,
    });
    await expect(
      tools.create_embed_session.run({ path: "/inbox" }),
    ).rejects.toThrow(/authenticated MCP caller/);
  });
});

describe("list_apps — reports the live request origin for the current app", () => {
  it("uses requestMeta.origin and running:true for the served app", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig({ appId: "content" }), {
      origin: "http://localhost:8080",
    });
    const result: any = await tools.list_apps.run({});
    expect(result.workspace).toBe(false);
    expect(result.apps).toHaveLength(1);
    expect(result.apps[0].id).toBe("content");
    expect(result.apps[0].url).toBe("http://localhost:8080");
    expect(result.apps[0].port).toBe(8080);
    expect(result.apps[0].running).toBe(true);
  });

  it("falls back to probed values when no request origin is known (stdio standalone)", async () => {
    process.env.PORT = String(await reserveUnusedPort());
    const tools = getBuiltinCrossAppTools(baseConfig({ appId: "content" }));
    const result: any = await tools.list_apps.run({});
    expect(result.apps).toHaveLength(1);
    expect(result.apps[0].url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(result.apps[0].running).toBe(false);
  });
});

describe("ask_app — honest routing metadata", () => {
  it("recovers typed local 503 status failures while keeping 403 terminal", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const unavailable = Object.assign(
      new Error("service principal lookup unavailable"),
      { statusCode: 503 },
    );
    const localAgentTaskClient = {
      send: vi.fn(),
      getTask: vi.fn().mockRejectedValue(unavailable),
    };
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com", localAgentTaskClient },
    );
    const readStatus = () =>
      runWithRequestContext(
        { userEmail: "alice@example.test", orgId: "org-1" },
        () => tools.ask_app_status.run({ taskId: "local-task" }),
      );
    const pending = readStatus();
    await expect(pending).resolves.toMatchObject({
      taskId: "local-task",
      statusRead: "unavailable",
      errorCategory: "upstream_5xx",
      retryable: true,
      attempts: 4,
    });
    expect(localAgentTaskClient.getTask).toHaveBeenCalledTimes(4);
    localAgentTaskClient.getTask.mockClear().mockRejectedValue(
      Object.assign(new Error("service principal suspended"), {
        statusCode: 403,
      }),
    );
    await expect(readStatus()).rejects.toThrow("suspended");
    expect(localAgentTaskClient.getTask).toHaveBeenCalledOnce();
  });
  it("uses the local durable client for same-app submit and both status formats", async () => {
    const authSpy = vi.spyOn(callerAuth, "resolveA2ACallerAuth");
    const task = {
      id: "local-mcp-task",
      status: {
        state: "working" as const,
        timestamp: new Date().toISOString(),
      },
    };
    const localAgentTaskClient = {
      send: vi.fn().mockResolvedValue(task),
      getTask: vi.fn().mockResolvedValue({
        ...task,
        status: {
          ...task.status,
          state: "completed",
          message: {
            role: "agent",
            parts: [{ type: "text", text: "local authenticated answer" }],
          },
        },
      }),
    };
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com", localAgentTaskClient },
    );
    await runWithRequestContext(
      { userEmail: "alice@example.test", orgId: "org-1" },
      async () => {
        const submitted: any = await tools.ask_app.run({
          message: "read only",
          async: true,
        });
        expect(submitted).toMatchObject({
          taskId: task.id,
          routedVia: "local",
        });
        expect(submitted.taskHandle).toBeTruthy();
        expect(localAgentTaskClient.send).toHaveBeenCalledWith(
          { role: "user", parts: [{ type: "text", text: "read only" }] },
          expect.objectContaining({
            async: true,
            idempotencyKey: expect.any(String),
          }),
        );
        for (const args of [
          { taskHandle: submitted.taskHandle },
          { app: "mail", taskId: task.id },
        ]) {
          await expect(tools.ask_app_status.run(args)).resolves.toMatchObject({
            status: "completed",
            response: "local authenticated answer",
          });
        }
      },
    );
    expect(localAgentTaskClient.getTask).toHaveBeenCalledTimes(2);
    expect(authSpy).not.toHaveBeenCalled();
  });

  it("preserves organization-only A2A submission and both status formats", async () => {
    process.env.A2A_SECRET = "test-deployment-secret";
    vi.spyOn(orgContext, "getOrgDomain").mockResolvedValue("acme.test");
    vi.spyOn(orgContext, "getOrgA2ASecret").mockResolvedValue(
      "test-org-secret",
    );
    const authSpy = vi.spyOn(callerAuth, "resolveA2ACallerAuth");
    const task = {
      id: "org-only-task",
      status: {
        state: "working" as const,
        timestamp: new Date().toISOString(),
      },
    };
    const send = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue(task);
    const getTask = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockResolvedValue({
        ...task,
        status: { ...task.status, state: "completed" },
      });
    const localAgentTaskClient = { send: vi.fn(), getTask: vi.fn() };
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com", localAgentTaskClient },
    );
    await runWithRequestContext({ orgId: "org-1" }, async () => {
      const submitted: any = await tools.ask_app.run({
        message: "read only",
        async: true,
      });
      expect(submitted.taskId).toBe(task.id);
      expect(submitted.taskHandle).toBeTruthy();
      for (const args of [
        { taskHandle: submitted.taskHandle },
        { app: "mail", taskId: task.id },
      ]) {
        await expect(tools.ask_app_status.run(args)).resolves.toMatchObject({
          status: "completed",
        });
      }
    });
    expect(localAgentTaskClient.send).not.toHaveBeenCalled();
    expect(localAgentTaskClient.getTask).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledOnce();
    expect(getTask).toHaveBeenCalledTimes(2);
    expect(authSpy).toHaveBeenCalledTimes(3);
    const auth = await authSpy.mock.results[0].value;
    expect(auth.userEmail).toBeUndefined();
    expect(auth.orgId).toBe("org-1");
    expect(auth.apiKey).toBeTruthy();
    expect(send).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        metadata: {
          orgDomain: "acme.test",
          requestOrigin: "https://mail.example.com",
        },
      }),
    );
  });
  it("describes ask_app factually alongside direct single-action tools", () => {
    const tools = getBuiltinCrossAppTools(baseConfig({ appId: "mail" }));
    expect(tools.ask_app.tool.description).toMatch(
      /unlike direct single-action tools/i,
    );
    expect(tools.ask_app.tool.description).toMatch(
      /full skills, instructions, tools, and context/i,
    );
    expect(tools.ask_app.tool.description).not.toMatch(
      /prefer host page|call list_apps first|never resubmit/i,
    );
  });

  it("answers locally and reports routedVia:local for the current app", async () => {
    let received: string | undefined;
    const tools = getBuiltinCrossAppTools(
      baseConfig({
        askAgent: async (m: string) => {
          received = m;
          return "local-answer";
        },
      }),
    );
    const result: any = await tools.ask_app.run({
      app: "mail",
      message: "hello",
    });
    expect(received).toBe("hello");
    expect(result.routedVia).toBe("local");
    expect(result.app).toBe("mail");
    expect(result.response).toBe("local-answer");
    expect(result.verification).toBe("unverified");
    expect(result.note).toBeUndefined();
  });

  it("submits hosted same-app asks as durable A2A tasks", async () => {
    const askAgent = vi.fn(async () => "local-answer");
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const sendSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue({
        id: "task-1",
        status: {
          state: "working",
          timestamp: "2026-06-15T00:00:00.000Z",
        },
        history: [],
        artifacts: [],
      } as any);

    const tools = getBuiltinCrossAppTools(baseConfig({ askAgent }), {
      origin: "https://mail.example.com",
    });
    const result: any = await tools.ask_app.run({
      app: "mail",
      message: "hello",
      async: true,
    });

    expect(askAgent).not.toHaveBeenCalled();
    expect(sendSpy).toHaveBeenCalledWith(
      { role: "user", parts: [{ type: "text", text: "hello" }] },
      expect.objectContaining({
        async: true,
        deadlineMs: expect.any(Number),
        idempotencyKey: expect.stringMatching(/^ask-app:/),
        metadata: {
          userEmail: "caller@acme.com",
          orgDomain: "acme.com",
          requestOrigin: "https://mail.example.com",
        },
      }),
    );
    expect(result).toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: "task-1",
      status: "working",
      poll: {
        tool: "ask_app_status",
        arguments: { app: "mail", taskId: "task-1" },
      },
    });
  });

  it("reuses the MCP request idempotency key across transport retries", async () => {
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const sendSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue({
        id: "task-1",
        status: { state: "working", timestamp: "2026-06-15T00:00:00Z" },
        history: [],
        artifacts: [],
      } as any);
    const tools = getBuiltinCrossAppTools(
      baseConfig({ appId: "mail", askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const input = { app: "mail", message: "retry me", async: true };

    await runWithRequestContext(
      {
        userEmail: "caller@acme.com",
        orgId: "org-1",
        mcpRequestId: "session-1:42",
      },
      () => tools.ask_app.run(input),
    );
    await runWithRequestContext(
      {
        userEmail: "caller@acme.com",
        orgId: "org-1",
        mcpRequestId: "session-1:42",
      },
      () => tools.ask_app.run(input),
    );

    expect(sendSpy).toHaveBeenCalledTimes(2);
    expect(sendSpy.mock.calls[0]?.[1]?.idempotencyKey).toBe(
      sendSpy.mock.calls[1]?.[1]?.idempotencyKey,
    );
  });

  it("polls hosted ask_app tasks by task id", async () => {
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockResolvedValue({
        id: "task-1",
        status: {
          state: "completed",
          timestamp: "2026-06-15T00:00:01.000Z",
          message: {
            role: "agent",
            parts: [{ type: "text", text: "local answer" }],
          },
        },
        history: [],
        artifacts: [],
      } as any);

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const result: any = await tools.ask_app_status.run({
      app: "mail",
      taskId: "task-1",
    });

    expect(getTaskSpy).toHaveBeenCalledWith("task-1");
    expect(result).toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: "task-1",
      status: "completed",
      response: "local answer",
      verification: "unverified",
    });
  });

  it("retries transient hosted ask_app status fetch failures", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue({
        id: "task-1",
        status: {
          state: "completed",
          timestamp: "2026-06-15T00:00:01.000Z",
          message: {
            role: "agent",
            parts: [{ type: "text", text: "local answer after retry" }],
          },
        },
        history: [],
        artifacts: [],
      } as any);

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const result: any = await tools.ask_app_status.run({
      app: "mail",
      taskId: "task-1",
    });

    expect(getTaskSpy).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: "task-1",
      status: "completed",
      response: "local answer after retry",
      verification: "unverified",
    });
  });

  it("returns a recoverable polling envelope when transient hosted status reads exhaust their retries", async () => {
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const sendSpy = vi.spyOn(a2aClient.A2AClient.prototype, "send");
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockRejectedValue(new TypeError("fetch failed"));

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const resultPromise = tools.ask_app_status.run({
      app: "mail",
      taskId: "task-1",
    });

    await vi.advanceTimersByTimeAsync(2_500);

    await expect(resultPromise).resolves.toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: "task-1",
      status: "unknown",
      statusRead: "unavailable",
      retryable: true,
      errorCategory: "transport",
      attempts: 4,
      pollAfterMs: 1_500,
      poll: {
        tool: "ask_app_status",
        arguments: { app: "mail", taskId: "task-1" },
      },
      message: expect.stringMatching(
        /status could not be read.*may still be running or completed.*retry.*ask_app_status.*do not resubmit ask_app/i,
      ),
    });
    expect(getTaskSpy).toHaveBeenCalledTimes(4);
    expect(sendSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(4);
    expect(warnSpy).toHaveBeenLastCalledWith(
      "[ask_app_status] tasks/get attempt failed",
      expect.objectContaining({
        app: "mail",
        routedVia: "local",
        taskId: "task-1",
        originHost: "mail.example.com",
        attempt: 4,
        maxAttempts: 4,
        errorCategory: "transport",
        errorName: "TypeError",
        willRetry: false,
      }),
    );
  });

  it.each([
    ["rate_limited", new Error("A2A request failed (429): retry later")],
    ["upstream_5xx", new Error("A2A request failed (503): unavailable")],
    [
      "timeout",
      Object.assign(new TypeError("fetch failed"), {
        cause: { code: "UND_ERR_CONNECT_TIMEOUT" },
      }),
    ],
  ])(
    "classifies exhausted hosted ask_app status reads as %s",
    async (errorCategory, error) => {
      vi.useFakeTimers();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
        apiKey: "signed-org-jwt",
        userEmail: "caller@acme.com",
        orgId: "org-1",
        orgDomain: "acme.com",
        orgSecret: "org-secret",
        metadata: {},
      });
      vi.spyOn(a2aClient.A2AClient.prototype, "getTask").mockRejectedValue(
        error,
      );

      const tools = getBuiltinCrossAppTools(
        baseConfig({ askAgent: async () => "unused" }),
        { origin: "https://mail.example.com" },
      );
      const resultPromise = tools.ask_app_status.run({
        app: "mail",
        taskId: "task-1",
      });

      await vi.advanceTimersByTimeAsync(2_500);

      await expect(resultPromise).resolves.toMatchObject({
        statusRead: "unavailable",
        retryable: true,
        errorCategory,
        attempts: 4,
      });
    },
  );

  it("does not retry permanent hosted ask_app status read errors", async () => {
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const sendSpy = vi.spyOn(a2aClient.A2AClient.prototype, "send");
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockRejectedValue(new Error("A2A request failed (404): Not Found"));

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );

    await expect(
      tools.ask_app_status.run({ app: "mail", taskId: "task-missing" }),
    ).rejects.toThrow(/404.*Not Found/i);
    expect(getTaskSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it("rejects an unreachable target before invoking the local agent", async () => {
    const askAgent = vi.fn(async () => "local-answer");
    const tools = getBuiltinCrossAppTools(
      baseConfig({
        askAgent,
      }),
    );
    await expect(
      tools.ask_app.run({ app: "calendar", message: "hi" }),
    ).rejects.toThrow(/No reachable ask_app route for app "calendar"/);
    expect(askAgent).not.toHaveBeenCalled();
  });

  it("throws when no agent handler exists and target is local", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    await expect(tools.ask_app.run({ message: "hi" })).rejects.toThrow(
      /does not expose an agent/,
    );
  });
});

describe("ask_app — bounded deadline & retry behavior for the hosted A2A poll loop", () => {
  function mockCallerAuth() {
    return vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
  }

  it("bounds a still-working hosted task to the inline wait deadline before returning a poll payload", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    mockCallerAuth();
    vi.spyOn(a2aClient.A2AClient.prototype, "send").mockResolvedValue({
      id: "task-deadline",
      status: { state: "working" },
      history: [],
      artifacts: [],
    } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockImplementation(() => new Promise(() => undefined));

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );

    const resultPromise = tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: 5_000,
    });

    await vi.advanceTimersByTimeAsync(5_000);

    await expect(resultPromise).resolves.toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: "task-deadline",
      status: "working",
      pollAfterMs: 1_500,
      poll: {
        tool: "ask_app_status",
        arguments: { app: "mail", taskId: "task-deadline" },
      },
    });
    expect(Date.now()).toBe(5_000);
    expect(getTaskSpy).toHaveBeenCalledTimes(1);
  });

  it("clamps a negative maxWaitMs to 0 and returns the initial task without polling", async () => {
    mockCallerAuth();
    const sendSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue({
        id: "task-neg",
        status: { state: "working" },
        history: [],
        artifacts: [],
      } as any);
    const getTaskSpy = vi.spyOn(a2aClient.A2AClient.prototype, "getTask");

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const result: any = await tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: -5_000,
    });

    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(getTaskSpy).not.toHaveBeenCalled();
    expect(result).toMatchObject({ taskId: "task-neg", status: "working" });
  });

  it("clamps maxWaitMs above the 20s ceiling down to 20000", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    mockCallerAuth();
    vi.spyOn(a2aClient.A2AClient.prototype, "send").mockResolvedValue({
      id: "task-clamped-high",
      status: { state: "working" },
      history: [],
      artifacts: [],
    } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockImplementation(() => new Promise(() => undefined));

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const resultPromise = tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: 999_999,
    });

    await vi.advanceTimersByTimeAsync(20_000);

    await expect(resultPromise).resolves.toMatchObject({
      taskId: "task-clamped-high",
      status: "working",
    });
    expect(Date.now()).toBe(20_000);
    expect(getTaskSpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to the 20000ms default when maxWaitMs is not a finite number", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    mockCallerAuth();
    vi.spyOn(a2aClient.A2AClient.prototype, "send").mockResolvedValue({
      id: "task-default",
      status: { state: "working" },
      history: [],
      artifacts: [],
    } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockImplementation(() => new Promise(() => undefined));

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const resultPromise = tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: "not-a-number",
    });

    await vi.advanceTimersByTimeAsync(20_000);

    await expect(resultPromise).resolves.toMatchObject({
      taskId: "task-default",
      status: "working",
    });
    expect(Date.now()).toBe(20_000);
    expect(getTaskSpy).toHaveBeenCalledTimes(1);
  });

  it("retries a single transient 503 poll error and completes within the deadline", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    mockCallerAuth();
    vi.spyOn(a2aClient.A2AClient.prototype, "send").mockResolvedValue({
      id: "task-transient",
      status: { state: "working" },
      history: [],
      artifacts: [],
    } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockRejectedValueOnce(new Error("A2A request failed (503): retry"))
      .mockResolvedValueOnce({
        id: "task-transient",
        status: {
          state: "completed",
          message: {
            role: "agent",
            parts: [{ type: "text", text: "The report is ready." }],
          },
        },
        history: [],
        artifacts: [],
      } as any);

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const resultPromise = tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: 20_000,
    });

    await vi.advanceTimersByTimeAsync(3_000);

    await expect(resultPromise).resolves.toMatchObject({
      taskId: "task-transient",
      status: "completed",
      response: "The report is ready.",
      verification: "unverified",
    });
    expect(getTaskSpy).toHaveBeenCalledTimes(2);
  });

  it("surfaces a permanent 401 poll error immediately instead of waiting for the deadline", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    mockCallerAuth();
    vi.spyOn(a2aClient.A2AClient.prototype, "send").mockResolvedValue({
      id: "task-401",
      status: { state: "working" },
      history: [],
      artifacts: [],
    } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockRejectedValueOnce(
        new Error("A2A request failed (401): Unauthorized"),
      );

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com" },
    );
    const resultPromise = tools.ask_app.run({
      app: "mail",
      message: "hello",
      maxWaitMs: 20_000,
    });
    const rejection = resultPromise.catch((err) => err);

    await vi.advanceTimersByTimeAsync(1_500);

    await expect(rejection).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringMatching(/401.*Unauthorized/i),
      }),
    );
    expect(Date.now()).toBe(1_500);
    expect(getTaskSpy).toHaveBeenCalledTimes(1);
  });
});

describe("ask_app — in-process inline fallback when no app origin is derivable", () => {
  it("returns a working payload within the bound, then completes via ask_app_status once the slow askAgent settles", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    let resolveAgent: ((value: string) => void) | undefined;
    const askAgent = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveAgent = resolve;
        }),
    );
    const tools = getBuiltinCrossAppTools(baseConfig({ askAgent }));

    const resultPromise = tools.ask_app.run({
      message: "hello",
      maxWaitMs: 1_000,
    });

    await vi.advanceTimersByTimeAsync(1_000);
    const result: any = await resultPromise;

    expect(result.status).toBe("working");
    expect(result.routedVia).toBe("local");
    expect(typeof result.taskId).toBe("string");
    expect(result.poll).toEqual({
      tool: "ask_app_status",
      arguments: { app: "mail", taskId: result.taskId },
    });

    resolveAgent?.("slow answer");
    await vi.advanceTimersByTimeAsync(0);

    const statusResult: any = await tools.ask_app_status.run({
      taskId: result.taskId,
    });
    expect(statusResult).toMatchObject({
      app: "mail",
      routedVia: "local",
      taskId: result.taskId,
      status: "completed",
      response: "slow answer",
      verification: "unverified",
    });
  });
});

describe("list_apps — org-directory merge", () => {
  it("no directory env ⇒ fetchOrgApps()=[] and list_apps unchanged", async () => {
    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.list_apps.run({});
    expect(Array.isArray(result.apps)).toBe(true);
    for (const a of result.apps) {
      expect(a.source).toBe("workspace");
    }
  });

  it("directory returns apps ⇒ list_apps merges + dedupes by id/origin", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "calendar",
        name: "Calendar",
        url: "https://calendar.acme.com",
        a2aUrl: "https://calendar.acme.com/_agent-native/a2a",
      },
      {
        id: "mail",
        name: "Mail",
        url: "https://mail.acme.com",
        a2aUrl: "https://mail.acme.com/_agent-native/a2a",
      },
    ]);

    const tools = getBuiltinCrossAppTools(baseConfig());
    const result: any = await tools.list_apps.run({});
    const calendar = result.apps.find((a: any) => a.id === "calendar");
    expect(calendar).toBeDefined();
    expect(calendar.source).toBe("org-directory");
    expect(calendar.url).toBe("https://calendar.acme.com");
    expect(result.apps.filter((a: any) => a.id === "mail").length).toBe(1);
  });
});

describe("ask_app — org-directory routing", () => {
  it("keeps remote durable tasks on A2A when a local client is available", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "calendar",
        name: "Calendar",
        url: "https://calendar.acme.com",
        a2aUrl: "https://calendar.acme.com/agent/_agent-native/a2a",
      },
    ]);
    const auth = vi
      .spyOn(callerAuth, "resolveA2ACallerAuth")
      .mockResolvedValue({
        apiKey: "signed-org-jwt",
        userEmail: "caller@acme.com",
        orgId: "org-1",
        metadata: {},
      });
    const task = {
      id: "peer-task",
      status: {
        state: "working" as const,
        timestamp: new Date().toISOString(),
      },
    };
    const send = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue(task);
    const getTask = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockResolvedValue(task);
    const localAgentTaskClient = { send: vi.fn(), getTask: vi.fn() };
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "unused" }),
      { origin: "https://mail.example.com", localAgentTaskClient },
    );
    await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      async () => {
        const submitted: any = await tools.ask_app.run({
          app: "calendar",
          message: "read only",
          async: true,
        });
        expect(submitted).toMatchObject({
          taskId: "peer-task",
          routedVia: "a2a",
        });
        await tools.ask_app_status.run({ taskHandle: submitted.taskHandle });
      },
    );
    expect(auth).toHaveBeenCalledWith({
      audience: "https://calendar.acme.com/agent",
    });
    expect(send).toHaveBeenCalledOnce();
    expect(getTask).toHaveBeenCalledWith("peer-task");
    expect(localAgentTaskClient.send).not.toHaveBeenCalled();
    expect(localAgentTaskClient.getTask).not.toHaveBeenCalled();
  });
  it("routes an org-directory-only app over A2A and reports it honestly", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "calendar",
        name: "Calendar",
        url: "https://calendar.acme.com",
        a2aUrl: "https://calendar.acme.com/agent/_agent-native/a2a",
      },
    ]);
    const callAgentSpy = vi
      .spyOn(a2aClient, "callAgent")
      .mockResolvedValue("calendar-says-hi");
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });

    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "local-answer" }),
    );
    const result: any = await tools.ask_app.run({
      app: "calendar",
      message: "what's on my schedule?",
    });

    expect(callAgentSpy).toHaveBeenCalledTimes(1);
    expect(callAgentSpy.mock.calls[0][0]).toBe(
      "https://calendar.acme.com/agent/_agent-native/a2a",
    );
    expect(callAgentSpy.mock.calls[0][2]).toMatchObject({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      requestOrigin: "https://calendar.acme.com",
    });
    expect(result.routedVia).toBe("a2a");
    expect(result.app).toBe("calendar");
    expect(result.response).toBe("calendar-says-hi");
    expect(result.verification).toBe("unverified");
    expect(result.note).toBeUndefined();
  });

  it("directory error ⇒ unknown target fails closed before the local agent", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([]);
    const callAgentSpy = vi.spyOn(a2aClient, "callAgent");
    const askAgent = vi.fn(async () => "local-answer");

    const tools = getBuiltinCrossAppTools(baseConfig({ askAgent }));
    await expect(
      tools.ask_app.run({ app: "calendar", message: "hi" }),
    ).rejects.toThrow(/No reachable ask_app route for app "calendar"/);

    expect(callAgentSpy).not.toHaveBeenCalled();
    expect(askAgent).not.toHaveBeenCalled();
  });

  it("polls a durable org task from its signed handle after discovery disappears", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps")
      .mockResolvedValueOnce([
        {
          id: "content",
          name: "Content",
          url: "https://content.acme.com",
          a2aUrl: "https://content.acme.com/_agent-native/a2a",
        },
      ])
      .mockResolvedValue([]);
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const sendSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue({
        id: "content-task-1",
        status: { state: "working" },
        history: [],
        artifacts: [],
      } as any);
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockResolvedValue({
        id: "content-task-1",
        status: {
          state: "completed",
          message: {
            role: "agent",
            parts: [{ type: "text", text: "content answer" }],
          },
        },
        history: [],
        artifacts: [],
      } as any);
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "local-answer" }),
      { origin: "https://mail.acme.com" },
    );

    const submitted: any = await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      () =>
        tools.ask_app.run({
          app: "content",
          message: "recover this document",
          async: true,
        }),
    );
    expect(submitted.taskHandle).toEqual(expect.any(String));
    expect(submitted.poll).toMatchObject({
      tool: "ask_app_status",
      arguments: { taskHandle: submitted.taskHandle },
    });

    await expect(
      runWithRequestContext(
        { userEmail: "other@acme.com", orgId: "org-1" },
        () => tools.ask_app_status.run({ taskHandle: submitted.taskHandle }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);
    await expect(
      runWithRequestContext(
        { userEmail: "caller@acme.com", orgId: "org-2" },
        () => tools.ask_app_status.run({ taskHandle: submitted.taskHandle }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);
    const otherDeployment = getBuiltinCrossAppTools(
      baseConfig({ appId: "mail", askAgent: async () => "unused" }),
      { origin: "https://mail-preview.acme.com" },
    );
    await expect(
      runWithRequestContext(
        { userEmail: "caller@acme.com", orgId: "org-1" },
        () =>
          otherDeployment.ask_app_status.run({
            taskHandle: submitted.taskHandle,
          }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);
    const otherConnector = getBuiltinCrossAppTools(
      baseConfig({ appId: "calendar", askAgent: async () => "unused" }),
      { origin: "https://calendar.acme.com" },
    );
    await expect(
      runWithRequestContext(
        { userEmail: "caller@acme.com", orgId: "org-1" },
        () =>
          otherConnector.ask_app_status.run({
            taskHandle: submitted.taskHandle,
          }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);
    expect(getTaskSpy).not.toHaveBeenCalled();

    const completed: any = await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      () => tools.ask_app_status.run({ taskHandle: submitted.taskHandle }),
    );

    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(getTaskSpy).toHaveBeenCalledWith("content-task-1");
    expect(completed).toMatchObject({
      app: "content",
      routedVia: "a2a",
      taskId: "content-task-1",
      status: "completed",
      response: "content answer",
      verification: "unverified",
    });
    await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      () => tools.ask_app_status.run({ taskHandle: submitted.taskHandle }),
    );
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(getTaskSpy).toHaveBeenCalledTimes(2);
  });

  it("an expired handle points to polling by app and taskId, which reaches the same task", async () => {
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "content",
        name: "Content",
        url: "https://content.acme.com",
        a2aUrl: "https://content.acme.com/_agent-native/a2a",
      },
    ]);
    vi.spyOn(callerAuth, "resolveA2ACallerAuth").mockResolvedValue({
      apiKey: "signed-org-jwt",
      userEmail: "caller@acme.com",
      orgId: "org-1",
      orgDomain: "acme.com",
      orgSecret: "org-secret",
      metadata: {},
    });
    const timestamp = new Date().toISOString();
    const sendSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "send")
      .mockResolvedValue({
        id: "content-task-1",
        status: { state: "working", timestamp },
        history: [],
        artifacts: [],
      });
    const getTaskSpy = vi
      .spyOn(a2aClient.A2AClient.prototype, "getTask")
      .mockResolvedValue({
        id: "content-task-1",
        status: {
          state: "completed",
          timestamp,
          message: {
            role: "agent",
            parts: [{ type: "text", text: "content answer" }],
          },
        },
        history: [],
        artifacts: [],
      });
    const tools = getBuiltinCrossAppTools(
      baseConfig({ askAgent: async () => "local-answer" }),
      { origin: "https://mail.acme.com" },
    );
    const submitted = await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      () =>
        tools.ask_app.run({
          app: "content",
          message: "recover this document",
          async: true,
        }),
    );
    expect(submitted).toMatchObject({
      app: "content",
      taskId: "content-task-1",
      taskHandle: expect.any(String),
    });
    await expect(
      runWithRequestContext(
        { userEmail: "caller@acme.com", orgId: "org-1" },
        () =>
          tools.ask_app_status.run({
            taskHandle: submitted.taskHandle,
            taskId: "content-task-2",
          }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);

    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 2 * 60 * 60 * 1000);
    await expect(
      runWithRequestContext(
        { userEmail: "caller@acme.com", orgId: "org-1" },
        () => tools.ask_app_status.run({ taskHandle: submitted.taskHandle }),
      ),
    ).rejects.toThrow(INVALID_HANDLE);
    const completed = await runWithRequestContext(
      { userEmail: "caller@acme.com", orgId: "org-1" },
      () =>
        tools.ask_app_status.run({
          app: submitted.app,
          taskId: submitted.taskId,
        }),
    );

    expect(getTaskSpy).toHaveBeenCalledWith("content-task-1");
    expect(completed).toMatchObject({
      app: "content",
      taskId: "content-task-1",
      status: "completed",
      response: "content answer",
    });
    expect(sendSpy).toHaveBeenCalledTimes(1);
  });
});

describe("open_app — sibling workspace apps on the same origin", () => {
  beforeEach(() => {
    process.env.APP_BASE_PATH = "/dispatch";
  });
  function mockWorkspace(mailUrl: string) {
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockResolvedValue({
      root: "/ws",
      isWorkspace: true,
      apps: [
        {
          id: "dispatch",
          url: "https://labs.test/dispatch",
          port: 0,
          running: true,
        },
        { id: "mail", url: mailUrl, port: 0, running: true },
      ],
    });
  }
  const dispatchContext = {
    userEmail: "owner@example.com",
    requestOrigin: "https://labs.test",
  };
  const dispatch = () =>
    getBuiltinCrossAppTools(
      baseConfig({ name: "Dispatch", appId: "dispatch" }),
      { origin: "https://labs.test", inlineMcpApps: true },
    );

  it("embeds the sibling by default through a handoff to its start route", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");
    const createTicket = vi.spyOn(embedSession, "createEmbedSessionTicket");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().open_app.run({ app: "mail", view: "inbox" }),
    );

    expect(result.embed).toBe(true);
    const start = new URL(result.embedStartUrl);
    expect(`${start.origin}${start.pathname}`).toBe(
      "https://labs.test/mail-2/_agent-native/embed/start",
    );
    expect(start.searchParams.get("handoff")).toBeTruthy();
    expect(result.embedTargetPath).toContain("__an_mcp_chat_bridge=1");
    expect(createTicket).not.toHaveBeenCalled();
    expect(tools_link(dispatch(), result)).toBeNull();
  });

  it("falls back to a link for a sibling on another origin", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://mail.other.test");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().open_app.run({ app: "mail", view: "inbox", embed: true }),
    );

    expect(result.embed).toBe(false);
    expect(result.embedStartUrl).toBeUndefined();
    expect(tools_link(dispatch(), result)?.url).toBe(result.url);
  });

  it("falls back to a link without the workspace secret", async () => {
    mockWorkspace("https://labs.test/mail-2");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().open_app.run({ app: "mail", view: "inbox" }),
    );

    expect(result.embed).toBe(false);
    expect(result.embedStartUrl).toBeUndefined();
  });

  it("honors embed false for a sibling", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().open_app.run({ app: "mail", view: "inbox", embed: false }),
    );

    expect(result.embed).toBe(false);
    expect(result.embedStartUrl).toBeUndefined();
  });

  it("renews a sibling app URL through create_embed_session", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().create_embed_session.run({
        url: "https://labs.test/mail-2/inbox?thread=1",
      }),
    );

    const start = new URL(result.startUrl);
    expect(`${start.origin}${start.pathname}`).toBe(
      "https://labs.test/mail-2/_agent-native/embed/start",
    );
    expect(result.targetPath).toBe("/inbox?thread=1&__an_mcp_chat_bridge=1");
  });

  it("renews a sibling that only the org directory knows about", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockResolvedValue({
      root: "/app",
      isWorkspace: false,
      apps: [],
    });
    vi.spyOn(orgDirectory, "fetchOrgAppsResult").mockResolvedValue({
      status: "available",
      apps: [
        {
          id: "mail",
          name: "Mail",
          url: "https://labs.test/mail-2",
          a2aUrl: "https://labs.test/mail-2",
        } as any,
      ],
    });

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().create_embed_session.run({
        url: "https://labs.test/mail-2/inbox",
      }),
    );

    expect(new URL(result.startUrl).pathname).toBe(
      "/mail-2/_agent-native/embed/start",
    );
  });

  it("links a sibling for a host that cannot render inline apps", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");
    const tools = getBuiltinCrossAppTools(
      baseConfig({ name: "Dispatch", appId: "dispatch" }),
      { origin: "https://labs.test" },
    );

    const result: any = await runWithRequestContext(dispatchContext, () =>
      tools.open_app.run({ app: "mail", view: "inbox" }),
    );

    expect(result.embed).toBe(false);
    expect(result.embedStartUrl).toBeUndefined();
    expect(tools_link(tools, result)?.url).toBe(result.url);
  });

  it("reports a failed app lookup instead of a same-origin refusal", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockResolvedValue({
      root: "/app",
      isWorkspace: false,
      apps: [],
    });
    vi.spyOn(orgDirectory, "fetchOrgAppsResult").mockResolvedValue({
      status: "unavailable",
      reason: "network",
    });

    await expect(
      runWithRequestContext(dispatchContext, () =>
        dispatch().create_embed_session.run({
          url: "https://labs.test/mail-2/inbox",
        }),
      ),
    ).rejects.toThrow(/could not look up the workspace apps/);
  });

  it("never mints a caller ticket for a sibling URL it cannot hand off", async () => {
    delete process.env.APP_BASE_PATH;
    mockWorkspace("https://labs.test/mail-2");
    const createTicket = vi.spyOn(embedSession, "createEmbedSessionTicket");

    await expect(
      runWithRequestContext(dispatchContext, () =>
        dispatch().create_embed_session.run({
          url: "https://labs.test/mail-2/inbox",
        }),
      ),
    ).rejects.toThrow(/cannot embed this workspace app/);

    vi.spyOn(workspaceResolve, "resolveWorkspace").mockRejectedValue(
      new Error("workspace unreadable"),
    );
    await expect(
      runWithRequestContext(dispatchContext, () =>
        dispatch().create_embed_session.run({
          url: "https://labs.test/mail-2/inbox",
        }),
      ),
    ).rejects.toThrow(/could not look up the workspace apps/);
    expect(createTicket).not.toHaveBeenCalled();
  });

  it("keeps embedding the caller's own URL while the workspace lookup fails", async () => {
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockRejectedValue(
      new Error("workspace unreadable"),
    );
    vi.spyOn(embedSession, "createEmbedSessionTicket").mockResolvedValue({
      ticket: "own-ticket",
      ticketHash: "hash",
      expiresAt: 1,
    });

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().create_embed_session.run({
        url: "https://labs.test/dispatch/chat",
      }),
    );

    expect(result.startUrl).toBe(
      "https://labs.test/dispatch/_agent-native/embed/start?ticket=own-ticket",
    );
  });

  it("matches the longest mounted app URL first", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockResolvedValue({
      root: "/ws",
      isWorkspace: true,
      apps: [
        { id: "home", url: "https://labs.test", port: 0, running: true },
        { id: "mail", url: "https://labs.test/mail-2", port: 0, running: true },
      ],
    });

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().create_embed_session.run({
        url: "https://labs.test/mail-2/inbox",
      }),
    );

    expect(new URL(result.startUrl).pathname).toBe(
      "/mail-2/_agent-native/embed/start",
    );
  });

  it("matches a sibling URL written with an uppercase host and default port", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().create_embed_session.run({
        url: "https://LABS.test:443/mail-2/inbox",
      }),
    );

    expect(new URL(result.startUrl).pathname).toBe(
      "/mail-2/_agent-native/embed/start",
    );
    expect(result.targetPath).toBe("/inbox?__an_mcp_chat_bridge=1");
  });

  it("embeds a sibling that only the org directory knows about", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    vi.spyOn(workspaceResolve, "resolveWorkspace").mockResolvedValue({
      root: "/app",
      isWorkspace: false,
      apps: [],
    });
    vi.spyOn(orgDirectory, "fetchOrgApps").mockResolvedValue([
      {
        id: "mail",
        name: "Mail",
        url: "https://labs.test/mail-2",
        a2aUrl: "https://labs.test/mail-2",
      } as any,
    ]);

    const result: any = await runWithRequestContext(dispatchContext, () =>
      dispatch().open_app.run({ app: "mail", view: "inbox" }),
    );

    expect(result.embed).toBe(true);
    expect(result.url.startsWith("https://labs.test/mail-2/")).toBe(true);
    expect(new URL(result.embedStartUrl).pathname).toBe(
      "/mail-2/_agent-native/embed/start",
    );
  });

  it("still refuses a URL that belongs to no workspace app", async () => {
    process.env.A2A_SECRET = "workspace-secret";
    mockWorkspace("https://labs.test/mail-2");

    await expect(
      runWithRequestContext(dispatchContext, () =>
        dispatch().create_embed_session.run({
          url: "https://labs.test/mail-2x/inbox",
        }),
      ),
    ).rejects.toThrow(/same-origin/);
  });
});

function tools_link(
  tools: ReturnType<typeof getBuiltinCrossAppTools>,
  result: unknown,
) {
  return tools.open_app.link?.({ result } as any) ?? null;
}
