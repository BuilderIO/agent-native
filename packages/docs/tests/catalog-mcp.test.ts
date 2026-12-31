import { H3 } from "h3";
import { describe, expect, it } from "vitest";

import { registerDocsDiscoveryRoutes } from "../server/plugins/discovery";

function createTestApp() {
  const app = new H3();
  registerDocsDiscoveryRoutes(app);
  return app;
}

async function callMcp(app: H3, body: Record<string, unknown>) {
  const res = await app.fetch(
    new Request("https://www.agent-native.com/mcp/catalog", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
  return { res, json: res.status === 202 ? null : await res.json() };
}

describe("public read-only /mcp/catalog server", () => {
  it("handles initialize and lists read-only search_catalog and get_catalog_item tools", async () => {
    const app = createTestApp();

    const init = await callMcp(app, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        clientInfo: { name: "vitest", version: "1.0.0" },
        capabilities: {},
      },
    });
    expect(init.res.status).toBe(200);
    expect(init.json.result.serverInfo.name).toBe("io.builder/agent-native");
    expect(init.json.result.protocolVersion).toBe("2025-03-26");

    const tools = await callMcp(app, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    expect(tools.res.status).toBe(200);
    const names = tools.json.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(["search_catalog", "get_catalog_item"]);
    for (const tool of tools.json.result.tools) {
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.annotations.idempotentHint).toBe(true);
      expect(tool.annotations.openWorldHint).toBe(false);
    }
  });

  it("searches apps, mods, and benchmarks with pagination and fetches full records", async () => {
    const app = createTestApp();

    const page1 = await callMcp(app, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "search_catalog",
        arguments: {
          query: "",
          kind: ["app"],
          sort: "name",
          limit: 2,
        },
      },
    });
    expect(page1.res.status).toBe(200);
    const data1 = page1.json.result.structuredContent;
    expect(data1.items).toHaveLength(2);
    expect(data1.total).toBeGreaterThan(2);
    expect(data1.nextCursor).toEqual(expect.any(String));

    const page2 = await callMcp(app, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "search_catalog",
        arguments: {
          query: "",
          kind: ["app"],
          sort: "name",
          limit: 2,
          cursor: data1.nextCursor,
        },
      },
    });
    const data2 = page2.json.result.structuredContent;
    expect(data2.items).toHaveLength(2);
    expect(data2.items[0].id).not.toBe(data1.items[0].id);

    const detail = await callMcp(app, {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "get_catalog_item",
        arguments: {
          kind: "app",
          id: data1.items[0].id,
        },
      },
    });
    expect(detail.res.status).toBe(200);
    expect(detail.json.result.isError).toBeUndefined();
    expect(detail.json.result.structuredContent.id).toBe(data1.items[0].id);
    expect(detail.json.result.structuredContent.details).toBeDefined();
  });

  it("supports reading catalog items via MCP resources and returns structured errors for invalid inputs", async () => {
    const app = createTestApp();

    const readRes = await callMcp(app, {
      jsonrpc: "2.0",
      id: 6,
      method: "resources/read",
      params: { uri: "agent-native://benchmarks/oss-benchmarks" },
    });
    expect(readRes.res.status).toBe(200);
    const parsed = JSON.parse(readRes.json.result.contents[0].text);
    expect(parsed.id).toBe("oss-benchmarks");
    expect(parsed.kind).toBe("benchmark");

    const badCursor = await callMcp(app, {
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: {
        name: "search_catalog",
        arguments: { query: "excalidraw", cursor: "not-a-valid-cursor" },
      },
    });
    expect(badCursor.json.result.isError).toBe(true);

    const missing = await callMcp(app, {
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: {
        name: "get_catalog_item",
        arguments: { kind: "mod", id: "does-not-exist-xyz" },
      },
    });
    expect(missing.json.result.isError).toBe(true);
  });
});
