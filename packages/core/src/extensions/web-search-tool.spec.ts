import { afterEach, describe, expect, it, vi } from "vitest";

import { createWebSearchToolEntry } from "./web-search-tool.js";

describe("createWebSearchToolEntry", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("resolves search provider keys concurrently before choosing a backend", async () => {
    let release: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const resolveSecret = vi.fn(async () => {
      await pending;
      return null;
    });
    const tool = createWebSearchToolEntry({
      resolveSecret,
      resolveBuilderCredentials: vi.fn().mockResolvedValue(null),
    })["web-search"];
    const result = tool.run({ query: "current docs" });
    try {
      await vi.waitFor(() => expect(resolveSecret).toHaveBeenCalledTimes(5));
    } finally {
      release();
    }
    expect(await result).toContain("No web-search backend configured");
  });

  it("uses Builder-managed web search when no BYOK backend is configured", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          text: "Builder found current docs at https://example.com/docs.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn().mockResolvedValue(null),
      resolveBuilderCredentials: vi.fn().mockResolvedValue({
        authorization: "Bearer bpk-builder",
        spaceId: "space-123",
        userId: "user-123",
      }),
      getBuilderWebSearchBaseUrl: () =>
        "https://builder.test/agent-native/web-search/v1",
      getBuilderRequestHeaders: () => ({
        "x-client-name": "@agent-native/core",
        "x-client-version": "test",
      }),
    })["web-search"];

    const result = await tool.run({ query: "current docs", count: "3" });

    expect(result).toContain("backend: Builder.io");
    expect(result).toContain("Builder found current docs");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://builder.test/agent-native/web-search/v1/search",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer bpk-builder",
          "x-builder-api-key": "space-123",
          "x-builder-user-id": "user-123",
          "x-client-name": "@agent-native/core",
        }),
      }),
    );
    expect(
      JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)),
    ).toEqual(
      expect.objectContaining({
        query: "current docs",
        count: 3,
        source: {
          appId: "agent-native",
          feature: "web-search-tool",
        },
      }),
    );
  });

  it("keeps manual Brave search ahead of Builder-managed search", async () => {
    const resolveSecret = vi.fn(async (key: string) =>
      key === "BRAVE_SEARCH_API_KEY" ? "brave-key" : null,
    );
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          web: {
            results: [
              {
                title: "Brave result",
                url: "https://example.com/brave",
                description: "Result from Brave",
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const tool = createWebSearchToolEntry({
      resolveSecret,
      resolveBuilderCredentials: vi.fn().mockResolvedValue({
        authorization: "Bearer bpk-builder",
        spaceId: "space-123",
        userId: null,
      }),
      getBuilderWebSearchBaseUrl: () =>
        "https://builder.test/agent-native/web-search/v1",
    })["web-search"];

    const result = await tool.run({ query: "current docs" });

    expect(result).toContain("backend: Brave Search");
    expect(result).toContain("Brave result");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "https://api.search.brave.com/res/v1/web/search",
    );
  });

  it("uses Firecrawl when it is the only configured BYOK key", async () => {
    const resolveSecret = vi.fn(async (key: string) =>
      key === "FIRECRAWL_API_KEY" ? "fc-key" : null,
    );
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            web: [
              {
                title: "Firecrawl result",
                url: "https://example.com/firecrawl",
                description: "Result from Firecrawl",
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const tool = createWebSearchToolEntry({
      resolveSecret,
      resolveBuilderCredentials: vi.fn().mockResolvedValue({
        authorization: "Bearer bpk-builder",
        spaceId: "space-123",
        userId: null,
      }),
      getBuilderWebSearchBaseUrl: () =>
        "https://builder.test/agent-native/web-search/v1",
    })["web-search"];

    const result = await tool.run({ query: "current docs", count: "3" });

    expect(result).toContain("backend: Firecrawl");
    expect(result).toContain("Firecrawl result");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.firecrawl.dev/v2/search",
    );
    expect(
      JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)),
    ).toEqual(expect.objectContaining({ query: "current docs", limit: 3 }));
  });

  it("uses Keenable when it is the only configured BYOK key", async () => {
    const resolveSecret = vi.fn(async (key: string) =>
      key === "KEENABLE_API_KEY" ? "keenable-key" : null,
    );
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: "Keenable result",
              url: "https://example.com/keenable",
              snippet: "Result from Keenable",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const resolveBuilderCredentials = vi.fn().mockResolvedValue({
      authorization: "Bearer bpk-builder",
      spaceId: "space-123",
      userId: null,
    });

    const tool = createWebSearchToolEntry({
      resolveSecret,
      resolveBuilderCredentials,
    })["web-search"];

    const result = await tool.run({ query: "current docs", count: "3" });

    expect(result).toContain("backend: Keenable");
    expect(result).toContain("Keenable result");
    expect(result).toContain("Result from Keenable");
    expect(resolveBuilderCredentials).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.keenable.ai/v1/search");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      "X-API-Key": "keenable-key",
      "X-Keenable-Title": "Agent-Native",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      query: "current docs",
      max_results: 3,
    });
  });

  it("reports a Keenable error status instead of returning results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("invalid key", { status: 401 })),
    );
    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn(async (key: string) =>
        key === "KEENABLE_API_KEY" ? "keenable-key" : null,
      ),
    })["web-search"];

    const result = await tool.run({ query: "current docs" });

    expect(result).toContain(
      "Web search failed (Keenable error 401: invalid key)",
    );
  });

  it("handles Keenable responses with missing results or fields", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [{}] }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn(async (key: string) =>
        key === "KEENABLE_API_KEY" ? "keenable-key" : null,
      ),
    })["web-search"];

    expect(await tool.run({ query: "current docs" })).toBe(
      'No results found for "current docs" (backend: Keenable).',
    );
    const lines = String(await tool.run({ query: "current docs" })).split("\n");
    expect(lines.slice(2, 5)).toEqual(["1. ", "   URL: ", ""]);
  });

  it("prefers Firecrawl over Keenable when both keys are set", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: { web: [] } }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn(async (key: string) =>
        key === "FIRECRAWL_API_KEY" || key === "KEENABLE_API_KEY"
          ? "key"
          : null,
      ),
    })["web-search"];

    const result = await tool.run({ query: "current docs" });

    expect(result).toContain("backend: Firecrawl");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("suggests Builder.io when no backend is configured", async () => {
    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn().mockResolvedValue(null),
      resolveBuilderCredentials: vi.fn().mockResolvedValue(null),
    })["web-search"];

    const result = await tool.run({ query: "current docs" });

    expect(result).toContain("No web-search backend configured");
    expect(result).toContain("Connect Builder.io");
    expect(result).toContain("BRAVE_SEARCH_API_KEY");
    expect(result).toContain("KEENABLE_API_KEY");
  });

  it("does not bypass resolveSecret policy with raw env fallback", async () => {
    vi.stubEnv("BRAVE_SEARCH_API_KEY", "env-brave-key");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const tool = createWebSearchToolEntry({
      resolveSecret: vi.fn().mockResolvedValue(null),
      resolveBuilderCredentials: vi.fn().mockResolvedValue(null),
    })["web-search"];

    const result = await tool.run({ query: "current docs" });

    expect(result).toContain("No web-search backend configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
