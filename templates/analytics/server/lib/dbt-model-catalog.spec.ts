import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveWorkspaceConnectionsForApp: vi.fn(),
  executeProviderApiRequest: vi.fn(),
  readAppSecretVersion: vi.fn(),
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  resolveWorkspaceConnectionsForApp: mocks.resolveWorkspaceConnectionsForApp,
}));
vi.mock("./provider-api.js", () => ({
  executeProviderApiRequest: mocks.executeProviderApiRequest,
}));
vi.mock("./provider-credentials.js", () => ({ ANALYTICS_APP_ID: "analytics" }));
vi.mock("@agent-native/core/secrets", () => ({
  readAppSecretVersion: mocks.readAppSecretVersion,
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
      semanticLayerBaseUrl:
        "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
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
    mocks.readAppSecretVersion.mockResolvedValue("token-v1");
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
              // oracle-change: a model without database and schema is not a queryable table, so it has no relation.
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

  it("counts an unconfigured connection beside a read one against coverage", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      connection(),
      connection({
        id: "conn-staging",
        label: "Staging dbt",
        credentialRefs: [],
      }),
    ]);
    mocks.executeProviderApiRequest.mockResolvedValueOnce(
      modelPage(
        [{ uniqueId: "model.shop.fct_orders", name: "fct_orders" }],
        null,
      ),
    );

    const search = searchDbtModels(
      await loadDbtModelCatalog({ orgId: "org-1" }),
      "orders",
    );

    expect(search.status).toBe("partial");
    expect(search.connections).toEqual([
      { id: "conn-prod", label: "Prod dbt", status: "ready" },
      expect.objectContaining({ id: "conn-staging", status: "failed" }),
    ]);
  });

  it("says what setup each connection is missing when none is ready", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      connection({ credentialRefs: [] }),
    ]);

    const search = searchDbtModels(
      await loadDbtModelCatalog({ orgId: "org-1" }),
      "orders",
    );

    expect(search.status).toBe("not-configured");
    expect(search.connections).toEqual([
      expect.objectContaining({
        id: "conn-prod",
        status: "failed",
        message: expect.any(String),
      }),
    ]);
    expect(mocks.executeProviderApiRequest).not.toHaveBeenCalled();
  });

  it("remembers a failed read briefly instead of refetching on every search", async () => {
    mocks.executeProviderApiRequest.mockResolvedValue({
      response: { ok: false, status: 503, json: {} },
    });

    await loadDbtModelCatalog({ orgId: "org-1" });
    const again = await loadDbtModelCatalog({ orgId: "org-1" });

    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(1);
    expect(again).toMatchObject({ catalogs: [{ status: "failed" }] });
  });

  it("keeps each environment's copy of a model as its own result, and flags dropped columns", () => {
    const fctOrders = (relation: string) => ({
      uniqueId: "model.shop.fct_orders",
      name: "fct_orders",
      relation,
      columns: [],
    });
    const search = searchDbtModels(
      {
        status: "loaded",
        catalogs: [
          {
            status: "ready",
            connection: { id: "conn-prod", label: "Prod dbt" },
            models: [fctOrders("prod.marts.fct_orders")],
          },
          {
            status: "ready",
            connection: { id: "conn-staging", label: "Staging dbt" },
            models: [
              {
                ...fctOrders("staging.marts.fct_orders"),
                columnsTruncated: true,
              },
            ],
          },
        ],
      },
      "orders",
    );

    expect(search.status).toBe("partial");
    expect(search.matches).toEqual([
      expect.objectContaining({
        relation: "prod.marts.fct_orders",
        connection: { id: "conn-prod", label: "Prod dbt" },
      }),
      expect.objectContaining({
        relation: "staging.marts.fct_orders",
        connection: { id: "conn-staging", label: "Staging dbt" },
        columnsTruncated: true,
      }),
    ]);
  });

  it("asks again with a smaller page when one is over the response cap, for that page only", async () => {
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce({
        response: { ok: true, status: 200, json: {}, truncated: true },
      })
      .mockResolvedValueOnce(
        modelPage(
          [{ uniqueId: "model.shop.fct_orders", name: "fct_orders" }],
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

    expect(
      mocks.executeProviderApiRequest.mock.calls.map(
        ([args]) => args.body.variables.first,
      ),
    ).toEqual([100, 25, 100]);
    expect(lookup).toMatchObject({
      catalogs: [
        {
          status: "ready",
          models: [{ name: "fct_orders" }, { name: "dim_users" }],
        },
      ],
    });
  });

  it("reads the catalog again once the org token is replaced", async () => {
    mocks.executeProviderApiRequest.mockResolvedValue(
      modelPage(
        [{ uniqueId: "model.shop.fct_orders", name: "fct_orders" }],
        null,
      ),
    );

    await loadDbtModelCatalog({ orgId: "org-1" });
    await loadDbtModelCatalog({ orgId: "org-1" });
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(1);

    mocks.readAppSecretVersion.mockResolvedValue("token-v2");
    await loadDbtModelCatalog({ orgId: "org-1" });
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(2);
  });

  it("keeps the models it read when the catalog deadline passes", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(deadline.signal);
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce(
        modelPage(
          [{ uniqueId: "model.shop.fct_orders", name: "fct_orders" }],
          "cursor-1",
        ),
      )
      .mockImplementationOnce(async () => {
        deadline.abort();
        throw new DOMException("The operation timed out.", "TimeoutError");
      });

    const lookup = await loadDbtModelCatalog({ orgId: "org-1" });

    expect(lookup).toMatchObject({
      catalogs: [{ status: "truncated", models: [{ name: "fct_orders" }] }],
    });
  });
});
