import { getH3App } from "@agent-native/core/server";
import { defineEventHandler, type H3Event } from "h3";

import { handleCatalogMcpEvent } from "../lib/catalog-mcp";
import {
  DISCOVERY_CONTENT_TYPES,
  buildAgentSkillsIndex,
  buildAiCatalogManifest,
  buildApiCatalog,
  buildMcpServerCard,
  serveDiscoveryPayload,
  serveDiscoveryRedirect,
  serveSearchRegistrySkill,
} from "../lib/discovery";
import { SEARCH_REGISTRY_SKILL_PATH } from "../lib/search-registry-skill";

function exactOnly(routePath: string, handler: (event: H3Event) => unknown) {
  const normalizedRoute = routePath.replace(/\/+$/, "");
  return defineEventHandler((event: H3Event) => {
    const rawPathname = (event.url.pathname || "").replace(/\/+$/, "");
    if (rawPathname !== "" && rawPathname !== normalizedRoute) {
      return undefined;
    }
    return handler(event);
  });
}

interface H3RouteRegistrar {
  use(route: string, handler: ReturnType<typeof defineEventHandler>): unknown;
}

export function registerDocsDiscoveryRoutes(app: H3RouteRegistrar): void {
  app.use(
    "/.well-known/api-catalog",
    exactOnly("/.well-known/api-catalog", (event) =>
      serveDiscoveryPayload(event, {
        contentType: DISCOVERY_CONTENT_TYPES.apiCatalog,
        body: JSON.stringify(buildApiCatalog(), null, 2),
      }),
    ),
  );

  app.use(
    "/.well-known/ai-catalog.json",
    exactOnly("/.well-known/ai-catalog.json", (event) =>
      serveDiscoveryPayload(event, {
        contentType: DISCOVERY_CONTENT_TYPES.aiCatalog,
        body: JSON.stringify(buildAiCatalogManifest(), null, 2),
      }),
    ),
  );

  app.use(
    "/.well-known/agent-skills/index.json",
    exactOnly("/.well-known/agent-skills/index.json", (event) =>
      serveDiscoveryPayload(event, {
        contentType: DISCOVERY_CONTENT_TYPES.agentSkillsIndex,
        body: JSON.stringify(buildAgentSkillsIndex(), null, 2),
      }),
    ),
  );

  app.use(
    SEARCH_REGISTRY_SKILL_PATH,
    exactOnly(SEARCH_REGISTRY_SKILL_PATH, (event) =>
      serveSearchRegistrySkill(event),
    ),
  );

  app.use(
    "/.well-known/mcp/server-card.json",
    exactOnly("/.well-known/mcp/server-card.json", (event) =>
      serveDiscoveryRedirect(event, "/mcp/server-card", 308),
    ),
  );

  app.use(
    "/mcp/server-card",
    exactOnly("/mcp/server-card", (event) =>
      serveDiscoveryPayload(event, {
        contentType: DISCOVERY_CONTENT_TYPES.mcpServerCard,
        body: JSON.stringify(buildMcpServerCard(), null, 2),
      }),
    ),
  );

  app.use(
    "/mcp/catalog",
    exactOnly("/mcp/catalog", (event) => handleCatalogMcpEvent(event)),
  );
}

type NitroAppInput = Parameters<typeof getH3App>[0];

export function mountDocsDiscoveryRoutes(nitroApp: NitroAppInput): void {
  registerDocsDiscoveryRoutes(getH3App(nitroApp));
}

export default function docsDiscoveryPlugin(nitroApp: NitroAppInput) {
  mountDocsDiscoveryRoutes(nitroApp);
}
