import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DataSourceStatusResponse } from "../app/lib/data-source-status";

const mocks = vi.hoisted(() => ({
  hasAppSecret: vi.fn(async () => true),
  resolveWorkspaceConnectionsForApp: vi.fn(
    async (_args: { provider: string }): Promise<unknown[]> => [],
  ),
  hasCredential: vi.fn(),
  getGitHubAccessToken: vi.fn(),
  tryRequestCredentialContext: vi.fn(),
  resolveAnalyticsProviderCredential: vi.fn(),
  listWorkspaceConnectionGrants: vi.fn(async () => []),
  listWorkspaceConnections: vi.fn(async () => []),
  workspaceProviderCatalog: [] as Array<Record<string, unknown>>,
  workspaceSummaryByProvider: {} as Record<string, Record<string, unknown>>,
  workspaceConnections: [] as Array<Record<string, any>>,
  workspaceGrants: [] as Array<Record<string, any>>,
  workspaceSummary: {
    appId: "analytics",
    provider: "hubspot",
    grantState: "not_connected",
    grantAvailability: "not_connected",
    grantAvailabilityMessage: "No shared hubspot workspace connection.",
    connectionCount: 0,
    grantedConnectionCount: 0,
    activeConnectionCount: 0,
    hasWorkspaceConnection: false,
    hasGrantedWorkspaceConnection: false,
    hasActiveWorkspaceConnection: false,
    connections: [],
  },
}));

vi.mock("@agent-native/core", () => ({
  defineAction: (config: unknown) => config,
}));
vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: vi.fn(
    ({ app, view, to }: { app: string; view: string; to?: string }) =>
      `/_agent-native/open?app=${app}&view=${view}&to=${encodeURIComponent(to ?? "")}`,
  ),
}));

vi.mock("@agent-native/core/connections", () => ({
  getWorkspaceConnectionProvider: (provider: string) => ({
    id: provider,
    label: provider === "hubspot" ? "HubSpot" : provider,
    description: null,
    capabilities: [],
    credentialKeys: [],
    recommendedTemplateUses: ["analytics"],
  }),
  isOwnerBoundOAuthProvider: (provider: string) =>
    provider === "bigquery" || provider === "google_sheets",
  listWorkspaceConnectionProvidersForTemplate: () =>
    mocks.workspaceProviderCatalog,
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  listWorkspaceConnectionGrants: mocks.listWorkspaceConnectionGrants,
  resolveWorkspaceConnectionsForApp: (args: { provider: string }) =>
    mocks.resolveWorkspaceConnectionsForApp(args),
  listWorkspaceConnections: mocks.listWorkspaceConnections,
  summarizeWorkspaceConnectionProviderForApp: vi.fn(
    ({
      providerId,
      connections,
    }: {
      providerId: string;
      connections: Array<Record<string, any>>;
    }) => {
      const override = mocks.workspaceSummaryByProvider[providerId];
      if (override) return { ...override, provider: providerId };
      if (providerId !== "bigquery" && providerId !== "google_sheets") {
        return { ...mocks.workspaceSummary, provider: providerId };
      }
      const providerConnections = connections.filter(
        (connection) => connection.provider === providerId,
      );
      const connected = providerConnections.some(
        (connection) => connection.status === "connected",
      );
      return {
        ...mocks.workspaceSummary,
        provider: providerId,
        grantState: connected
          ? "connected"
          : providerConnections.length > 0
            ? "granted"
            : "not_connected",
        grantAvailability:
          providerConnections.length > 0 ? "available" : "not_connected",
        connectionCount: providerConnections.length,
        grantedConnectionCount: providerConnections.length,
        activeConnectionCount: connected ? 1 : 0,
        hasWorkspaceConnection: providerConnections.length > 0,
        hasGrantedWorkspaceConnection: providerConnections.length > 0,
        hasActiveWorkspaceConnection: connected,
        connections: providerConnections.map((connection) => ({
          id: String(connection.id ?? "test-connection"),
          status: connection.status,
          grantedToApp: true,
        })),
      };
    },
  ),
}));

vi.mock("@agent-native/core/secrets", () => ({
  hasAppSecret: mocks.hasAppSecret,
}));

vi.mock("../server/lib/credentials", () => ({
  hasCredential: mocks.hasCredential,
}));

vi.mock("../server/lib/credentials-context", () => ({
  tryRequestCredentialContext: mocks.tryRequestCredentialContext,
}));

vi.mock("../server/lib/github-oauth", () => ({
  getGitHubAccessToken: mocks.getGitHubAccessToken,
}));

vi.mock("../server/lib/provider-credentials", () => ({
  ANALYTICS_APP_ID: "analytics",
  resolveAnalyticsProviderCredential: mocks.resolveAnalyticsProviderCredential,
}));

const { default: dataSourceStatus } = await import("./data-source-status");

describe("data-source-status", () => {
  it("describes readiness as configuration rather than live provider health", () => {
    expect(dataSourceStatus.description).toContain(
      "it is not a live health check",
    );
    expect(dataSourceStatus.description).toContain(
      "required local credential presence",
    );
  });

  // One granted dbt connection with the environment ID set. The token lookup
  // (hasAppSecret) decides whether it is ready.
  function mockGrantedDbtConnection() {
    mocks.workspaceProviderCatalog.push({
      id: "dbt",
      label: "dbt Cloud",
      description: null,
      capabilities: [],
      credentialKeys: [],
      recommendedTemplateUses: ["analytics"],
    });
    mocks.listWorkspaceConnections.mockResolvedValue([
      {
        id: "conn_dbt_1",
        provider: "dbt",
        status: "connected",
        config: { semanticLayerEnvironmentId: "123456" },
        credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
      },
    ] as any);
    mocks.workspaceSummaryByProvider.dbt = {
      ...mocks.workspaceSummary,
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
      connections: [
        { id: "conn_dbt_1", status: "connected", grantedToApp: true },
      ],
    };
  }

  beforeEach(() => {
    mocks.hasCredential.mockReset();
    mocks.getGitHubAccessToken.mockReset();
    mocks.tryRequestCredentialContext.mockReset();
    mocks.resolveAnalyticsProviderCredential.mockReset();
    mocks.listWorkspaceConnectionGrants.mockReset();
    mocks.listWorkspaceConnections.mockReset();
    mocks.listWorkspaceConnectionGrants.mockImplementation(
      async () => mocks.workspaceGrants,
    );
    mocks.listWorkspaceConnections.mockImplementation(
      async () => mocks.workspaceConnections,
    );
    mocks.workspaceProviderCatalog = [
      {
        id: "hubspot",
        label: "HubSpot",
        description: null,
        capabilities: [],
        credentialKeys: [],
        recommendedTemplateUses: ["analytics"],
      },
    ];
    mocks.workspaceSummaryByProvider = {};
    mocks.workspaceConnections = [];
    mocks.workspaceGrants = [];
    mocks.tryRequestCredentialContext.mockReturnValue({
      userEmail: "ada@example.com",
      orgId: "org-1",
    });
    mocks.getGitHubAccessToken.mockResolvedValue({ token: null });
    mocks.hasCredential.mockResolvedValue(false);
    mocks.hasAppSecret.mockResolvedValue(true);
    // The batch lookup sees the same rows the listing returns, filtered by provider.
    mocks.resolveWorkspaceConnectionsForApp.mockImplementation(
      async ({ provider }: { provider: string }) =>
        (await mocks.listWorkspaceConnections()).filter(
          (connection: { provider: string }) =>
            connection.provider === provider,
        ),
    );
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "not_connected",
      grantAvailability: "not_connected",
      connectionCount: 0,
      grantedConnectionCount: 0,
      activeConnectionCount: 0,
      hasWorkspaceConnection: false,
      hasGrantedWorkspaceConnection: false,
      hasActiveWorkspaceConnection: false,
    };
  });

  it("reports the built-in first-party analytics store without external credentials", async () => {
    const result = (await dataSourceStatus.run({})) as any;

    expect(result).toMatchObject({
      hasConfiguredDataSources: true,
      configuredDataSourceCount: 1,
      configuredExternalDataSourceCount: 0,
      connectedExternalDataSources: [],
      hasConnectedExternalDataSources: false,
      connectedExternalDataSourceCount: 0,
      dataSourcesSetupLink:
        "/_agent-native/open?app=analytics&view=data-sources&to=%2Fdata-sources",
      configuredDataSources: [
        {
          provider: "first-party",
          label: "First-party Analytics",
          via: "built-in",
          queryAction: "query-agent-native-analytics",
        },
      ],
    });
    expect(result.providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          provider: "first-party",
          configured: true,
          configuredKeys: [],
        }),
      ]),
    );
    expect(dataSourceStatus.link?.({ args: {}, result })).toEqual({
      url: result.dataSourcesSetupLink,
      label: "Open Analytics data sources",
      view: "data-sources",
    });
  });

  it("counts a connected workspace-only provider as configured", async () => {
    mockGrantedDbtConnection();

    const result = (await dataSourceStatus.run({})) as any;

    expect(result).toMatchObject({
      configuredDataSourceCount: 2,
      configuredExternalDataSourceCount: 1,
      configuredDataSources: expect.arrayContaining([
        { provider: "dbt", label: "dbt Cloud", via: "workspace" },
      ]),
      connectedExternalDataSources: [
        { provider: "dbt", label: "dbt Cloud", via: "workspace" },
      ],
      connectedExternalDataSourceCount: 1,
    });
    expect(result.providers).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ provider: "dbt" })]),
    );

    const focusedResult = (await dataSourceStatus.run({ key: "dbt" })) as any;
    expect(focusedResult).toMatchObject({
      configuredDataSourceCount: 2,
      configuredExternalDataSourceCount: 1,
      configuredDataSources: [
        expect.objectContaining({ provider: "first-party", via: "built-in" }),
        { provider: "dbt", label: "dbt Cloud", via: "workspace" },
      ],
      connectedExternalDataSources: [
        { provider: "dbt", label: "dbt Cloud", via: "workspace" },
      ],
      connectedExternalDataSourceCount: 1,
    });
  });

  it("does not count a granted dbt row with no saved token as configured or connected", async () => {
    mockGrantedDbtConnection();
    mocks.hasAppSecret.mockResolvedValue(false);

    const result = (await dataSourceStatus.run({})) as any;

    expect(result.connectedExternalDataSources).toEqual([]);
    expect(result.configuredDataSources).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ provider: "dbt" })]),
    );
    expect(result.workspaceConnections.providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "dbt",
          grantState: "connected",
          dbtReadiness: "token_missing",
          setupLink: expect.stringContaining(
            encodeURIComponent("/settings/integrations/dbt"),
          ),
        }),
      ]),
    );
  });

  it("keeps other providers when the dbt access lookup fails, and reports dbt as an error", async () => {
    mockGrantedDbtConnection();
    mocks.resolveWorkspaceConnectionsForApp.mockRejectedValueOnce(
      new Error("grant store unavailable"),
    );

    const result = (await dataSourceStatus.run({})) as any;

    expect(result.workspaceConnections.providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "dbt", dbtReadiness: "error" }),
      ]),
    );
    expect(result.hasConnectedExternalDataSources).toBeNull();
  });

  it("uses the canonical PostgreSQL source id in focused setup links", async () => {
    const result = (await dataSourceStatus.run({ key: "postgres" })) as any;
    const postgresql = result.providers.find(
      (provider: any) => provider.provider === "postgresql",
    );

    expect(postgresql).toMatchObject({
      label: "PostgreSQL",
      configured: false,
      setupLink:
        "/_agent-native/open?app=analytics&view=data-sources&to=%2Fdata-sources%3Fsource%3Dpostgresql%26returnTo%3Dask",
    });
  });

  it("treats a HubSpot private app token as configured", async () => {
    mocks.hasCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_PRIVATE_APP_TOKEN" ? true : false,
    );

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      configuredKeys: ["HUBSPOT_PRIVATE_APP_TOKEN"],
      missingRequiredKeys: [],
      setupLink:
        "/_agent-native/open?app=analytics&view=data-sources&to=%2Fdata-sources%3Fsource%3Dhubspot%26returnTo%3Dask",
    });
    expect(result).toMatchObject({
      hasConfiguredDataSources: true,
      configuredDataSourceCount: 2,
      configuredExternalDataSourceCount: 1,
      hasConnectedExternalDataSources: false,
      connectedExternalDataSourceCount: 0,
      configuredDataSources: expect.arrayContaining([
        {
          provider: "first-party",
          label: "First-party Analytics",
          via: "built-in",
          queryAction: "query-agent-native-analytics",
        },
        {
          provider: "hubspot",
          label: "HubSpot",
          via: "credentials",
        },
      ]),
    });
  });

  it("reports a key it can't decrypt without failing the other sources", async () => {
    const { AppSecretDecryptionError } =
      await import("@agent-native/core/secrets/errors");
    mocks.hasCredential.mockImplementation(async (key: string) => {
      if (key === "HUBSPOT_PRIVATE_APP_TOKEN") {
        throw new AppSecretDecryptionError({ key });
      }
      return false;
    });

    const result = (await dataSourceStatus.run({})) as DataSourceStatusResponse;

    expect(result.credentials).toContainEqual(
      expect.objectContaining({
        key: "HUBSPOT_PRIVATE_APP_TOKEN",
        configured: false,
        unreadable: true,
      }),
    );
    expect(
      result.providers?.find((provider) => provider.provider === "hubspot"),
    ).toMatchObject({
      configured: false,
      unreadableKeys: ["HUBSPOT_PRIVATE_APP_TOKEN"],
    });
    expect(result.providers?.length).toBeGreaterThan(1);
  });

  it("treats a legacy HubSpot access token as configured", async () => {
    mocks.hasCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_ACCESS_TOKEN" ? true : false,
    );

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      configuredKeys: ["HUBSPOT_ACCESS_TOKEN"],
      missingRequiredKeys: [],
      connectionHealth: "not_connected",
    });
  });

  it("keeps any-mode provider status when checking an exact legacy key", async () => {
    mocks.hasCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_ACCESS_TOKEN" ? true : false,
    );

    const result = (await dataSourceStatus.run({
      key: "HUBSPOT_ACCESS_TOKEN",
    })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      configuredKeys: ["HUBSPOT_ACCESS_TOKEN"],
      missingRequiredKeys: [],
    });
  });

  it("treats a connected HubSpot workspace connection as configured", async () => {
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      ready: true,
      connectionHealth: "connected",
      credentialsConfigured: false,
      configuredKeys: [],
      setupLink:
        "/_agent-native/open?app=analytics&view=data-sources&to=%2Fdata-sources%3Fsource%3Dhubspot%26returnTo%3Dask",
      workspaceConnection: {
        grantState: "connected",
        connectionCount: 1,
      },
    });
    expect(result.configuredDataSources).toEqual(
      expect.arrayContaining([
        {
          provider: "first-party",
          label: "First-party Analytics",
          via: "built-in",
          queryAction: "query-agent-native-analytics",
        },
        {
          provider: "hubspot",
          label: "HubSpot",
          via: "workspace",
        },
      ]),
    );
    expect(result).toMatchObject({
      configuredExternalDataSourceCount: 1,
      connectedExternalDataSources: [
        { provider: "hubspot", label: "HubSpot", via: "workspace" },
      ],
      hasConnectedExternalDataSources: true,
      connectedExternalDataSourceCount: 1,
    });
  });

  it("keeps an unhealthy HubSpot grant configured without marking it ready", async () => {
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "granted",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 0,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: false,
      statuses: ["error"],
      connections: [{ id: "analytics-grant", status: "error" }],
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      ready: false,
      connectionHealth: "error",
      credentialsConfigured: false,
      configuredKeys: [],
      workspaceConnection: {
        grantState: "granted",
        connectionCount: 1,
        activeConnectionCount: 0,
        statuses: ["error"],
      },
    });
    expect(result.configuredDataSources).toContainEqual({
      provider: "hubspot",
      label: "HubSpot",
      via: "workspace-grant",
    });
    expect(result).toMatchObject({
      configuredExternalDataSourceCount: 1,
      connectedExternalDataSources: [],
      hasConnectedExternalDataSources: false,
      connectedExternalDataSourceCount: 0,
    });
  });

  it("reports a workspace reauthorization need separately from credential readiness", async () => {
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "granted",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 0,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: false,
      statuses: ["needs_reauth"],
      connections: [{ id: "analytics-grant", status: "needs_reauth" }],
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      connectionHealth: "needs_reauth",
      workspaceConnection: { statuses: ["needs_reauth"] },
    });
  });

  it("reports a checking workspace connection separately from disconnected", async () => {
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "granted",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 0,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: false,
      statuses: ["checking"],
      connections: [{ id: "analytics-grant", status: "checking" }],
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: true,
      ready: false,
      connectionHealth: "checking",
      workspaceConnection: { statuses: ["checking"] },
    });
  });

  it("does not label an unavailable workspace inventory as provider health error", async () => {
    mocks.listWorkspaceConnections.mockRejectedValueOnce(
      new Error("Workspace connection inventory unavailable"),
    );

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot).toMatchObject({
      configured: null,
      ready: null,
      connectionHealth: "unknown",
    });
    expect(result.workspaceConnections).toMatchObject({
      available: false,
      error: "Workspace connection inventory unavailable",
    });
  });

  it("does not describe optional-only credentials as configured credentials", async () => {
    mocks.workspaceProviderCatalog.push({
      id: "bigquery",
      label: "BigQuery",
      description: null,
      capabilities: [],
      credentialKeys: [],
      recommendedTemplateUses: ["analytics"],
    });
    mocks.hasCredential.mockImplementation(
      async (key: string) => key === "ANALYTICS_BIGQUERY_EVENTS_TABLE",
    );
    mocks.workspaceSummaryByProvider.bigquery = {
      ...mocks.workspaceSummary,
      provider: "bigquery",
      grantState: "granted",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 0,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: false,
      statuses: ["error"],
      connections: [{ id: "analytics-grant", status: "error" }],
    };

    const result = (await dataSourceStatus.run({})) as any;
    const bigquery = result.providers.find(
      (provider: any) => provider.provider === "bigquery",
    );

    expect(bigquery).toMatchObject({
      configured: false,
      ready: false,
      credentialsConfigured: false,
      configuredKeys: ["ANALYTICS_BIGQUERY_EVENTS_TABLE"],
    });
    expect(result.configuredDataSources).toContainEqual({
      provider: "bigquery",
      label: "BigQuery",
      via: "workspace-grant",
    });
    expect(result.configuredDataSources).not.toContainEqual(
      expect.objectContaining({ via: "credentials-and-workspace-grant" }),
    );
  });

  it("excludes health from workspace connections not granted to Analytics", async () => {
    mocks.workspaceSummaryByProvider.hubspot = {
      ...mocks.workspaceSummary,
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 2,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      ungrantedConnectionCount: 1,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
      statuses: ["connected", "error"],
      connections: [{ id: "analytics-grant", status: "connected" }],
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    const hubspot = result.providers.find(
      (provider: any) => provider.provider === "hubspot",
    );

    expect(hubspot.workspaceConnection.statuses).toEqual(["connected"]);
    expect(hubspot.workspaceConnection.statuses).not.toContain("error");
  });

  it("scopes the connected-source summary to the requested provider", async () => {
    mocks.listWorkspaceConnections.mockResolvedValue([
      { provider: "bigquery" },
    ] as any);
    mocks.workspaceSummaryByProvider.bigquery = {
      ...mocks.workspaceSummary,
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
    };

    const focused = (await dataSourceStatus.run({ key: "hubspot" })) as any;
    expect(focused).toMatchObject({
      connectedExternalDataSources: [],
      hasConnectedExternalDataSources: false,
      connectedExternalDataSourceCount: 0,
    });

    const unfiltered = (await dataSourceStatus.run({})) as any;
    expect(unfiltered).toMatchObject({
      connectedExternalDataSources: [
        { provider: "bigquery", label: "bigquery", via: "workspace" },
      ],
      hasConnectedExternalDataSources: true,
      connectedExternalDataSourceCount: 1,
    });
  });

  it("keeps configured credentials separate from a healthy workspace connection", async () => {
    mocks.hasCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_PRIVATE_APP_TOKEN" ? true : false,
    );
    mocks.workspaceSummary = {
      ...mocks.workspaceSummary,
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 1,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
    };

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;

    expect(result.configuredDataSources).toContainEqual({
      provider: "hubspot",
      label: "HubSpot",
      via: "credentials-and-workspace",
    });
    expect(result).toMatchObject({
      configuredExternalDataSourceCount: 1,
      connectedExternalDataSources: [
        { provider: "hubspot", label: "HubSpot", via: "workspace" },
      ],
      hasConnectedExternalDataSources: true,
      connectedExternalDataSourceCount: 1,
    });
  });

  it("reports connection status as unknown when the workspace lookup fails", async () => {
    mocks.hasCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_PRIVATE_APP_TOKEN" ? true : false,
    );
    mocks.listWorkspaceConnections.mockRejectedValueOnce(
      new Error("workspace lookup unavailable"),
    );

    const result = (await dataSourceStatus.run({ key: "hubspot" })) as any;

    expect(result).toMatchObject({
      configuredExternalDataSourceCount: 1,
      connectedExternalDataSources: [],
      hasConnectedExternalDataSources: null,
      connectedExternalDataSourceCount: 0,
      workspaceConnections: {
        available: false,
        error: "workspace lookup unavailable",
      },
    });
  });

  it("does not count another member's BigQuery OAuth grant as configured", async () => {
    mocks.workspaceConnections = [
      {
        id: "bigquery-bob",
        provider: "bigquery",
        ownerEmail: "bob@example.com",
        status: "connected",
        config: { credentialMode: "oauth" },
        credentialRefs: [],
      },
    ];
    mocks.hasCredential.mockImplementation(async () => false);

    const result = (await dataSourceStatus.run({ key: "bigquery" })) as any;
    const bigquery = result.providers.find(
      (provider: any) => provider.provider === "bigquery",
    );
    const workspaceBigQuery = result.workspaceConnections.providers.find(
      (provider: any) => provider.id === "bigquery",
    );

    expect(bigquery).toMatchObject({
      configured: false,
      missingRequiredKeys: [
        "BIGQUERY_PROJECT_ID",
        "GOOGLE_APPLICATION_CREDENTIALS_JSON or BigQuery OAuth connection",
      ],
      workspaceConnection: {
        grantState: "not_connected",
        connectionCount: 0,
      },
    });
    expect(workspaceBigQuery).toMatchObject({
      grantState: "not_connected",
      connectionCount: 0,
    });
  });

  it("shows Sheets export connected only to the member whose Drive it writes to", async () => {
    mocks.workspaceProviderCatalog.push({
      id: "google_sheets",
      label: "Google Sheets",
      description: null,
      capabilities: [],
      credentialKeys: [],
      recommendedTemplateUses: ["analytics"],
    });
    mocks.workspaceConnections = [
      {
        id: "sheets-bob",
        provider: "google_sheets",
        ownerEmail: "bob@example.com",
        status: "connected",
        config: {
          credentialMode: "oauth",
          workspaceConnectionScope: "organization",
        },
        credentialRefs: [],
      },
    ];

    const sheetsStatus = async () => {
      const result = (await dataSourceStatus.run({})) as {
        workspaceConnections: { providers: Array<{ id: string }> };
      };
      return result.workspaceConnections.providers.find(
        (provider) => provider.id === "google_sheets",
      );
    };

    expect(await sheetsStatus()).toMatchObject({
      grantState: "not_connected",
      connectionCount: 0,
    });

    mocks.workspaceConnections[0].ownerEmail = "ada@example.com";
    expect(await sheetsStatus()).toMatchObject({
      grantState: "connected",
      connectionCount: 1,
    });
  });

  it("counts the current user's BigQuery OAuth grant as configured", async () => {
    mocks.workspaceConnections = [
      {
        id: "bigquery-ada",
        provider: "bigquery",
        ownerEmail: "ada@example.com",
        status: "connected",
        config: { credentialMode: "oauth" },
        credentialRefs: [],
      },
    ];
    mocks.hasCredential.mockImplementation(
      async (key: string) => key === "BIGQUERY_PROJECT_ID",
    );

    const result = (await dataSourceStatus.run({ key: "bigquery" })) as any;
    const bigquery = result.providers.find(
      (provider: any) => provider.provider === "bigquery",
    );

    expect(bigquery).toMatchObject({
      configured: true,
      missingRequiredKeys: [],
      workspaceConnection: {
        grantState: "connected",
        connectionCount: 1,
      },
    });
  });

  it("keeps local BigQuery service-account configuration available", async () => {
    mocks.workspaceConnections = [
      {
        id: "bigquery-bob",
        provider: "bigquery",
        ownerEmail: "bob@example.com",
        status: "connected",
        config: { credentialMode: "oauth" },
        credentialRefs: [],
      },
    ];
    mocks.hasCredential.mockImplementation(
      async (key: string) =>
        key === "BIGQUERY_PROJECT_ID" ||
        key === "GOOGLE_APPLICATION_CREDENTIALS_JSON",
    );

    const result = (await dataSourceStatus.run({ key: "bigquery" })) as any;
    const bigquery = result.providers.find(
      (provider: any) => provider.provider === "bigquery",
    );

    expect(bigquery).toMatchObject({
      configured: true,
      missingRequiredKeys: [],
      workspaceConnection: {
        grantState: "not_connected",
        connectionCount: 0,
      },
    });
  });
});
