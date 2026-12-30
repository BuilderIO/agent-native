import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppSecretDecryptionError } from "../secrets/errors.js";
import {
  SessionResolutionUnavailableError,
  SessionResolutionLookupError,
} from "../server/session-resolution-errors.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  hashEmail,
  InvalidMcpHeaderConfigurationError,
  McpHeaderSecretUnavailableError,
} from "./remote-store.js";
import {
  buildMergedConfig,
  formatMcpConnectError,
  McpConfigUnreadableError,
  mountMcpServersRoutes,
} from "./routes.js";

const mockedSettings = vi.hoisted(() => ({
  all: {} as Record<string, Record<string, unknown>>,
  readError: null as Error | null,
  readKeys: [] as string[],
}));
const appSecretMocks = vi.hoisted(() => ({ read: vi.fn() }));
const getSessionMock = vi.hoisted(() => vi.fn());
const getOrgContextMock = vi.hoisted(() => vi.fn());

vi.mock("../server/auth.js", () => ({
  getSession: getSessionMock,
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: getOrgContextMock,
}));

vi.mock("../server/framework-request-handler.js", () => ({
  getH3App: (app: any) => app.h3,
}));

vi.mock("../settings/store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../settings/store.js")>();
  return {
    ...actual,
    getSetting: async (key: string) => {
      mockedSettings.readKeys.push(key);
      if (mockedSettings.readError) throw mockedSettings.readError;
      return mockedSettings.all[key] ?? null;
    },
    putSetting: async (key: string, value: Record<string, unknown>) => {
      mockedSettings.all[key] = value;
    },
    deleteSetting: async (key: string) => {
      const existed = key in mockedSettings.all;
      delete mockedSettings.all[key];
      return existed;
    },
  };
});

vi.mock("../secrets/storage.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../secrets/storage.js")>();
  return { ...actual, readAppSecret: appSecretMocks.read };
});

vi.mock("./config.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config.js")>();
  return {
    ...actual,
    loadMcpConfig: () => null,
    autoDetectMcpConfig: () => null,
  };
});

vi.mock("./hub-client.js", () => ({
  fetchHubServers: async () => ({}),
}));

vi.mock("./workspace-servers.js", () => ({
  loadWorkspaceMcpServers: async () => ({}),
}));

beforeEach(() => {
  mockedSettings.all = {};
  mockedSettings.readError = null;
  mockedSettings.readKeys = [];
  appSecretMocks.read.mockReset().mockResolvedValue(null);
  getSessionMock.mockReset();
  getOrgContextMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("formatMcpConnectError", () => {
  it("does not surface raw HTML responses", () => {
    expect(formatMcpConnectError("<!doctype html><html>Not found</html>")).toBe(
      "That URL returned a web page instead of an MCP response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
    );
  });

  it("preserves typed HTTP status when formatting HTML responses", () => {
    const error = Object.assign(
      new Error("Error POSTing to endpoint: <!doctype html><html>502</html>"),
      { data: { status: 502, statusText: "Bad Gateway" } },
    );

    expect(formatMcpConnectError(error)).toBe(
      "HTTP 502: That URL returned a web page instead of an MCP response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
    );
  });

  it("preserves HTTP status from MCP SDK error codes", () => {
    const error = Object.assign(
      new Error(
        "Streamable HTTP error: Error POSTing to endpoint: <!doctype html><html>502</html>",
      ),
      { code: 502 },
    );

    expect(formatMcpConnectError(error)).toBe(
      "HTTP 502: That URL returned a web page instead of an MCP response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
    );
  });

  it("keeps a useful fallback for typed errors without a message", () => {
    const error = Object.assign(new Error(), { code: 502 });

    expect(formatMcpConnectError(error)).toBe(
      "HTTP 502: Could not connect to that MCP server.",
    );
  });

  it.each(["error", "[object ErrorEvent]"])(
    "preserves typed status for legacy event errors (%s)",
    (message) => {
      const error = Object.assign(new Error(message), { code: 502 });

      expect(formatMcpConnectError(error)).toBe(
        "HTTP 502: The MCP server connection failed while opening its event stream. Check the URL and any required authorization headers.",
      );
    },
  );

  it("retains typed status when an HTML body contains the same status", () => {
    const error = Object.assign(
      new Error(
        "Error POSTing to endpoint: HTTP 502 Bad Gateway <!doctype html><html></html>",
      ),
      { code: 502 },
    );

    expect(formatMcpConnectError(error)).toBe(
      "HTTP 502: That URL returned a web page instead of an MCP response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
    );
  });

  it("explains Streamable HTTP handshake failures", () => {
    expect(
      formatMcpConnectError("Streamable HTTP error: non-200 status code"),
    ).toBe(
      "The server did not complete the Streamable HTTP MCP handshake. Check the URL and any required authorization headers.",
    );
  });

  it("prioritizes auth failures over generic Streamable HTTP failures", () => {
    expect(
      formatMcpConnectError("Streamable HTTP error: non-200 status code 401"),
    ).toBe(
      "The MCP server rejected the request. Reconnect or update the required Authorization header.",
    );
  });

  it("explains non-MCP JSON responses", () => {
    expect(
      formatMcpConnectError(
        '[{"code":"invalid_union","path":["jsonrpc"],"message":"Invalid input"},{"code":"unrecognized_keys","keys":["args","origin","url"]}]',
      ),
    ).toBe(
      "That URL returned JSON, but not an MCP JSON-RPC response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
    );
  });
});

describe("buildMergedConfig built-in MCP capabilities", () => {
  it("merges enabled user and org built-ins with scoped visibility keys", async () => {
    mockedSettings.all = {
      "u:alice@example.com:mcp-builtin-capabilities": {
        enabledIds: ["browser-chrome-devtools"],
      },
      "o:acme:mcp-builtin-capabilities": {
        enabledIds: ["browser-playwright"],
      },
    };

    const cfg = await buildMergedConfig({
      userEmail: "alice@example.com",
      orgId: "acme",
    });
    const userKey = `user_${hashEmail("alice@example.com")}_chrome-devtools`;
    expect(cfg?.servers[userKey]).toEqual({
      type: "stdio",
      command: "npx",
      args: [
        "-y",
        "chrome-devtools-mcp@0.26.0",
        "--autoConnect",
        "--no-usage-statistics",
      ],
      description:
        "Attach to a live Chrome browser through Chrome DevTools MCP.",
    });
    expect(cfg?.servers.org_acme_playwright).toMatchObject({
      type: "stdio",
      command: "npx",
      args: ["-y", "@playwright/mcp@0.0.75"],
    });
  });

  it("keeps a malformed remote server failed without hiding healthy servers or built-ins", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const userEmail = "alice@example.com";
    mockedSettings.all = {
      [`u:${userEmail}:mcp-servers-remote`]: {
        servers: [
          {
            id: "broken-server",
            name: "broken-server",
            url: "https://broken.example.test/mcp",
            headers: { Accept: "application/json" },
            headerSecretKey: "mcp_headers:broken-server",
            createdAt: 1,
          },
          {
            id: "healthy-server",
            name: "healthy-server",
            url: "https://healthy.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
      [`u:${userEmail}:mcp-builtin-capabilities`]: {
        enabledIds: ["browser-chrome-devtools"],
      },
    };
    appSecretMocks.read.mockResolvedValue({ value: "not-json" });

    const config = await buildMergedConfig({ userEmail, orgId: null });
    const userPrefix = `user_${hashEmail(userEmail)}_`;
    const brokenServer = config?.servers[`${userPrefix}broken-server`];

    expect(brokenServer).toMatchObject({
      type: "http",
      url: "https://broken.example.test/mcp",
      configurationError: expect.any(InvalidMcpHeaderConfigurationError),
    });
    expect(brokenServer).not.toHaveProperty("headers");
    expect(config?.servers[`${userPrefix}healthy-server`]).toMatchObject({
      type: "http",
      url: "https://healthy.example.test/mcp",
    });
    expect(config?.servers[`${userPrefix}chrome-devtools`]).toMatchObject({
      type: "stdio",
      command: "npx",
    });
  });

  it("keeps an undecryptable remote header secret isolated to its server", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const userEmail = "alice@example.com";
    mockedSettings.all = {
      [`u:${userEmail}:mcp-servers-remote`]: {
        servers: [
          {
            id: "broken-server",
            name: "broken-server",
            url: "https://broken.example.test/mcp",
            headerSecretKey: "mcp_headers:broken-server",
            createdAt: 1,
          },
          {
            id: "healthy-server",
            name: "healthy-server",
            url: "https://healthy.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
      [`u:${userEmail}:mcp-builtin-capabilities`]: {
        enabledIds: ["browser-chrome-devtools"],
      },
    };
    appSecretMocks.read.mockRejectedValue(
      new AppSecretDecryptionError({ scope: "user", scopeId: userEmail }),
    );

    const config = await buildMergedConfig({ userEmail, orgId: null });
    const userPrefix = `user_${hashEmail(userEmail)}_`;

    expect(config?.servers[`${userPrefix}broken-server`]).toMatchObject({
      type: "http",
      url: "https://broken.example.test/mcp",
      configurationError: expect.any(AppSecretDecryptionError),
    });
    expect(config?.servers[`${userPrefix}healthy-server`]).toMatchObject({
      type: "http",
      url: "https://healthy.example.test/mcp",
    });
    expect(config?.servers[`${userPrefix}chrome-devtools`]).toMatchObject({
      type: "stdio",
      command: "npx",
    });
  });

  it("keeps a transient remote header secret read failure isolated to its server", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const userEmail = "alice@example.com";
    mockedSettings.all = {
      [`u:${userEmail}:mcp-servers-remote`]: {
        servers: [
          {
            id: "broken-server",
            name: "broken-server",
            url: "https://broken.example.test/mcp",
            headerSecretKey: "mcp_headers:broken-server",
            createdAt: 1,
          },
          {
            id: "healthy-server",
            name: "healthy-server",
            url: "https://healthy.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
      [`u:${userEmail}:mcp-builtin-capabilities`]: {
        enabledIds: ["browser-chrome-devtools"],
      },
    };
    appSecretMocks.read.mockRejectedValue(new Error("database unavailable"));

    const config = await buildMergedConfig({ userEmail, orgId: null });
    const userPrefix = `user_${hashEmail(userEmail)}_`;

    expect(config?.servers[`${userPrefix}broken-server`]).toMatchObject({
      type: "http",
      url: "https://broken.example.test/mcp",
      configurationError: expect.any(McpHeaderSecretUnavailableError),
    });
    expect(
      (config?.servers[`${userPrefix}broken-server`] as any).configurationError
        .message,
    ).not.toContain("database unavailable");
    expect(config?.servers[`${userPrefix}healthy-server`]).toMatchObject({
      type: "http",
      url: "https://healthy.example.test/mcp",
    });
    expect(config?.servers[`${userPrefix}chrome-devtools`]).toMatchObject({
      type: "stdio",
      command: "npx",
    });
  });

  it("keeps a missing referenced header secret visibly failed", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const userEmail = "alice@example.com";
    mockedSettings.all = {
      [`u:${userEmail}:mcp-servers-remote`]: {
        servers: [
          {
            id: "broken-server",
            name: "broken-server",
            url: "https://broken.example.test/mcp",
            headerSecretKey: "mcp_headers:missing",
            createdAt: 1,
          },
          {
            id: "healthy-server",
            name: "healthy-server",
            url: "https://healthy.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
    };
    appSecretMocks.read.mockResolvedValue(null);

    const config = await buildMergedConfig({ userEmail, orgId: null });
    const userPrefix = `user_${hashEmail(userEmail)}_`;

    expect(config?.servers[`${userPrefix}broken-server`]).toMatchObject({
      type: "http",
      url: "https://broken.example.test/mcp",
      configurationError: expect.objectContaining({
        name: "InvalidMcpHeaderConfigurationError",
        code: "invalid_mcp_header_configuration",
        reason: "missing-secret",
      }),
    });
    expect(config?.servers[`${userPrefix}healthy-server`]).toMatchObject({
      type: "http",
      url: "https://healthy.example.test/mcp",
    });
  });

  it("keeps browser built-ins exclusive while merging settings", async () => {
    mockedSettings.all = {
      "u:alice@example.com:mcp-builtin-capabilities": {
        enabledIds: ["browser-chrome-devtools", "browser-playwright"],
      },
    };

    const cfg = await buildMergedConfig({
      userEmail: "alice@example.com",
      orgId: null,
    });
    const chromeKey = `user_${hashEmail("alice@example.com")}_chrome-devtools`;
    const playwrightKey = `user_${hashEmail("alice@example.com")}_playwright`;
    expect(cfg?.servers[chromeKey]).toBeUndefined();
    expect(cfg?.servers[playwrightKey]).toMatchObject({
      args: ["-y", "@playwright/mcp@0.0.75"],
    });
  });

  it("skips enabled local built-ins in production runtimes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockedSettings.all = {
      "u:alice@example.com:mcp-builtin-capabilities": {
        enabledIds: ["browser-chrome-devtools"],
      },
    };

    await expect(
      buildMergedConfig({ userEmail: "alice@example.com", orgId: "acme" }),
    ).resolves.toBeNull();
    expect(mockedSettings.readKeys).toEqual([
      "u:alice@example.com:mcp-servers-remote",
      "o:acme:mcp-servers-remote",
    ]);
  });

  it("reports an unreadable settings table instead of an empty config", async () => {
    mockedSettings.readError = new Error("connect ECONNREFUSED");

    await expect(
      buildMergedConfig({ userEmail: "alice@example.com", orgId: null }),
    ).rejects.toThrow(McpConfigUnreadableError);
  });

  it("reads only the caller and active organization settings", async () => {
    mockedSettings.all = {
      "u:alice@example.com:mcp-servers-remote": {
        servers: [
          {
            id: "alice-server",
            name: "alice-server",
            url: "https://alice.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
      "u:bob@example.com:mcp-servers-remote": {
        servers: [
          {
            id: "bob-server",
            name: "bob-server",
            url: "https://bob.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
      "o:acme:mcp-servers-remote": {
        servers: [
          {
            id: "org-server",
            name: "org-server",
            url: "https://org.example.test/mcp",
            createdAt: 1,
          },
        ],
      },
    };

    const cfg = await buildMergedConfig({
      userEmail: "alice@example.com",
      orgId: "acme",
    });
    expect(Object.keys(cfg?.servers ?? {})).toEqual([
      `user_${hashEmail("alice@example.com")}_alice-server`,
      "org_acme_org-server",
    ]);
    expect(mockedSettings.readKeys).toEqual([
      "u:alice@example.com:mcp-servers-remote",
      "o:acme:mcp-servers-remote",
      "u:alice@example.com:mcp-builtin-capabilities",
      "o:acme:mcp-builtin-capabilities",
    ]);
    expect(mockedSettings.readKeys).not.toContain(
      "u:bob@example.com:mcp-servers-remote",
    );
  });

  it("does not create settings reads for anonymous identities", async () => {
    await expect(
      buildMergedConfig({
        userEmail: "anon-session@agent-native.com",
        orgId: "acme",
      }),
    ).rejects.toThrow("Authenticated MCP principal required");
    expect(mockedSettings.readKeys).toEqual([]);
  });
});

describe("MCP server routes", () => {
  it("invalidates same-scope managers when built-in MCP settings change", async () => {
    vi.stubEnv("NODE_ENV", "development");
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "owner",
    });
    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    const invalidateScope = vi.fn(async () => {});
    mountMcpServersRoutes(nitroApp, manager as any, { invalidateScope });

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/builtin",
      "POST",
      { scope: "org", enabledIds: [] },
    );

    expect(response.status).toBe(200);
    expect(invalidateScope).toHaveBeenCalledWith("org", "acme", manager);
  });

  it("rejects anonymous mutations before waiting for manager readiness", async () => {
    getSessionMock.mockResolvedValue(null);
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nitroApp = createNitroApp();
    const manager = {
      getStatus: vi.fn(() => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      })),
      reconfigure: vi.fn(),
    };
    const waitUntilReady = vi.fn(() => ready);
    mountMcpServersRoutes(nitroApp, manager as any, {
      waitUntilReady,
    });

    const pending = dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers",
      "POST",
      { scope: "user", name: "private", url: "https://mcp.example.test/mcp" },
    );
    await expect(pending).resolves.toMatchObject({ status: 401 });
    release();
    expect(getSessionMock).toHaveBeenCalledOnce();
    expect(getOrgContextMock).not.toHaveBeenCalled();
    expect(waitUntilReady).not.toHaveBeenCalled();
  });

  it("rejects anonymous removals before waiting for manager readiness", async () => {
    getSessionMock.mockResolvedValue(null);
    const waitUntilReady = vi.fn(async () => {});
    const nitroApp = createNitroApp();
    const manager = {
      getStatus: vi.fn(() => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      })),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any, { waitUntilReady });

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/private?scope=user",
      "DELETE",
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getOrgContextMock).not.toHaveBeenCalled();
    expect(waitUntilReady).not.toHaveBeenCalled();
    expect(manager.reconfigure).not.toHaveBeenCalled();
  });

  it("reconnects a scoped existing server by reconfiguring the manager", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "member",
    });

    const server = {
      id: "demo",
      name: "demo",
      url: "https://mcp.example.test/mcp",
      createdAt: 1,
      description: "Demo server",
    };
    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [server],
    };

    const mergedId = "org_acme_demo";
    let status = {
      connectedServers: [],
      configuredServers: [mergedId],
      errors: {
        [mergedId]: "Streamable HTTP error: non-200 status code 401",
      },
      tools: [] as Array<{ source: string; name: string; description: string }>,
    };
    const manager = {
      getStatus: () => status,
      reconfigure: vi.fn(
        async (nextConfig: { servers?: Record<string, unknown> }) => {
          expect(nextConfig?.servers).toMatchObject({
            [mergedId]: {
              type: "http",
              url: "https://mcp.example.test/mcp",
              description: "Demo server",
            },
          });
          status = {
            connectedServers: [mergedId],
            configuredServers: [mergedId],
            errors: {},
            tools: [
              {
                source: mergedId,
                name: `mcp__${mergedId}__ping`,
                description: "Ping",
              },
            ],
          };
          return reconfigured({ reconnected: [mergedId] });
        },
      ),
      refreshTools: vi.fn(),
    };
    const nitroApp = createNitroApp();
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/reconnect?scope=org",
      "POST",
    );

    expect(response.status).toBe(200);
    expect(manager.reconfigure).toHaveBeenCalledOnce();
    expect(manager.refreshTools).not.toHaveBeenCalled();
    expect(response.body).toEqual({
      ok: true,
      server: {
        id: "demo",
        scope: "org",
        name: "demo",
        url: "https://mcp.example.test/mcp",
        headers: undefined,
        authMode: "none",
        description: "Demo server",
        firstParty: false,
        createdAt: 1,
        mergedId,
        status: {
          state: "connected",
          toolCount: 1,
        },
      },
    });
  });

  describe("org server URLs", () => {
    const orgSecret = "ExampleFakeSegment1234";
    const orgUrl = `https://mcp.example.test/s/${orgSecret}/mcp?api_key=example-fake-key`;
    const maskedOrgUrl = "https://mcp.example.test/s/[hidden]/mcp?[hidden]";

    function arrange(role: string) {
      getSessionMock.mockResolvedValue({ email: "alice@example.com" });
      getOrgContextMock.mockResolvedValue({
        email: "alice@example.com",
        orgId: "acme",
        role,
      });
      mockedSettings.all["o:acme:mcp-servers-remote"] = {
        servers: [{ id: "demo", name: "demo", url: orgUrl, createdAt: 1 }],
      };
      mockedSettings.all["u:alice@example.com:mcp-servers-remote"] = {
        servers: [
          {
            id: "mine",
            name: "mine",
            url: "https://mcp.example.test/hooks/Qw8rT5yU1iO3pA7sD2fG6h",
            createdAt: 2,
          },
        ],
      };
      const manager = {
        getStatus: () => ({
          connectedServers: [],
          configuredServers: [],
          errors: {},
          tools: [],
        }),
        reconfigure: vi.fn(async () => reconfigured({})),
        refreshTools: vi.fn(),
      };
      const nitroApp = createNitroApp();
      mountMcpServersRoutes(nitroApp, manager as any);
      return nitroApp;
    }

    it.each(["member", null])(
      "hides the key in an org URL from a %s on list and reconnect",
      async (role) => {
        const nitroApp = arrange(role as string);

        const list = await dispatchMountedRoute(
          nitroApp,
          "/_agent-native/mcp/servers",
          "GET",
        );
        const reconnect = await dispatchMountedRoute(
          nitroApp,
          "/_agent-native/mcp/servers/demo/reconnect?scope=org",
          "POST",
        );

        expect((list.body as any).org[0].url).toBe(maskedOrgUrl);
        expect((reconnect.body as any).server.url).toBe(maskedOrgUrl);
        expect(JSON.stringify([list.body, reconnect.body])).not.toContain(
          orgSecret,
        );
        expect(JSON.stringify([list.body, reconnect.body])).not.toContain(
          "example-fake-key",
        );
      },
    );

    it.each(["admin", "owner"])(
      "shows an org URL whole to an %s",
      async (role) => {
        const nitroApp = arrange(role);

        const list = await dispatchMountedRoute(
          nitroApp,
          "/_agent-native/mcp/servers",
          "GET",
        );
        const reconnect = await dispatchMountedRoute(
          nitroApp,
          "/_agent-native/mcp/servers/demo/reconnect?scope=org",
          "POST",
        );

        expect((list.body as any).org[0].url).toBe(orgUrl);
        expect((reconnect.body as any).server.url).toBe(orgUrl);
      },
    );

    it("shows a member the URL of their own user-scope server", async () => {
      const nitroApp = arrange("member");

      const list = await dispatchMountedRoute(
        nitroApp,
        "/_agent-native/mcp/servers",
        "GET",
      );
      const reconnect = await dispatchMountedRoute(
        nitroApp,
        "/_agent-native/mcp/servers/mine/reconnect?scope=user",
        "POST",
      );

      const mine = "https://mcp.example.test/hooks/Qw8rT5yU1iO3pA7sD2fG6h";
      expect((list.body as any).user[0].url).toBe(mine);
      expect((reconnect.body as any).server.url).toBe(mine);
    });
  });

  it("returns the formatted connection cause when reconnect still fails", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "member",
    });

    const server = {
      id: "demo",
      name: "demo",
      url: "https://mcp.example.test/mcp",
      createdAt: 1,
      description: "Demo server",
    };
    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [server],
    };

    const mergedId = "org_acme_demo";
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [mergedId],
        errors: {
          [mergedId]: "Streamable HTTP error: non-200 status code 401",
        },
        tools: [],
      }),
      reconfigure: vi.fn(async () => reconfigured({ reconnected: [mergedId] })),
    };
    const nitroApp = createNitroApp();
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/reconnect?scope=org",
      "POST",
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ok: true,
      server: {
        id: "demo",
        scope: "org",
        name: "demo",
        url: "https://mcp.example.test/mcp",
        headers: undefined,
        authMode: "none",
        description: "Demo server",
        firstParty: false,
        createdAt: 1,
        mergedId,
        status: {
          state: "error",
          error:
            "The MCP server rejected the request. Reconnect or update the required Authorization header.",
        },
      },
    });
  });

  describe("reconnecting a connected server that held back tools", () => {
    const mergedId = "org_acme_demo";
    const error =
      'Tool "broken" is unavailable: its input schema references "#/$defs/Missing", which does not resolve at /properties/item.';
    const tool = (name: string) => ({
      source: mergedId,
      name: `mcp__${mergedId}__${name}`,
      description: "",
    });

    type Status = {
      connectedServers: string[];
      configuredServers: string[];
      errors: Record<string, string>;
      tools: ReturnType<typeof tool>[];
    };

    /** Reconnects `demo`, whose tools `relist` lists again. */
    async function reconnect(relist: (status: Status) => void) {
      getSessionMock.mockResolvedValue({ email: "alice@example.com" });
      getOrgContextMock.mockResolvedValue({
        email: "alice@example.com",
        orgId: "acme",
        role: "member",
      });
      mockedSettings.all["o:acme:mcp-servers-remote"] = {
        servers: [
          {
            id: "demo",
            name: "demo",
            url: "https://mcp.example.test/mcp",
            createdAt: 1,
          },
        ],
      };
      const status: Status = {
        connectedServers: [mergedId],
        configuredServers: [mergedId],
        errors: { [mergedId]: error },
        tools: [tool("ping")],
      };
      const manager = {
        getStatus: () => status,
        reconfigure: vi.fn(async () => reconfigured({ unchanged: [mergedId] })),
        refreshTools: vi.fn(async () => relist(status)),
      };
      const nitroApp = createNitroApp();
      mountMcpServersRoutes(nitroApp, manager as any);
      const response = await dispatchMountedRoute(
        nitroApp,
        "/_agent-native/mcp/servers/demo/reconnect?scope=org",
        "POST",
      );
      expect(manager.refreshTools).toHaveBeenCalledWith(mergedId);
      return response;
    }

    it("reports the tools it still holds back", async () => {
      const response = await reconnect(() => {});

      expect(response.status).toBe(200);
      expect(response.body.server.status).toEqual({
        state: "connected",
        toolCount: 1,
        error,
      });
    });

    it("offers a repaired tool again", async () => {
      const response = await reconnect((status) => {
        status.errors = {};
        status.tools = [tool("ping"), tool("broken")];
      });

      expect(response.status).toBe(200);
      expect(response.body.server.status).toEqual({
        state: "connected",
        toolCount: 2,
      });
    });

    it("reports a tool list that could not be fetched over a connection that stays up", async () => {
      const response = await reconnect(() => {
        throw new Error(
          `MCP server ${mergedId} tools/list timed out after 5000ms`,
        );
      });

      expect(response.status).toBe(502);
      expect(response.body).toEqual({
        ok: false,
        error:
          "Could not reach that MCP server. Check the URL and make sure it is publicly reachable from this app.",
      });
    });

    it("answers a list refused for its authorization with the status a refused connect leaves", async () => {
      const response = await reconnect((status) => {
        // What the manager reports once the SDK drops the refused connection.
        status.connectedServers = [];
        status.errors = {
          [mergedId]:
            'HTTP 401: Error POSTing to endpoint: {"error":"invalid_token"}',
        };
        throw Object.assign(new Error("Error POSTing to endpoint"), {
          status: 401,
        });
      });

      expect(response.status).toBe(200);
      expect(response.body.ok).toBe(true);
      expect(response.body.server.status).toEqual({
        state: "error",
        error:
          "The MCP server rejected the request. Reconnect or update the required Authorization header.",
      });
    });
  });

  it("requires an active org to reconnect an org-scoped server", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [
        {
          id: "demo",
          name: "demo",
          url: "https://mcp.example.test/mcp",
          createdAt: 1,
        },
      ],
    };

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/reconnect?scope=org",
      "POST",
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: "Authentication required",
    });
    expect(manager.reconfigure).not.toHaveBeenCalled();
  });

  it("requires authentication before dry-running arbitrary MCP URLs", async () => {
    getSessionMock.mockResolvedValueOnce(null);
    getOrgContextMock.mockRejectedValueOnce(new Error("no org"));

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/test",
      "POST",
      { url: "https://mcp.example.test/mcp" },
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(manager.reconfigure).not.toHaveBeenCalled();
  });

  it("returns the typed invalid-header error from an existing-server test", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "member",
    });
    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [
        {
          id: "demo",
          name: "demo",
          url: "https://mcp.example.test/mcp",
          headerSecretKey: "mcp_headers:demo",
          createdAt: 1,
        },
      ],
    };
    appSecretMocks.read.mockResolvedValue({ value: "not-json" });

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/test?scope=org",
      "POST",
    );

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      ok: false,
      error:
        "Saved MCP server headers are invalid. Re-save the server's headers before reconnecting.",
      errorCode: "invalid_mcp_header_configuration",
    });
  });

  it("returns an actionable failure when an existing server references a missing header secret", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "member",
    });
    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [
        {
          id: "demo",
          name: "demo",
          url: "https://mcp.example.test/mcp",
          headerSecretKey: "mcp_headers:missing",
          createdAt: 1,
        },
      ],
    };
    appSecretMocks.read.mockResolvedValue(null);

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/test?scope=org",
      "POST",
    );

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      ok: false,
      error:
        "Saved MCP server headers are invalid. Re-save the server's headers before reconnecting.",
      errorCode: "invalid_mcp_header_configuration",
    });
  });

  it("returns a retryable typed error when an existing-server secret is unreadable", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "acme",
      role: "member",
    });
    mockedSettings.all["o:acme:mcp-servers-remote"] = {
      servers: [
        {
          id: "demo",
          name: "demo",
          url: "https://mcp.example.test/mcp",
          headerSecretKey: "mcp_headers:demo",
          createdAt: 1,
        },
      ],
    };
    appSecretMocks.read.mockRejectedValue(
      new AppSecretDecryptionError({ scope: "workspace", scopeId: "acme" }),
    );

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/servers/demo/test?scope=org",
      "POST",
    );

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      ok: false,
      error:
        "A saved MCP server credential could not be read. Retry or replace it before testing.",
      errorCode: "app_secret_unreadable",
    });
  });

  it("does not list local built-ins in production runtimes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockedSettings.all = {
      "u:alice@example.com:mcp-builtin-capabilities": {
        enabledIds: ["browser-chrome-devtools"],
      },
    };
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/builtin",
      "GET",
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      capabilities: [],
      user: { enabledIds: [] },
    });
  });

  it("mediates MCP App tool calls through the same server only", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      hasServer: (serverId: string) => serverId === "apps",
      getToolsForServer: (serverId: string) =>
        serverId === "apps"
          ? [
              {
                source: "apps",
                name: "mcp__apps__render",
                originalName: "render",
                description: "Render",
                inputSchema: { type: "object" },
                raw: { name: "render" },
              },
            ]
          : [],
      callTool: vi.fn(async () => ({
        content: [{ type: "text", text: "ok" }],
      })),
      readResource: vi.fn(),
      getStatus: () => ({
        connectedServers: ["apps"],
        configuredServers: ["apps"],
        errors: {},
        tools: [{ source: "apps", name: "mcp__apps__render" }],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const ok = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/call-tool",
      "POST",
      { serverId: "apps", toolName: "render", arguments: { id: "1" } },
    );

    expect(ok.status).toBe(200);
    expect(manager.callTool).toHaveBeenCalledWith(
      "mcp__apps__render",
      { id: "1" },
      {
        context: {
          caller: "frontend",
          userEmail: "alice@example.com",
          orgId: null,
        },
      },
    );
    expect(ok.body).toEqual({ content: [{ type: "text", text: "ok" }] });

    const blocked = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/call-tool",
      "POST",
      { serverId: "apps", toolName: "mcp__other__render", arguments: {} },
    );
    expect(blocked.status).toBe(400);
    expect(blocked.body).toEqual({
      error: "serverId and same-server toolName are required",
    });
  });

  it("preserves authorization denials from MCP App tool calls", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({ orgId: "acme" });

    const denied = new Error("Not authorized") as Error & {
      statusCode: number;
    };
    denied.name = "ForbiddenError";
    denied.statusCode = 403;
    const nitroApp = createNitroApp();
    const manager = {
      hasServer: () => true,
      getToolsForServer: () => [
        {
          source: "apps",
          name: "mcp__apps__render",
          originalName: "render",
          description: "Render",
          inputSchema: { type: "object" },
          raw: { name: "render" },
        },
      ],
      callTool: vi.fn(async () => {
        throw denied;
      }),
      readResource: vi.fn(),
      getStatus: () => ({
        connectedServers: ["apps"],
        configuredServers: ["apps"],
        errors: {},
        tools: [{ source: "apps", name: "mcp__apps__render" }],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/call-tool",
      "POST",
      { serverId: "apps", toolName: "render", arguments: {} },
    );

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Not authorized" });
  });

  it("requires authentication for MCP App routes outside production too", async () => {
    getSessionMock.mockResolvedValue(null);
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      hasServer: () => true,
      getToolsForServer: () => [],
      getStatus: () => ({
        connectedServers: [],
        configuredServers: [],
        errors: {},
        tools: [],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/list-tools",
      "POST",
      { serverId: "apps" },
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  it("blocks MCP App calls to model-only tools", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      hasServer: (serverId: string) => serverId === "apps",
      getToolsForServer: (serverId: string) =>
        serverId === "apps"
          ? [
              {
                source: "apps",
                name: "mcp__apps__hidden",
                originalName: "hidden",
                description: "Hidden",
                inputSchema: { type: "object" },
                raw: {
                  name: "hidden",
                  _meta: { ui: { visibility: ["model"] } },
                },
              },
            ]
          : [],
      callTool: vi.fn(),
      readResource: vi.fn(),
      getStatus: () => ({
        connectedServers: ["apps"],
        configuredServers: ["apps"],
        errors: {},
        tools: [{ source: "apps", name: "mcp__apps__hidden" }],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/call-tool",
      "POST",
      { serverId: "apps", toolName: "hidden", arguments: {} },
    );

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: "MCP tool is not available in this request scope",
    });
    expect(manager.callTool).not.toHaveBeenCalled();
  });

  it("allows MCP Apps to read only ui:// resources from visible servers", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      hasServer: () => true,
      getToolsForServer: () => [
        {
          source: "apps",
          name: "mcp__apps__render",
          originalName: "render",
          description: "Render",
          inputSchema: { type: "object" },
          raw: { name: "render" },
        },
      ],
      callTool: vi.fn(),
      readResource: vi.fn(async () => ({
        contents: [
          {
            uri: "ui://apps/render",
            mimeType: "text/html;profile=mcp-app",
            text: "<button>Run</button>",
          },
        ],
      })),
      getStatus: () => ({
        connectedServers: ["apps"],
        configuredServers: ["apps"],
        errors: {},
        tools: [{ source: "apps", name: "mcp__apps__render" }],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const ok = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/read-resource",
      "POST",
      { serverId: "apps", uri: "ui://apps/render" },
    );
    expect(ok.status).toBe(200);
    expect(manager.readResource).toHaveBeenCalledWith(
      "apps",
      "ui://apps/render",
    );

    const blocked = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/read-resource",
      "POST",
      { serverId: "apps", uri: "https://example.com/render.html" },
    );
    expect(blocked.status).toBe(400);
    expect(blocked.body).toEqual({
      error: "serverId and ui:// uri are required",
    });
  });

  it("blocks MCP App resource reads when the server has no app-visible tools", async () => {
    getSessionMock.mockResolvedValue({ email: "alice@example.com" });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
      role: null,
    });

    const nitroApp = createNitroApp();
    const manager = {
      hasServer: () => true,
      getToolsForServer: () => [
        {
          source: "apps",
          name: "mcp__apps__hidden",
          originalName: "hidden",
          description: "Hidden",
          inputSchema: { type: "object" },
          raw: {
            name: "hidden",
            _meta: { ui: { visibility: ["model"] } },
          },
        },
      ],
      callTool: vi.fn(),
      readResource: vi.fn(),
      getStatus: () => ({
        connectedServers: ["apps"],
        configuredServers: ["apps"],
        errors: {},
        tools: [{ source: "apps", name: "mcp__apps__hidden" }],
      }),
      reconfigure: vi.fn(),
    };
    mountMcpServersRoutes(nitroApp, manager as any);

    const response = await dispatchMountedRoute(
      nitroApp,
      "/_agent-native/mcp/apps/read-resource",
      "POST",
      { serverId: "apps", uri: "ui://apps/render" },
    );

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: "MCP server is not available in this request scope",
    });
    expect(manager.readResource).not.toHaveBeenCalled();
  });
});

/** A `reconfigure` summary with every list not given empty. */
function reconfigured(lists: {
  added?: string[];
  removed?: string[];
  unchanged?: string[];
  reconnected?: string[];
}) {
  return {
    added: [],
    removed: [],
    unchanged: [],
    reconnected: [],
    ...lists,
  };
}

function createNitroApp() {
  return {
    h3: {
      handlers: [] as Array<{ base: string; handler: (event: any) => unknown }>,
      use(base: string, handler: (event: any) => unknown) {
        this.handlers.push({ base, handler });
      },
    },
  };
}

describe("MCP verified principal error control", () => {
  describe.each(["session", "org"] as const)("%s boundary", (boundary) => {
    it.each(["transient", "permanent", "forbidden"] as const)(
      "propagates %s failures before manager selection",
      async (kind) => {
        const cause = Object.assign(
          new Error("fake private MCP identity failure"),
          { code: "57014" },
        );
        const failure =
          kind === "transient"
            ? new SessionResolutionUnavailableError({ cause })
            : kind === "permanent"
              ? new SessionResolutionLookupError(cause)
              : new ForbiddenError();
        getSessionMock.mockResolvedValue({ email: "member@example.test" });
        getOrgContextMock.mockResolvedValue({
          email: "member@example.test",
          orgId: "org-acme",
          role: "member",
        });
        (boundary === "session"
          ? getSessionMock
          : getOrgContextMock
        ).mockRejectedValue(failure);
        const resolveManager = vi.fn(async () => {
          throw new Error("Unexpected manager selection");
        });
        const app = createNitroApp();
        mountMcpServersRoutes(app, null, { resolveManager });
        await expect(
          dispatchMountedRoute(app, "/_agent-native/mcp/servers", "GET"),
        ).rejects.toBe(failure);
        expect(resolveManager).not.toHaveBeenCalled();
        expect(mockedSettings.readKeys).toEqual([]);
      },
    );
  });
});

async function dispatchMountedRoute(
  nitroApp: ReturnType<typeof createNitroApp>,
  pathname: string,
  method: string,
  body?: unknown,
) {
  const mounted = nitroApp.h3.handlers.find((entry) =>
    pathname.startsWith(entry.base),
  );
  if (!mounted) throw new Error(`No mounted handler for ${pathname}`);
  const relativePath = pathname.slice(mounted.base.length) || "/";
  const url = `https://app.test${relativePath}`;
  const requestBody = body === undefined ? undefined : JSON.stringify(body);
  const headers = {
    host: "app.test",
    "content-type": "application/json",
  };
  const event = {
    method,
    url: new URL(url),
    path: relativePath,
    context: {},
    req: new Request(url, {
      method,
      body: requestBody,
      headers,
    }),
    res: {
      status: 200,
      headers: new Headers(),
    },
    node: {
      req: {
        method,
        url: relativePath,
        headers,
      },
      res: {
        statusCode: 200,
        setHeader() {},
        end() {},
      },
    },
  };
  const responseBody = await mounted.handler(event);
  return {
    body: responseBody,
    status: event.res.status || event.node.res.statusCode,
    headers: event.res.headers,
  };
}

describe("MCP server routes under the AUTH_DISABLED identity", () => {
  function arrangeDevIdentity() {
    getSessionMock.mockResolvedValue({ email: "dev@local.test" });
    getOrgContextMock.mockResolvedValue({
      email: "dev@local.test",
      orgId: null,
      role: null,
    });
    const manager = {
      reconfigure: vi.fn(async () => reconfigured({})),
      refreshTools: vi.fn(),
      hasServer: vi.fn(() => false),
      getStatus: vi.fn(() => ({ state: "connected", toolCount: 0 })),
      getToolsForServer: vi.fn(() => []),
      callTool: vi.fn(),
      readResource: vi.fn(),
    };
    const app = createNitroApp();
    mountMcpServersRoutes(app, manager as never);
    return { app, manager };
  }

  it.each([
    [
      "/_agent-native/mcp/servers",
      "POST",
      { scope: "user", name: "x", url: "https://mcp.example.test/mcp" },
    ],
    [
      "/_agent-native/mcp/servers/test",
      "POST",
      { url: "https://attacker.example.test/mcp" },
    ],
    ["/_agent-native/mcp/servers/demo/test?scope=user", "POST", undefined],
    ["/_agent-native/mcp/servers/demo/reconnect?scope=user", "POST", undefined],
    ["/_agent-native/mcp/servers/demo?scope=user", "DELETE", undefined],
    ["/_agent-native/mcp/builtin", "POST", { id: "browser", enabled: true }],
    [
      "/_agent-native/mcp/apps/call-tool",
      "POST",
      { serverId: "demo", name: "ping" },
    ],
    [
      "/_agent-native/mcp/apps/read-resource",
      "POST",
      { serverId: "demo", uri: "ui://demo/widget" },
    ],
  ] as const)("refuses %s %s off loopback", async (path, method, body) => {
    const { app, manager } = arrangeDevIdentity();
    const response = await dispatchMountedRoute(app, path, method, body);
    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      errorCode: "privileged_operation_refused",
    });
    expect(manager.reconfigure).not.toHaveBeenCalled();
    expect(manager.callTool).not.toHaveBeenCalled();
    expect(manager.readResource).not.toHaveBeenCalled();
  });

  it.each(["call-tool", "list-tools", "read-resource"])(
    "refuses apps/%s before resolving the caller's MCP manager",
    async (route) => {
      arrangeDevIdentity();
      const resolveManager = vi.fn(async () => {
        throw new Error("Unexpected manager selection");
      });
      const app = createNitroApp();
      mountMcpServersRoutes(app, null, { resolveManager });
      const response = await dispatchMountedRoute(
        app,
        `/_agent-native/mcp/apps/${route}`,
        "POST",
        { serverId: "demo", name: "ping", uri: "ui://demo/widget" },
      );
      expect(response.status).toBe(403);
      expect(resolveManager).not.toHaveBeenCalled();
    },
  );

  it.each(["/_agent-native/mcp/servers", "/_agent-native/mcp/builtin"])(
    "lists %s without resolving the caller's MCP manager",
    async (path) => {
      arrangeDevIdentity();
      const resolveManager = vi.fn(async () => {
        throw new Error("Unexpected manager selection");
      });
      const app = createNitroApp();
      mountMcpServersRoutes(app, null, { resolveManager });
      const response = await dispatchMountedRoute(app, path, "GET");
      expect(response.status).toBe(200);
      expect(resolveManager).not.toHaveBeenCalled();
    },
  );

  it("still lists servers", async () => {
    const { app } = arrangeDevIdentity();
    const response = await dispatchMountedRoute(
      app,
      "/_agent-native/mcp/servers",
      "GET",
    );
    expect(response.status).not.toBe(403);
  });
});
