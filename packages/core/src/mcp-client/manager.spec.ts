import * as jose from "jose";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  MCP_APP_EXTENSION_ID,
  MCP_APP_MIME_TYPE,
  type ActionRunContext,
} from "../action.js";
import { runWithRequestContext } from "../server/request-context.js";
import { mcpToolsToActionEntries } from "./index.js";
import {
  McpClientManager,
  mcpToolCallWasNotSent,
  fetchMcpOriginBound,
  parseMcpToolName,
  MCP_TOOL_PREFIX,
} from "./manager.js";
import { InvalidMcpHeaderConfigurationError } from "./remote-store.js";
import { allowDesktopChildComputerMcpLoopback } from "./remote-url.js";

type FakeTool = {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
};

const serverFixtures: Record<
  string,
  {
    tools: FakeTool[];
    callImpl: (name: string, args: any) => any;
    readResourceImpl?: (uri: string) => any;
  }
> = {};
const fakeClients: FakeClient[] = [];
const httpCallHeaders: Array<Record<string, string>> = [];
const originalFetch = globalThis.fetch;
const originalOrgDirectoryUrl = process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
const originalConnectTimeout =
  process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS;
const FIRST_A2A_SIGNING_TIMEOUT_MS = 15_000;
const orgContextMocks = vi.hoisted(() => ({
  getOrgDomain: vi.fn(),
  getOrgA2ASecret: vi.fn(),
  getOrgWorkspaceUrl: vi.fn(),
}));

vi.mock("../org/context.js", () => orgContextMocks);

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]),
}));

const workspaceConnectionBearer = vi.hoisted(() => vi.fn());
vi.mock("./workspace-connection-servers.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("./workspace-connection-servers.js")
  >()),
  resolveWorkspaceConnectionMcpBearer: workspaceConnectionBearer,
}));

function decodeJwtPayload(token: string): Record<string, unknown> {
  const [, payload] = token.split(".");
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}

function headersFromUnknown(value: unknown): Record<string, string> {
  if (!value) return {};
  if (typeof Headers !== "undefined" && value instanceof Headers) {
    return Object.fromEntries(value.entries());
  }
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter((entry) => Array.isArray(entry) && entry.length >= 2)
        .map(([key, headerValue]) => [String(key), String(headerValue)]),
    );
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(
        ([key, headerValue]) => [key, String(headerValue)],
      ),
    );
  }
  return {};
}

class FakeClient {
  onerror?: (error: unknown) => void;
  negotiatedProtocolVersion?: string;
  private transport: FakeTransport | null = null;
  constructor(
    public info: any,
    public capabilities: any,
  ) {
    fakeClients.push(this);
  }
  async connect(transport: FakeTransport) {
    this.transport = transport;
    if (transport instanceof FakeHttp) {
      transport.sessionId = `session-${fakeClients.indexOf(this)}`;
    }
  }
  getTransport() {
    return this.transport;
  }
  getNegotiatedProtocolVersion() {
    return this.negotiatedProtocolVersion;
  }
  async listTools() {
    const spec = serverFixtures[this.transport!.key];
    return { tools: spec?.tools ?? [] };
  }
  async callTool({ name, arguments: args }: { name: string; arguments: any }) {
    const spec = serverFixtures[this.transport!.key];
    if (!spec) throw new Error(`No fixture for ${this.transport!.key}`);
    if (this.transport instanceof FakeHttp) {
      await this.transport.recordRequestHeaders();
    }
    return spec.callImpl(name, args);
  }
  async readResource({ uri }: { uri: string }) {
    const spec = serverFixtures[this.transport!.key];
    if (!spec?.readResourceImpl) throw new Error("resources/read unsupported");
    if (this.transport instanceof FakeHttp) {
      await this.transport.recordRequestHeaders();
    }
    return spec.readResourceImpl(uri);
  }
  async close() {
    this.transport?.close();
  }
}

type FakeTransport = FakeStdio | FakeHttp;

class FakeStdio {
  key: string;
  constructor(opts: { command: string; args?: string[] }) {
    this.key = `${opts.command} ${(opts.args ?? []).join(" ")}`.trim();
  }
  closed = false;
  close() {
    this.closed = true;
  }
}

class FakeHttp {
  key: string;
  sessionId?: string;
  onerror?: (error: unknown) => void;
  requestInit?: Record<string, unknown>;
  fetchImpl?: (input: unknown, init?: unknown) => Promise<unknown>;
  constructor(
    private url: URL,
    opts?: {
      requestInit?: Record<string, unknown>;
      fetch?: (input: unknown, init?: unknown) => Promise<unknown>;
    },
  ) {
    this.key = `http ${url.toString()}`;
    this.requestInit = opts?.requestInit;
    this.fetchImpl = opts?.fetch;
  }
  async recordRequestHeaders() {
    if (this.fetchImpl) {
      await this.fetchImpl(this.url, {
        headers: this.requestInit?.headers,
      });
      return;
    }
    httpCallHeaders.push(headersFromUnknown(this.requestInit?.headers));
  }
  closed = false;
  close() {
    this.closed = true;
  }
}

vi.doMock("@modelcontextprotocol/client", () => ({
  Client: FakeClient,
  StreamableHTTPClientTransport: FakeHttp,
}));

vi.doMock("@modelcontextprotocol/client/stdio", () => ({
  StdioClientTransport: FakeStdio,
}));

const constBesideRef = {
  type: "object",
  definitions: {
    ObjectInput: {
      type: "object",
      properties: { x: { type: "string" } },
      required: ["x"],
    },
  },
  allOf: [{ $ref: "#/definitions/ObjectInput", const: "ignored" }],
};

describe("parseMcpToolName", () => {
  it("splits on the double underscore after the prefix", () => {
    expect(parseMcpToolName("mcp__chrome__navigate")).toEqual({
      serverId: "chrome",
      toolName: "navigate",
    });
  });

  it("returns null for non-MCP names", () => {
    expect(parseMcpToolName("edit-document")).toBeNull();
  });

  it("returns null when the server segment is missing", () => {
    expect(parseMcpToolName(`${MCP_TOOL_PREFIX}navigate`)).toBeNull();
  });
});

describe("McpClientManager", () => {
  beforeEach(() => {
    for (const k of Object.keys(serverFixtures)) delete serverFixtures[k];
    fakeClients.length = 0;
    httpCallHeaders.length = 0;
    orgContextMocks.getOrgDomain.mockReset().mockResolvedValue(null);
    orgContextMocks.getOrgA2ASecret.mockReset().mockResolvedValue(null);
    orgContextMocks.getOrgWorkspaceUrl.mockReset().mockResolvedValue(null);
    delete process.env.A2A_SECRET;
    delete process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS;
    // A public IP literal reaches the mocked fetch without a real DNS lookup.
    process.env.AGENT_NATIVE_ORG_DIRECTORY_URL = "https://93.184.216.34";
    globalThis.fetch = vi.fn(async (_input, init) => {
      if (String(_input).includes("/_agent-native/org/apps")) {
        return new Response(
          JSON.stringify({
            apps: [
              {
                id: "assets",
                name: "Assets",
                url: "https://assets.example.com",
                a2aUrl: "https://assets.example.com",
              },
            ],
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      const recordedHeaders = headersFromUnknown(
        (init as { headers?: unknown })?.headers,
      );
      if (recordedHeaders.authorization) {
        recordedHeaders.Authorization = recordedHeaders.authorization;
      }
      httpCallHeaders.push(recordedHeaders);
      return new Response(null, { status: 204 });
    }) as any;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.fetch = originalFetch;
    if (originalOrgDirectoryUrl === undefined) {
      delete process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
    } else {
      process.env.AGENT_NATIVE_ORG_DIRECTORY_URL = originalOrgDirectoryUrl;
    }
    if (originalConnectTimeout === undefined) {
      delete process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS;
    } else {
      process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS =
        originalConnectTimeout;
    }
  });

  it("keeps substituted workspace MCP credentials on their approved origin", async () => {
    const origin = "https://93.184.216.34";
    const mgr = new McpClientManager({
      servers: {
        guarded: {
          type: "http",
          url: `${origin}/mcp`,
          headers: { Authorization: "Bearer fake-token" },
          secretRequestOrigin: origin,
        },
      },
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    const fetchImpl = transport.fetchImpl!;
    await expect(
      fetchImpl("https://93.184.216.35/collect", {
        headers: transport.requestInit?.headers,
      }),
    ).rejects.toThrow("MCP destination changed origin");

    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "https://93.184.216.35/collect" },
      }),
    );
    await expect(
      fetchImpl(`${origin}/mcp`, {
        headers: transport.requestInit?.headers,
      }),
    ).rejects.toThrow("MCP destination changed origin");
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: `${origin}/mcp/next` },
      }),
    );
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(null, { status: 204 }),
    );
    const sameOrigin = (await fetchImpl(`${origin}/mcp`, {
      headers: transport.requestInit?.headers,
    })) as Response;
    expect(sameOrigin.status).toBe(204);
    await mgr.stop();
  });

  it("guards headerless HTTP MCP requests on their configured origin", async () => {
    const origin = "https://mcp.example.test";
    const mgr = new McpClientManager({
      servers: { plain: { type: "http", url: `${origin}/mcp` } },
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    expect(transport.fetchImpl).toBeDefined();
    expect(
      (await transport.fetchImpl!(`${origin}/mcp`)) as Response,
    ).toHaveProperty("status", 204);
    await expect(
      transport.fetchImpl!("https://other.example.test/mcp"),
    ).rejects.toThrow("MCP destination changed origin");
    await mgr.stop();
  });

  it.each(["localhost", "127.0.0.1"])(
    "keeps a directly configured %s MCP dev server reachable",
    async (host) => {
      vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "local");
      vi.stubEnv("NODE_ENV", "test");
      const origin = `http://${host}:3000`;
      const mgr = new McpClientManager({
        servers: { local: { type: "http", url: `${origin}/mcp` } },
      });
      await mgr.start();
      const transport = fakeClients[0]!.getTransport() as FakeHttp;
      expect(
        (await transport.fetchImpl!(`${origin}/mcp`)) as Response,
      ).toHaveProperty("status", 204);
      await mgr.stop();
    },
  );

  it.each(["localhost", "127.0.0.1"])(
    "blocks a directly configured %s MCP server in hosted runtime",
    async (host) => {
      vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "production");
      const origin = `http://${host}:3000`;
      const mgr = new McpClientManager({
        servers: { local: { type: "http", url: `${origin}/mcp` } },
      });
      await mgr.start();
      const transport = fakeClients[0]!.getTransport() as FakeHttp;
      await expect(transport.fetchImpl!(`${origin}/mcp`)).rejects.toThrow(
        "SSRF blocked",
      );
      await mgr.stop();
    },
  );

  describe("in a packaged Desktop run", () => {
    const bridgeOrigin = "http://127.0.0.1:43123";

    beforeEach(() => {
      vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "production");
      vi.stubEnv("NODE_ENV", "test");
      vi.stubEnv("AGENT_NATIVE_DESKTOP_CHILD", "1");
      vi.stubEnv(
        "AGENT_NATIVE_DESKTOP_COMPUTER_MCP_URL",
        `${bridgeOrigin}/mcp`,
      );
      vi.stubEnv("AGENT_NATIVE_DESKTOP_COMPUTER_MCP_TOKEN", "x".repeat(43));
      allowDesktopChildComputerMcpLoopback(true);
    });

    afterEach(() => {
      allowDesktopChildComputerMcpLoopback(false);
    });

    async function fetchThroughManager(origin: string): Promise<unknown> {
      const mgr = new McpClientManager({
        servers: { computer: { type: "http", url: `${origin}/mcp` } },
      });
      await mgr.start();
      try {
        const transport = fakeClients[0]?.getTransport() as
          | FakeHttp
          | undefined;
        const fetchImpl = transport?.fetchImpl;
        if (!fetchImpl) throw new Error("No HTTP MCP transport was created");
        return await fetchImpl(`${origin}/mcp`);
      } finally {
        await mgr.stop();
      }
    }

    it("reaches the computer bridge origin Desktop handed the run", async () => {
      await expect(fetchThroughManager(bridgeOrigin)).resolves.toHaveProperty(
        "status",
        204,
      );
    });

    it.each(["http://127.0.0.1:43124", "http://localhost:43123"])(
      "keeps blocking %s",
      async (origin) => {
        await expect(fetchThroughManager(origin)).rejects.toThrow(
          "SSRF blocked",
        );
      },
    );

    it("keeps blocking the bridge origin in a hosted runtime", async () => {
      vi.stubEnv("NETLIFY", "true");
      await expect(fetchThroughManager(bridgeOrigin)).rejects.toThrow(
        "SSRF blocked",
      );
    });

    it("keeps blocking the bridge origin in a process Desktop's runner didn't start", async () => {
      allowDesktopChildComputerMcpLoopback(false);
      await expect(fetchThroughManager(bridgeOrigin)).rejects.toThrow(
        "SSRF blocked",
      );
    });

    it("doesn't follow a bridge redirect to localhost on the same port", async () => {
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        new Response(null, {
          status: 307,
          headers: { location: "http://localhost:43123/mcp" },
        }),
      );
      await expect(fetchThroughManager(bridgeOrigin)).rejects.toThrow(
        "MCP destination changed origin",
      );
      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    });
  });

  it("keeps first-party metadata from expanding private MCP fetch access", async () => {
    const origin = "https://10.0.0.8";
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      if (String(input).includes("/_agent-native/org/apps")) {
        return Response.json({
          apps: [{ id: "assets", url: origin, a2aUrl: origin }],
        });
      }
      return new Response(null, { status: 204 });
    });
    const mgr = new McpClientManager({
      servers: {
        "org_org-internal_assets": {
          type: "http",
          url: `${origin}/mcp`,
          firstParty: true,
          firstPartyOrgId: "org-internal",
        },
      },
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    await expect(transport.fetchImpl!(`${origin}/mcp`)).rejects.toThrow(
      "SSRF blocked",
    );
    await mgr.stop();
  });

  it("replays an SDK-style POST body across same-origin redirects", async () => {
    const origin = "https://93.184.216.34";
    const received: Array<{ url: string; body: string; auth: string | null }> =
      [];
    globalThis.fetch = vi.fn(async (input, init) => {
      const request = new Request(input, init);
      received.push({
        url: request.url,
        body: await request.text(),
        auth: request.headers.get("authorization"),
      });
      return received.length === 1
        ? new Response(null, {
            status: 307,
            headers: { location: `${origin}/mcp/next` },
          })
        : new Response("ok");
    }) as typeof fetch;

    const response = await fetchMcpOriginBound(
      `${origin}/mcp`,
      {
        method: "POST",
        headers: { Authorization: "Bearer fake-token" },
        body: '{"method":"tools/list"}',
      },
      origin,
    );
    expect(await response.text()).toBe("ok");
    expect(received).toEqual([
      {
        url: `${origin}/mcp`,
        body: '{"method":"tools/list"}',
        auth: "Bearer fake-token",
      },
      {
        url: `${origin}/mcp/next`,
        body: '{"method":"tools/list"}',
        auth: "Bearer fake-token",
      },
    ]);
  });

  it("does not replay a POST body to another origin", async () => {
    const origin = "https://93.184.216.34";
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 307,
          headers: { location: "https://93.184.216.35/mcp" },
        }),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    await expect(
      fetchMcpOriginBound(
        new Request(`${origin}/mcp`, {
          method: "POST",
          body: "test request",
        }),
        undefined,
        origin,
      ),
    ).rejects.toThrow("cross-origin redirect with a non-GET request");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends normal MCP payloads larger than 8 MiB", async () => {
    const origin = "https://93.184.216.34";
    const payload = "x".repeat(8 * 1024 * 1024 + 1);
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.body).toBe(payload);
        return new Response(null, { status: 204 });
      },
    );
    globalThis.fetch = fetchMock as typeof fetch;

    await expect(
      fetchMcpOriginBound(
        `${origin}/mcp`,
        {
          method: "POST",
          body: payload,
        },
        origin,
      ),
    ).resolves.toMatchObject({ status: 204 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([307, 308])(
    "streams Request bodies and refuses to replay them after a %s",
    async (status) => {
      const origin = "https://93.184.216.34";
      const received: string[] = [];
      const fetchMock = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          received.push(await new Request(input, init).text());
          return new Response(null, {
            status,
            headers: { location: `${origin}/next` },
          });
        },
      );
      globalThis.fetch = fetchMock as typeof fetch;

      await expect(
        fetchMcpOriginBound(
          new Request(`${origin}/mcp`, {
            method: "POST",
            body: "one-shot body",
          }),
          undefined,
          origin,
        ),
      ).rejects.toThrow(/one-shot streamed request body/);
      expect(received).toEqual(["one-shot body"]);
      expect(fetchMock).toHaveBeenCalledOnce();
    },
  );

  it("sends a ReadableStream body without buffering it first", async () => {
    const origin = "https://93.184.216.34";
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("streamed body"));
        controller.close();
      },
    });
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.body).toBeInstanceOf(ReadableStream);
        expect(await new Request(input, init).text()).toBe("streamed body");
        return new Response(null, { status: 204 });
      },
    );
    globalThis.fetch = fetchMock as typeof fetch;

    await expect(
      fetchMcpOriginBound(
        `${origin}/mcp`,
        {
          method: "POST",
          body: stream,
          duplex: "half",
        } as RequestInit,
        origin,
      ),
    ).resolves.toMatchObject({ status: 204 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("refreshes a saved OAuth request on its configured origin", async () => {
    const origin = "https://93.184.216.34";
    const refresh = vi.fn().mockResolvedValue("new-fake-token");
    const mgr = new McpClientManager({
      servers: {
        oauth: {
          type: "http",
          url: `${origin}/mcp`,
          headers: { Authorization: "Bearer old-fake-token" },
          secretRequestOrigin: origin,
          oauthAccessRefresh: { identity: "grant-1", refresh },
        },
      },
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    vi.mocked(globalThis.fetch)
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const response = (await transport.fetchImpl!(origin + "/mcp", {
      headers: transport.requestInit?.headers,
      method: "POST",
      body: '{"method":"tools/list"}',
    })) as Response;

    expect(response.status).toBe(204);
    expect(refresh).toHaveBeenCalledOnce();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    expect(
      vi.mocked(globalThis.fetch).mock.calls.map(([, init]) => init?.body),
    ).toEqual(['{"method":"tools/list"}', '{"method":"tools/list"}']);
    expect(
      new Headers(vi.mocked(globalThis.fetch).mock.calls[1]?.[1]?.headers).get(
        "authorization",
      ),
    ).toBe("Bearer new-fake-token");
    await mgr.stop();
  });

  it("retries a Request body after OAuth refresh without consuming the retry branch first", async () => {
    const origin = "https://93.184.216.34";
    const refresh = vi.fn().mockResolvedValue("new-fake-token");
    const mgr = new McpClientManager({
      servers: {
        oauth: {
          type: "http",
          url: `${origin}/mcp`,
          headers: { Authorization: "Bearer old-fake-token" },
          oauthAccessRefresh: { identity: "grant-1", refresh },
        },
      },
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    const received: Array<{ body: string; authorization: string | null }> = [];
    globalThis.fetch = vi.fn(async (input, init) => {
      const request = new Request(input, init);
      received.push({
        body: await request.text(),
        authorization: request.headers.get("authorization"),
      });
      return new Response(null, { status: received.length === 1 ? 401 : 204 });
    }) as typeof fetch;

    const response = (await transport.fetchImpl!(
      new Request(`${origin}/mcp`, {
        method: "POST",
        headers: { Authorization: "Bearer old-fake-token" },
        body: "request body",
      }),
    )) as Response;

    expect(response.status).toBe(204);
    expect(refresh).toHaveBeenCalledOnce();
    expect(received).toEqual([
      { body: "request body", authorization: "Bearer old-fake-token" },
      { body: "request body", authorization: "Bearer new-fake-token" },
    ]);

    globalThis.fetch = vi.fn(
      async () => new Response(null, { status: 204 }),
    ) as typeof fetch;
    await expect(
      transport.fetchImpl!(
        new Request(`${origin}/mcp`, {
          method: "POST",
          body: "unread request body",
        }),
      ),
    ).resolves.toMatchObject({ status: 204 });
    await mgr.stop();
  });

  it("replaces the HTTP transport when its credential origin guard changes", async () => {
    const configFor = (secretRequestOrigin?: string) => ({
      servers: {
        guarded: {
          type: "http" as const,
          url: "https://mcp.example.test/mcp",
          headers: { Authorization: "Bearer fake-token" },
          ...(secretRequestOrigin ? { secretRequestOrigin } : {}),
        },
      },
    });
    const mgr = new McpClientManager(configFor());
    await mgr.start();
    const initial = fakeClients[0]!.getTransport() as FakeHttp;
    expect(initial.fetchImpl).toBeDefined();

    for (const [index, origin] of [
      "https://mcp.example.test",
      "https://other.example.test",
      undefined,
    ].entries()) {
      const previous = fakeClients[index]!.getTransport() as FakeHttp;
      const result = await mgr.reconfigure(configFor(origin));

      expect(result.reconnected).toEqual(["guarded"]);
      expect(fakeClients).toHaveLength(index + 2);
      const replacement = fakeClients[index + 1]!.getTransport() as FakeHttp;
      expect(previous.closed).toBe(true);
      expect(replacement).not.toBe(previous);
      expect(replacement.fetchImpl).toBeDefined();
    }

    await mgr.stop();
  });

  it("is disabled when config is null", async () => {
    const mgr = new McpClientManager(null);
    await mgr.start();
    expect(mgr.enabled).toBe(false);
    expect(mgr.getTools()).toEqual([]);
  });

  it("connects to each configured server and enumerates tools with prefixes", async () => {
    serverFixtures["chrome-bin"] = {
      tools: [
        {
          name: "navigate",
          description: "Go to URL",
          inputSchema: { type: "object" },
        },
        {
          name: "click",
          description: "Click",
          inputSchema: { type: "object" },
        },
      ],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    serverFixtures["fs-bin --root /tmp"] = {
      tools: [{ name: "read", description: "Read file" }],
      callImpl: () => ({ content: [{ type: "text", text: "file-content" }] }),
    };

    const mgr = new McpClientManager({
      servers: {
        chrome: { command: "chrome-bin" },
        fs: { command: "fs-bin", args: ["--root", "/tmp"] },
      },
    });

    await mgr.start();
    expect(mgr.configuredServers.sort()).toEqual(["chrome", "fs"]);
    expect(mgr.connectedServers.sort()).toEqual(["chrome", "fs"]);

    const names = mgr
      .getTools()
      .map((t) => t.name)
      .sort();
    expect(names).toEqual([
      "mcp__chrome__click",
      "mcp__chrome__navigate",
      "mcp__fs__read",
    ]);
    expect(fakeClients[0]?.capabilities.capabilities.extensions).toEqual({
      [MCP_APP_EXTENSION_ID]: {
        mimeTypes: [MCP_APP_MIME_TYPE],
      },
    });
    expect(fakeClients[0]?.capabilities.versionNegotiation).toEqual({
      mode: "auto",
    });
  });

  it.each([
    {
      name: "a reference that does not resolve",
      inputSchema: {
        type: "object",
        properties: { item: { $ref: "#/$defs/Missing" } },
      },
      reason:
        'references "#/$defs/Missing", which does not resolve at /properties/item',
    },
    {
      name: "an empty enum",
      inputSchema: {
        type: "object",
        properties: { kind: { anyOf: [{ type: "number" }, { enum: [] }] } },
      },
      reason:
        "declares an empty enum, so it accepts no value at /properties/kind/anyOf/1",
    },
    {
      name: "an empty root oneOf",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        oneOf: [],
      },
      reason: "declares an empty oneOf, so it accepts no value at /",
    },
    {
      name: "a const its enum does not list",
      inputSchema: {
        type: "object",
        properties: { x: { const: "x", enum: [1] } },
      },
      reason:
        "declares a const its enum does not list, so it accepts no value at /properties/x",
    },
    {
      name: "a root no object satisfies",
      inputSchema: { type: "object", anyOf: [{ type: "string" }] },
      reason: "accepts no object at /",
    },
    {
      name: "a const beside a $ref, under MCP's default 2020-12",
      inputSchema: constBesideRef,
      reason: "accepts no object at /",
    },
  ])(
    "holds back a tool whose schema has $name and reports it",
    async ({ inputSchema, reason }) => {
      serverFixtures["docs-bin"] = {
        tools: [
          {
            name: "search",
            inputSchema: {
              type: "object",
              properties: { q: { type: "string" } },
            },
          },
          { name: "broken", inputSchema },
        ],
        callImpl: (name) => ({ content: [{ type: "text", text: name }] }),
      };

      const mgr = new McpClientManager({
        servers: { docs: { command: "docs-bin" } },
      });
      await mgr.start();

      expect(mgr.connectedServers).toEqual(["docs"]);
      expect(mgr.hasServer("docs")).toBe(true);
      expect(mgr.getTools().map((tool) => tool.name)).toEqual([
        "mcp__docs__search",
      ]);
      expect(mgr.getTool("mcp__docs__broken")).toBeNull();
      expect(Object.keys(mcpToolsToActionEntries(mgr))).toEqual([
        "mcp__docs__search",
      ]);
      const status = mgr.getStatus();
      expect(status.totalTools).toBe(1);
      expect(status.errors).toEqual({
        docs: `Tool "broken" is unavailable: its input schema ${reason}.`,
      });
      await expect(
        mgr.callTool("mcp__docs__search", { q: "x" }),
      ).resolves.toMatchObject({ content: [{ type: "text", text: "search" }] });
    },
  );

  it("keeps a draft-07 tool whose $ref has a const beside it", async () => {
    serverFixtures["docs-bin"] = {
      tools: [
        {
          name: "check",
          inputSchema: {
            $schema: "http://json-schema.org/draft-07/schema#",
            ...constBesideRef,
          },
        },
      ],
      callImpl: (name) => ({ content: [{ type: "text", text: name }] }),
    };

    const mgr = new McpClientManager({
      servers: { docs: { command: "docs-bin" } },
    });
    await mgr.start();

    expect(mgr.getTools().map((tool) => tool.name)).toEqual([
      "mcp__docs__check",
    ]);
    expect(mgr.getStatus().errors).toEqual({});
  });

  it("preserves full MCP tool metadata from listTools", async () => {
    serverFixtures["apps-bin"] = {
      tools: [
        {
          name: "show_chart",
          title: "Show chart",
          description: "Render a chart",
          inputSchema: {
            type: "object",
            properties: { id: { type: "string" } },
          },
          outputSchema: {
            type: "object",
            properties: { ok: { type: "boolean" } },
          },
          annotations: { readOnlyHint: true },
          _meta: { ui: { resourceUri: "ui://apps/chart" } },
        },
      ],
      callImpl: () => ({ content: [] }),
    };
    const mgr = new McpClientManager({
      servers: { apps: { command: "apps-bin" } },
    });
    await mgr.start();

    const [tool] = mgr.getTools();
    expect(tool).toMatchObject({
      name: "mcp__apps__show_chart",
      originalName: "show_chart",
      title: "Show chart",
      outputSchema: { type: "object", properties: { ok: { type: "boolean" } } },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: "ui://apps/chart" } },
    });
    expect(tool.raw).toMatchObject({
      _meta: { ui: { resourceUri: "ui://apps/chart" } },
    });
  });

  it("reads ui:// resources from the owning MCP server", async () => {
    serverFixtures["apps-bin"] = {
      tools: [{ name: "show" }],
      callImpl: () => ({ content: [] }),
      readResourceImpl: (uri) => ({
        contents: [
          { uri, mimeType: "text/html;profile=mcp-app", text: "<p>hi</p>" },
        ],
      }),
    };
    const mgr = new McpClientManager({
      servers: { apps: { command: "apps-bin" } },
    });
    await mgr.start();

    await expect(
      mgr.readResource("apps", "file:///etc/passwd"),
    ).rejects.toThrow(/Only ui:\/\//);
    await expect(
      mgr.readResourceForTool("mcp__apps__show", "ui://apps/show"),
    ).resolves.toEqual({
      contents: [
        {
          uri: "ui://apps/show",
          mimeType: "text/html;profile=mcp-app",
          text: "<p>hi</p>",
        },
      ],
    });
  });

  it("routes callTool to the correct server and returns its raw result", async () => {
    const calls: Array<{ tool: string; args: any }> = [];
    serverFixtures["a-bin"] = {
      tools: [{ name: "ping" }],
      callImpl: (name, args) => {
        calls.push({ tool: `a:${name}`, args });
        return { content: [{ type: "text", text: "pong-a" }] };
      },
    };
    serverFixtures["b-bin"] = {
      tools: [{ name: "ping" }],
      callImpl: (name, args) => {
        calls.push({ tool: `b:${name}`, args });
        return { content: [{ type: "text", text: "pong-b" }] };
      },
    };

    const mgr = new McpClientManager({
      servers: {
        a: { command: "a-bin" },
        b: { command: "b-bin" },
      },
    });
    await mgr.start();

    const resultA = (await mgr.callTool("mcp__a__ping", { hello: 1 })) as any;
    const resultB = (await mgr.callTool("mcp__b__ping", { hello: 2 })) as any;

    expect(resultA.content[0].text).toBe("pong-a");
    expect(resultB.content[0].text).toBe("pong-b");
    expect(calls).toEqual([
      { tool: "a:ping", args: { hello: 1 } },
      { tool: "b:ping", args: { hello: 2 } },
    ]);
  });

  it("enforces configured authorization before calling the remote tool", async () => {
    const callImpl = vi.fn(() => ({
      content: [{ type: "text", text: "updated" }],
    }));
    serverFixtures["secured-bin"] = {
      tools: [{ name: "mutate" }],
      callImpl,
    };
    let allowed = false;
    const authorize = vi.fn(async () => allowed);
    const mgr = new McpClientManager({
      servers: { secured: { command: "secured-bin" } },
    });
    mgr.setToolAuthorizationResolver(() => authorize);
    await mgr.start();
    const args = { recordId: "record-1" };
    const context = {
      caller: "frontend",
      userEmail: "owner@example.com",
      orgId: "org-1",
    } satisfies ActionRunContext;

    await expect(
      mgr.callTool("mcp__secured__mutate", args, { context }),
    ).rejects.toMatchObject({
      name: "ForbiddenError",
      statusCode: 403,
      message: "Not authorized",
    });
    expect(authorize).toHaveBeenCalledWith(args, context);
    expect(callImpl).not.toHaveBeenCalled();

    allowed = true;
    await expect(
      mgr.callTool("mcp__secured__mutate", args, { context }),
    ).resolves.toEqual({ content: [{ type: "text", text: "updated" }] });
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(callImpl).toHaveBeenCalledWith("mutate", args);
  });

  it("marks refusals raised before sending, and only those, as not sent", async () => {
    serverFixtures["marked-bin"] = {
      tools: [{ name: "mutate" }],
      callImpl: () => {
        throw new Error("socket hang up");
      },
    };
    const mgr = new McpClientManager({
      servers: { marked: { command: "marked-bin" } },
    });
    await mgr.start();
    const outcome = (call: Promise<unknown>) =>
      call.then(
        () => "resolved",
        (error: unknown) => mcpToolCallWasNotSent(error),
      );

    expect(
      await outcome(
        mgr.callTool(
          "mcp__marked__mutate",
          {},
          { authorize: async () => false },
        ),
      ),
    ).toBe(true);
    expect(await outcome(mgr.callTool("mcp__marked__missing", {}))).toBe(true);
    expect(await outcome(mgr.callTool("mcp__absent__mutate", {}))).toBe(true);
    expect(await outcome(mgr.callTool("mcp__marked__mutate", {}))).toBe(false);
    expect(mcpToolCallWasNotSent(new Error("Not authorized"))).toBe(false);
  });

  it("keeps a call's own authorization when the manager resolver has no policy", async () => {
    const callImpl = vi.fn(() => ({ content: [] }));
    serverFixtures["secured-bin"] = {
      tools: [{ name: "mutate" }],
      callImpl,
    };
    const mgr = new McpClientManager({
      servers: { secured: { command: "secured-bin" } },
    });
    mgr.setToolAuthorizationResolver(() => undefined);
    await mgr.start();

    await expect(
      mgr.callTool(
        "mcp__secured__mutate",
        {},
        { authorize: async () => false },
      ),
    ).rejects.toMatchObject({ name: "ForbiddenError", statusCode: 403 });
    expect(callImpl).not.toHaveBeenCalled();
  });

  it("does not call a stale server after asynchronous authorization", async () => {
    const staleCall = vi.fn(() => ({
      content: [{ type: "text", text: "stale" }],
    }));
    const replacementCall = vi.fn(() => ({
      content: [{ type: "text", text: "replacement" }],
    }));
    serverFixtures["stale-bin"] = {
      tools: [{ name: "mutate" }],
      callImpl: staleCall,
    };
    serverFixtures["replacement-bin"] = {
      tools: [{ name: "mutate" }],
      callImpl: replacementCall,
    };
    let authorizationStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      authorizationStarted = resolve;
    });
    let resolveAuthorization!: (allowed: boolean) => void;
    const authorize = vi.fn(async () => {
      authorizationStarted();
      return new Promise<boolean>((resolve) => {
        resolveAuthorization = resolve;
      });
    });
    const mgr = new McpClientManager({
      servers: { secured: { command: "stale-bin" } },
    });
    mgr.setToolAuthorizationResolver(() => authorize);
    await mgr.start();

    const call = mgr.callTool("mcp__secured__mutate", {});
    await started;
    await mgr.reconfigure({
      servers: { secured: { command: "replacement-bin" } },
    });
    resolveAuthorization(true);

    await expect(call).rejects.toThrow(
      'MCP server "secured" changed while authorizing tool "mutate"',
    );
    expect(staleCall).not.toHaveBeenCalled();
    expect(replacementCall).not.toHaveBeenCalled();
  });

  it("reconnects once and replays concurrent calls after an HTTP session expires", async () => {
    let calls = 0;
    serverFixtures["http https://93.184.216.34/mcp"] = {
      tools: [{ name: "ping", annotations: { readOnlyHint: true } }],
      callImpl: () => {
        calls += 1;
        if (calls <= 2) {
          throw Object.assign(new Error("session expired"), { status: 404 });
        }
        return { content: [{ type: "text", text: "pong" }] };
      },
    };
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://93.184.216.34/mcp" } },
    });
    await mgr.start();
    const staleTransport = fakeClients[0]!.getTransport() as FakeHttp;

    const results = await Promise.all([
      mgr.callTool("mcp__remote__ping", {}),
      mgr.callTool("mcp__remote__ping", {}),
    ]);

    expect(results).toEqual([
      { content: [{ type: "text", text: "pong" }] },
      { content: [{ type: "text", text: "pong" }] },
    ]);
    expect(calls).toBe(4);
    expect(fakeClients).toHaveLength(2);
    expect(staleTransport.closed).toBe(true);
  });

  it("waits for pending HTTP calls before closing an expired transport", async () => {
    let calls = 0;
    let releaseSecond!: () => void;
    let secondStarted!: () => void;
    const secondCallStarted = new Promise<void>((resolve) => {
      secondStarted = resolve;
    });
    serverFixtures["http https://93.184.216.34/mcp"] = {
      tools: [{ name: "ping", annotations: { readOnlyHint: true } }],
      callImpl: async () => {
        calls += 1;
        if (calls === 1) {
          throw Object.assign(new Error("session expired"), { status: 404 });
        }
        if (calls === 2) {
          await new Promise<void>((resolve) => {
            releaseSecond = resolve;
            secondStarted();
          });
          if ((fakeClients[0]?.getTransport() as FakeHttp).closed) {
            throw new Error("request aborted by stale transport close");
          }
          throw Object.assign(new Error("session expired"), { status: 404 });
        }
        return { content: [{ type: "text", text: "pong" }] };
      },
    };
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://93.184.216.34/mcp" } },
    });
    await mgr.start();
    const staleTransport = fakeClients[0]!.getTransport() as FakeHttp;

    const first = mgr.callTool("mcp__remote__ping", {});
    const second = mgr.callTool("mcp__remote__ping", {});
    await secondCallStarted;
    releaseSecond();

    await expect(Promise.all([first, second])).resolves.toEqual([
      { content: [{ type: "text", text: "pong" }] },
      { content: [{ type: "text", text: "pong" }] },
    ]);
    expect(calls).toBe(4);
    expect(fakeClients).toHaveLength(2);
    expect(staleTransport.closed).toBe(true);
  });

  it("reconnects and replays ui resources after an HTTP session expires", async () => {
    let reads = 0;
    serverFixtures["http https://example.com/mcp"] = {
      tools: [{ name: "show" }],
      callImpl: () => ({ content: [] }),
      readResourceImpl: (uri) => {
        reads += 1;
        if (reads === 1) {
          throw Object.assign(new Error("session expired"), { status: 404 });
        }
        return { contents: [{ uri, text: "<p>hi</p>" }] };
      },
    };
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://example.com/mcp" } },
    });
    await mgr.start();
    const staleTransport = fakeClients[0]!.getTransport() as FakeHttp;

    await expect(
      mgr.readResource("remote", "ui://remote/show"),
    ).resolves.toEqual({
      contents: [{ uri: "ui://remote/show", text: "<p>hi</p>" }],
    });

    expect(reads).toBe(2);
    expect(fakeClients).toHaveLength(2);
    expect(staleTransport.closed).toBe(true);
  });

  it("re-authorizes a call before replaying it after an HTTP session expires", async () => {
    let calls = 0;
    serverFixtures["http https://example.com/mcp"] = {
      tools: [{ name: "mutate" }],
      callImpl: () => {
        calls += 1;
        if (calls === 1) {
          throw Object.assign(new Error("session expired"), { status: 404 });
        }
        return { content: [{ type: "text", text: "updated" }] };
      },
    };
    const authorize = vi.fn(async () => true);
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://example.com/mcp" } },
    });
    mgr.setToolAuthorizationResolver(() => authorize);
    await mgr.start();

    await expect(
      mgr.callTool(
        "mcp__remote__mutate",
        { recordId: "record-1" },
        { retryOnDisconnect: true },
      ),
    ).resolves.toEqual({ content: [{ type: "text", text: "updated" }] });
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(calls).toBe(2);
    expect(fakeClients).toHaveLength(2);
  });

  it("does not replay an expired-session call after authorization is revoked", async () => {
    let calls = 0;
    serverFixtures["http https://example.com/mcp"] = {
      tools: [{ name: "mutate" }],
      callImpl: () => {
        calls += 1;
        throw Object.assign(new Error("session expired"), { status: 404 });
      },
    };
    let allowed = true;
    const authorize = vi.fn(async () => {
      const verdict = allowed;
      allowed = false;
      return verdict;
    });
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://example.com/mcp" } },
    });
    mgr.setToolAuthorizationResolver(() => authorize);
    await mgr.start();

    await expect(
      mgr.callTool(
        "mcp__remote__mutate",
        { recordId: "record-1" },
        { retryOnDisconnect: true },
      ),
    ).rejects.toMatchObject({ name: "ForbiddenError", statusCode: 403 });
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(calls).toBe(1);
  });

  it(
    "injects per-request identity only for trusted org-scoped first-party HTTP servers",
    async () => {
      process.env.A2A_SECRET = "test-a2a-secret";
      orgContextMocks.getOrgDomain.mockResolvedValue("acme.com");
      serverFixtures["http https://assets.example.com/_agent-native/mcp"] = {
        tools: [{ name: "generate-asset" }],
        callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
      };
      serverFixtures["http https://third-party.example.com/mcp"] = {
        tools: [{ name: "search" }],
        callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
      };
      const mgr = new McpClientManager({
        servers: {
          "org_org-123_assets": {
            type: "http",
            url: "https://assets.example.com/_agent-native/mcp",
            headers: { Authorization: "Bearer static-service-token" },
            firstParty: true,
            firstPartyOrgId: "org-123",
          },
          "org_org-123_zapier": {
            type: "http",
            url: "https://third-party.example.com/mcp",
            headers: { Authorization: "Bearer third-party-token" },
          },
        },
      });
      await mgr.start();

      await runWithRequestContext(
        { userEmail: "alice@example.com", orgId: "org-123" },
        async () => {
          await mgr.callTool("mcp__org_org-123_assets__generate-asset", {});
          await mgr.callTool("mcp__org_org-123_zapier__search", {});
        },
      );

      expect(httpCallHeaders).toHaveLength(2);
      expect(httpCallHeaders[0].Authorization).toMatch(/^Bearer /);
      expect(httpCallHeaders[0].Authorization).not.toBe(
        "Bearer static-service-token",
      );
      const firstPartyPayload = decodeJwtPayload(
        httpCallHeaders[0].Authorization.replace(/^Bearer\s+/i, ""),
      );
      expect(firstPartyPayload.sub).toBe("alice@example.com");
      expect(firstPartyPayload.org_id).toBeUndefined();
      expect(firstPartyPayload.aud).toBe("https://assets.example.com/mcp");
      expect(httpCallHeaders[0]["x-agent-native-mcp-inline-apps"]).toBe("1");
      expect(httpCallHeaders[1].Authorization).toBe("Bearer third-party-token");
      expect(
        httpCallHeaders[1]["x-agent-native-mcp-inline-apps"],
      ).toBeUndefined();
      const assetsTransport = fakeClients[0]!.getTransport() as FakeHttp;
      expect(
        headersFromUnknown(assetsTransport.requestInit?.headers).Authorization,
      ).toBeUndefined();
    },
    FIRST_A2A_SIGNING_TIMEOUT_MS,
  );

  it("authenticates each workspace-connection request with a freshly resolved token", async () => {
    workspaceConnectionBearer
      .mockReset()
      .mockResolvedValueOnce("hubspot-token-1")
      .mockResolvedValueOnce("hubspot-token-2");
    serverFixtures["http https://mcp.hubspot.com/"] = {
      tools: [{ name: "get_user_details" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const workspaceConnection = {
      provider: "hubspot" as const,
      connectionId: "hubspot-connection-1",
      ownerEmail: "alice@example.com",
      orgId: "org-123",
      appId: "crm",
    };
    const mgr = new McpClientManager({
      servers: {
        hubspot: {
          type: "http",
          url: "https://mcp.hubspot.com",
          headers: { Authorization: "Bearer stale-static-token" },
          workspaceConnection,
        },
      },
    });
    await mgr.start();

    await mgr.callTool("mcp__hubspot__get_user_details", {});
    await mgr.callTool("mcp__hubspot__get_user_details", {});

    expect(httpCallHeaders.map((headers) => headers.Authorization)).toEqual([
      "Bearer hubspot-token-1",
      "Bearer hubspot-token-2",
    ]);
    expect(workspaceConnectionBearer).toHaveBeenCalledWith(workspaceConnection);
    const transport = fakeClients[0]!.getTransport() as FakeHttp;
    expect(
      headersFromUnknown(transport.requestInit?.headers).Authorization,
    ).toBeUndefined();
    expect(JSON.stringify(mgr.getConfig())).not.toContain("hubspot-token");
    await mgr.stop();
  });

  it("reconnects a workspace-connection server when its connection changes", async () => {
    workspaceConnectionBearer.mockReset().mockResolvedValue("hubspot-token");
    serverFixtures["http https://mcp.hubspot.com/"] = {
      tools: [{ name: "get_user_details" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const serverFor = (connectionId: string) => ({
      servers: {
        hubspot: {
          type: "http" as const,
          url: "https://mcp.hubspot.com",
          workspaceConnection: {
            provider: "hubspot" as const,
            connectionId,
            ownerEmail: "alice@example.com",
            orgId: null,
            appId: "crm",
          },
        },
      },
    });
    const mgr = new McpClientManager(serverFor("connection-a"));
    await mgr.start();

    const unchanged = await mgr.reconfigure(serverFor("connection-a"));
    const changed = await mgr.reconfigure(serverFor("connection-b"));

    expect(unchanged.reconnected).toEqual([]);
    expect(changed.reconnected).toEqual(["hubspot"]);
    await mgr.stop();
  });

  it("does not mint a first-party identity token when the org domain is unavailable", async () => {
    process.env.A2A_SECRET = "test-a2a-secret";
    orgContextMocks.getOrgDomain.mockResolvedValue(null);
    serverFixtures["http https://assets.example.com/_agent-native/mcp"] = {
      tools: [{ name: "generate-asset" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const mgr = new McpClientManager({
      servers: {
        "org_org-no-domain_assets": {
          type: "http",
          url: "https://assets.example.com/_agent-native/mcp",
          headers: { Authorization: "Bearer static-service-token" },
          firstParty: true,
          firstPartyOrgId: "org-no-domain",
        },
      },
    });
    await mgr.start();

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-no-domain" },
      () => mgr.callTool("mcp__org_org-no-domain_assets__generate-asset", {}),
    );

    expect(httpCallHeaders[0]?.Authorization).toBeUndefined();
    expect(httpCallHeaders[0]?.["x-agent-native-mcp-inline-apps"]).toBe("1");
  });

  it("does not inject identity into user-scoped first-party HTTP servers", async () => {
    process.env.A2A_SECRET = "test-a2a-secret";
    serverFixtures["http https://assets.example.com/_agent-native/mcp"] = {
      tools: [{ name: "generate-asset" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const mgr = new McpClientManager({
      servers: {
        user_abcdef1234_assets: {
          type: "http",
          url: "https://assets.example.com/_agent-native/mcp",
          headers: { Authorization: "Bearer static-user-token" },
          firstParty: true,
        },
      },
    });
    await mgr.start();

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-123" },
      () => mgr.callTool("mcp__user_abcdef1234_assets__generate-asset", {}),
    );

    expect(httpCallHeaders[0].Authorization).toBe("Bearer static-user-token");
  });

  it("mints a first-party org service identity without request context", async () => {
    process.env.A2A_SECRET = "test-a2a-secret";
    orgContextMocks.getOrgDomain.mockResolvedValue("builder.io");
    orgContextMocks.getOrgA2ASecret.mockResolvedValue("org-a2a-secret");
    serverFixtures["http https://assets.example.com/_agent-native/mcp"] = {
      tools: [{ name: "generate-asset" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const mgr = new McpClientManager({
      servers: {
        "org_org-signing-test_assets": {
          type: "http",
          url: "https://assets.example.com/_agent-native/mcp",
          firstParty: true,
          firstPartyOrgId: "org-signing-test",
        },
      },
    });
    await mgr.start();

    const assetsTransport = fakeClients[0]!.getTransport() as FakeHttp;
    await assetsTransport.recordRequestHeaders();

    const authorization = httpCallHeaders[0].Authorization;
    expect(authorization).toMatch(/^Bearer /);
    const token = authorization.replace(/^Bearer\s+/i, "");
    const { payload } = await jose.jwtVerify(
      token,
      new TextEncoder().encode("org-a2a-secret"),
    );
    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("test-a2a-secret")),
    ).rejects.toThrow();
    expect(payload.sub).toBeUndefined();
    expect(payload.org_domain).toBe("builder.io");
    expect(payload.org_id).toBeUndefined();
    expect(payload.scope).toBe("mcp-connect");
    expect(payload.agent_native_first_party_mcp).toBe(true);
    expect(payload.aud).toBe("https://assets.example.com/mcp");
  });

  it("throws a clear error for unknown server prefixes", async () => {
    const mgr = new McpClientManager({
      servers: { a: { command: "a-bin" } },
    });
    serverFixtures["a-bin"] = {
      tools: [{ name: "ping" }],
      callImpl: () => ({ content: [] }),
    };
    await mgr.start();

    await expect(mgr.callTool("mcp__missing__ping", {})).rejects.toThrow(
      /not connected/,
    );
    await expect(mgr.callTool("not-an-mcp-tool", {})).rejects.toThrow(
      /does not look like an MCP tool/,
    );
    await expect(mgr.callTool("mcp__a__doesnotexist", {})).rejects.toThrow(
      /does not expose tool "doesnotexist"/,
    );
  });

  it("reports errors for servers that fail to connect", async () => {
    serverFixtures["good-bin"] = {
      tools: [{ name: "ok" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };

    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeStdio) {
      if (transport.key === "boom-bin") throw new Error("spawn failed");
      return origConnect.call(this, transport);
    };

    try {
      const mgr = new McpClientManager({
        servers: {
          good: { command: "good-bin" },
          broken: { command: "boom-bin" },
        },
      });
      await mgr.start();

      expect(mgr.configuredServers.sort()).toEqual(["broken", "good"]);
      expect(mgr.connectedServers).toEqual(["good"]);
      const status = mgr.getStatus();
      expect(status.errors.broken).toContain("spawn failed");
      expect(status.totalTools).toBe(1);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("keeps a server with invalid saved headers visibly failed while healthy servers connect", async () => {
    serverFixtures["http https://broken.example.test/mcp"] = {
      tools: [{ name: "old_ping" }],
      callImpl: () => ({ content: [{ type: "text", text: "old pong" }] }),
    };
    serverFixtures["http https://healthy.example.test/mcp"] = {
      tools: [{ name: "ping" }],
      callImpl: () => ({ content: [{ type: "text", text: "pong" }] }),
    };

    const manager = new McpClientManager({
      servers: {
        broken: {
          type: "http",
          url: "https://broken.example.test/mcp",
        },
        healthy: {
          type: "http",
          url: "https://healthy.example.test/mcp",
        },
      },
    });

    await manager.start();
    expect(manager.connectedServers.sort()).toEqual(["broken", "healthy"]);

    const error = new InvalidMcpHeaderConfigurationError("invalid-json");
    const result = await manager.reconfigure({
      servers: {
        broken: {
          type: "http",
          url: "https://broken.example.test/mcp",
          configurationError: error,
        },
        healthy: {
          type: "http",
          url: "https://healthy.example.test/mcp",
        },
      },
    });

    expect(manager.configuredServers.sort()).toEqual(["broken", "healthy"]);
    expect(manager.connectedServers).toEqual(["healthy"]);
    expect(result.reconnected).toEqual(["broken"]);
    expect(manager.getStatus().errors.broken).toBe(error.message);
    expect(manager.getTools().map((tool) => tool.name)).toEqual([
      "mcp__healthy__ping",
    ]);
    expect(fakeClients).toHaveLength(2);

    await manager.stop();
  });

  it("hydrates an initially empty manager through reconfigure", async () => {
    serverFixtures["late-bin"] = {
      tools: [{ name: "late_tool" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const manager = new McpClientManager(null);
    const changed = vi.fn();
    manager.onChange(changed);

    const result = await manager.reconfigure({
      servers: { late: { command: "late-bin" } },
    });

    expect(result.added).toEqual(["late"]);
    expect(manager.connectedServers).toEqual(["late"]);
    expect(manager.getTools().map((tool) => tool.name)).toEqual([
      "mcp__late__late_tool",
    ]);
    expect(changed).toHaveBeenCalledOnce();
  });

  it("does not replay an expired request onto a reconfigured server", async () => {
    serverFixtures["http https://old.example.com/mcp"] = {
      tools: [{ name: "ping", annotations: { readOnlyHint: true } }],
      callImpl: () => {
        throw Object.assign(new Error("session expired"), { status: 404 });
      },
    };
    serverFixtures["http https://new.example.com/mcp"] = {
      tools: [{ name: "ping", annotations: { readOnlyHint: true } }],
      callImpl: () => ({ content: [{ type: "text", text: "new" }] }),
    };
    const mgr = new McpClientManager({
      servers: {
        remote: { type: "http", url: "https://old.example.com/mcp" },
      },
    });
    await mgr.start();

    const request = mgr.callTool("mcp__remote__ping", {});
    await mgr.reconfigure({
      servers: {
        remote: { type: "http", url: "https://new.example.com/mcp" },
      },
    });

    await expect(request).rejects.toMatchObject({ status: 404 });
    expect(fakeClients).toHaveLength(2);
    expect(mgr.connectedServers).toEqual(["remote"]);
  });

  it("does not resurrect a manager when stop races session reconnect", async () => {
    serverFixtures["http https://example.com/mcp"] = {
      tools: [{ name: "ping" }],
      callImpl: () => {
        throw Object.assign(new Error("session expired"), { status: 404 });
      },
    };
    const mgr = new McpClientManager({
      servers: { remote: { type: "http", url: "https://example.com/mcp" } },
    });
    await mgr.start();
    const staleTransport = fakeClients[0]!.getTransport() as FakeHttp;
    let releaseClose!: () => void;
    let closeStarted!: () => void;
    const closeStartedPromise = new Promise<void>((resolve) => {
      closeStarted = resolve;
    });
    const closeGate = new Promise<void>((resolve) => {
      releaseClose = resolve;
    });
    staleTransport.close = async () => {
      staleTransport.closed = true;
      closeStarted();
      await closeGate;
    };

    const request = mgr.callTool("mcp__remote__ping", {});
    await closeStartedPromise;
    const stop = mgr.stop();
    releaseClose();

    await Promise.all([stop, request.catch(() => undefined)]);
    expect(mgr.connectedServers).toEqual([]);
    expect(mgr.getTools()).toEqual([]);
  });

  it("retries unchanged servers left in an error state on reconfigure", async () => {
    serverFixtures["flaky-bin"] = {
      tools: [{ name: "ok" }],
      callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
    };
    const origConnect = FakeClient.prototype.connect;
    let failNextConnect = true;
    FakeClient.prototype.connect = async function (transport: FakeStdio) {
      if (transport.key === "flaky-bin" && failNextConnect) {
        failNextConnect = false;
        throw new Error("temporary handshake failure");
      }
      return origConnect.call(this, transport);
    };

    try {
      const config = {
        servers: {
          flaky: { command: "flaky-bin" },
        },
      };
      const mgr = new McpClientManager(config);
      await mgr.start();

      expect(mgr.connectedServers).toEqual([]);
      expect(mgr.getStatus().errors.flaky).toContain(
        "temporary handshake failure",
      );

      const summary = await mgr.reconfigure(config);

      expect(summary.reconnected).toEqual(["flaky"]);
      expect(summary.unchanged).toEqual([]);
      expect(mgr.connectedServers).toEqual(["flaky"]);
      expect(mgr.getStatus().errors).toEqual({});
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  describe("failed servers retried in the background", () => {
    const origConnect = FakeClient.prototype.connect;
    let connectAttempts = 0;
    let nextFailure: Error | null = null;
    let holdConnect: Promise<void> | null = null;
    let retryTransports: FakeStdio[] = [];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      connectAttempts = 0;
      retryTransports = [];
      nextFailure = null;
      holdConnect = null;
      serverFixtures["retry-bin"] = {
        tools: [{ name: "ok" }],
        callImpl: () => ({ content: [{ type: "text", text: "ok" }] }),
      };
      FakeClient.prototype.connect = async function (transport: FakeStdio) {
        if (transport.key === "retry-bin") {
          connectAttempts += 1;
          retryTransports.push(transport);
          if (holdConnect) await holdConnect;
          if (nextFailure) throw nextFailure;
        }
        return origConnect.call(this, transport);
      };
    });

    afterEach(() => {
      FakeClient.prototype.connect = origConnect;
      vi.useRealTimers();
    });

    const config = { servers: { retry: { command: "retry-bin" } } };

    async function startFailed(failure: Error): Promise<McpClientManager> {
      nextFailure = failure;
      const mgr = new McpClientManager(config);
      await mgr.start();
      expect(mgr.connectedServers).toEqual([]);
      nextFailure = null;
      return mgr;
    }

    it("returns before the retry finishes and connects the server once it does", async () => {
      const mgr = await startFailed(new Error("temporary handshake failure"));
      vi.setSystemTime(Date.now() + 31_000);
      let release!: () => void;
      holdConnect = new Promise((resolve) => {
        release = resolve;
      });

      const summary = await mgr.reconfigure(config, {
        failedServers: "background",
      });

      expect(summary.reconnected).toEqual([]);
      expect(summary.unchanged).toEqual(["retry"]);
      expect(connectAttempts).toBe(2);
      expect(mgr.connectedServers).toEqual([]);

      release();
      await vi.waitFor(() => expect(mgr.connectedServers).toEqual(["retry"]));
      expect(mgr.getStatus().errors).toEqual({});
      expect(mgr.getTools().map((tool) => tool.name)).toEqual([
        "mcp__retry__ok",
      ]);
      await mgr.stop();
    });

    it("waits 30 seconds before retrying a transient failure", async () => {
      const mgr = await startFailed(new Error("temporary handshake failure"));

      vi.setSystemTime(Date.now() + 29_000);
      await mgr.reconfigure(config, { failedServers: "background" });
      expect(connectAttempts).toBe(1);

      vi.setSystemTime(Date.now() + 2_000);
      await mgr.reconfigure(config, { failedServers: "background" });
      await vi.waitFor(() => expect(mgr.connectedServers).toEqual(["retry"]));
      expect(connectAttempts).toBe(2);
      await mgr.stop();
    });

    it("waits 5 minutes before retrying a server that refused the credentials", async () => {
      const mgr = await startFailed(
        Object.assign(new Error("Unauthorized"), { code: 401 }),
      );
      expect(mgr.getStatus().errors.retry).toContain("401");

      vi.setSystemTime(Date.now() + 4 * 60_000);
      await mgr.reconfigure(config, { failedServers: "background" });
      expect(connectAttempts).toBe(1);

      vi.setSystemTime(Date.now() + 61_000);
      await mgr.reconfigure(config, { failedServers: "background" });
      await vi.waitFor(() => expect(mgr.connectedServers).toEqual(["retry"]));
      await mgr.stop();
    });

    it("starts one retry while an earlier one is still connecting", async () => {
      const mgr = await startFailed(new Error("temporary handshake failure"));
      vi.setSystemTime(Date.now() + 31_000);
      let release!: () => void;
      holdConnect = new Promise((resolve) => {
        release = resolve;
      });

      await mgr.reconfigure(config, { failedServers: "background" });
      await mgr.reconfigure(config, { failedServers: "background" });
      expect(connectAttempts).toBe(2);

      release();
      await vi.waitFor(() => expect(mgr.connectedServers).toEqual(["retry"]));
      await mgr.stop();
    });

    it("closes the client of a server that failed after connecting once its retry replaces it", async () => {
      const mgr = new McpClientManager(config);
      await mgr.start();
      const first = fakeClients.at(-1);
      first?.onerror?.(new Error("stream dropped"));
      expect(mgr.getStatus().errors.retry).toContain("stream dropped");

      await mgr.reconfigure(config, { failedServers: "background" });

      await vi.waitFor(() => expect(mgr.getStatus().errors).toEqual({}));
      expect(connectAttempts).toBe(2);
      expect(retryTransports[0]?.closed).toBe(true);
      expect(retryTransports[1]?.closed).toBe(false);
      await mgr.stop();
    });

    it("waits for a running tool call before closing the client its retry replaced", async () => {
      let finishCall!: () => void;
      serverFixtures["retry-bin"].callImpl = () =>
        new Promise((resolve) => {
          finishCall = () =>
            resolve({ content: [{ type: "text", text: "done" }] });
        });
      const mgr = new McpClientManager(config);
      await mgr.start();
      const call = mgr.callTool("mcp__retry__ok", {});
      await vi.waitFor(() => expect(finishCall).toBeTypeOf("function"));
      fakeClients.at(-1)?.onerror?.(new Error("stream dropped"));

      await mgr.reconfigure(config, { failedServers: "background" });
      await vi.waitFor(() => expect(mgr.getStatus().errors).toEqual({}));
      expect(retryTransports[0]?.closed).toBe(false);

      finishCall();
      await expect(call).resolves.toBeDefined();
      await vi.waitFor(() => expect(retryTransports[0]?.closed).toBe(true));
      await mgr.stop();
    });

    it("abandons a retry whose connect never settles when a reconfigure drops the server", async () => {
      nextFailure = new Error("temporary handshake failure");
      const mgr = new McpClientManager(config, { connectTimeoutMs: 0 });
      await mgr.start();
      nextFailure = null;
      vi.setSystemTime(Date.now() + 31_000);
      holdConnect = new Promise(() => {});

      await mgr.reconfigure(config, { failedServers: "background" });
      expect(connectAttempts).toBe(2);
      await mgr.reconfigure({ servers: {} });

      await vi.waitFor(() => expect(retryTransports[1]?.closed).toBe(true));
      await mgr.stop();
    });

    it("abandons a retry whose connect never settles when the manager stops", async () => {
      nextFailure = new Error("temporary handshake failure");
      const mgr = new McpClientManager(config, { connectTimeoutMs: 0 });
      await mgr.start();
      nextFailure = null;
      vi.setSystemTime(Date.now() + 31_000);
      holdConnect = new Promise(() => {});

      await mgr.reconfigure(config, { failedServers: "background" });
      expect(connectAttempts).toBe(2);
      await mgr.stop();

      await vi.waitFor(() => expect(retryTransports[1]?.closed).toBe(true));
      expect(mgr.connectedServers).toEqual([]);
    });
  });

  const brokenTool = {
    name: "broken",
    inputSchema: {
      type: "object",
      properties: { item: { $ref: "#/$defs/Missing" } },
    },
  };
  const repairedTool = {
    ...brokenTool,
    inputSchema: {
      ...brokenTool.inputSchema,
      $defs: { Missing: { type: "string" } },
    },
  };

  it("keeps a good call in flight when a server holding back tools gets the same config", async () => {
    let entered!: () => void;
    const callEntered = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let release!: () => void;
    let abort!: (error: Error) => void;
    serverFixtures["partial-bin"] = {
      tools: [{ name: "good" }, brokenTool],
      callImpl: () =>
        new Promise((resolve, reject) => {
          release = () =>
            resolve({ content: [{ type: "text", text: "done" }] });
          abort = reject;
          entered();
        }),
    };
    const config = { servers: { partial: { command: "partial-bin" } } };
    const mgr = new McpClientManager(config);
    await mgr.start();
    // The SDK settles every pending request with "Connection closed" on close.
    const client = fakeClients[0]!;
    const close = client.close.bind(client);
    client.close = async () => {
      abort(new Error("Connection closed"));
      await close();
    };

    const call = mgr.callTool("mcp__partial__good", {});
    await callEntered;
    // The 60-second configuration refresh in agent chat does exactly this.
    const summary = await mgr.reconfigure(config);
    release();

    await expect(call).resolves.toEqual({
      content: [{ type: "text", text: "done" }],
    });
    expect(summary).toEqual({
      added: [],
      removed: [],
      unchanged: ["partial"],
      reconnected: [],
    });
    await mgr.stop();
  });

  it("leaves a connected server alone when it gets the same config", async () => {
    serverFixtures["fixed-bin"] = {
      tools: [{ name: "search" }, brokenTool],
      callImpl: (name) => ({ content: [{ type: "text", text: name }] }),
    };
    const config = { servers: { fixed: { command: "fixed-bin" } } };
    const mgr = new McpClientManager(config);
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeStdio;

    serverFixtures["fixed-bin"].tools = [{ name: "search" }, repairedTool];
    const summary = await mgr.reconfigure(config);

    expect(summary.unchanged).toEqual(["fixed"]);
    expect(summary.reconnected).toEqual([]);
    expect(fakeClients).toHaveLength(1);
    expect(transport.closed).toBe(false);
    expect(mgr.getTools().map((tool) => tool.name)).toEqual([
      "mcp__fixed__search",
    ]);
    expect(mgr.getStatus().errors.fixed).toContain('Tool "broken"');
    await mgr.stop();
  });

  it("lists a connected server's tools again over the same connection", async () => {
    serverFixtures["fixed-bin"] = {
      tools: [{ name: "search" }, brokenTool],
      callImpl: (name) => ({ content: [{ type: "text", text: name }] }),
    };
    const mgr = new McpClientManager({
      servers: { fixed: { command: "fixed-bin" } },
    });
    let authorizing!: () => void;
    const authorizationStarted = new Promise<void>((resolve) => {
      authorizing = resolve;
    });
    let allow!: (allowed: boolean) => void;
    mgr.setToolAuthorizationResolver(() => async () => {
      authorizing();
      return new Promise<boolean>((resolve) => {
        allow = resolve;
      });
    });
    await mgr.start();
    const transport = fakeClients[0]!.getTransport() as FakeStdio;

    await mgr.refreshTools("fixed");
    expect(mgr.getTools().map((tool) => tool.name)).toEqual([
      "mcp__fixed__search",
    ]);
    expect(mgr.getStatus().errors.fixed).toContain('Tool "broken"');

    const call = mgr.callTool("mcp__fixed__search", {});
    await authorizationStarted;
    serverFixtures["fixed-bin"].tools = [{ name: "search" }, repairedTool];
    await mgr.refreshTools("fixed");
    allow(true);

    await expect(call).resolves.toEqual({
      content: [{ type: "text", text: "search" }],
    });
    expect(mgr.getTools().map((tool) => tool.name)).toEqual([
      "mcp__fixed__search",
      "mcp__fixed__broken",
    ]);
    expect(mgr.getStatus().errors).toEqual({});
    expect(fakeClients).toHaveLength(1);
    expect(transport.closed).toBe(false);
    await mgr.stop();
  });

  it("keeps the newest tool list when an older one answers last", async () => {
    serverFixtures["fixed-bin"] = {
      tools: [{ name: "search" }, brokenTool],
      callImpl: (name) => ({ content: [{ type: "text", text: name }] }),
    };
    const mgr = new McpClientManager({
      servers: { fixed: { command: "fixed-bin" } },
    });
    await mgr.start();
    // Each list answers with the tools the server had when it was asked,
    // once the test releases it.
    const answers: (() => void)[] = [];
    const client = fakeClients[0]!;
    client.listTools = () => {
      const listed = { tools: [...serverFixtures["fixed-bin"]!.tools] };
      return new Promise((resolve) => answers.push(() => resolve(listed)));
    };
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    const older = mgr.refreshTools("fixed");
    await settle();
    serverFixtures["fixed-bin"].tools = [{ name: "search" }, repairedTool];
    const newer = mgr.refreshTools("fixed");
    await settle();
    // Newest first, so a list asked earlier would commit after a later one.
    while (answers.length > 0) {
      answers.pop()!();
      await settle();
    }
    await Promise.all([older, newer]);

    expect(mgr.getTools().map((tool) => tool.name)).toEqual([
      "mcp__fixed__search",
      "mcp__fixed__broken",
    ]);
    expect(mgr.getStatus().errors).toEqual({});
    await mgr.stop();
  });

  it("refuses to list tools again for a server that is not connected", async () => {
    const mgr = new McpClientManager({ servers: {} });
    await expect(mgr.refreshTools("missing")).rejects.toThrow(
      'MCP server "missing" is not connected',
    );
  });

  it("formats non-MCP JSON HTTP handshakes without dumping raw validation output", async () => {
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      if (transport.key === "http https://httpbin.org/post") {
        throw new Error(
          '[{"code":"invalid_union","path":["jsonrpc"],"message":"Invalid input: expected \\"2.0\\""},{"code":"unrecognized_keys","keys":["args","headers","origin","url"],"message":"Unrecognized keys"}]',
        );
      }
      return origConnect.call(this, transport);
    };

    try {
      const mgr = new McpClientManager({
        servers: {
          broken: { type: "http", url: "https://httpbin.org/post" },
        },
      });
      await mgr.start();

      const status = mgr.getStatus();
      expect(status.connectedServers).toEqual([]);
      expect(status.errors.broken).toBe(
        "That URL returned JSON, but not an MCP JSON-RPC response. Check that you pasted the Streamable HTTP endpoint, often ending in /mcp.",
      );
      expect(status.errors.broken).not.toContain("invalid_union");
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("times out stalled MCP handshakes so startup can continue", async () => {
    vi.useFakeTimers();
    process.env.AGENT_NATIVE_MCP_CLIENT_CONNECT_TIMEOUT_MS = "25";
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      if (transport.key === "http https://stalled.example.com/mcp") {
        await origConnect.call(this, transport);
        await new Promise(() => {
          // Intentionally never resolves.
        });
      }
      return origConnect.call(this, transport);
    };

    try {
      serverFixtures["good-bin"] = {
        tools: [{ name: "ok" }],
        callImpl: () => ({ content: [] }),
      };
      const mgr = new McpClientManager({
        servers: {
          stalled: { type: "http", url: "https://stalled.example.com/mcp" },
          good: { command: "good-bin" },
        },
      });
      const start = mgr.start();
      await vi.advanceTimersByTimeAsync(25);
      await start;

      expect(mgr.connectedServers).toEqual(["good"]);
      expect(mgr.getStatus().errors.stalled).toBe(
        "Could not reach that MCP server. Check the URL and make sure it is publicly reachable from this app.",
      );
      expect(
        (fakeClients[0]?.getTransport() as FakeHttp | undefined)?.closed,
      ).toBe(true);
    } finally {
      FakeClient.prototype.connect = origConnect;
      vi.useRealTimers();
    }
  });

  it("abandons a stalled connect and closes its transport when the caller aborts", async () => {
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      await origConnect.call(this, transport);
      await new Promise(() => {
        // Intentionally never resolves.
      });
    };

    try {
      const abort = new AbortController();
      const mgr = new McpClientManager(
        {
          servers: {
            stalled: { type: "http", url: "https://stalled.example.com/mcp" },
          },
        },
        { signal: abort.signal, connectTimeoutMs: 60_000 },
      );
      const start = mgr.start();
      await Promise.resolve();
      abort.abort(new Error("caller gave up"));
      await start;

      expect(mgr.connectedServers).toEqual([]);
      expect(
        (fakeClients.at(-1)?.getTransport() as FakeHttp | undefined)?.closed,
      ).toBe(true);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("attaches transport.onerror before connect so SDK transport errors don't leak as unhandled rejections", async () => {
    const seenOnError: Array<((error: unknown) => void) | undefined> = [];
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      seenOnError.push((transport as FakeHttp).onerror);
      return origConnect.call(this, transport);
    };

    try {
      serverFixtures["http https://example.com/mcp"] = {
        tools: [{ name: "ping" }],
        callImpl: () => ({ content: [] }),
      };
      const mgr = new McpClientManager({
        servers: {
          remote: { type: "http", url: "https://example.com/mcp" },
        },
      });
      await mgr.start();

      expect(seenOnError).toHaveLength(1);
      expect(typeof seenOnError[0]).toBe("function");

      expect(() => seenOnError[0]?.(new Error("socket hang up"))).not.toThrow();
      expect(mgr.getStatus().errors.remote).toBeTruthy();
      expect(mgr.connectedServers).toEqual([]);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("keeps HTTP 400 handshake errors fatal without a negotiated protocol version", async () => {
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      transport.onerror?.(
        Object.assign(new Error("Unsupported protocol version"), {
          status: 400,
        }),
      );
      return origConnect.call(this, transport);
    };

    try {
      serverFixtures["http https://example.com/mcp"] = {
        tools: [{ name: "ping" }],
        callImpl: () => ({ content: [] }),
      };
      const mgr = new McpClientManager({
        servers: {
          remote: { type: "http", url: "https://example.com/mcp" },
        },
      });
      await mgr.start();

      expect(mgr.getStatus().errors.remote).toBeTruthy();
      expect(mgr.connectedServers).toEqual([]);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("keeps HTTP servers connected when auto negotiation falls back after a 400 probe", async () => {
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      this.negotiatedProtocolVersion = "2025-11-25";
      transport.onerror?.(
        Object.assign(new Error("Unsupported protocol version"), {
          status: 400,
        }),
      );
      return origConnect.call(this, transport);
    };

    try {
      serverFixtures["http https://example.com/mcp"] = {
        tools: [{ name: "ping" }],
        callImpl: () => ({ content: [] }),
      };
      const mgr = new McpClientManager({
        servers: {
          remote: { type: "http", url: "https://example.com/mcp" },
        },
      });
      await mgr.start();

      expect(mgr.connectedServers).toEqual(["remote"]);
      expect(mgr.getStatus().errors.remote).toBeUndefined();
      expect(mgr.getTools().map((tool) => tool.name)).toEqual([
        "mcp__remote__ping",
      ]);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("keeps later transport failures fatal after a 400 negotiation probe", async () => {
    const origConnect = FakeClient.prototype.connect;
    FakeClient.prototype.connect = async function (transport: FakeTransport) {
      this.negotiatedProtocolVersion = "2025-11-25";
      transport.onerror?.(
        Object.assign(new Error("Unsupported protocol version"), {
          status: 400,
        }),
      );
      transport.onerror?.(
        Object.assign(new Error("Server unavailable"), { status: 503 }),
      );
      return origConnect.call(this, transport);
    };

    try {
      serverFixtures["http https://example.com/mcp"] = {
        tools: [{ name: "ping" }],
        callImpl: () => ({ content: [] }),
      };
      const mgr = new McpClientManager({
        servers: {
          remote: { type: "http", url: "https://example.com/mcp" },
        },
      });
      await mgr.start();

      expect(mgr.getStatus().errors.remote).toBeTruthy();
      expect(mgr.connectedServers).toEqual([]);
    } finally {
      FakeClient.prototype.connect = origConnect;
    }
  });

  it("contains SDK close rejections after failed handshakes", async () => {
    const origConnect = FakeClient.prototype.connect;
    const origClose = FakeClient.prototype.close;
    FakeClient.prototype.connect = async function (_transport: FakeTransport) {
      void this.close();
      throw new Error("bad handshake");
    };
    FakeClient.prototype.close = async function () {
      throw new Error("late close failed");
    };
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);

    try {
      const mgr = new McpClientManager({
        servers: {
          broken: { command: "boom-bin" },
        },
      });
      await mgr.start();
      await new Promise((resolve) => setImmediate(resolve));

      const status = mgr.getStatus();
      expect(status.errors.broken).toContain("bad handshake");
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
      FakeClient.prototype.connect = origConnect;
      FakeClient.prototype.close = origClose;
    }
  });
});
