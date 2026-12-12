import { beforeEach, describe, expect, it, vi } from "vitest";

const hasAppSecret = vi.hoisted(() => vi.fn());

vi.mock("../../secrets/storage.js", () => ({ hasAppSecret }));

const { dbtCloudMcpProvider } = await import("./dbt-cloud.js");

function connection(overrides: Record<string, unknown> = {}) {
  return {
    id: "dbt-org",
    provider: "dbt",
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
  } as unknown as Parameters<typeof dbtCloudMcpProvider.url>[0];
}

describe("dbtCloudMcpProvider", () => {
  beforeEach(() => {
    hasAppSecret.mockReset().mockResolvedValue(true);
  });

  it("points at the account's MCP with the environment header and read-only toolsets", () => {
    expect(dbtCloudMcpProvider.url(connection())).toBe(
      "https://ab123.us1.dbt.com/api/ai/v1/mcp/",
    );
    expect(dbtCloudMcpProvider.headers?.(connection())).toEqual({
      "x-dbt-prod-environment-id": "166567",
      "x-dbt-disable-toolsets": "semantic_layer,admin_api,sql",
    });
    expect(
      dbtCloudMcpProvider.url(
        connection({
          config: {
            semanticLayerBaseUrl: "https://example.com/api/graphql",
            semanticLayerEnvironmentId: "166567",
          },
        }),
      ),
    ).toBeNull();
  });

  it("qualifies only a connection with a numeric environment and a token ref", () => {
    expect(dbtCloudMcpProvider.qualifies(connection(), "anyone")).toBe(true);
    expect(
      dbtCloudMcpProvider.qualifies(
        connection({
          credentialRefs: [],
          explicitGrant: {
            credentialRefs: [{ key: "dbt_semantic_layer_token" }],
          },
        }),
        "anyone",
      ),
    ).toBe(true);
    expect(
      dbtCloudMcpProvider.qualifies(
        connection({ credentialRefs: [] }),
        "anyone",
      ),
    ).toBe(false);
    expect(
      dbtCloudMcpProvider.qualifies(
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

  it("names a deleted org token, and lets a failed lookup throw", async () => {
    const check = (orgId: string | null) =>
      dbtCloudMcpProvider.credentialProblem?.({
        connection: connection(),
        orgId,
      });

    await expect(check("org-1")).resolves.toBeNull();
    expect(hasAppSecret).toHaveBeenCalledWith({
      key: "DBT_SEMANTIC_LAYER_TOKEN",
      scope: "org",
      scopeId: "org-1",
    });

    hasAppSecret.mockResolvedValueOnce(false);
    await expect(check("org-1")).resolves.toMatch(/no longer saved/);
    await expect(check(null)).resolves.toMatch(/no longer saved/);

    hasAppSecret.mockRejectedValueOnce(new Error("secrets down"));
    await expect(check("org-1")).rejects.toThrow("secrets down");
  });
});
