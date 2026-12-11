import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hasAppSecret: vi.fn(),
  registerWorkspaceConnectionMcpProvider: vi.fn(),
}));

vi.mock("@agent-native/core/secrets", () => ({
  hasAppSecret: mocks.hasAppSecret,
}));
vi.mock("@agent-native/core/mcp-client", () => ({
  registerWorkspaceConnectionMcpProvider:
    mocks.registerWorkspaceConnectionMcpProvider,
}));

const { dbtMcpProvider } = await import("./dbt-mcp");

function connection(overrides: Record<string, unknown> = {}) {
  return {
    id: "dbt-org",
    provider: "dbt",
    label: "dbt Cloud",
    status: "connected",
    ownerEmail: "admin@example.test",
    config: {
      semanticLayerBaseUrl:
        "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
      semanticLayerEnvironmentId: "166567",
    },
    credentialRefs: [{ key: "DBT_SEMANTIC_LAYER_TOKEN" }],
    explicitGrant: null,
    ...overrides,
  } as unknown as Parameters<typeof dbtMcpProvider.url>[0];
}

describe("dbtMcpProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasAppSecret.mockResolvedValue(true);
  });

  it("points at the account's MCP with the environment header and read-only toolsets", () => {
    expect(dbtMcpProvider.url(connection())).toBe(
      "https://ab123.us1.dbt.com/api/ai/v1/mcp/",
    );
    expect(dbtMcpProvider.headers?.(connection())).toEqual({
      "x-dbt-prod-environment-id": "166567",
      "x-dbt-disable-toolsets": "semantic_layer,admin_api,sql",
    });
    expect(
      dbtMcpProvider.url(
        connection({
          config: {
            semanticLayerBaseUrl: "https://example.com/api/graphql",
            semanticLayerEnvironmentId: "166567",
          },
        }),
      ),
    ).toBeNull();
  });

  it("qualifies only a connection Settings would call ready", () => {
    expect(dbtMcpProvider.qualifies(connection(), "anyone")).toBe(true);
    expect(
      dbtMcpProvider.qualifies(connection({ credentialRefs: [] }), "anyone"),
    ).toBe(false);
    expect(
      dbtMcpProvider.qualifies(
        connection({
          config: {
            semanticLayerBaseUrl:
              "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
            semanticLayerEnvironmentId: "prod",
          },
        }),
        "anyone",
      ),
    ).toBe(false);
  });

  it("names a deleted org token, and throws when the lookup fails", async () => {
    const check = (orgId: string | null) =>
      dbtMcpProvider.credentialProblem?.({ connection: connection(), orgId });

    await expect(check("org-1")).resolves.toBeNull();
    expect(mocks.hasAppSecret).toHaveBeenCalledWith({
      key: "DBT_SEMANTIC_LAYER_TOKEN",
      scope: "org",
      scopeId: "org-1",
    });

    mocks.hasAppSecret.mockResolvedValueOnce(false);
    await expect(check("org-1")).resolves.toMatch(/no longer saved/);
    await expect(check(null)).resolves.toMatch(/no longer saved/);

    mocks.hasAppSecret.mockRejectedValueOnce(new Error("secrets down"));
    await expect(check("org-1")).rejects.toThrow(
      "The dbt token lookup failed.",
    );
  });

  it("is registered by the Analytics server plugin", async () => {
    await import("../plugins/dbt-mcp");

    expect(mocks.registerWorkspaceConnectionMcpProvider).toHaveBeenCalledWith(
      dbtMcpProvider,
    );
  });
});
