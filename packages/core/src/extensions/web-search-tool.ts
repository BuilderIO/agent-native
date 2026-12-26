import type { ActionEntry } from "../agent/production-agent.js";
import type { CredentialContext } from "../credentials/index.js";
import { frameworkMcpTools } from "../mcp/framework-tools.js";

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchToolOptions {
  resolveSecret?: (key: string) => Promise<string | null>;
  resolveCredential?: (
    key: string,
    ctx: CredentialContext,
  ) => Promise<string | undefined>;
  getCredentialContext?: () => CredentialContext | null;
  resolveBuilderCredentials?: () => Promise<BuilderWebSearchAuth | null>;
  getBuilderWebSearchBaseUrl?: () => string;
  getBuilderRequestHeaders?: () => Record<string, string>;
}

const DEFAULT_COUNT = 5;
const MAX_COUNT = 10;

interface BuilderWebSearchAuth {
  authorization: string;
  spaceId: string | null;
  userId: string | null;
}

async function resolveSearchKey(
  key: string,
  opts: WebSearchToolOptions,
): Promise<string | undefined> {
  let usedRequestScopedResolver = false;
  if (opts.resolveSecret) {
    usedRequestScopedResolver = true;
    try {
      const value = await opts.resolveSecret(key);
      if (value) return value;
    } catch {
      // Secret lookup failures are non-fatal; fall through to legacy/env.
    }
  }

  if (opts.resolveCredential && opts.getCredentialContext) {
    const ctx = opts.getCredentialContext();
    if (ctx) {
      try {
        const value = await opts.resolveCredential(key, ctx);
        if (value) return value;
      } catch {
        // Credential lookup failures are non-fatal; fall through to env.
      }
    }
  }

  if (usedRequestScopedResolver) return undefined;

  return process.env[key] || undefined;
}

async function resolveBuilderSearchCredentials(
  opts: WebSearchToolOptions,
): Promise<BuilderWebSearchAuth | null> {
  if (!opts.resolveBuilderCredentials) return null;
  return opts.resolveBuilderCredentials();
}

async function searchBrave(
  query: string,
  count: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${count}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip",
      "X-Subscription-Token": apiKey,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Brave Search error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    web?: {
      results?: Array<{
        title?: string;
        url?: string;
        description?: string;
      }>;
    };
  };
  return (data.web?.results ?? []).map((r) => ({
    title: r.title ?? "",
    url: r.url ?? "",
    snippet: r.description ?? "",
  }));
}

async function searchTavily(
  query: string,
  count: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: count,
      search_depth: "basic",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Tavily error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      content?: string;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    title: r.title ?? "",
    url: r.url ?? "",
    snippet: r.content ?? "",
  }));
}

async function searchExa(
  query: string,
  count: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  const res = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      query,
      numResults: count,
      type: "auto",
      contents: { text: { maxCharacters: 400 } },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Exa error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      text?: string;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    title: r.title ?? "",
    url: r.url ?? "",
    snippet: r.text ?? "",
  }));
}

async function searchFirecrawl(
  query: string,
  count: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  const res = await fetch("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      limit: count,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Firecrawl error ${res.status}: ${await res.text()}`);
  }
  type FirecrawlResult = { title?: string; url?: string; description?: string };
  const data = (await res.json()) as {
    data?: FirecrawlResult[] | { web?: FirecrawlResult[] };
  };
  const results = Array.isArray(data.data) ? data.data : (data.data?.web ?? []);
  return results.map((r) => ({
    title: r.title ?? "",
    url: r.url ?? "",
    snippet: r.description ?? "",
  }));
}

async function searchKeenable(
  query: string,
  count: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  const res = await fetch("https://api.keenable.ai/v1/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": apiKey,
      "X-Keenable-Title": "Agent-Native",
    },
    body: JSON.stringify({
      query,
      max_results: count,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Keenable error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      snippet?: string;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    title: r.title ?? "",
    url: r.url ?? "",
    snippet: r.snippet ?? "",
  }));
}

async function searchBuilderManaged(
  query: string,
  count: number,
  credentials: BuilderWebSearchAuth,
  opts: WebSearchToolOptions,
): Promise<string> {
  const baseUrl =
    opts.getBuilderWebSearchBaseUrl?.() ??
    process.env.BUILDER_WEB_SEARCH_BASE_URL ??
    "https://api.builder.io/agent-native/web-search/v1";
  const url = new URL(
    "search",
    baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`,
  );
  const res = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: credentials.authorization,
      ...(credentials.spaceId
        ? { "x-builder-api-key": credentials.spaceId }
        : {}),
      ...(credentials.userId
        ? { "x-builder-user-id": credentials.userId }
        : {}),
      ...(opts.getBuilderRequestHeaders?.() ?? {}),
    },
    body: JSON.stringify({
      query,
      count,
      source: {
        appId: "agent-native",
        feature: "web-search-tool",
      },
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Builder web search error ${res.status}${text ? `: ${text.slice(0, 300)}` : ""}`,
    );
  }
  const data = (await res.json()) as {
    text?: string;
  };
  const text = data.text?.trim();
  if (!text) {
    throw new Error("Builder web search returned no text.");
  }
  return text;
}

export function createWebSearchToolEntry(
  opts: WebSearchToolOptions = {},
): Record<string, ActionEntry> {
  return frameworkMcpTools({
    "web-search": {
      tool: {
        description:
          "Search the public web to discover sources and URLs for current information, official documentation, and API references. Use this before web-request whenever you do not already have the exact URL. Returns ranked results from search providers or a grounded Builder-managed summary. Use web-request only to fetch a known URL or call a known API endpoint. Builder-managed search works with a Builder connection, uses included Builder AI credits, and needs no separate search key; provider API keys are optional.",
        parameters: {
          type: "object" as const,
          properties: {
            query: {
              type: "string",
              description:
                "Search query. Be specific — include API name, version, and what you need (e.g. 'Stripe API list subscriptions endpoint').",
            },
            count: {
              type: "number",
              description: `Number of results to return. Default ${DEFAULT_COUNT}, max ${MAX_COUNT}.`,
            },
          },
          required: ["query"],
        },
      },
      run: async (args: Record<string, string>) => {
        const query = (args.query ?? "").trim();
        if (!query) return "query is required.";

        const rawCount = Number(args.count);
        const count =
          Number.isFinite(rawCount) && rawCount > 0
            ? Math.min(Math.floor(rawCount), MAX_COUNT)
            : DEFAULT_COUNT;

        const [braveKey, tavilyKey, exaKey, firecrawlKey, keenableKey] =
          await Promise.all([
            resolveSearchKey("BRAVE_SEARCH_API_KEY", opts),
            resolveSearchKey("TAVILY_API_KEY", opts),
            resolveSearchKey("EXA_API_KEY", opts),
            resolveSearchKey("FIRECRAWL_API_KEY", opts),
            resolveSearchKey("KEENABLE_API_KEY", opts),
          ]);

        let results: WebSearchResult[];
        let backend: string;
        let managedText: string | null = null;

        try {
          if (braveKey) {
            results = await searchBrave(query, count, braveKey);
            backend = "Brave Search";
          } else if (tavilyKey) {
            results = await searchTavily(query, count, tavilyKey);
            backend = "Tavily";
          } else if (exaKey) {
            results = await searchExa(query, count, exaKey);
            backend = "Exa";
          } else if (firecrawlKey) {
            results = await searchFirecrawl(query, count, firecrawlKey);
            backend = "Firecrawl";
          } else if (keenableKey) {
            results = await searchKeenable(query, count, keenableKey);
            backend = "Keenable";
          } else {
            const builderCredentials =
              await resolveBuilderSearchCredentials(opts);
            if (!builderCredentials) {
              return [
                "No web-search backend configured.",
                "Connect Builder.io to use managed search with included Builder AI credits, or add an optional search provider key:",
                "  • BRAVE_SEARCH_API_KEY  — https://brave.com/search/api/",
                "  • TAVILY_API_KEY        — https://tavily.com/",
                "  • EXA_API_KEY           — https://exa.ai/",
                "  • FIRECRAWL_API_KEY     — https://firecrawl.dev/",
                "  • KEENABLE_API_KEY      — https://keenable.ai/",
              ].join("\n");
            }
            managedText = await searchBuilderManaged(
              query,
              count,
              builderCredentials,
              opts,
            );
            results = [];
            backend = "Builder.io";
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          return `Web search failed (${msg}). Try web-request to fetch a specific URL directly.`;
        }

        if (managedText) {
          return [
            `Web search results for "${query}" (backend: ${backend}):`,
            "",
            managedText,
            "",
            "Use web-request or provider-api-docs with responseMode:'markdown' for readable docs or responseMode:'matches' plus search for compact snippets.",
          ].join("\n");
        }

        if (results.length === 0) {
          return `No results found for "${query}" (backend: ${backend}).`;
        }

        const lines: string[] = [
          `Web search results for "${query}" (backend: ${backend}):`,
          "",
        ];
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          lines.push(`${i + 1}. ${r.title}`);
          lines.push(`   URL: ${r.url}`);
          if (r.snippet) {
            const snippet = r.snippet.slice(0, 300).replace(/\n+/g, " ");
            lines.push(`   ${snippet}`);
          }
          lines.push("");
        }
        lines.push(
          "Use web-request or provider-api-docs with responseMode:'markdown' for readable docs or responseMode:'matches' plus search for compact snippets.",
        );
        return lines.join("\n");
      },
      readOnly: true,
    },
  });
}
