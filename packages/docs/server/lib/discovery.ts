import {
  getMethod,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  SEARCH_REGISTRY_SKILL_MD,
  SEARCH_REGISTRY_SKILL_PATH,
  searchRegistrySkillSha256,
} from "./search-registry-skill";

export const DISCOVERY_SITE_URL = "https://www.agent-native.com";
export const DISCOVERY_DOMAIN = "www.agent-native.com";
export const DISCOVERY_CACHE_CONTROL = "public, max-age=3600";

export const DISCOVERY_CONTENT_TYPES = {
  apiCatalog: "application/linkset+json; charset=utf-8",
  mcpServerCard: "application/mcp-server-card+json; charset=utf-8",
  agentSkillsIndex: "application/json; charset=utf-8",
  aiCatalog: "application/ai-catalog+json; charset=utf-8",
  skillMarkdown: "text/markdown; charset=utf-8",
} as const;

export function buildApiCatalog(siteUrl = DISCOVERY_SITE_URL) {
  return {
    linkset: [
      {
        anchor: `${siteUrl}/api`,
        "service-desc": [
          {
            href: `${siteUrl}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${siteUrl}/docs/external-agents/`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${siteUrl}/_agent-native/health`,
            type: "application/json",
          },
        ],
      },
    ],
  };
}

export function buildMcpServerCard(siteUrl = DISCOVERY_SITE_URL) {
  return {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: "io.builder/agent-native",
    version: "0.1.0",
    description:
      "Search agent-native apps, mods, and benchmarks via a read-only MCP server.",
    remotes: [
      {
        type: "streamable-http",
        url: `${siteUrl}/mcp/catalog`,
      },
    ],
  };
}

export function buildAgentSkillsIndex(siteUrl = DISCOVERY_SITE_URL) {
  return {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: "search-agent-native",
        type: "skill-md",
        description:
          "Discover and compare agent-native apps, mods, and benchmarks.",
        url: `${siteUrl}${SEARCH_REGISTRY_SKILL_PATH}`,
        digest: `sha256:${searchRegistrySkillSha256()}`,
      },
    ],
  };
}

export function buildAiCatalogManifest(
  siteUrl = DISCOVERY_SITE_URL,
  domain = DISCOVERY_DOMAIN,
) {
  return {
    specVersion: "1.0",
    host: {
      domain,
      name: "Builder.io Agent-Native",
      displayName: "Builder.io Agent-Native",
      identifier: `did:web:${domain}`,
    },
    entries: [
      {
        identifier: `urn:air:${domain}:mcp:server-card`,
        type: "application/mcp-server-card+json",
        url: `${siteUrl}/mcp/server-card`,
        displayName: "Agent-Native Registry MCP Server",
        representativeQueries: [
          "Search agent-native apps by category or capability",
          "Find agent-native mods and extensions",
          "Look up agent-native benchmark results and methodology",
          "Get metadata and repository links for an agent-native app",
        ],
      },
      {
        identifier: `urn:air:${domain}:api:catalog`,
        type: "application/linkset+json",
        url: `${siteUrl}/.well-known/api-catalog`,
        displayName: "Agent-Native API Catalog",
        representativeQueries: [
          "Find OpenAPI specifications for the agent-native site",
          "Locate API documentation and health status endpoints",
        ],
      },
      {
        identifier: `urn:air:${domain}:a2a:agent-card`,
        type: "application/json",
        url: `${siteUrl}/.well-known/agent-card.json`,
        displayName: "Agent-Native A2A Agent Card",
        representativeQueries: [
          "Discover Agent-Native A2A protocol capabilities and endpoints",
        ],
      },
    ],
  };
}

function applyDiscoveryCorsHeaders(event: H3Event, allowMethods: string) {
  setResponseHeader(event, "Access-Control-Allow-Origin", "*");
  setResponseHeader(event, "Access-Control-Allow-Methods", allowMethods);
  setResponseHeader(
    event,
    "Access-Control-Allow-Headers",
    "Content-Type, Accept",
  );
}

export function serveDiscoveryPayload(
  event: H3Event,
  options: {
    contentType: string;
    body: string;
  },
): string {
  const method = getMethod(event).toUpperCase();
  applyDiscoveryCorsHeaders(event, "GET, HEAD, OPTIONS");
  setResponseHeader(event, "Cache-Control", DISCOVERY_CACHE_CONTROL);

  if (method === "OPTIONS") {
    setResponseStatus(event, 204);
    return "";
  }

  if (method !== "GET" && method !== "HEAD") {
    setResponseStatus(event, 405);
    setResponseHeader(event, "Allow", "GET, HEAD, OPTIONS");
    setResponseHeader(event, "Content-Type", "application/json; charset=utf-8");
    return JSON.stringify({ error: "Method not allowed" });
  }

  setResponseStatus(event, 200);
  setResponseHeader(event, "Content-Type", options.contentType);
  setResponseHeader(
    event,
    "Content-Length",
    String(Buffer.byteLength(options.body, "utf8")),
  );
  return method === "HEAD" ? "" : options.body;
}

export function serveDiscoveryRedirect(
  event: H3Event,
  location: string,
  status = 308,
): string {
  const method = getMethod(event).toUpperCase();
  applyDiscoveryCorsHeaders(event, "GET, HEAD, OPTIONS");
  setResponseHeader(event, "Cache-Control", DISCOVERY_CACHE_CONTROL);

  if (method === "OPTIONS") {
    setResponseStatus(event, 204);
    return "";
  }

  if (method !== "GET" && method !== "HEAD") {
    setResponseStatus(event, 405);
    setResponseHeader(event, "Allow", "GET, HEAD, OPTIONS");
    return "";
  }

  setResponseStatus(event, status);
  setResponseHeader(event, "Location", location);
  return "";
}

export function serveSearchRegistrySkill(event: H3Event): string {
  return serveDiscoveryPayload(event, {
    contentType: DISCOVERY_CONTENT_TYPES.skillMarkdown,
    body: SEARCH_REGISTRY_SKILL_MD,
  });
}
