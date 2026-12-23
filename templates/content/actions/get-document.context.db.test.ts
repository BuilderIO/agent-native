import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runAsPersonalUser } from "../server/test-support/personal-user.js";

const onScreen = vi.hoisted(() => ({
  navigation: null as Record<string, unknown> | null,
  movesTo: null as Record<string, unknown> | null,
}));

vi.mock("@agent-native/core/application-state", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/application-state")
    >();
  return {
    ...actual,
    readAppStateForCurrentTab: async (
      key: string,
      options?: { fallbackToGlobal?: boolean },
    ) => {
      const navigation = onScreen.navigation;
      if (key !== "navigation" || !navigation) {
        return actual.readAppStateForCurrentTab(key, options);
      }
      if (onScreen.movesTo) onScreen.navigation = onScreen.movesTo;
      return navigation;
    },
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-get-document-context-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "context-owner@example.com";
const OTHER = "context-other@example.com";
const ORGANIZATION_ID = "context-organization";

type Schema = typeof import("../server/db/schema.js");
let getDb: () => any;
let schema: Schema;
let getDocumentAction: typeof import("./get-document.js").default;
let getPreviewDraftAction: typeof import("./get-preview-document-draft.js").default;
let getDocumentContextPath: typeof import("../server/lib/document-context.js").getDocumentContextPath;
let screenContextPath: typeof import("./view-screen.js").screenContextPath;
let getContentDatabaseResponse: typeof import("./_database-utils.js").getContentDatabaseResponse;
let viewScreenAction: typeof import("./view-screen.js").default;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  getDocumentAction = (await import("./get-document.js")).default;
  getPreviewDraftAction = (await import("./get-preview-document-draft.js"))
    .default;
  getDocumentContextPath = (await import("../server/lib/document-context.js"))
    .getDocumentContextPath;
  screenContextPath = (await import("./view-screen.js")).screenContextPath;
  viewScreenAction = (await import("./view-screen.js")).default;
  getContentDatabaseResponse = (await import("./_database-utils.js"))
    .getContentDatabaseResponse;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as any);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at BIGINT NOT NULL,
    identity_authority TEXT, identity_id TEXT
  )`);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at BIGINT NOT NULL,
    federation_removal_pending_at BIGINT
  )`);
  await getDbExec().execute({
    sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES ($1, $2, $3, $4)",
    args: [ORGANIZATION_ID, "Context Org", OTHER, Date.now()],
  });
  await getDbExec().execute({
    sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5)",
    args: ["context-member", ORGANIZATION_ID, OWNER, "member", Date.now()],
  });
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

let createdAt = Date.parse("2026-01-01T00:00:00.000Z");

async function addDocument(args: {
  id: string;
  parentId?: string | null;
  ownerEmail?: string;
  title?: string;
  visibility?: "private" | "org" | "public";
  orgId?: string;
}) {
  const timestamp = new Date((createdAt += 1000)).toISOString();
  await getDb()
    .insert(schema.documents)
    .values({
      id: args.id,
      parentId: args.parentId ?? null,
      ownerEmail: args.ownerEmail ?? OWNER,
      orgId: args.orgId ?? null,
      title: args.title ?? args.id,
      description: `${args.id} description`,
      content: `body of ${args.id}`,
      visibility: args.visibility ?? "private",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
}

async function shareWithOwner(documentId: string) {
  await getDb()
    .insert(schema.documentShares)
    .values({
      id: `${documentId}-share`,
      resourceId: documentId,
      principalType: "user",
      principalId: OWNER,
      role: "viewer",
      createdBy: OTHER,
      createdAt: new Date().toISOString(),
    });
}

async function addCollection(args: {
  id: string;
  documentId: string;
  ownerEmail?: string;
  parentId?: string | null;
  systemRole?: "files" | "favorites";
}) {
  await addDocument({
    id: args.documentId,
    ownerEmail: args.ownerEmail,
    parentId: args.parentId,
    title: `${args.id} page`,
  });
  const now = new Date().toISOString();
  await getDb()
    .insert(schema.contentDatabases)
    .values({
      id: args.id,
      ownerEmail: args.ownerEmail ?? OWNER,
      documentId: args.documentId,
      title: `${args.id} title`,
      systemRole: args.systemRole ?? null,
      createdAt: now,
      updatedAt: now,
    });
}

async function addItem(args: {
  id: string;
  databaseId: string;
  documentId: string;
  position: number;
  createdAt: string;
}) {
  await getDb().insert(schema.contentDatabaseItems).values({
    id: args.id,
    ownerEmail: OWNER,
    databaseId: args.databaseId,
    documentId: args.documentId,
    position: args.position,
    createdAt: args.createdAt,
    updatedAt: args.createdAt,
  });
}

async function addProperty(args: {
  id: string;
  databaseId: string;
  name: string;
  type: string;
  position: number;
}) {
  const now = new Date().toISOString();
  await getDb().insert(schema.documentPropertyDefinitions).values({
    id: args.id,
    ownerEmail: OWNER,
    databaseId: args.databaseId,
    name: args.name,
    type: args.type,
    visibility: "always_show",
    optionsJson: "{}",
    position: args.position,
    createdAt: now,
    updatedAt: now,
  });
}

function readAs<T>(email: string, fn: () => Promise<T>) {
  return runAsPersonalUser(email, fn);
}

function getDocument(id: string, databaseId?: string) {
  return readAs(OWNER, () =>
    getDocumentAction.run({ id, databaseId }, { userEmail: OWNER } as any),
  );
}

describe("get-document context and properties", () => {
  it("returns an empty context path for a standalone Page", async () => {
    await addDocument({ id: "standalone-page" });

    expect((await getDocument("standalone-page")).contextPath).toEqual([]);
  });

  it("returns the readable ancestor path, with collection ancestors named by their collection", async () => {
    await addCollection({ id: "context-tracker", documentId: "tracker-page" });
    await addDocument({ id: "tracker-child", parentId: "tracker-page" });
    await addDocument({ id: "tracker-leaf", parentId: "tracker-child" });

    const document = await getDocument("tracker-leaf");

    expect(document.content).toBe("body of tracker-leaf");
    expect(document.contextPath).toEqual([
      {
        id: "context-tracker",
        kind: "database",
        title: "context-tracker title",
        description: "tracker-page description",
      },
      {
        id: "tracker-child",
        kind: "page",
        title: "tracker-child",
        description: "tracker-child description",
      },
    ]);
  });

  it("stops the path at the first ancestor the reader cannot open", async () => {
    await addDocument({ id: "blocked-root" });
    await addDocument({
      id: "blocked-middle",
      parentId: "blocked-root",
      ownerEmail: OTHER,
    });
    await addDocument({ id: "blocked-leaf", parentId: "blocked-middle" });

    expect((await getDocument("blocked-leaf")).contextPath).toEqual([]);

    await shareWithOwner("blocked-middle");
    expect(
      (await getDocument("blocked-leaf")).contextPath.map((entry) => entry.id),
    ).toEqual(["blocked-root", "blocked-middle"]);
  });

  it("says the page it’s in isn’t shared only when it read nothing above", async () => {
    await addDocument({ id: "unshared-parent", ownerEmail: OTHER });
    await addDocument({
      id: "shared-post",
      parentId: "unshared-parent",
      ownerEmail: OTHER,
    });
    await shareWithOwner("shared-post");
    const post = await getDocument("shared-post");
    expect(post.contextPath).toEqual([]);
    expect(post.parentNotShared).toBe(true);

    await addDocument({ id: "private-root", ownerEmail: OTHER });
    await addDocument({
      id: "shared-folder",
      parentId: "private-root",
      ownerEmail: OTHER,
    });
    await addDocument({
      id: "folder-post",
      parentId: "shared-folder",
      ownerEmail: OTHER,
    });
    await shareWithOwner("shared-folder");
    await shareWithOwner("folder-post");
    const inFolder = await getDocument("folder-post");
    expect(inFolder.contextPath.map((entry) => entry.id)).toEqual([
      "shared-folder",
    ]);
    expect(inFolder.parentNotShared).toBeUndefined();

    await addDocument({ id: "own-standalone" });
    expect((await getDocument("own-standalone")).parentNotShared).toBe(
      undefined,
    );
  });

  it("reads a shared page’s path the same way when its space’s Files collection is private", async () => {
    await addCollection({
      id: "other-files",
      documentId: "other-files-page",
      ownerEmail: OTHER,
      systemRole: "files",
    });
    let position = 0;
    const inOtherSpace = async (id: string, parentId: string | null) => {
      await addDocument({ id, parentId, ownerEmail: OTHER });
      await addItem({
        id: `${id}-files-item`,
        databaseId: "other-files",
        documentId: id,
        position: position++,
        createdAt: "2026-02-01T00:00:00.000Z",
      });
    };
    await inOtherSpace("files-root", null);
    await inOtherSpace("files-folder", "files-root");
    await inOtherSpace("files-folder-post", "files-folder");
    await inOtherSpace("files-hidden-parent", null);
    await inOtherSpace("files-lone-post", "files-hidden-parent");
    await inOtherSpace("files-top-page", null);
    for (const id of [
      "files-folder",
      "files-folder-post",
      "files-lone-post",
      "files-top-page",
    ])
      await shareWithOwner(id);

    const inFolder = await getDocument("files-folder-post");
    expect(inFolder.contextPath.map((entry) => entry.id)).toEqual([
      "files-folder",
    ]);
    expect(inFolder.parentNotShared).toBeUndefined();
    expect(
      await readAs(OWNER, () =>
        screenContextPath({
          id: "files-folder-post",
          parentId: "files-folder",
        }),
      ),
    ).toMatchObject({ contextPath: [{ id: "files-folder" }] });

    const lone = await getDocument("files-lone-post");
    expect(lone.contextPath).toEqual([]);
    expect(lone.parentNotShared).toBe(true);

    const top = await getDocument("files-top-page");
    expect(top.contextPath).toEqual([]);
    expect(top.parentNotShared).toBeUndefined();
  });

  it("keeps the lock when a readable collection sits above the page it’s in", async () => {
    await addCollection({
      id: "team-files",
      documentId: "team-files-page",
      ownerEmail: OTHER,
      systemRole: "files",
    });
    await shareWithOwner("team-files-page");
    await addDocument({ id: "team-private-parent", ownerEmail: OTHER });
    await addDocument({
      id: "team-post",
      parentId: "team-private-parent",
      ownerEmail: OTHER,
    });
    await shareWithOwner("team-post");
    await addItem({
      id: "team-post-files-item",
      databaseId: "team-files",
      documentId: "team-post",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });

    const post = await getDocument("team-post");
    expect(post.contextPath).toEqual([]);
    expect(post.parentNotShared).toBe(true);
  });

  it("sends no pages above on screen once this chat left them out", async () => {
    await addDocument({ id: "screen-parent" });
    await addDocument({ id: "screen-leaf", parentId: "screen-parent" });
    const leaf = { id: "screen-leaf", parentId: "screen-parent" };
    const screenWith = (contextLeaveOut: string[]) =>
      runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(contextLeaveOut) },
        },
        () => screenContextPath(leaf),
      );

    expect(await screenWith([])).toEqual({
      contextPath: [
        {
          id: "screen-parent",
          kind: "page",
          title: "screen-parent",
          description: "screen-parent description",
        },
      ],
    });
    expect(await screenWith(["memory"])).toMatchObject({
      contextPath: [{ id: "screen-parent" }],
    });
    expect(await screenWith(["pages-above"])).toEqual({
      contextPath: [],
      pagesAboveLeftOut: true,
    });
  });

  it("leaves the pages above out of the page on screen, and out of its collection", async () => {
    await addDocument({ id: "left-out-folder" });
    await addCollection({
      id: "left-out-tracker",
      documentId: "left-out-tracker-page",
      parentId: "left-out-folder",
    });
    await addDocument({ id: "left-out-post", parentId: "left-out-folder" });
    const leftOut = <T>(fn: () => Promise<T>) =>
      runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(["pages-above"]) },
        },
        fn,
      );

    try {
      onScreen.navigation = { documentId: "left-out-post" };
      const post = await leftOut(() =>
        getDocumentAction.run({ id: "left-out-post" }, {
          userEmail: OWNER,
        } as Parameters<typeof getDocumentAction.run>[1]),
      );
      expect(post.contextPath).toEqual([]);
      expect(post.pagesAboveLeftOut).toBe(true);
      const offScreen = await leftOut(() =>
        getContentDatabaseResponse("left-out-tracker"),
      );
      expect(offScreen.contextPath.map((entry) => entry.id)).toEqual([
        "left-out-folder",
      ]);

      onScreen.navigation = { documentId: "left-out-tracker-page" };
      const onScreenTracker = await leftOut(() =>
        getContentDatabaseResponse("left-out-tracker"),
      );
      expect(onScreenTracker.contextPath).toEqual([]);
    } finally {
      onScreen.navigation = null;
    }
  });

  it("leaves out the name of the collection a row on screen sits in, with the pages above", async () => {
    await addCollection({ id: "named-tracker", documentId: "named-page" });
    await addDocument({ id: "named-row", parentId: "named-page" });
    await addItem({
      id: "named-row-item",
      databaseId: "named-tracker",
      documentId: "named-row",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });
    type Membership = Awaited<
      ReturnType<typeof getDocument>
    >["databaseMembership"];
    const readRow = (contextLeaveOut: string[]) =>
      runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(contextLeaveOut) },
        },
        async () => {
          const document = await getDocumentAction.run({ id: "named-row" }, {
            userEmail: OWNER,
          } as Parameters<typeof getDocumentAction.run>[1]);
          const screen = (await viewScreenAction.run({})) as {
            document: { databaseMembership?: Membership };
          };
          return [
            document.databaseMembership,
            screen.document.databaseMembership,
          ];
        },
      );

    try {
      onScreen.navigation = { documentId: "named-row" };
      for (const membership of await readRow([])) {
        expect(membership).toMatchObject({
          databaseId: "named-tracker",
          databaseTitle: "named-tracker title",
        });
      }
      for (const membership of await readRow(["pages-above"])) {
        expect(membership).toMatchObject({
          databaseId: "named-tracker",
          databaseDocumentId: "named-page",
          databaseTitle: null,
        });
      }
    } finally {
      onScreen.navigation = null;
    }
  });

  it("leaves out the name of the collection a shared row on screen sits in when its reader can't open it", async () => {
    await addCollection({
      id: "unshared-tracker",
      documentId: "unshared-tracker-page",
      ownerEmail: OTHER,
    });
    await addDocument({
      id: "unshared-tracker-row",
      parentId: "unshared-tracker-page",
      ownerEmail: OTHER,
    });
    await addItem({
      id: "unshared-tracker-row-item",
      databaseId: "unshared-tracker",
      documentId: "unshared-tracker-row",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });
    await shareWithOwner("unshared-tracker-row");

    try {
      onScreen.navigation = { documentId: "unshared-tracker-row" };
      const screen = (await readAs(OWNER, () => viewScreenAction.run({}))) as {
        document: {
          databaseMembership?: Awaited<
            ReturnType<typeof getDocument>
          >["databaseMembership"];
        };
      };
      expect(screen.document.databaseMembership).toMatchObject({
        databaseId: "unshared-tracker",
        databaseTitle: null,
      });
    } finally {
      onScreen.navigation = null;
    }
  });

  it("keeps the pages above out of the collection on screen when the reader moves on mid-read", async () => {
    await addDocument({ id: "moving-folder" });
    await addCollection({
      id: "moving-tracker",
      documentId: "moving-tracker-page",
      parentId: "moving-folder",
    });
    await addDocument({ id: "moving-elsewhere" });

    try {
      onScreen.navigation = { documentId: "moving-tracker-page" };
      onScreen.movesTo = { documentId: "moving-elsewhere" };
      const screen = (await runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(["pages-above"]) },
        },
        () => viewScreenAction.run({}),
      )) as {
        document: { contextPath: unknown[]; pagesAboveLeftOut?: boolean };
        database: { contextPath: unknown[] };
      };
      expect(screen.document.pagesAboveLeftOut).toBe(true);
      expect(screen.database.contextPath).toEqual([]);
    } finally {
      onScreen.navigation = null;
      onScreen.movesTo = null;
    }
  });

  it("takes the pages above out of the page list on screen once this chat left them out", async () => {
    await addDocument({ id: "list-folder" });
    await addCollection({
      id: "list-tracker",
      documentId: "list-tracker-page",
      parentId: "list-folder",
    });
    await addDocument({ id: "list-row", parentId: "list-tracker-page" });
    await addItem({
      id: "list-row-item",
      databaseId: "list-tracker",
      documentId: "list-row",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });
    await addDocument({ id: "list-neighbor" });
    type PageList = {
      count: number;
      containedDatabaseItemCount: number;
      items: { id: string; title: string }[];
    };
    const pageListWith = async (contextLeaveOut: string[]) => {
      const screen = (await runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(contextLeaveOut) },
        },
        () => viewScreenAction.run({}),
      )) as { documentTree: PageList };
      return screen.documentTree;
    };

    try {
      onScreen.navigation = { documentId: "list-row" };
      const everything = await pageListWith([]);
      const listed = everything.items.map((item) => item.id);
      expect(listed).toEqual(
        expect.arrayContaining([
          "list-folder",
          "list-tracker-page",
          "list-neighbor",
        ]),
      );
      expect(await pageListWith(["memory"])).toEqual(everything);

      const leftOut = await pageListWith(["pages-above"]);
      expect(leftOut.items.map((item) => item.id)).toEqual(
        listed.filter(
          (id) => id !== "list-folder" && id !== "list-tracker-page",
        ),
      );
      expect(leftOut.count).toBe(everything.count - 2);
      expect(leftOut.containedDatabaseItemCount).toBe(
        everything.containedDatabaseItemCount,
      );

      onScreen.navigation = { documentId: "list-tracker-page" };
      const onTracker = await pageListWith(["pages-above"]);
      expect(onTracker.items.map((item) => item.id)).toEqual(
        listed.filter((id) => id !== "list-folder"),
      );
    } finally {
      onScreen.navigation = null;
    }
  });

  it("keeps a space in the page list when the pages above are left out, unless it has a Description", async () => {
    await addCollection({
      id: "list-files",
      documentId: "list-files-page",
      systemRole: "files",
    });
    await addDocument({ id: "list-spaced" });
    await addItem({
      id: "list-spaced-item",
      databaseId: "list-files",
      documentId: "list-spaced",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });
    const listedWithPagesAboveLeftOut = async () => {
      const screen = (await runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(["pages-above"]) },
        },
        () => viewScreenAction.run({}),
      )) as { documentTree: { items: { id: string }[] } };
      return screen.documentTree.items.map((item) => item.id);
    };

    try {
      onScreen.navigation = { documentId: "list-spaced" };
      expect(await listedWithPagesAboveLeftOut()).not.toContain(
        "list-files-page",
      );
      await getDb()
        .update(schema.documents)
        .set({ description: "" })
        .where(eq(schema.documents.id, "list-files-page"));
      expect(await listedWithPagesAboveLeftOut()).toContain("list-files-page");
    } finally {
      onScreen.navigation = null;
    }
  });

  it("lists the pages in a space, and still counts a collection's rows without naming them", async () => {
    await addCollection({
      id: "inspace-files",
      documentId: "inspace-files-page",
      systemRole: "files",
    });
    await addCollection({
      id: "inspace-favorites",
      documentId: "inspace-favorites-page",
      systemRole: "favorites",
    });
    await getDb()
      .update(schema.documents)
      .set({ description: "" })
      .where(
        inArray(schema.documents.id, [
          "inspace-files-page",
          "inspace-favorites-page",
        ]),
      );
    await addDocument({ id: "inspace-page" });
    await addDocument({ id: "inspace-child", parentId: "inspace-page" });
    await addCollection({
      id: "inspace-tracker",
      documentId: "inspace-tracker-page",
      parentId: "inspace-page",
    });
    await addDocument({ id: "inspace-row", parentId: "inspace-tracker-page" });
    await addDocument({ id: "inspace-row-child", parentId: "inspace-row" });
    const createdAt = "2026-02-01T00:00:00.000Z";
    await addItem({
      id: "inspace-page-item",
      databaseId: "inspace-files",
      documentId: "inspace-page",
      position: 0,
      createdAt,
    });
    await addItem({
      id: "inspace-page-favorite",
      databaseId: "inspace-favorites",
      documentId: "inspace-page",
      position: 0,
      createdAt,
    });
    await addItem({
      id: "inspace-row-item",
      databaseId: "inspace-tracker",
      documentId: "inspace-row",
      position: 0,
      createdAt,
    });
    type PageList = {
      count: number;
      containedDatabaseItemCount: number;
      items: { id: string }[];
    };
    const pageListWith = async (contextLeaveOut: string[]) => {
      const screen = (await runWithRequestContext(
        {
          userEmail: OWNER,
          orgScope: "personal",
          run: { contextLeaveOut: new Set(contextLeaveOut) },
        },
        () => viewScreenAction.run({}),
      )) as { documentTree: PageList };
      return screen.documentTree;
    };

    try {
      onScreen.navigation = { documentId: "inspace-row" };
      const everything = await pageListWith([]);
      const listed = everything.items.map((item) => item.id);
      expect(listed).toEqual(
        expect.arrayContaining([
          "inspace-files-page",
          "inspace-page",
          "inspace-child",
          "inspace-tracker-page",
        ]),
      );
      expect(listed).not.toContain("inspace-row");
      expect(listed).not.toContain("inspace-row-child");
      expect(everything.containedDatabaseItemCount).toBeGreaterThanOrEqual(2);

      const leftOut = await pageListWith(["pages-above"]);
      expect(leftOut.items.map((item) => item.id)).toEqual(
        listed.filter(
          (id) => id !== "inspace-page" && id !== "inspace-tracker-page",
        ),
      );
    } finally {
      onScreen.navigation = null;
    }
  });

  it("flags an unshared parent on screen without naming it", async () => {
    await addDocument({ id: "screen-hidden-parent", ownerEmail: OTHER });
    await addDocument({
      id: "screen-shared-post",
      parentId: "screen-hidden-parent",
      ownerEmail: OTHER,
    });
    await shareWithOwner("screen-shared-post");
    const screen = await readAs(OWNER, () =>
      screenContextPath({
        id: "screen-shared-post",
        parentId: "screen-hidden-parent",
      }),
    );
    expect(screen).toEqual({ contextPath: [], parentNotShared: true });
  });

  it("admits public and organization-visible ancestors the way resolveAccess does", async () => {
    await addDocument({
      id: "org-grandparent",
      ownerEmail: OTHER,
      orgId: ORGANIZATION_ID,
      visibility: "org",
    });
    await addDocument({
      id: "public-parent",
      parentId: "org-grandparent",
      ownerEmail: OTHER,
      visibility: "public",
    });
    await addDocument({ id: "visibility-leaf", parentId: "public-parent" });
    await addDocument({
      id: "foreign-org-grandparent",
      ownerEmail: OTHER,
      orgId: "context-foreign-organization",
      visibility: "org",
    });
    await addDocument({
      id: "public-parent-of-foreign",
      parentId: "foreign-org-grandparent",
      ownerEmail: OTHER,
      visibility: "public",
    });
    await addDocument({
      id: "foreign-leaf",
      parentId: "public-parent-of-foreign",
    });

    expect(
      (await getDocument("visibility-leaf")).contextPath.map(
        (entry) => entry.id,
      ),
    ).toEqual(["org-grandparent", "public-parent"]);
    expect(
      (await getDocument("foreign-leaf")).contextPath.map((entry) => entry.id),
    ).toEqual(["public-parent-of-foreign"]);
  });

  it("admits an ancestor shared with the active organization only while that organization is active", async () => {
    await addDocument({ id: "org-shared-parent", ownerEmail: OTHER });
    await getDb().insert(schema.documentShares).values({
      id: "org-shared-parent-share",
      resourceId: "org-shared-parent",
      principalType: "org",
      principalId: ORGANIZATION_ID,
      role: "viewer",
      createdBy: OTHER,
      createdAt: new Date().toISOString(),
    });
    await addDocument({ id: "org-shared-leaf", parentId: "org-shared-parent" });
    const leaf = { id: "org-shared-leaf", parentId: "org-shared-parent" };

    const withOrganization = await runWithRequestContext(
      { userEmail: OWNER, orgId: ORGANIZATION_ID },
      () => getDocumentContextPath(leaf),
    );
    expect(withOrganization.map((entry) => entry.id)).toEqual([
      "org-shared-parent",
    ]);
    expect(await readAs(OWNER, () => getDocumentContextPath(leaf))).toEqual([]);
  });

  it("matches owner and share emails regardless of case", async () => {
    await addDocument({
      id: "mixed-case-owned-root",
      ownerEmail: "Context-Owner@Example.COM",
    });
    await addDocument({
      id: "mixed-case-shared-parent",
      parentId: "mixed-case-owned-root",
      ownerEmail: OTHER,
    });
    await getDb().insert(schema.documentShares).values({
      id: "mixed-case-share",
      resourceId: "mixed-case-shared-parent",
      principalType: "user",
      principalId: "CONTEXT-OWNER@example.com",
      role: "viewer",
      createdBy: OTHER,
      createdAt: new Date().toISOString(),
    });
    await addDocument({
      id: "mixed-case-leaf",
      parentId: "mixed-case-shared-parent",
    });

    expect(
      (await getDocument("mixed-case-leaf")).contextPath.map(
        (entry) => entry.id,
      ),
    ).toEqual(["mixed-case-owned-root", "mixed-case-shared-parent"]);
  });

  it("never lists a document in its own path when its parent chain loops back", async () => {
    await addDocument({ id: "self-parent", parentId: "self-parent" });
    await addDocument({ id: "loop-a", parentId: "loop-b" });
    await addDocument({ id: "loop-b", parentId: "loop-a" });

    expect(
      await readAs(OWNER, () =>
        getDocumentContextPath({ id: "self-parent", parentId: "self-parent" }),
      ),
    ).toEqual([]);
    expect(
      (
        await readAs(OWNER, () =>
          getDocumentContextPath({ id: "loop-a", parentId: "loop-b" }),
        )
      ).map((entry) => entry.id),
    ).toEqual(["loop-b"]);
    expect((await getDocument("self-parent")).contextPath).toEqual([]);
  });

  it("gives a shared page no path beyond what its reader can open", async () => {
    await addDocument({ id: "private-owner-root", ownerEmail: OTHER });
    await addDocument({
      id: "shared-leaf",
      parentId: "private-owner-root",
      ownerEmail: OTHER,
    });
    await shareWithOwner("shared-leaf");

    const document = await getDocument("shared-leaf");

    expect(document.accessRole).toBe("viewer");
    expect(document.canEdit).toBe(false);
    expect(document.contextPath).toEqual([]);
    await expect(
      readAs("context-stranger@example.com", () =>
        getDocumentAction.run({ id: "shared-leaf" }, {
          userEmail: "context-stranger@example.com",
        } as any),
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("leaves out a collection whose document the reader cannot open", async () => {
    await addCollection({
      id: "private-collection",
      documentId: "private-collection-page",
      ownerEmail: OTHER,
    });
    await addDocument({ id: "shared-row", ownerEmail: OTHER });
    await shareWithOwner("shared-row");
    await addItem({
      id: "shared-row-item",
      databaseId: "private-collection",
      documentId: "shared-row",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });

    const path = await readAs(OWNER, () =>
      getDocumentContextPath({ id: "shared-row", parentId: null }),
    );
    expect(path).toEqual([]);

    await shareWithOwner("private-collection-page");
    expect(
      await readAs(OWNER, () =>
        getDocumentContextPath({ id: "shared-row", parentId: null }),
      ),
    ).toEqual([
      {
        id: "private-collection",
        kind: "database",
        title: "private-collection title",
        description: "private-collection-page description",
      },
    ]);
  });

  it("numbers a row by its canonical position, counting rows the reader cannot open", async () => {
    await addCollection({ id: "numbered", documentId: "numbered-page" });
    await addProperty({
      id: "numbered-id",
      databaseId: "numbered",
      name: "ID",
      type: "id",
      position: 0,
    });
    await addProperty({
      id: "numbered-created",
      databaseId: "numbered",
      name: "Created",
      type: "created_time",
      position: 1,
    });
    await addDocument({ id: "hidden-row", ownerEmail: OTHER });
    await addDocument({ id: "later-row" });
    await addDocument({ id: "earlier-row" });
    await addItem({
      id: "hidden-row-item",
      databaseId: "numbered",
      documentId: "hidden-row",
      position: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
    });
    await addItem({
      id: "later-row-item",
      databaseId: "numbered",
      documentId: "later-row",
      position: 1,
      createdAt: "2026-02-03T00:00:00.000Z",
    });
    await addItem({
      id: "earlier-row-item",
      databaseId: "numbered",
      documentId: "earlier-row",
      position: 1,
      createdAt: "2026-02-02T00:00:00.000Z",
    });

    const valueOf = (
      document: Awaited<ReturnType<typeof getDocument>>,
      name: string,
    ) =>
      document.properties.find((property) => property.definition.name === name)
        ?.value;
    const earlier = await getDocument("earlier-row", "numbered");
    const later = await getDocument("later-row", "numbered");

    expect(valueOf(earlier, "ID")).toBe(2);
    expect(valueOf(later, "ID")).toBe(3);
    expect(valueOf(later, "Created")).toBe(later.createdAt);
    expect(valueOf(await getDocument("later-row"), "ID")).toBe(3);
    expect(later.databaseMembership).toMatchObject({
      databaseId: "numbered",
      databaseDocumentId: "numbered-page",
    });
    expect(later.contextPath).toEqual([
      {
        id: "numbered",
        kind: "database",
        title: "numbered title",
        description: "numbered-page description",
      },
    ]);
  });
});

describe("get-document preview draft", () => {
  async function read(
    id: string,
    includePreviewDraft?: boolean,
    orgId?: string,
  ) {
    return runWithRequestContext({ userEmail: OWNER, orgId }, () =>
      getDocumentAction.run({ id, includePreviewDraft }, {
        userEmail: OWNER,
      } as any),
    );
  }
  function readDraftOnItsOwn(documentId: string, orgId?: string) {
    return runWithRequestContext({ userEmail: OWNER, orgId }, () =>
      getPreviewDraftAction.run({ documentId }),
    );
  }

  it("carries the reader's own draft for the active organization only when asked, as the draft read answers", async () => {
    await addDocument({ id: "drafted-page" });
    await addDocument({ id: "viewed-drafted-page", ownerEmail: OTHER });
    await shareWithOwner("viewed-drafted-page");
    await getDb()
      .insert(schema.documentPreviewDrafts)
      .values([
        {
          id: "own-draft",
          ownerEmail: OWNER,
          documentId: "drafted-page",
          title: "Draft title",
          content: "unsaved body",
        },
        {
          id: "own-organization-draft",
          ownerEmail: OWNER,
          orgId: ORGANIZATION_ID,
          documentId: "drafted-page",
          title: "Organization draft",
          content: "unsaved in the organization",
        },
        {
          id: "other-draft",
          ownerEmail: OTHER,
          documentId: "drafted-page",
          title: "Not mine",
          content: "another reader's body",
        },
        {
          id: "viewer-draft",
          ownerEmail: OWNER,
          documentId: "viewed-drafted-page",
          title: "Old draft",
          content: "written while it was editable",
        },
      ]);

    expect(await read("drafted-page")).not.toHaveProperty("previewDraft");
    const personal = (await read("drafted-page", true)).previewDraft;
    expect(personal).toEqual({
      editable: true,
      draft: expect.objectContaining({
        documentId: "drafted-page",
        content: "unsaved body",
      }),
    });
    expect(personal).toEqual(await readDraftOnItsOwn("drafted-page"));
    const inOrganization = (await read("drafted-page", true, ORGANIZATION_ID))
      .previewDraft;
    expect(inOrganization?.draft?.content).toBe("unsaved in the organization");
    expect(inOrganization).toEqual(
      await readDraftOnItsOwn("drafted-page", ORGANIZATION_ID),
    );
    const viewed = (await read("viewed-drafted-page", true)).previewDraft;
    expect(viewed).toEqual({ editable: false, draft: null });
    expect(viewed).toEqual(await readDraftOnItsOwn("viewed-drafted-page"));
  });

  it("leaves the draft to its own read for a page reached only through its space", async () => {
    const now = new Date().toISOString();
    await getDb().insert(schema.contentSpaces).values({
      id: "context-organization-space",
      name: "Context Org",
      kind: "organization",
      ownerEmail: OTHER,
      orgId: ORGANIZATION_ID,
      filesDatabaseId: "context-organization-files",
      createdBy: OTHER,
      createdAt: now,
      updatedAt: now,
    });
    await getDb().insert(schema.documents).values({
      id: "space-page",
      spaceId: "context-organization-space",
      ownerEmail: OTHER,
      orgId: ORGANIZATION_ID,
      title: "Space page",
      content: "space body",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    // A share with the organization holds only while it is the active one,
    // which the space makes it for its members.
    await getDb().insert(schema.documentShares).values({
      id: "space-page-share",
      resourceId: "space-page",
      principalType: "org",
      principalId: ORGANIZATION_ID,
      role: "editor",
      createdBy: OTHER,
      createdAt: now,
    });
    await getDb().insert(schema.documentPreviewDrafts).values({
      id: "space-page-draft",
      ownerEmail: OWNER,
      documentId: "space-page",
      title: "Space page",
      content: "unsaved space body",
    });

    const page = await read("space-page", true);

    expect(page.canEdit).toBe(true);
    expect(page).not.toHaveProperty("previewDraft");
    await expect(readDraftOnItsOwn("space-page")).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});
