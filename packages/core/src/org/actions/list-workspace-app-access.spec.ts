import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../../app-config/index.js";
import { withDbExec, type DbExec } from "../../db/client.js";
import listWorkspaceAppAccess from "./list-workspace-app-access.js";
import setWorkspaceAppAccess from "./set-workspace-app-access.js";

const orgId = "workspace-access-list-org";
const email = "owner@example.com";

let database: Awaited<ReturnType<typeof createTestPglite>>;
let dbExec: DbExec;

beforeAll(async () => {
  database = await createTestPglite();
  dbExec = {
    execute: async (statement) => {
      const result = await database.query(
        typeof statement === "string" ? statement : statement.sql,
        typeof statement === "string" ? [] : Array.from(statement.args ?? []),
      );
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
  };
  await database.exec(`
    CREATE TABLE organizations (id TEXT, allowed_domain TEXT, a2a_secret TEXT);
    CREATE TABLE org_members (
      org_id TEXT, email TEXT, role TEXT,
      federation_removal_pending_at BIGINT
    );
    CREATE TABLE workspace_apps (
      id TEXT PRIMARY KEY, org_id TEXT, name TEXT, description TEXT,
      path TEXT, visibility TEXT, org_enabled BOOLEAN, updated_at BIGINT
    );
  `);
});

beforeEach(async () => {
  resetAppConfigForTests();
  await database.exec("DELETE FROM workspace_apps; DELETE FROM org_members;");
  await database.query(
    "INSERT INTO org_members (org_id, email, role) VALUES (?, ?, 'owner')",
    [orgId, email],
  );
  await database.query(
    `INSERT INTO workspace_apps
     (id, org_id, name, path, visibility, org_enabled)
     VALUES ('chat', ?, 'Chat', '/chat', 'private', true),
            ('programs', ?, 'Programs', '/programs', 'org', true)`,
    [orgId, orgId],
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});
afterAll(async () => database.close());

async function listApps(appsJson?: string) {
  defineAppConfig({
    app: { id: "dispatch", packageName: "dispatch" },
    ...(appsJson === undefined ? {} : { workspace: { appsJson } }),
  });
  return withDbExec(dbExec, () =>
    listWorkspaceAppAccess.run(
      {},
      { caller: "http", userEmail: email, orgId, appId: "dispatch" },
    ),
  );
}

describe("list-workspace-app-access", () => {
  it("hides retired apps without deleting rows", async () => {
    const result = await listApps(
      JSON.stringify([{ id: " programs ", path: "/programs" }]),
    );
    expect(result.apps).toEqual([
      {
        id: "programs",
        canManage: true,
        name: "Programs",
        description: null,
        path: "/programs",
        mode: "all",
      },
    ]);
    const persisted = await database.query(
      "SELECT id FROM workspace_apps ORDER BY id",
    );
    expect(persisted.rows).toEqual([{ id: "chat" }, { id: "programs" }]);
  });

  it("falls back to configured apps during an outage and keeps policy changes in the active org", async () => {
    vi.stubEnv("A2A_SECRET", "test-deployment-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://directory.example.test",
    );
    const gateway = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", gateway);
    await database.exec(`
      UPDATE workspace_apps SET org_enabled = false WHERE id = 'programs';
      INSERT INTO org_members (org_id, email, role) VALUES ('second', 'owner@example.com', 'owner');
      INSERT INTO workspace_apps (id, org_id, name, path, visibility, org_enabled)
      VALUES ('second-app', 'second', 'Second only', '/second', 'private', false);
    `);
    const result = await listApps(
      JSON.stringify([
        { id: "programs", name: "Programs", path: "/programs" },
        { id: "notes", name: "Notes", path: "/notes" },
      ]),
    );
    expect(gateway).toHaveBeenCalledOnce();
    expect(result.inventoryFallback).toBe("registry-http-error");
    expect(result.apps.map(({ id, mode }) => [id, mode])).toEqual([
      ["notes", "all"],
      ["programs", "disabled"],
    ]);
    const ctx = {
      caller: "http",
      userEmail: email,
      orgId,
      appId: "dispatch",
    } as const;
    await withDbExec(dbExec, async () => {
      await expect(
        setWorkspaceAppAccess.run({ appId: "second-app", mode: "all" }, ctx),
      ).rejects.toThrow("Workspace app not found");
      await setWorkspaceAppAccess.run(
        { appId: "programs", mode: "restricted" },
        ctx,
      );
      expect(
        (await listWorkspaceAppAccess.run({}, ctx)).apps.find(
          (app) => app.id === "programs",
        )?.mode,
      ).toBe("restricted");
    });
    expect(
      (
        await database.query(
          "SELECT id, org_enabled FROM workspace_apps ORDER BY id",
        )
      ).rows,
    ).toEqual([
      { id: "chat", org_enabled: true },
      { id: "programs", org_enabled: true },
      { id: "second-app", org_enabled: false },
    ]);
  });

  it.each([
    { id: ".." },
    { id: " " },
    { id: "bad", path: "//other.example.test" },
  ])(
    "uses the configured list when inventory metadata is malformed (%j)",
    async (entry) => {
      vi.stubEnv("A2A_SECRET", "test-deployment-secret");
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://bad-inventory.example.test",
      );
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          Response.json({ inventoryKind: "org-access", apps: [entry] }),
        ),
      );
      const result = await listApps(
        JSON.stringify([
          { id: "programs", name: "Programs", path: "/programs" },
        ]),
      );
      expect(result.inventoryFallback).toBe("registry-malformed-response");
      expect(result.apps.map((app) => app.id)).toEqual(["programs"]);
    },
  );

  it("preserves the full list without a workspace manifest", async () => {
    const result = await listApps();
    expect(result.apps.map((app) => app.id)).toEqual(["chat", "programs"]);
  });
});
