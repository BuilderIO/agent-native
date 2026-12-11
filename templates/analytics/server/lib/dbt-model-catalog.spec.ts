import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveWorkspaceConnectionsForApp: vi.fn(),
  executeProviderApiRequest: vi.fn(),
  hasAppSecret: vi.fn(),
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  resolveWorkspaceConnectionsForApp: mocks.resolveWorkspaceConnectionsForApp,
}));
vi.mock("./provider-api.js", () => ({
  executeProviderApiRequest: mocks.executeProviderApiRequest,
}));
vi.mock("./provider-credentials.js", () => ({ ANALYTICS_APP_ID: "analytics" }));
vi.mock("@agent-native/core/secrets", () => ({
  hasAppSecret: mocks.hasAppSecret,
}));

import {
  clearDbtModelCatalogCache,
  loadDbtModelCatalog,
  searchDbtModels,
} from "./dbt-model-catalog";

const DISCOVERY_URL = "https://ab123.metadata.us1.dbt.com/graphql";

function connection(overrides: Record<string, unknown> = {}) {
  return {
    id: "conn-prod",
    label: "Prod dbt",
    status: "connected",
    config: {
      semanticLayerEnvironmentId: "123",
      semanticLayerBaseUrl: "https://ab123.semantic-layer.us1.dbt.com",
    },
    credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
    ...overrides,
  };
}

function modelPage(
  nodes: Array<Record<string, unknown>>,
  endCursor: string | null,
) {
  return {
    response: {
      ok: true,
      status: 200,
      json: {
        data: {
          environment: {
            applied: {
              models: {
                edges: nodes.map((node) => ({ node })),
                pageInfo: { hasNextPage: endCursor !== null, endCursor },
              },
            },
          },
        },
      },
    },
  };
}

describe("loadDbtModelCatalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearDbtModelCatalogCache();
    mocks.hasAppSecret.mockResolvedValue(true);
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([connection()]);
  });

  it("pages every deployed model from the account's Discovery API", async () => {
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce(
        modelPage(
          [
            {
              uniqueId: "model.shop.fct_orders",
              name: "fct_orders",
              description: "One row per order.",
              database: "analytics",
              schema: "marts",
              alias: null,
              catalog: {
                columns: [
                  {
                    name: "order_total",
                    description: "Value",
                    type: "NUMERIC",
                  },
                ],
              },
            },
          ],
          "cursor-1",
        ),
      )
      .mockResolvedValueOnce(
        modelPage(
          [{ uniqueId: "model.shop.dim_users", name: "dim_users" }],
          null,
        ),
      );

    const lookup = await loadDbtModelCatalog({ orgId: "org-1" });

    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(2);
    expect(
      mocks.executeProviderApiRequest.mock.calls.map(([args]) => args),
    ).toEqual([
      expect.objectContaining({
        provider: "dbt",
        path: DISCOVERY_URL,
        connectionId: "conn-prod",
        body: expect.objectContaining({
          variables: { environmentId: "123", first: 100, after: null },
        }),
      }),
      expect.objectContaining({
        body: expect.objectContaining({
          variables: { environmentId: "123", first: 100, after: "cursor-1" },
        }),
      }),
    ]);
    expect(lookup).toEqual({
      status: "loaded",
      catalogs: [
        {
          status: "ready",
          connection: { id: "conn-prod", label: "Prod dbt" },
          models: [
            {
              uniqueId: "model.shop.fct_orders",
              name: "fct_orders",
              description: "One row per order.",
              relation: "analytics.marts.fct_orders",
              columns: [
                { name: "order_total", description: "Value", type: "NUMERIC" },
              ],
            },
            {
              uniqueId: "model.shop.dim_users",
              name: "dim_users",
              relation: "dim_users",
              columns: [],
            },
          ],
        },
      ],
    });
  });

  it("reports a failed read as unavailable, not as an empty catalog", async () => {
    mocks.executeProviderApiRequest.mockResolvedValueOnce({
      response: { ok: false, status: 401, json: {} },
    });

    const search = searchDbtModels(
      await loadDbtModelCatalog({ orgId: "org-1" }),
      "orders",
    );

    expect(search).toMatchObject({
      status: "unavailable",
      matches: [],
      connections: [
        {
          id: "conn-prod",
          status: "failed",
          message: "The dbt Discovery API request failed with HTTP 401.",
        },
      ],
    });
  });

  it("names a Semantic Layer URL that has no Discovery host instead of guessing one", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      connection({
        config: {
          semanticLayerEnvironmentId: "123",
          semanticLayerBaseUrl: "https://dbt.example.test",
        },
      }),
    ]);

    const lookup = await loadDbtModelCatalog({ orgId: "org-1" });

    expect(mocks.executeProviderApiRequest).not.toHaveBeenCalled();
    expect(lookup).toMatchObject({
      status: "loaded",
      catalogs: [
        {
          status: "failed",
          message: expect.stringContaining("dbt Cloud account host"),
        },
      ],
    });
  });

  it("ranks models by name, then description and columns", () => {
    const search = searchDbtModels(
      {
        status: "loaded",
        catalogs: [
          {
            status: "ready",
            connection: { id: "conn-prod", label: "Prod dbt" },
            models: [
              {
                uniqueId: "model.a",
                name: "dim_customers",
                columns: [{ name: "first_order_at" }],
              },
              { uniqueId: "model.b", name: "fct_orders", columns: [] },
              { uniqueId: "model.c", name: "dim_users", columns: [] },
            ],
          },
        ],
      },
      "How many orders last week?",
    );

    expect(search.matches.map((match) => match.name)).toEqual([
      "fct_orders",
      "dim_customers",
    ]);
    expect(search.matches[1]?.matchedColumns).toEqual([
      { name: "first_order_at" },
    ]);
  });
});
