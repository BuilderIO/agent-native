import { afterAll, describe, expect, it } from "vitest";

import { createDbExec, withDbExec } from "../db/client.js";
import { loadWorkspaceMcpServers } from "./workspace-servers.js";

const db = await createDbExec({ url: "pglite:memory://" });
afterAll(async () => {
  await db.close?.();
});

function trackRejectedStatements() {
  const rejected: string[] = [];
  const tracked = Object.create(db) as typeof db;
  // raw-sql-ok: forwards the caller's own statement to the real client unchanged
  tracked.execute = (async (...args: Parameters<typeof db.execute>) => {
    try {
      return await db.execute(...args);
    } catch (error) {
      const statement = args[0];
      rejected.push(typeof statement === "string" ? statement : statement.sql);
      throw error;
    }
  }) as typeof db.execute;
  return { tracked, rejected };
}

const scope = {
  workspaceAppId: "analytics",
  userEmail: "owner@example.test",
  orgId: "acme",
};

describe("workspace MCP servers on a database without Dispatch", () => {
  it("loads no servers and rejects no statement until Dispatch creates its tables, then loads them", async () => {
    const { tracked, rejected } = trackRejectedStatements();
    await withDbExec(tracked, async () => {
      expect(await loadWorkspaceMcpServers(scope)).toEqual({});
      expect(await loadWorkspaceMcpServers(scope)).toEqual({});
      expect(rejected).toEqual([]);

      await db.execute(`
        CREATE TABLE workspace_resources (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT,
          kind TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          path TEXT NOT NULL,
          content TEXT NOT NULL,
          scope TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`);
      await db.execute(`
        CREATE TABLE workspace_resource_grants (
          id TEXT PRIMARY KEY,
          resource_id TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          org_id TEXT,
          app_id TEXT NOT NULL,
          status TEXT NOT NULL
        )`);
      await db.execute({
        sql: `INSERT INTO workspace_resources
                (id, owner_email, org_id, kind, name, description, path, content, scope, updated_at)
              VALUES (?, ?, ?, 'mcp-server', 'Docs', NULL, 'mcp-servers/docs.json', ?, 'all', '2026-01-01')`,
        args: [
          "res_docs",
          scope.userEmail,
          scope.orgId,
          JSON.stringify({ url: "https://mcp.docs.example/mcp" }),
        ],
      });

      const servers = Object.values(await loadWorkspaceMcpServers(scope));
      expect(servers).toHaveLength(1);
      expect(servers[0]).toMatchObject({
        type: "http",
        url: "https://mcp.docs.example/mcp",
      });
      expect(rejected).toEqual([]);
    });
  });
});
