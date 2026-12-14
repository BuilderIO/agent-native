import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { MAX_SHARE_FOLLOWERS, resolveAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DB_PATH = join(
  tmpdir(),
  `content-document-share-followers-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "share-owner@example.com";
const OTHER_OWNER = "share-other@example.com";
const READER = "share-reader@example.com";
const ORG_ID = "share-org";

type Schema = typeof import("../server/db/schema.js");
type Role = "viewer" | "commenter" | "editor" | "admin";
type SharingAction = {
  run: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
};
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let shareResource: SharingAction;
let unshareResource: SharingAction;
let count = 0;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  shareResource = (
    await import("@agent-native/core/sharing/actions/share-resource")
  ).default as SharingAction;
  unshareResource = (
    await import("@agent-native/core/sharing/actions/unshare-resource")
  ).default as SharingAction;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

async function page(
  options: {
    parentId?: string | null;
    ownerEmail?: string;
    trashedAt?: string;
  } = {},
) {
  const id = `share-doc-${++count}`;
  const now = new Date().toISOString();
  await getDb()
    .insert(schema.documents)
    .values({
      id,
      ownerEmail: options.ownerEmail ?? OWNER,
      orgId: ORG_ID,
      parentId: options.parentId ?? null,
      title: `Page ${count}`,
      content: "",
      position: count,
      visibility: "private",
      trashedAt: options.trashedAt ?? null,
      createdAt: now,
      updatedAt: now,
    });
  return id;
}

async function collection(
  options: { parentId?: string; deletedAt?: string } = {},
) {
  const tracker = await page({ parentId: options.parentId });
  const databaseId = `share-database-${tracker}`;
  await getDb()
    .insert(schema.contentDatabases)
    .values({
      id: databaseId,
      ownerEmail: OWNER,
      documentId: tracker,
      deletedAt: options.deletedAt ?? null,
    });
  const firstRow = await page({ parentId: tracker });
  const secondRow = await page({ parentId: tracker });
  await getDb()
    .insert(schema.contentDatabaseItems)
    .values(
      [firstRow, secondRow].map((documentId, position) => ({
        id: `share-item-${documentId}`,
        ownerEmail: OWNER,
        orgId: ORG_ID,
        databaseId,
        documentId,
        position,
      })),
    );
  const rowNotes = await page({ parentId: firstRow });
  return { tracker, firstRow, secondRow, rowNotes };
}

async function insertShare(
  resourceId: string,
  role: Role,
  createdAt = new Date().toISOString(),
) {
  await getDb()
    .insert(schema.documentShares)
    .values({
      id: `share-copy-${resourceId}`,
      resourceId,
      principalType: "user",
      principalId: READER,
      role,
      createdBy: OWNER,
      createdAt,
    });
}

async function rolesOf(...ids: string[]) {
  const rows: Array<{ resourceId: string; role: string }> = await getDb()
    .select({
      resourceId: schema.documentShares.resourceId,
      role: schema.documentShares.role,
    })
    .from(schema.documentShares)
    .where(
      and(
        inArray(schema.documentShares.resourceId, ids),
        eq(schema.documentShares.principalId, READER),
      ),
    );
  const byId = new Map(rows.map((row) => [row.resourceId, row.role]));
  return ids.map((id) => byId.get(id) ?? null);
}

async function setRole(resourceId: string, role: Role) {
  await getDb()
    .update(schema.documentShares)
    .set({ role })
    .where(
      and(
        eq(schema.documentShares.resourceId, resourceId),
        eq(schema.documentShares.principalId, READER),
      ),
    );
}

const share = (resourceId: string, role: Role) =>
  runWithRequestContext({ userEmail: OWNER, orgId: ORG_ID }, () =>
    shareResource.run({
      resourceType: "document",
      resourceId,
      principalType: "user",
      principalId: READER,
      role,
      notify: false,
    }),
  );

const unshare = (resourceId: string) =>
  runWithRequestContext({ userEmail: OWNER, orgId: ORG_ID }, () =>
    unshareResource.run({
      resourceType: "document",
      resourceId,
      principalType: "user",
      principalId: READER,
    }),
  );

describe("sharing a page with a person", () => {
  it("shares the collection's existing rows and their sub-pages too", async () => {
    const { tracker, firstRow, secondRow, rowNotes } = await collection();

    const result = await share(tracker, "viewer");

    expect(await rolesOf(tracker, firstRow, secondRow, rowNotes)).toEqual([
      "viewer",
      "viewer",
      "viewer",
      "viewer",
    ]);
    expect(result.followersChanged).toBe(3);
    const access = await runWithRequestContext({ userEmail: READER }, () =>
      resolveAccess("document", secondRow),
    );
    expect(access?.role).toBe("viewer");
  });

  it("leaves another owner's sub-page and trashed rows out", async () => {
    const tracker = await page();
    const theirs = await page({ parentId: tracker, ownerEmail: OTHER_OWNER });
    const underTheirs = await page({ parentId: theirs });
    const trashed = await page({
      parentId: tracker,
      trashedAt: new Date().toISOString(),
    });

    await share(tracker, "editor");

    expect(await rolesOf(tracker, theirs, underTheirs, trashed)).toEqual([
      "editor",
      null,
      null,
      null,
    ]);
  });

  it("moves a role change to the rows, keeping a stronger role set on one", async () => {
    const { tracker, firstRow, secondRow, rowNotes } = await collection();
    await share(tracker, "viewer");
    await setRole(secondRow, "admin");

    await share(tracker, "editor");

    expect(await rolesOf(tracker, firstRow, secondRow, rowNotes)).toEqual([
      "editor",
      "editor",
      "admin",
      "editor",
    ]);
  });

  it("takes the share off the rows when it comes off the page, trashed ones too", async () => {
    const { tracker, firstRow, secondRow, rowNotes } = await collection();
    await share(tracker, "commenter");
    await setRole(secondRow, "admin");
    const trashed = await page({
      parentId: tracker,
      trashedAt: new Date().toISOString(),
    });
    await insertShare(trashed, "viewer");

    const result = await unshare(tracker);

    expect(
      await rolesOf(tracker, firstRow, secondRow, rowNotes, trashed),
    ).toEqual([null, null, "admin", null, null]);
    expect(result.followersChanged).toBe(3);
  });

  it("leaves a deleted collection's page and rows out, but takes the share off them", async () => {
    const parent = await page();
    const deleted = await collection({
      parentId: parent,
      deletedAt: new Date().toISOString(),
    });

    await share(parent, "viewer");
    expect(
      await rolesOf(
        parent,
        deleted.tracker,
        deleted.firstRow,
        deleted.secondRow,
      ),
    ).toEqual(["viewer", null, null, null]);

    await insertShare(deleted.secondRow, "viewer");
    await unshare(parent);
    expect(await rolesOf(parent, deleted.secondRow)).toEqual([null, null]);
  });

  it("keeps a row shared on its own, and its sub-pages, when the page's share comes off", async () => {
    const { tracker, firstRow, secondRow, rowNotes } = await collection();
    await share(tracker, "editor");
    await share(firstRow, "viewer");

    await unshare(tracker);

    expect(await rolesOf(tracker, firstRow, secondRow, rowNotes)).toEqual([
      null,
      "viewer",
      null,
      "viewer",
    ]);
  });

  it("keeps a row's share from before rows followed the page, at its own role", async () => {
    const { tracker, firstRow, secondRow } = await collection();
    await insertShare(secondRow, "commenter", "2020-01-01T00:00:00.000Z");
    await share(tracker, "editor");

    await unshare(tracker);

    expect(await rolesOf(tracker, firstRow, secondRow)).toEqual([
      null,
      null,
      "commenter",
    ]);
  });

  it("refuses a share that would carry more rows than the limit, writing nothing", async () => {
    const tracker = await page();
    const now = new Date().toISOString();
    const rows = Array.from(
      { length: MAX_SHARE_FOLLOWERS + 1 },
      (_, index) => ({
        id: `share-many-${index}`,
        ownerEmail: OWNER,
        orgId: ORG_ID,
        parentId: tracker,
        title: `Many ${index}`,
        content: "",
        position: index,
        visibility: "private",
        createdAt: now,
        updatedAt: now,
      }),
    );
    for (let start = 0; start < rows.length; start += 500) {
      await getDb()
        .insert(schema.documents)
        .values(rows.slice(start, start + 500));
    }

    await expect(share(tracker, "viewer")).rejects.toThrow(
      `more than ${MAX_SHARE_FOLLOWERS} sub-pages`,
    );
    expect(await rolesOf(tracker, "share-many-0")).toEqual([null, null]);
  });
});
