import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveCredential = vi.fn();
const requireRequestCredentialContext = vi.fn();
const resolveAnalyticsProviderCredential = vi.fn();
const isBlockedExtensionUrlWithDns = vi.fn();
const createSsrfSafeDispatcher = vi.fn();
const getAccessToken = vi.fn();
const signRs256Jwt = vi.fn();
const stagingExecuteRequest = vi.fn();

vi.mock("../server/lib/credentials", () => ({
  resolveCredential,
}));

vi.mock("../server/lib/credentials-context", () => ({
  requireRequestCredentialContext,
  tryRequestCredentialContext: () => null,
}));

vi.mock("../server/lib/provider-credentials", () => ({
  ANALYTICS_APP_ID: "analytics",
  resolveAnalyticsProviderCredential,
}));

vi.mock("@agent-native/core/extensions/url-safety", () => ({
  createSsrfSafeDispatcher,
  isBlockedExtensionUrlWithDns,
}));

vi.mock("../server/lib/gcloud", () => ({
  getAccessToken,
}));

vi.mock("../server/lib/sign-jwt", () => ({
  signRs256Jwt,
}));

vi.mock("@agent-native/core/provider-api/staging", () => ({
  stagingExecuteRequest,
}));

const { default: providerApiCatalog } = await import("./provider-api-catalog");
const { default: providerApiDocs } = await import("./provider-api-docs");
const { default: providerApiRequest } = await import("./provider-api-request");

describe("provider API escape hatch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resolveCredential.mockReset();
    requireRequestCredentialContext.mockReset();
    resolveAnalyticsProviderCredential.mockReset();
    isBlockedExtensionUrlWithDns.mockReset();
    createSsrfSafeDispatcher.mockReset();
    getAccessToken.mockReset();
    signRs256Jwt.mockReset();
    stagingExecuteRequest.mockReset();

    requireRequestCredentialContext.mockReturnValue({
      userEmail: "ada@example.com",
      orgId: "org-1",
    });
    // provider-api-request is privileged: it runs only for a signed-in caller.
    vi.stubEnv("AGENT_USER_EMAIL", "ada@example.com");
    isBlockedExtensionUrlWithDns.mockResolvedValue(false);
    createSsrfSafeDispatcher.mockResolvedValue(null);
    resolveCredential.mockResolvedValue(null);
    resolveAnalyticsProviderCredential.mockResolvedValue(null);
  });

  it("keeps dbt out of the generic request, catalog, and docs schemas", () => {
    expect(
      providerApiRequest.schema.safeParse({
        provider: "dbt",
        path: "/api/graphql",
      }).success,
    ).toBe(false);
    expect(
      providerApiCatalog.schema.safeParse({ provider: "dbt" }).success,
    ).toBe(false);
    expect(providerApiDocs.schema.safeParse({ provider: "dbt" }).success).toBe(
      false,
    );
  });

  it("omits dbt from the generic provider catalog", async () => {
    const result = (await providerApiCatalog.run({})) as Record<string, any>;

    expect(result.providers.map(({ id }: { id: string }) => id)).not.toContain(
      "dbt",
    );
  });

  it("lists provider docs, examples, and auth metadata without secrets", async () => {
    const result = (await providerApiCatalog.run({
      provider: "hubspot",
    })) as Record<string, any>;

    expect(result.providers).toHaveLength(1);
    expect(result.providers[0]).toMatchObject({
      id: "hubspot",
      auth: "oauth-bearer:hubspot-or-bearer-key:HUBSPOT_PRIVATE_APP_TOKEN,HUBSPOT_ACCESS_TOKEN",
      credentialKeys: ["HUBSPOT_PRIVATE_APP_TOKEN", "HUBSPOT_ACCESS_TOKEN"],
    });
    expect(result.providers[0].docsUrls[0]).toContain("hubspot");
    expect(JSON.stringify(result)).not.toContain("secret-token");
  });

  it("exposes FullStory structured reads alongside its MCP replay path", async () => {
    const result = (await providerApiCatalog.run({
      provider: "fullstory",
    })) as Record<string, any>;

    expect(result.providers[0]).toMatchObject({
      id: "fullstory",
      defaultBaseUrl: "https://api.fullstory.com",
      auth: "basic",
      credentialKeys: ["FULLSTORY_API_KEY"],
      allowedHostSuffixes: ["fullstory.com"],
      examples: expect.arrayContaining([
        expect.objectContaining({ path: "/sessions/v2" }),
        expect.objectContaining({ path: "/v2/sessions/{sessionId}/events" }),
      ]),
    });
    expect(result.providers[0].notes.join(" ")).toContain(
      "connected FullStory MCP",
    );
  });

  it("returns reusable corpus recipes for providers that define raw body search patterns", async () => {
    const result = (await providerApiCatalog.run({
      provider: "gong",
    })) as Record<string, any>;

    expect(result.providers[0].corpusRecipes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.stringContaining(
            "Stage Gong calls with configured keyword tracker hits",
          ),
          request: {
            method: "POST",
            path: "/calls/extensive",
            body: expect.objectContaining({
              contentSelector: {
                exposedFields: {
                  content: {
                    trackers: true,
                    trackerOccurrences: true,
                  },
                },
              },
            }),
          },
          pagination: expect.objectContaining({
            itemsPath: "calls",
            nextCursorPath: "records.cursor",
            cursorBodyPath: "cursor",
          }),
        }),
        expect.objectContaining({
          label: expect.stringContaining("Batch-search Gong call transcripts"),
          request: {
            method: "POST",
            path: "/calls/transcript",
            body: { filter: { callIds: [] } },
          },
          batch: expect.objectContaining({
            itemBodyPath: "filter.callIds",
            responseItemsPath: "callTranscripts",
          }),
          search: expect.objectContaining({
            textPaths: expect.arrayContaining(["transcript"]),
            idPaths: ["callId"],
          }),
        }),
      ]),
    );
    expect(JSON.stringify(result)).not.toContain("secret-token");
  });

  it("routes Slack and Notion exhaustive reads through paginated corpus recipes", async () => {
    const slack = (await providerApiCatalog.run({
      provider: "slack",
    })) as Record<string, any>;
    const notion = (await providerApiCatalog.run({
      provider: "notion",
    })) as Record<string, any>;

    expect(slack.providers[0].corpusRecipes[0]).toMatchObject({
      request: { method: "GET", path: "/conversations.history" },
      pagination: {
        itemsPath: "messages",
        nextCursorPath: "response_metadata.next_cursor",
        cursorParam: "cursor",
      },
    });
    expect(notion.providers[0].corpusRecipes[0]).toMatchObject({
      request: { method: "POST", path: "/data_sources/<data-source-id>/query" },
      pagination: {
        itemsPath: "results",
        nextCursorPath: "next_cursor",
        cursorBodyPath: "start_cursor",
      },
    });
  });

  it("makes arbitrary authenticated provider requests and redacts secrets", async () => {
    const dispatcher = { dispatch: vi.fn() };
    createSsrfSafeDispatcher.mockResolvedValue(dispatcher);
    resolveAnalyticsProviderCredential.mockResolvedValue({
      value: "hub-token",
      key: "HUBSPOT_PRIVATE_APP_TOKEN",
      provider: "hubspot",
      source: "workspace_connection",
      connectionId: "conn-1",
      connectionLabel: "Team HubSpot",
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, echo: "hub-token" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const result = (await providerApiRequest.run({
      provider: "hubspot",
      method: "POST",
      path: "/crm/v3/objects/deals/search",
      query: { archived: false },
      body: {
        filterGroups: [
          {
            filters: [
              {
                propertyName: "products",
                operator: "CONTAINS_TOKEN",
                value: "Publish",
              },
            ],
          },
        ],
      },
      connectionId: "conn-1",
    })) as Record<string, any>;

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.hubapi.com/crm/v3/objects/deals/search?archived=false",
      expect.objectContaining({
        dispatcher,
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer hub-token",
          "Content-Type": "application/json",
        }),
      }),
    );
    expect(result.request.credentialSources[0]).toMatchObject({
      key: "HUBSPOT_PRIVATE_APP_TOKEN",
      source: "workspace_connection",
      connectionId: "conn-1",
    });
    expect(resolveAnalyticsProviderCredential).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "hubspot",
        keys: ["HUBSPOT_PRIVATE_APP_TOKEN"],
        connectionId: "conn-1",
      }),
    );
    expect(result.response.json).toEqual({ ok: true, echo: "[redacted]" });
    expect(JSON.stringify(result)).not.toContain("hub-token");
  });

  it("rejects absolute URLs outside the provider host", async () => {
    await expect(
      providerApiRequest.run({
        provider: "hubspot",
        method: "GET",
        path: "https://example.com/crm/v3/objects/deals",
      }),
    ).rejects.toThrow(/provider host/i);
  });

  it("accepts Gong POST-body cursor pagination for staged corpus reads", async () => {
    stagingExecuteRequest.mockResolvedValue({
      dataset: {
        id: "ds_analytics_ada_gong_calls",
        name: "gong_calls",
        rowCount: 2,
        columns: ["id", "title"],
        sampleRows: [],
      },
      pages: 2,
      rows: 2,
      truncated: false,
    });

    const result = await runWithRequestContext(
      { userEmail: "ada@example.com", orgId: "org-1" },
      () =>
        providerApiRequest.run({
          provider: "gong",
          method: "POST",
          path: "/calls/extensive",
          body: {
            filter: { fromDateTime: "2026-01-01T00:00:00.000Z" },
            contentSelector: { exposedFields: { parties: true } },
          },
          stageAs: "gong_calls",
          itemsPath: "calls",
          pagination: {
            nextCursorPath: "records.cursor",
            cursorBodyPath: "cursor",
            maxPages: 10,
          },
          fetchAllPages: {
            cursorPath: "records.cursor",
            cursorBodyPath: "cursor",
            itemsPath: "calls",
          },
        }),
    );

    expect(result).toMatchObject({ dataset: { name: "gong_calls" } });
    expect(stagingExecuteRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "gong",
        method: "POST",
        path: "/calls/extensive",
        stageAs: "gong_calls",
        itemsPath: "calls",
        pagination: {
          nextCursorPath: "records.cursor",
          cursorBodyPath: "cursor",
          maxPages: 10,
        },
      }),
      expect.any(Function),
      { appId: "analytics", ownerEmail: "ada@example.com", orgId: "org-1" },
    );
  });
});
