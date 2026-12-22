import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import type { ProviderApiId } from "../provider-api/index.js";
import { getRequestUserEmail } from "../server/request-context.js";
import type { McpServerConfig } from "./config.js";
import { mergedConfigKey } from "./remote-store.js";

const resolveWorkspaceConnectionsForApp = vi.hoisted(() => vi.fn());
const resolveOAuthAccessToken = vi.hoisted(() => vi.fn());
const createProviderApiRuntime = vi.hoisted(() => vi.fn());
const resolveProviderApiBearerToken = vi.hoisted(() => vi.fn());
const hasAppSecret = vi.hoisted(() => vi.fn());

vi.mock("../workspace-connections/store.js", () => ({
  resolveWorkspaceConnectionsForApp,
}));
vi.mock("../secrets/storage.js", () => ({ hasAppSecret }));
vi.mock("../provider-api/index.js", () => ({
  createProviderApiRuntime,
  resolveProviderApiBearerToken,
}));

const {
  addWorkspaceConnectionMcpServers,
  registerWorkspaceConnectionMcpProvider,
  resolveWorkspaceConnectionMcpBearer,
} = await import("./workspace-connection-servers.js");

const alice = { userEmail: "alice@example.com", orgId: "org-1" };
const hubspotKey = mergedConfigKey(
  "user",
  { id: "x", name: "hubspot", url: "https://mcp.hubspot.com", createdAt: 0 },
  alice.userEmail,
);

function hubspotConnection(
  id: string,
  overrides: {
    ownerEmail?: string;
    scope?: string;
    status?: string;
  } = {},
) {
  return {
    id,
    provider: "hubspot",
    status: overrides.status ?? "connected",
    ownerEmail: overrides.ownerEmail ?? "alice@example.com",
    config: { workspaceConnectionScope: overrides.scope ?? "user" },
  };
}

beforeEach(() => {
  defineAppConfig({ app: { id: "crm", workspaceId: "crm" } });
  resolveWorkspaceConnectionsForApp.mockReset().mockResolvedValue([]);
  resolveOAuthAccessToken.mockReset();
  resolveProviderApiBearerToken.mockReset();
  hasAppSecret.mockReset().mockResolvedValue(true);
  createProviderApiRuntime
    .mockReset()
    .mockReturnValue({ resolveOAuthAccessToken });
});

afterEach(() => {
  resetAppConfigForTests();
});

describe("addWorkspaceConnectionMcpServers", () => {
  it("adds HubSpot MCP for the caller's own personal connection, with no stored token", async () => {
    resolveWorkspaceConnectionsForApp.mockResolvedValue([
      hubspotConnection("hubspot-alice"),
    ]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(resolveWorkspaceConnectionsForApp).toHaveBeenCalledWith({
      appId: "crm",
      provider: "hubspot",
    });
    expect(servers[hubspotKey]).toMatchObject({
      type: "http",
      url: "https://mcp.hubspot.com",
      workspaceConnection: {
        provider: "hubspot",
        connectionId: "hubspot-alice",
        ownerEmail: "alice@example.com",
        orgId: "org-1",
        appId: "crm",
      },
    });
    expect(servers[hubspotKey]).not.toHaveProperty("headers");
  });

  it("never uses an organization or app connection, even one the caller created", async () => {
    resolveWorkspaceConnectionsForApp.mockResolvedValue([
      hubspotConnection("hubspot-org", { scope: "organization" }),
      hubspotConnection("hubspot-app", { scope: "app" }),
      hubspotConnection("hubspot-bob", { ownerEmail: "bob@example.com" }),
      hubspotConnection("hubspot-stale", { status: "needs_reauth" }),
    ]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(servers).toEqual({});
  });

  it("picks the personal connection when the caller also created a shared one", async () => {
    resolveWorkspaceConnectionsForApp.mockResolvedValue([
      hubspotConnection("hubspot-org", { scope: "organization" }),
      hubspotConnection("hubspot-alice"),
    ]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(servers[hubspotKey]).toMatchObject({
      workspaceConnection: { connectionId: "hubspot-alice" },
    });
  });

  it("reports two personal connections as ambiguous instead of picking one", async () => {
    resolveWorkspaceConnectionsForApp.mockResolvedValue([
      hubspotConnection("hubspot-sandbox"),
      hubspotConnection("hubspot-org", { scope: "organization" }),
      hubspotConnection("hubspot-production"),
    ]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = servers[hubspotKey];
    expect(server).toMatchObject({
      type: "http",
      url: "https://mcp.hubspot.com",
    });
    expect(server).not.toHaveProperty("workspaceConnection");
    expect(
      server?.type === "http" ? server.configurationError?.message : undefined,
    ).toBe(
      "You have 2 personal hubspot connections for this app, so the hubspot MCP server can't tell which account to use. Disconnect the extra ones, or add the hubspot MCP server yourself.",
    );
  });

  it("keeps a server already configured for the same endpoint", async () => {
    const servers: Record<string, McpServerConfig> = {
      user_abc_hubspot: { type: "http", url: "https://mcp.hubspot.com/" },
    };

    await addWorkspaceConnectionMcpServers(servers, alice);

    // oracle-change: dbt is now a built-in provider and reads its own
    // connections; only HubSpot's read is skipped for its fixed URL.
    expect(resolveWorkspaceConnectionsForApp).not.toHaveBeenCalledWith(
      expect.objectContaining({ provider: "hubspot" }),
    );
    expect(Object.keys(servers)).toEqual(["user_abc_hubspot"]);
  });

  it("still adds HubSpot MCP beside a different hubspot.com server", async () => {
    resolveWorkspaceConnectionsForApp.mockResolvedValue([
      hubspotConnection("hubspot-alice"),
    ]);
    const servers: Record<string, McpServerConfig> = {
      user_abc_other: { type: "http", url: "https://dev.hubspot.com/mcp" },
    };

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(servers[hubspotKey]).toMatchObject({
      workspaceConnection: { connectionId: "hubspot-alice" },
    });
  });

  it("reports an unreadable connection on the server instead of dropping it", async () => {
    resolveWorkspaceConnectionsForApp.mockRejectedValue(new Error("db down"));
    const servers: Record<string, McpServerConfig> = {};

    await expect(
      addWorkspaceConnectionMcpServers(servers, alice),
    ).resolves.toBeUndefined();

    const server = servers[hubspotKey];
    expect(server).toMatchObject({
      type: "http",
      url: "https://mcp.hubspot.com",
    });
    expect(server).not.toHaveProperty("workspaceConnection");
    expect(
      server?.type === "http" ? server.configurationError?.message : undefined,
    ).toMatch(/could not be read/);
  });
});

describe("built-in dbt provider", () => {
  const dbtConnection = (id: string, semanticLayerBaseUrl: string) => ({
    id,
    provider: "dbt",
    status: "connected",
    ownerEmail: "admin@example.com",
    config: { semanticLayerBaseUrl, semanticLayerEnvironmentId: "166567" },
    credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
    explicitGrant: null,
  });

  it("reports two dbt connections as ambiguous even when the first names no endpoint", async () => {
    resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) =>
        provider === "dbt"
          ? [
              dbtConnection("dbt-a", "https://example.com/api/graphql"),
              dbtConnection(
                "dbt-b",
                "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
              ),
            ]
          : [],
    );
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = Object.values(servers).at(0);
    expect(Object.keys(servers)).toHaveLength(1);
    expect(
      server?.type === "http" ? server.configurationError?.message : undefined,
    ).toMatch(/2 dbt connections/);
  });

  it("adds the account's dbt MCP from the organization's dbt connection", async () => {
    resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) =>
        provider === "dbt"
          ? [
              {
                id: "dbt-org",
                provider: "dbt",
                status: "connected",
                ownerEmail: "admin@example.com",
                config: {
                  semanticLayerBaseUrl:
                    "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
                  semanticLayerEnvironmentId: "166567",
                },
                credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
                explicitGrant: null,
              },
            ]
          : [],
    );
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = Object.values(servers).at(0);
    expect(server).toMatchObject({
      type: "http",
      url: "https://ab123.us1.dbt.com/api/ai/v1/mcp/",
      headers: { "x-dbt-prod-environment-id": "166567" },
      workspaceConnection: {
        provider: "dbt",
        connectionId: "dbt-org",
        token: "bearer",
        endpoint: "https://ab123.us1.dbt.com/api/ai/v1/mcp/",
      },
    });
    expect(server).not.toHaveProperty("headers.Authorization");
  });
});

describe("a registered provider", () => {
  const ENDPOINT = "https://mcp.example.test/account-1/";
  const credentialProblem = vi.fn();
  const exampleConnection = (
    id: string,
    endpoint: string | null = ENDPOINT,
  ) => ({
    id,
    provider: "example",
    status: "connected",
    ownerEmail: "admin@example.com",
    config: endpoint ? { endpoint } : {},
  });
  const exampleKey = (url: string) =>
    mergedConfigKey(
      "user",
      { id: "x", name: "example", url, createdAt: 0 },
      alice.userEmail,
    );

  beforeAll(() => {
    registerWorkspaceConnectionMcpProvider({
      provider: "example" as ProviderApiId,
      token: "bearer",
      qualifies: (connection) => typeof connection.config.endpoint === "string",
      url: (connection) =>
        typeof connection.config.endpoint === "string"
          ? connection.config.endpoint
          : null,
      headers: (connection) => ({
        "x-example-mode": "read-only",
        "x-example-account": String(connection.config.account ?? "acct-1"),
      }),
      credentialProblem,
      description: "example through the organization's connection",
      connectionNoun: "example",
    });
  });
  beforeEach(() => {
    credentialProblem.mockReset().mockResolvedValue(null);
  });
  const onlyExample = (connections: unknown[]) =>
    resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) =>
        provider === "example" ? connections : [],
    );

  it("adds the connection's endpoint with its headers and no stored token", async () => {
    onlyExample([exampleConnection("example-org")]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = servers[exampleKey(ENDPOINT)];
    expect(server).toMatchObject({
      type: "http",
      url: ENDPOINT,
      headers: { "x-example-mode": "read-only", "x-example-account": "acct-1" },
      workspaceConnection: {
        provider: "example",
        connectionId: "example-org",
        token: "bearer",
        endpoint: ENDPOINT,
        endpointHeaders: {
          "x-example-mode": "read-only",
          "x-example-account": "acct-1",
        },
      },
    });
    expect(JSON.stringify(server)).not.toMatch(/authorization/i);
    expect(credentialProblem).toHaveBeenCalledWith({
      connection: expect.objectContaining({ id: "example-org" }),
      orgId: "org-1",
    });
  });

  it("reports a credential problem on the server instead of adding a broken one", async () => {
    onlyExample([exampleConnection("example-org")]);
    credentialProblem.mockResolvedValueOnce("The token is no longer saved.");
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = servers[exampleKey(ENDPOINT)];
    expect(server).not.toHaveProperty("workspaceConnection");
    expect(
      server.type === "http" ? server.configurationError?.message : undefined,
    ).toBe("The token is no longer saved.");

    credentialProblem.mockRejectedValueOnce(new Error("secrets down"));
    const unchecked: Record<string, McpServerConfig> = {};
    await addWorkspaceConnectionMcpServers(unchecked, alice);
    const uncheckedServer = unchecked[exampleKey(ENDPOINT)];
    expect(
      uncheckedServer.type === "http"
        ? uncheckedServer.configurationError?.message
        : undefined,
    ).toBe("The example connection's token could not be checked.");
  });

  it("reports an unreadable connection whose endpoint is unknown instead of leaving it out", async () => {
    resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) => {
        if (provider === "example") throw new Error("db down");
        return [];
      },
    );
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    const server = Object.values(servers).at(0);
    expect(Object.keys(servers)).toHaveLength(1);
    expect(server).not.toHaveProperty("workspaceConnection");
    expect(
      server?.type === "http" ? server.configurationError?.message : undefined,
    ).toBe("The example workspace connection could not be read.");
  });

  it("reports every provider whose connections could not be read, not just the first", async () => {
    resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) => {
        if (provider === "example" || provider === "dbt") {
          throw new Error("db down");
        }
        return [];
      },
    );
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(
      Object.values(servers)
        .map((server) =>
          server.type === "http" ? server.configurationError?.message : "",
        )
        .sort(),
    ).toEqual([
      "The dbt workspace connection could not be read.",
      "The example workspace connection could not be read.",
    ]);
  });

  it("adds nothing for a connection that does not qualify", async () => {
    onlyExample([exampleConnection("example-org", null)]);
    const servers: Record<string, McpServerConfig> = {};

    await addWorkspaceConnectionMcpServers(servers, alice);

    expect(servers).toEqual({});
  });

  it("withholds the bearer once the connection points elsewhere, changes its headers, or is not connected", async () => {
    resolveProviderApiBearerToken.mockResolvedValue("service-token");
    const auth = {
      provider: "example" as ProviderApiId,
      connectionId: "example-org",
      ownerEmail: "alice@example.com",
      orgId: "org-1",
      appId: "analytics",
      token: "bearer" as const,
      endpoint: ENDPOINT,
      endpointHeaders: {
        "x-example-mode": "read-only",
        "x-example-account": "acct-1",
      },
    };
    onlyExample([exampleConnection("example-org")]);
    await expect(resolveWorkspaceConnectionMcpBearer(auth)).resolves.toBe(
      "service-token",
    );
    expect(resolveProviderApiBearerToken).toHaveBeenCalledWith(
      expect.anything(),
      { provider: "example", connectionId: "example-org" },
    );
    expect(resolveOAuthAccessToken).not.toHaveBeenCalled();

    resolveProviderApiBearerToken.mockClear();
    onlyExample([
      exampleConnection("example-org", "https://mcp.example.test/account-2/"),
    ]);
    await expect(resolveWorkspaceConnectionMcpBearer(auth)).rejects.toThrow(
      "not connected to this MCP server",
    );
    expect(resolveProviderApiBearerToken).not.toHaveBeenCalled();

    // Same endpoint, but the connection now derives other headers.
    onlyExample([
      {
        ...exampleConnection("example-org"),
        config: { endpoint: ENDPOINT, account: "acct-2" },
      },
    ]);
    await expect(resolveWorkspaceConnectionMcpBearer(auth)).rejects.toThrow(
      "not connected to this MCP server",
    );
    expect(resolveProviderApiBearerToken).not.toHaveBeenCalled();

    // A row parked while its token was being read: the token is not returned.
    resolveWorkspaceConnectionsForApp
      .mockResolvedValueOnce([exampleConnection("example-org")])
      .mockResolvedValueOnce([
        { ...exampleConnection("example-org"), status: "checking" },
      ]);
    await expect(resolveWorkspaceConnectionMcpBearer(auth)).rejects.toThrow(
      "not connected to this MCP server",
    );
    expect(resolveProviderApiBearerToken).toHaveBeenCalledTimes(1);
    resolveProviderApiBearerToken.mockClear();

    // A row parked while its token is replaced keeps its old endpoint.
    onlyExample([{ ...exampleConnection("example-org"), status: "checking" }]);
    await expect(resolveWorkspaceConnectionMcpBearer(auth)).rejects.toThrow(
      "not connected to this MCP server",
    );
    expect(resolveProviderApiBearerToken).not.toHaveBeenCalled();
  });
});

describe("resolveWorkspaceConnectionMcpBearer", () => {
  it("resolves the owner's connection token as the owner", async () => {
    let requestUser: string | undefined;
    resolveOAuthAccessToken.mockImplementation(async () => {
      requestUser = getRequestUserEmail();
      return { accessToken: "hubspot-token" };
    });

    await expect(
      resolveWorkspaceConnectionMcpBearer({
        provider: "hubspot",
        connectionId: "hubspot-alice",
        ownerEmail: "alice@example.com",
        orgId: "org-1",
        appId: "crm",
      }),
    ).resolves.toBe("hubspot-token");

    expect(createProviderApiRuntime).toHaveBeenCalledWith({ appId: "crm" });
    expect(resolveOAuthAccessToken).toHaveBeenCalledWith({
      provider: "hubspot",
      connectionId: "hubspot-alice",
    });
    expect(requestUser).toBe("alice@example.com");
  });
});
