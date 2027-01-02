import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { H3 } from "h3";
import { describe, expect, it } from "vitest";

import {
  DISCOVERY_CACHE_CONTROL,
  DISCOVERY_CONTENT_TYPES,
  buildAgentSkillsIndex,
  buildAiCatalogManifest,
  buildApiCatalog,
  buildMcpServerCard,
} from "../server/lib/discovery";
import {
  SEARCH_REGISTRY_SKILL_MD,
  SEARCH_REGISTRY_SKILL_PATH,
} from "../server/lib/search-registry-skill";
import { registerDocsDiscoveryRoutes } from "../server/plugins/discovery";

function createTestApp() {
  const app = new H3();
  registerDocsDiscoveryRoutes(app);
  return app;
}

describe("agent discovery endpoints", () => {
  it("serves /.well-known/api-catalog with RFC 9727 media type, CORS, and cache headers", async () => {
    const app = createTestApp();
    const res = await app.fetch(
      new Request("https://www.agent-native.com/.well-known/api-catalog"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe(
      DISCOVERY_CONTENT_TYPES.apiCatalog,
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe(DISCOVERY_CACHE_CONTROL);
    expect(await res.json()).toEqual(buildApiCatalog());
  });

  it("serves /mcp/server-card with SEP-2127 media type and under-100-char description", async () => {
    const app = createTestApp();
    const res = await app.fetch(
      new Request("https://www.agent-native.com/mcp/server-card"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe(
      DISCOVERY_CONTENT_TYPES.mcpServerCard,
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe(DISCOVERY_CACHE_CONTROL);

    const card = await res.json();
    expect(card).toEqual(buildMcpServerCard());
    expect(card.description.length).toBeLessThanOrEqual(100);
    expect(card.remotes[0].type).toBe("streamable-http");
    expect(card.remotes[0].url).toBe(
      "https://www.agent-native.com/mcp/catalog",
    );
  });

  it("redirects /.well-known/mcp/server-card.json to /mcp/server-card with 308", async () => {
    const app = createTestApp();
    const res = await app.fetch(
      new Request(
        "https://www.agent-native.com/.well-known/mcp/server-card.json",
      ),
    );

    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("/mcp/server-card");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("serves /.well-known/agent-skills/index.json with a verified SHA-256 digest matching public SKILL.md", async () => {
    const app = createTestApp();
    const publicSkillPath = path.resolve(
      import.meta.dirname,
      "../public",
      SEARCH_REGISTRY_SKILL_PATH.replace(/^\//, ""),
    );
    const diskContent = fs.readFileSync(publicSkillPath, "utf8");
    expect(diskContent).toBe(SEARCH_REGISTRY_SKILL_MD);

    const expectedSha256 = createHash("sha256")
      .update(diskContent, "utf8")
      .digest("hex");

    const indexRes = await app.fetch(
      new Request(
        "https://www.agent-native.com/.well-known/agent-skills/index.json",
      ),
    );
    expect(indexRes.status).toBe(200);
    expect(indexRes.headers.get("content-type")).toBe(
      DISCOVERY_CONTENT_TYPES.agentSkillsIndex,
    );
    expect(indexRes.headers.get("access-control-allow-origin")).toBe("*");

    const indexPayload = await indexRes.json();
    expect(indexPayload).toEqual(buildAgentSkillsIndex());
    expect(indexPayload.$schema).toBe(
      "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    );
    expect(indexPayload.skills[0].digest).toBe(`sha256:${expectedSha256}`);

    const skillRes = await app.fetch(
      new Request(`https://www.agent-native.com${SEARCH_REGISTRY_SKILL_PATH}`),
    );
    expect(skillRes.status).toBe(200);
    expect(skillRes.headers.get("content-type")).toBe(
      DISCOVERY_CONTENT_TYPES.skillMarkdown,
    );
    expect(await skillRes.text()).toBe(diskContent);
  });

  it("serves /.well-known/ai-catalog.json with ARD media type and CORS", async () => {
    const app = createTestApp();
    const res = await app.fetch(
      new Request("https://www.agent-native.com/.well-known/ai-catalog.json"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe(
      DISCOVERY_CONTENT_TYPES.aiCatalog,
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe(DISCOVERY_CACHE_CONTROL);
    expect(await res.json()).toEqual(buildAiCatalogManifest());
  });

  it("supports HEAD and OPTIONS across discovery endpoints", async () => {
    const app = createTestApp();
    const paths = [
      "/.well-known/api-catalog",
      "/.well-known/ai-catalog.json",
      "/.well-known/agent-skills/index.json",
      "/mcp/server-card",
    ];

    for (const pathname of paths) {
      const headRes = await app.fetch(
        new Request(`https://www.agent-native.com${pathname}`, {
          method: "HEAD",
        }),
      );
      expect(headRes.status, `HEAD ${pathname}`).toBe(200);
      expect(await headRes.text()).toBe("");

      const optRes = await app.fetch(
        new Request(`https://www.agent-native.com${pathname}`, {
          method: "OPTIONS",
        }),
      );
      expect(optRes.status, `OPTIONS ${pathname}`).toBe(204);
      expect(optRes.headers.get("access-control-allow-origin")).toBe("*");
    }
  });
});
