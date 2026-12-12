import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { table, text, ownableColumns } from "../db/schema.js";
import { runWithRequestContext } from "../server/request-context.js";
import { ForbiddenError, resolveAccess } from "./access.js";
import shareResource from "./actions/share-resource.js";
import unshareResource from "./actions/unshare-resource.js";
import {
  MAX_SHARE_FOLLOWERS,
  registerShareableResource,
  type ShareableResourceRegistration,
} from "./registry.js";
import { createSharesTable, type ShareRole } from "./schema.js";

vi.mock("../db/client.js", () => {
  return {
    getEnclosingTransactionDbExec: () => undefined,
    getDbExec: () => sharedClient,
    getScopedDbExec: () => undefined,
    isProductionServerlessFunctionRuntime: () => false,
    retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
  };
});

interface FrameworkClient {
  execute(arg: string | { sql: string; args: unknown[] }): Promise<{
    rows: unknown[];
    rowsAffected: number;
  }>;
}

let sharedClient: FrameworkClient = {
  async execute() {
    return { rows: [], rowsAffected: 0 };
  },
};

const resourceType = "family-doc";
const ownerEmail = "owner+family@example.com";
const otherOwner = "other+family@example.com";
const adminEmail = "admin+family@example.com";
const readerEmail = "reader+family@example.com";
const orgId = "org-family";

const docs = table("family_docs", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  parentId: text("parent_id"),
  trashedAt: text("trashed_at"),
  ...ownableColumns(),
});

const docShares = createSharesTable("family_doc_shares");

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let db: ReturnType<typeof drizzle>;

async function walk(
  resource: { id: string; ownerEmail: string },
  { removing }: { removing: boolean },
): Promise<string[]> {
  const found: string[] = [];
  let frontier = [resource.id];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const parentId of frontier) {
      const children = await db
        .select({ id: docs.id, trashedAt: docs.trashedAt })
        .from(docs)
        .where(
          and(
            eq(docs.parentId, parentId),
            eq(docs.ownerEmail, resource.ownerEmail),
          ),
        );
      for (const child of children) {
        if (child.trashedAt && !removing) continue;
        found.push(child.id);
        next.push(child.id);
      }
    }
    frontier = next;
  }
  return found;
}

function register(extra: Partial<ShareableResourceRegistration> = {}) {
  registerShareableResource({
    type: resourceType,
    resourceTable: docs,
    sharesTable: docShares,
    displayName: "Family Doc",
    titleColumn: "title",
    getDb: () => db,
    shareFollowers: walk,
    ...extra,
  });
}

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await pglite.exec(`
    CREATE TABLE family_docs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      parent_id TEXT,
      trashed_at TEXT,
      owner_email TEXT NOT NULL,
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    );
    CREATE TABLE family_doc_shares (
      id TEXT PRIMARY KEY,
      resource_id TEXT NOT NULL,
      principal_type TEXT NOT NULL,
      principal_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      notified_at TEXT
    );
    -- Not unique, as in Content, so a resource can hold two rows for one
    -- principal.
    CREATE INDEX family_doc_shares_principal
      ON family_doc_shares (resource_id, principal_type, principal_id);
    CREATE TABLE org_members (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at BIGINT NOT NULL,
      federation_removal_pending_at INTEGER
    );
    CREATE TABLE org_invitations (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      email TEXT NOT NULL,
      invited_by TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      role TEXT NOT NULL DEFAULT 'member'
    );
  `);
  db = drizzle(pglite.db);
  sharedClient = {
    async execute(arg) {
      const sql = typeof arg === "string" ? arg : arg.sql;
      const args = typeof arg === "string" ? [] : arg.args;
      const stmt = await pglite.prepare(sql);
      if (/^\s*select/i.test(sql)) {
        const rows: unknown[] = await stmt.all(...args);
        return { rows, rowsAffected: 0 };
      }
      const result = await stmt.run(...args);
      return { rows: [], rowsAffected: Number(result.changes) };
    },
  };
  register();
});

afterEach(async () => {
  await pglite.close();
});

async function insertDoc(
  id: string,
  options: { parentId?: string; owner?: string; trashed?: boolean } = {},
) {
  await db.insert(docs).values({
    id,
    title: id,
    parentId: options.parentId ?? null,
    trashedAt: options.trashed ? new Date().toISOString() : null,
    ownerEmail: options.owner ?? ownerEmail,
    orgId,
    visibility: "private",
  });
}

async function insertFamily() {
  await insertDoc("page");
  await insertDoc("row-1", { parentId: "page" });
  await insertDoc("row-2", { parentId: "page" });
  await insertDoc("row-1-notes", { parentId: "row-1" });
}

async function shareRow(
  resourceId: string,
  email: string,
  role: ShareRole,
  id = `share-${resourceId}-${email}`,
) {
  await db.insert(docShares).values({
    id,
    resourceId,
    principalType: "user",
    principalId: email,
    role,
    createdBy: ownerEmail,
    createdAt: new Date().toISOString(),
  });
}

async function rolesOf(email: string, ...ids: string[]) {
  const rows = await db
    .select({ resourceId: docShares.resourceId, role: docShares.role })
    .from(docShares)
    .where(eq(docShares.principalId, email));
  const byId = new Map(rows.map((row) => [row.resourceId, row.role]));
  return ids.map((id) => byId.get(id) ?? null);
}

const share = (
  resourceId: string,
  role: ShareRole,
  options: { as?: string; ctx?: unknown } = {},
) =>
  runWithRequestContext({ userEmail: options.as ?? ownerEmail, orgId }, () =>
    shareResource.run(
      {
        resourceType,
        resourceId,
        principalType: "user",
        principalId: readerEmail,
        role,
        notify: false,
      },
      options.ctx as never,
    ),
  ) as Promise<Record<string, unknown>>;

async function rowRolesOf(email: string, resourceId: string) {
  const rows = await db
    .select({ role: docShares.role })
    .from(docShares)
    .where(
      and(
        eq(docShares.resourceId, resourceId),
        eq(docShares.principalId, email),
      ),
    );
  return rows.map((row) => row.role).sort();
}

const unshare = (resourceId: string) =>
  runWithRequestContext({ userEmail: ownerEmail, orgId }, () =>
    unshareResource.run({
      resourceType,
      resourceId,
      principalType: "user",
      principalId: readerEmail,
    }),
  ) as Promise<Record<string, unknown>>;

describe("share-resource with share followers", () => {
  it("gives every sub-page and row the share, at any depth", async () => {
    await insertFamily();

    const result = await share("page", "viewer");

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual(["viewer", "viewer", "viewer", "viewer"]);
    expect(result.followersChanged).toBe(3);
    const access = await runWithRequestContext({ userEmail: readerEmail }, () =>
      resolveAccess(resourceType, "row-2"),
    );
    expect(access?.role).toBe("viewer");
  });

  it("moves a role change to the sub-pages that had the page's old role", async () => {
    await insertFamily();
    await share("page", "viewer");
    await db
      .update(docShares)
      .set({ role: "editor" })
      .where(
        and(
          eq(docShares.resourceId, "row-2"),
          eq(docShares.principalId, readerEmail),
        ),
      );

    await share("page", "commenter");
    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual(["commenter", "commenter", "editor", "commenter"]);

    const lowered = await share("page", "viewer");
    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual(["viewer", "viewer", "editor", "viewer"]);
    expect(lowered.followersChanged).toBe(2);
  });

  it("lowers a sub-page whose role sits between the page's old and new one", async () => {
    await insertFamily();
    await share("page", "editor");
    await db
      .update(docShares)
      .set({ role: "commenter" })
      .where(
        and(
          eq(docShares.resourceId, "row-1"),
          eq(docShares.principalId, readerEmail),
        ),
      );

    await share("page", "viewer");

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual(["viewer", "viewer", "viewer", "viewer"]);
  });

  it("lets an admin lower their own share", async () => {
    await insertFamily();
    await shareRow("page", adminEmail, "admin");
    await shareRow("row-1", adminEmail, "admin");

    await runWithRequestContext({ userEmail: adminEmail, orgId }, () =>
      shareResource.run(
        {
          resourceType,
          resourceId: "page",
          principalType: "user",
          principalId: adminEmail,
          role: "editor",
          notify: false,
        },
        undefined as never,
      ),
    );

    expect(await rolesOf(adminEmail, "page", "row-1")).toEqual([
      "editor",
      "editor",
    ]);
  });

  it("raises a weaker role a sub-page had of its own", async () => {
    await insertFamily();
    await shareRow("row-1", readerEmail, "viewer");

    await share("page", "editor");

    expect(await rolesOf(readerEmail, "row-1", "row-2")).toEqual([
      "editor",
      "editor",
    ]);
  });

  it("finishes the sub-pages when the same share is made again", async () => {
    await insertFamily();
    await shareRow("page", readerEmail, "viewer");

    const result = await share("page", "viewer");

    expect(result.updated).toBe(false);
    expect(result.followersChanged).toBe(3);
    expect(await rolesOf(readerEmail, "row-1", "row-2")).toEqual([
      "viewer",
      "viewer",
    ]);
  });

  it("leaves another owner's sub-page, the ones under it and trashed ones alone", async () => {
    await insertDoc("page");
    await insertDoc("theirs", { parentId: "page", owner: otherOwner });
    await insertDoc("under-theirs", { parentId: "theirs" });
    await insertDoc("trashed", { parentId: "page", trashed: true });
    await insertDoc("mine", { parentId: "page" });

    await share("page", "viewer");

    expect(
      await rolesOf(readerEmail, "theirs", "under-theirs", "trashed", "mine"),
    ).toEqual([null, null, null, "viewer"]);
  });

  it("leaves a sub-page the caller can't manage as it is", async () => {
    await insertFamily();
    await shareRow("page", adminEmail, "admin");
    await shareRow("row-1", adminEmail, "admin");
    await shareRow("row-2", adminEmail, "editor");

    const result = await share("page", "viewer", { as: adminEmail });

    expect(await rolesOf(readerEmail, "row-1", "row-2")).toEqual([
      "viewer",
      null,
    ]);
    expect(result.followersChanged).toBe(1);
  });

  it("changes nothing when a sub-page refuses the share", async () => {
    register({
      assertSharingChange: ({ resource }) => {
        if (resource.id === "row-2") throw new ForbiddenError("held back");
      },
    });
    await insertFamily();

    await expect(share("page", "viewer")).rejects.toThrow("held back");

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual([null, null, null, null]);
  });

  it("puts the page and its sub-pages back when a check after the write refuses", async () => {
    let checks = 0;
    register({
      assertSharingChange: ({ resource }) => {
        if (resource.id === "row-2" && ++checks === 2) {
          throw new ForbiddenError("changed meanwhile");
        }
      },
    });
    await insertFamily();
    await shareRow("page", readerEmail, "viewer");
    await shareRow("row-1", readerEmail, "viewer");

    await expect(share("page", "editor")).rejects.toThrow("changed meanwhile");

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual(["viewer", "viewer", null, null]);
  });

  it("puts back each of a sub-page's rows when a check after the write refuses", async () => {
    let checks = 0;
    register({
      assertSharingChange: ({ resource }) => {
        if (resource.id === "row-2" && ++checks === 2) {
          throw new ForbiddenError("changed meanwhile");
        }
      },
    });
    await insertFamily();
    await shareRow("row-1", readerEmail, "viewer");
    await shareRow("row-1", readerEmail, "commenter", "share-row-1-again");

    await expect(share("page", "editor")).rejects.toThrow("changed meanwhile");

    expect(await rowRolesOf(readerEmail, "row-1")).toEqual([
      "commenter",
      "viewer",
    ]);
    expect(await rolesOf(readerEmail, "page", "row-2")).toEqual([null, null]);
  });

  it("shares a sub-page created while it runs", async () => {
    await insertFamily();
    let walks = 0;
    register({
      shareFollowers: async (resource, options) => {
        const found = await walk(resource, options);
        if (++walks === 1) await insertDoc("row-late", { parentId: "page" });
        return found;
      },
    });

    const result = await share("page", "viewer");

    expect(await rolesOf(readerEmail, "row-late")).toEqual(["viewer"]);
    expect(result.followersChanged).toBe(4);
  });

  it("lowers every row a sub-page has for the principal", async () => {
    await insertFamily();
    await share("page", "editor");
    await shareRow("row-1", readerEmail, "editor", "share-row-1-again");

    await share("page", "viewer");

    expect(await rowRolesOf(readerEmail, "row-1")).toEqual([
      "viewer",
      "viewer",
    ]);
  });

  it("lowers a sub-page created between its two walks from the page's old role", async () => {
    await insertFamily();
    await share("page", "editor");
    let walks = 0;
    register({
      shareFollowers: async (resource, options) => {
        const found = await walk(resource, options);
        if (++walks === 1) {
          await insertDoc("row-late", { parentId: "page" });
          await shareRow("row-late", readerEmail, "editor");
        }
        return found;
      },
    });

    await share("page", "viewer");

    expect(await rolesOf(readerEmail, "page", "row-1", "row-late")).toEqual([
      "viewer",
      "viewer",
      "viewer",
    ]);
  });

  it("puts everything back when the page's own share changes while it runs", async () => {
    await insertFamily();
    let walks = 0;
    register({
      shareFollowers: async (resource, options) => {
        if (++walks === 2) {
          await db
            .delete(docShares)
            .where(
              and(
                eq(docShares.resourceId, "page"),
                eq(docShares.principalId, readerEmail),
              ),
            );
        }
        return walk(resource, options);
      },
    });

    await expect(share("page", "viewer")).rejects.toMatchObject({
      errorCode: "share_changed",
    });

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual([null, null, null, null]);
  });

  it("checks the sub-pages in batches when the type can", async () => {
    const batches: string[][] = [];
    const one = vi.fn();
    register({
      assertSharingChange: one,
      assertSharingChanges: ({ resources }) => {
        batches.push(resources.map((resource) => resource.id).sort());
        if (resources.some((resource) => resource.id === "row-2")) {
          throw new ForbiddenError("row-2 held back");
        }
      },
    });
    await insertFamily();

    await expect(share("page", "viewer")).rejects.toThrow("row-2 held back");

    expect(batches).toEqual([["row-1", "row-1-notes", "row-2"]]);
    expect(one).not.toHaveBeenCalled();
    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual([null, null, null, null]);
  });

  it("refuses a share that would carry too many sub-pages", async () => {
    register({
      shareFollowers: async () =>
        Array.from(
          { length: MAX_SHARE_FOLLOWERS + 1 },
          (_, index) => `row-many-${index}`,
        ),
    });
    await insertDoc("page");

    await expect(share("page", "viewer")).rejects.toThrow(
      `more than ${MAX_SHARE_FOLLOWERS} sub-pages`,
    );
    expect(await rolesOf(readerEmail, "page")).toEqual([null]);
  });

  it("won't let a widget grant share the sub-pages too", async () => {
    await insertFamily();
    const fromWidget = {
      caller: "mcp-widget-write",
      mcpDirectoryWidgetWrite: {
        actionNames: ["share-resource"],
        resourceIds: { resourceType, [`${resourceType}Id`]: "page" },
      },
    };

    await expect(share("page", "viewer", { ctx: fromWidget })).rejects.toThrow(
      "share its sub-pages too",
    );
    expect(await rolesOf(readerEmail, "page", "row-1")).toEqual([null, null]);

    await insertDoc("lone");
    await share("lone", "viewer", {
      ctx: {
        ...fromWidget,
        mcpDirectoryWidgetWrite: {
          ...fromWidget.mcpDirectoryWidgetWrite,
          resourceIds: { resourceType, [`${resourceType}Id`]: "lone" },
        },
      },
    });
    expect(await rolesOf(readerEmail, "lone")).toEqual(["viewer"]);
  });

  it("tells a widget grant to use the app before a sub-page's own check refuses", async () => {
    register({
      assertSharingChange: ({ resource }) => {
        if (resource.id === "row-2") throw new ForbiddenError("held back");
      },
    });
    await insertFamily();

    await expect(
      share("page", "viewer", {
        ctx: {
          caller: "mcp-widget-write",
          mcpDirectoryWidgetWrite: {
            actionNames: ["share-resource"],
            resourceIds: { resourceType, [`${resourceType}Id`]: "page" },
          },
        },
      }),
    ).rejects.toThrow("share its sub-pages too");
  });

  it("won't let a widget grant share a sub-page created while it runs", async () => {
    await insertDoc("lone");
    let walks = 0;
    register({
      shareFollowers: async (resource, options) => {
        const found = await walk(resource, options);
        if (++walks === 1) await insertDoc("lone-late", { parentId: "lone" });
        return found;
      },
    });

    await share("lone", "viewer", {
      ctx: {
        caller: "mcp-widget-write",
        mcpDirectoryWidgetWrite: {
          actionNames: ["share-resource"],
          resourceIds: { resourceType, [`${resourceType}Id`]: "lone" },
        },
      },
    });

    expect(await rolesOf(readerEmail, "lone", "lone-late")).toEqual([
      "viewer",
      null,
    ]);
  });
});

describe("unshare-resource with share followers", () => {
  it("takes the principal off the sub-pages, trashed ones too, keeping stronger roles", async () => {
    await insertFamily();
    await insertDoc("trashed", { parentId: "page", trashed: true });
    await share("page", "commenter");
    await shareRow("trashed", readerEmail, "viewer");
    await db
      .update(docShares)
      .set({ role: "editor" })
      .where(
        and(
          eq(docShares.resourceId, "row-2"),
          eq(docShares.principalId, readerEmail),
        ),
      );

    const result = await unshare("page");

    expect(
      await rolesOf(
        readerEmail,
        "page",
        "row-1",
        "row-2",
        "row-1-notes",
        "trashed",
      ),
    ).toEqual([null, null, "editor", null, null]);
    expect(result.followersChanged).toBe(3);
  });

  it("takes the principal off a sub-page shared while it ran", async () => {
    await insertFamily();
    await share("page", "viewer");
    let removals = 0;
    register({
      shareFollowers: async (resource, options) => {
        const found = await walk(resource, options);
        if (options.removing && ++removals === 1) {
          await insertDoc("row-late", { parentId: "page" });
          await shareRow("row-late", readerEmail, "viewer");
        }
        return found;
      },
    });

    const result = await unshare("page");

    expect(await rolesOf(readerEmail, "page", "row-late")).toEqual([
      null,
      null,
    ]);
    expect(result.followersChanged).toBe(4);
  });

  it("takes off a role a share raised the page and sub-pages to while it ran", async () => {
    await insertFamily();
    await share("page", "viewer");
    let removals = 0;
    register({
      shareFollowers: async (resource, options) => {
        const found = await walk(resource, options);
        if (options.removing && ++removals === 1) {
          await db
            .update(docShares)
            .set({ role: "editor" })
            .where(eq(docShares.principalId, readerEmail));
        }
        return found;
      },
    });

    await unshare("page");

    expect(
      await rolesOf(readerEmail, "page", "row-1", "row-2", "row-1-notes"),
    ).toEqual([null, null, null, null]);
  });

  it("leaves the sub-pages alone when the page wasn't shared with the principal", async () => {
    await insertFamily();
    await shareRow("row-1", readerEmail, "viewer");

    const result = await unshare("page");

    expect(await rolesOf(readerEmail, "row-1")).toEqual(["viewer"]);
    expect(result).not.toHaveProperty("followersChanged");
  });
});
