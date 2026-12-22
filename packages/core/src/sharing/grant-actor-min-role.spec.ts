import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { table, text, ownableColumns } from "../db/schema.js";
import { runWithRequestContext } from "../server/request-context.js";
import { ForbiddenError, resolveAccess } from "./access.js";
import { grantResourceAccess } from "./grant.js";
import { registerShareableResource } from "./registry.js";
import { createSharesTable } from "./schema.js";

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => sharedClient,
  getScopedDbExec: () => undefined,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

let sharedClient: {
  execute(arg: string | { sql: string; args?: unknown[] }): Promise<{
    rows: Record<string, unknown>[];
    rowsAffected: number;
  }>;
};

const ownerEmail = "owner@example.com";
const editorEmail = "editor@example.com";
const viewerEmail = "viewer@example.com";
const adminEmail = "admin@example.com";
const guestEmail = "guest@example.com";

const docs = table("grant_docs", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  ...ownableColumns(),
});
const docShares = createSharesTable("grant_doc_shares");

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`
    CREATE TABLE grant_docs (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, owner_email TEXT NOT NULL,
      org_id TEXT, visibility TEXT NOT NULL DEFAULT 'private'
    );
    CREATE TABLE grant_doc_shares (
      id TEXT PRIMARY KEY, resource_id TEXT NOT NULL, principal_type TEXT NOT NULL,
      principal_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'viewer',
      created_by TEXT NOT NULL, created_at TEXT NOT NULL, notified_at TEXT
    );
    INSERT INTO grant_docs (id, title, owner_email) VALUES ('d1', 'd1', '${ownerEmail}');
    INSERT INTO grant_doc_shares (id, resource_id, principal_type, principal_id, role, created_by, created_at)
      VALUES ('s1', 'd1', 'user', '${editorEmail}', 'editor', '${ownerEmail}', 'now'),
             ('s2', 'd1', 'user', '${viewerEmail}', 'viewer', '${ownerEmail}', 'now'),
             ('s3', 'd1', 'user', '${adminEmail}', 'admin', '${ownerEmail}', 'now');
  `);
  const db = drizzle(pglite.db);
  sharedClient = {
    async execute(arg) {
      const sql = typeof arg === "string" ? arg : arg.sql;
      const args = typeof arg === "string" ? [] : (arg.args ?? []);
      const stmt = await pglite.prepare(sql);
      if (/^\s*select/i.test(sql)) {
        return {
          rows: (await stmt.all(...args)) as Record<string, unknown>[],
          rowsAffected: 0,
        };
      }
      const result = await stmt.run(...args);
      return { rows: [], rowsAffected: Number(result.changes) };
    },
  };
  registerShareableResource({
    type: "grant-doc",
    resourceTable: docs,
    sharesTable: docShares,
    displayName: "Doc",
    titleColumn: "title",
    getDb: () => db,
  });
});

afterEach(async () => {
  await pglite.close();
});

function grant(actor: string, role: "commenter" | "editor", email: string) {
  return runWithRequestContext({ userEmail: actor }, () =>
    grantResourceAccess({
      resourceType: "grant-doc",
      resourceId: "d1",
      principalType: "user",
      principalId: email,
      role,
      keepStrongerRole: true,
      actorMinRole: "editor",
    }),
  );
}

describe("actorMinRole", () => {
  it("lets an editor grant a new person a role", async () => {
    await expect(
      grant(editorEmail, "commenter", guestEmail),
    ).resolves.toMatchObject({
      created: true,
      role: "commenter",
    });
  });

  it("keeps a stronger role the person already has", async () => {
    await expect(
      grant(editorEmail, "commenter", editorEmail),
    ).resolves.toMatchObject({
      role: "editor",
      created: false,
    });
  });

  it("still refuses someone below the required role", async () => {
    await expect(
      grant(viewerEmail, "commenter", guestEmail),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("never lowers an admin an editor tries to re-invite", async () => {
    await expect(
      grant(editorEmail, "commenter", adminEmail),
    ).resolves.toMatchObject({ role: "admin", created: false });
  });

  it("refuses an editor when the caller does not ask for the editor floor", async () => {
    await expect(
      runWithRequestContext({ userEmail: editorEmail }, () =>
        grantResourceAccess({
          resourceType: "grant-doc",
          resourceId: "d1",
          principalType: "user",
          principalId: guestEmail,
          role: "commenter",
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("keeps the creator an owner with every share row gone", async () => {
    await pglite.exec("DELETE FROM grant_doc_shares");
    await expect(
      runWithRequestContext({ userEmail: ownerEmail }, () =>
        resolveAccess("grant-doc", "d1"),
      ),
    ).resolves.toMatchObject({ role: "owner" });
  });
});
