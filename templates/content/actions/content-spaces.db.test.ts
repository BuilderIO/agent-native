import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ActionContractError } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const TEST_DB_PATH = join(
  tmpdir(),
  `content-spaces-${process.pid}-${Date.now()}.pglite`,
);

type Schema = typeof import("../server/db/schema.js");
let getDb: () => any;
let schema: Schema;
let provisionContentSpaces: typeof import("./_content-spaces.js").provisionContentSpaces;
let personalContentSpaceId: typeof import("./_content-spaces.js").personalContentSpaceId;
let organizationContentSpaceId: typeof import("./_content-spaces.js").organizationContentSpaceId;
let getContentOrganizationMembership: typeof import("./_content-space-access.js").getContentOrganizationMembership;
let listContentOrganizationMemberships: typeof import("./_content-space-access.js").listContentOrganizationMemberships;
let resolveContentSpaceAccess: typeof import("./_content-space-access.js").resolveContentSpaceAccess;
let listContentSpacesAction: typeof import("./list-content-spaces.js").default;
let ensureContentSpacesAction: typeof import("./ensure-content-spaces.js").default;
let createContentSpaceAction: typeof import("./create-content-space.js").default;
let deleteContentSpaceAction: typeof import("./delete-content-space.js").default;
let createDocumentAction: typeof import("./create-document.js").default;
let listDocumentsAction: typeof import("./list-documents.js").default;
let getDocumentAction: typeof import("./get-document.js").default;
let getContentDatabaseAction: typeof import("./get-content-database.js").default;
let updateDocumentAction: typeof import("./update-document.js").default;
let setDocumentPropertyAction: typeof import("./set-document-property.js").default;
let deleteContentDatabaseAction: typeof import("./delete-content-database.js").default;
let deleteDocumentAction: typeof import("./delete-document.js").default;
let removeDatabaseItemsAction: typeof import("./remove-database-items.js").default;
let addDatabaseItemAction: typeof import("./add-database-item.js").default;
let duplicateDatabaseItemAction: typeof import("./duplicate-database-item.js").default;
let duplicateDatabaseItemsAction: typeof import("./duplicate-database-items.js").default;

const OWNER = "owner@example.com";
const MEMBER = "member@example.com";
const OUTSIDER = "outsider@example.com";
const WORKSPACE_OWNER = "workspace-owner@example.com";
const LARGE_DATABASE_OWNER = "large-database-owner@example.com";

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  ({
    provisionContentSpaces,
    personalContentSpaceId,
    organizationContentSpaceId,
  } = await import("./_content-spaces.js"));
  ({
    getContentOrganizationMembership,
    listContentOrganizationMemberships,
    resolveContentSpaceAccess,
  } = await import("./_content-space-access.js"));
  listContentSpacesAction = (await import("./list-content-spaces.js")).default;
  ensureContentSpacesAction = (await import("./ensure-content-spaces.js"))
    .default;
  createContentSpaceAction = (await import("./create-content-space.js"))
    .default;
  deleteContentSpaceAction = (await import("./delete-content-space.js"))
    .default;
  createDocumentAction = (await import("./create-document.js")).default;
  listDocumentsAction = (await import("./list-documents.js")).default;
  getDocumentAction = (await import("./get-document.js")).default;
  getContentDatabaseAction = (await import("./get-content-database.js"))
    .default;
  updateDocumentAction = (await import("./update-document.js")).default;
  setDocumentPropertyAction = (await import("./set-document-property.js"))
    .default;
  deleteContentDatabaseAction = (await import("./delete-content-database.js"))
    .default;
  deleteDocumentAction = (await import("./delete-document.js")).default;
  removeDatabaseItemsAction = (await import("./remove-database-items.js"))
    .default;
  addDatabaseItemAction = (await import("./add-database-item.js")).default;
  duplicateDatabaseItemAction = (await import("./duplicate-database-item.js"))
    .default;
  duplicateDatabaseItemsAction = (await import("./duplicate-database-items.js"))
    .default;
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
}, 60000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

async function addOrganization(id: string, name: string, owner = OWNER) {
  await getDbExec().execute({
    sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES ($1, $2, $3, $4)",
    args: [id, name, owner, Date.now()],
  });
}

async function addMember(
  id: string,
  orgId: string,
  email: string,
  role = "member",
) {
  await getDbExec().execute({
    sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5)",
    args: [id, orgId, email, role, Date.now()],
  });
}

describe("Content space provisioning", () => {
  it("reads organization roles in one roster query", async () => {
    const email = "multi-org-member@example.com";
    await addOrganization("org-roster-a", "Roster A");
    await addOrganization("org-roster-b", "Roster B");
    await addMember("member-roster-a", "org-roster-a", email, "admin");
    await addMember("member-roster-b", "org-roster-b", email, "member");

    const executeSpy = vi.spyOn(getDbExec(), "execute");
    try {
      await expect(
        listContentOrganizationMemberships(email),
      ).resolves.toMatchObject([
        { orgId: "org-roster-a", role: "admin" },
        { orgId: "org-roster-b", role: "member" },
      ]);
      const rosterQueries = executeSpy.mock.calls.filter(
        ([query]) =>
          typeof query !== "string" && query.sql.includes("FROM org_members"),
      );
      expect(rosterQueries).toHaveLength(1);
      expect(rosterQueries[0]?.[0]).toMatchObject({
        sql: expect.stringContaining("JOIN organizations"),
      });
    } finally {
      executeSpy.mockRestore();
    }
  });

  it("reports a newly granted organization until its space is reconciled", async () => {
    const email = "late-membership@example.com";
    const orgId = "org-late-membership";
    await runWithRequestContext({ userEmail: email }, () =>
      ensureContentSpacesAction.run({}),
    );
    const personalOnly = await runWithRequestContext({ userEmail: email }, () =>
      listContentSpacesAction.run({}),
    );
    expect(personalOnly).toMatchObject({ needsReconciliation: false });

    await addOrganization(orgId, "Late Membership", email);
    await addMember("member-late-membership", orgId, email, "owner");
    const membershipPending = await runWithRequestContext(
      { userEmail: email },
      () => listContentSpacesAction.run({}),
    );
    expect(membershipPending).toMatchObject({ needsReconciliation: true });
    expect(membershipPending.reconciliationKey).not.toBe(
      personalOnly.reconciliationKey,
    );

    await runWithRequestContext({ userEmail: email }, () =>
      ensureContentSpacesAction.run({}),
    );
    await expect(
      runWithRequestContext({ userEmail: email }, () =>
        listContentSpacesAction.run({}),
      ),
    ).resolves.toMatchObject({
      needsReconciliation: false,
      spaces: expect.arrayContaining([
        expect.objectContaining({
          id: organizationContentSpaceId(orgId),
          orgId,
        }),
      ]),
    });
  });

  it("batches Files reconciliation for databases with 5,000 row documents", async () => {
    const provisioned = await runWithRequestContext(
      { userEmail: LARGE_DATABASE_OWNER },
      () => provisionContentSpaces(getDb(), LARGE_DATABASE_OWNER),
    );
    const now = new Date().toISOString();
    const documents = Array.from({ length: 5_000 }, (_, index) => ({
      id: `large-database-document-${index}`,
      ownerEmail: LARGE_DATABASE_OWNER,
      orgId: null,
      spaceId: provisioned.personalSpaceId,
      parentId: null,
      title: `Large database row ${index}`,
      content: "Synthetic row",
      position: index,
      visibility: "private" as const,
      createdAt: now,
      updatedAt: now,
    }));
    for (let start = 0; start < documents.length; start += 250) {
      await getDb()
        .insert(schema.documents)
        .values(documents.slice(start, start + 250));
    }

    await expect(
      runWithRequestContext({ userEmail: LARGE_DATABASE_OWNER }, () =>
        ensureContentSpacesAction.run({}),
      ),
    ).resolves.toBeDefined();

    const [membershipCount] = await getDb()
      .select({ count: sql<number>`count(*)` })
      .from(schema.contentDatabaseItems)
      .where(
        eq(
          schema.contentDatabaseItems.databaseId,
          provisioned.personalFilesDatabaseId,
        ),
      );
    expect(Number(membershipCount.count)).toBe(5_000);
  });

  it("creates an idempotent private named workspace with canonical Files", async () => {
    const provisioned = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () => provisionContentSpaces(getDb(), WORKSPACE_OWNER),
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documentPropertyDefinitions).values({
      id: "workspace-focus-property",
      ownerEmail: WORKSPACE_OWNER,
      orgId: null,
      databaseId: provisioned.catalogDatabaseId,
      name: "Focus",
      type: "text",
      position: 0,
      createdAt: now,
      updatedAt: now,
    });
    const create = () =>
      runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
        createContentSpaceAction.run({
          name: "Writing",
          requestId: "named-workspace-writing",
          propertyValues: { "workspace-focus-property": "Editorial" },
        }),
      );
    const first = await create();
    const second = await create();
    expect(second).toEqual(first);
    await expect(
      runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
        createContentSpaceAction.run({
          name: "Different name",
          requestId: "named-workspace-writing",
        }),
      ),
    ).rejects.toThrow("Workspace request ID is already bound to another name");
    expect(first.spaceId).toMatch(/^content_space_user_[a-f0-9]{32}$/);
    expect(first.spaceId).not.toContain(WORKSPACE_OWNER);
    const [focusValue] = await getDb()
      .select()
      .from(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.documentId, first.catalogDocumentId),
          eq(
            schema.documentPropertyValues.propertyId,
            "workspace-focus-property",
          ),
        ),
      );
    expect(JSON.parse(focusValue.valueJson)).toBe("Editorial");
    await runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
      createContentSpaceAction.run({
        name: "Writing",
        requestId: "named-workspace-writing",
        propertyValues: { "workspace-focus-property": "Changed on retry" },
      }),
    );
    const [focusValueAfterRetry] = await getDb()
      .select()
      .from(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.id, focusValue.id));
    expect(JSON.parse(focusValueAfterRetry.valueJson)).toBe("Editorial");
    await getDb()
      .update(schema.documents)
      .set({ title: "Writing alias" })
      .where(eq(schema.documents.id, first.catalogDocumentId));
    await create();
    const [aliasedReference] = await getDb()
      .select({ title: schema.documents.title })
      .from(schema.documents)
      .where(eq(schema.documents.id, first.catalogDocumentId));
    expect(aliasedReference.title).toBe("Writing alias");

    const [space] = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, first.spaceId));
    expect(space).toMatchObject({
      name: "Writing",
      kind: "user",
      ownerEmail: WORKSPACE_OWNER,
      orgId: null,
      filesDatabaseId: first.filesDatabaseId,
    });
    const [files] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, first.filesDatabaseId));
    expect(files).toMatchObject({
      documentId: first.filesDocumentId,
      ownerEmail: WORKSPACE_OWNER,
      orgId: null,
      systemRole: "files",
      blocksSeeded: 1,
    });
    const [filesDocument] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, first.filesDocumentId));
    expect(filesDocument).toMatchObject({
      spaceId: first.spaceId,
      visibility: "private",
      ownerEmail: WORKSPACE_OWNER,
    });

    const ownerSpaces = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () => listContentSpacesAction.run({}),
    );
    expect(ownerSpaces.spaces).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: first.spaceId,
          name: "Writing",
          catalogPosition: expect.any(Number),
        }),
      ]),
    );
    const outsiderSpaces = await runWithRequestContext(
      { userEmail: OUTSIDER },
      () => listContentSpacesAction.run({}),
    );
    expect(outsiderSpaces.spaces).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: first.spaceId })]),
    );
    const workspacePage = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () =>
        createDocumentAction.run({
          title: "Workspace draft",
          spaceId: first.spaceId,
        }),
    );
    await runWithRequestContext({ userEmail: WORKSPACE_OWNER }, async () => {
      const deleteReference = deleteDocumentAction.run({
        id: first.catalogDocumentId,
      });
      await expect(deleteReference).rejects.toMatchObject({
        message: "Workspace references cannot be deleted as pages",
        errorCode: "WORKSPACE_CATALOG_REFERENCE_PROTECTED",
        statusCode: 409,
      });
      await expect(deleteReference).rejects.toBeInstanceOf(ActionContractError);
      const [reference] = await getDb()
        .select({ trashedAt: schema.documents.trashedAt })
        .from(schema.documents)
        .where(eq(schema.documents.id, first.catalogDocumentId));
      expect(reference).toEqual({ trashedAt: null });
      await expect(
        getDb()
          .select()
          .from(schema.contentSpaceCatalogItems)
          .where(
            eq(
              schema.contentSpaceCatalogItems.databaseItemId,
              first.catalogItemId,
            ),
          ),
      ).resolves.toHaveLength(1);
      await expect(
        removeDatabaseItemsAction.run({
          databaseId: first.catalogDatabaseId,
          itemIds: [first.catalogItemId],
        }),
      ).rejects.toThrow(
        "Workspace references cannot be removed from a database as pages",
      );
      await expect(
        duplicateDatabaseItemAction.run({ itemId: first.catalogItemId }),
      ).rejects.toThrow("Workspace references cannot be duplicated as pages");
      await expect(
        duplicateDatabaseItemsAction.run({
          databaseId: first.catalogDatabaseId,
          itemIds: [first.catalogItemId],
        }),
      ).rejects.toThrow("Workspace references cannot be duplicated as pages");
      await deleteContentSpaceAction.run({ spaceId: first.spaceId });
    });
    const deletedWorkspaceRows = await Promise.all([
      getDb()
        .select()
        .from(schema.contentSpaces)
        .where(eq(schema.contentSpaces.id, first.spaceId)),
      getDb()
        .select()
        .from(schema.contentSpaceCatalogItems)
        .where(eq(schema.contentSpaceCatalogItems.spaceId, first.spaceId)),
      getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, workspacePage.id)),
      getDb()
        .select()
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, first.filesDatabaseId)),
    ]);
    expect(deletedWorkspaceRows.every((rows) => rows.length === 0)).toBe(true);
  });

  it("only lets owners delete user-created workspaces", async () => {
    const provisioned = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () => provisionContentSpaces(getDb(), WORKSPACE_OWNER),
    );
    await expect(
      runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
        deleteContentSpaceAction.run({
          spaceId: provisioned.personalSpaceId,
        }),
      ),
    ).rejects.toMatchObject({
      message: "Personal and organization workspaces cannot be deleted.",
      errorCode: "CONTENT_SPACE_NOT_DELETABLE",
      statusCode: 409,
    });

    const workspace = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () =>
        createContentSpaceAction.run({
          name: "Private planning",
          requestId: "delete-owner-only",
        }),
    );
    await expect(
      runWithRequestContext({ userEmail: OUTSIDER }, () =>
        deleteContentSpaceAction.run({ spaceId: workspace.spaceId }),
      ),
    ).rejects.toThrow("Content space not found.");
    await runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
      deleteContentSpaceAction.run({ spaceId: workspace.spaceId }),
    );
    const [remaining] = await getDb()
      .select({ id: schema.contentSpaces.id })
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, workspace.spaceId));
    expect(remaining).toBeUndefined();
  });

  it("binds concurrent workspace requests to one canonical name", async () => {
    const outcomes = await Promise.allSettled(
      ["Alpha", "Beta"].map((name) =>
        Promise.resolve(
          runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
            createContentSpaceAction.run({
              name,
              requestId: "concurrent-name-binding",
            }),
          ),
        ),
      ),
    );
    expect(
      outcomes.filter((outcome) => outcome.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      outcomes.filter((outcome) => outcome.status === "rejected"),
    ).toHaveLength(1);
    const fulfilled = outcomes.find(
      (outcome): outcome is PromiseFulfilledResult<any> =>
        outcome.status === "fulfilled",
    );
    const [space] = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, fulfilled!.value.spaceId));
    expect(["Alpha", "Beta"]).toContain(space.name);
  });

  it("is idempotent, opaque, and creates exactly one Files, Workspaces, and Favorites database", async () => {
    const first = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    const second = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    expect(first.personalSpaceId).toBe(second.personalSpaceId);
    expect(first.personalSpaceId).not.toContain(OWNER);
    expect(first.personalSpaceId).toMatch(
      /^content_space_personal_[a-f0-9]{32}$/,
    );
    expect(second.created).toEqual({
      spaces: 0,
      databases: 0,
      documents: 0,
      catalogItems: 0,
    });
    const databases = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.spaceId, first.personalSpaceId));
    expect(
      databases.filter((database: any) => database.systemRole === "files"),
    ).toHaveLength(1);
    expect(
      databases.filter((database: any) => database.systemRole === "workspaces"),
    ).toHaveLength(1);
    const workspaces = databases.find(
      (database: any) => database.systemRole === "workspaces",
    );
    expect(
      databases.filter((database: any) => database.systemRole === "favorites"),
    ).toHaveLength(1);
    const files = databases.find(
      (database: any) => database.systemRole === "files",
    );
    expect(files.title).toBe("Personal");
    expect(JSON.parse(files.viewConfigJson)).toMatchObject({
      activeViewId: "default",
      views: [{ id: "default", type: "table", name: "Table" }],
    });
    const filesSelfItems = await getDb()
      .select()
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, files.id),
          eq(schema.contentDatabaseItems.documentId, files.documentId),
        ),
      );
    expect(filesSelfItems).toHaveLength(0);
    const filesItems = await getDb()
      .select()
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, files.id));
    expect(filesItems).toHaveLength(0);
    await runWithRequestContext({ userEmail: OWNER }, async () => {
      await expect(listContentSpacesAction.run({})).resolves.toMatchObject({
        catalogDatabaseId: workspaces.id,
        catalogDocumentId: workspaces.documentId,
        favoritesDatabaseId: first.favoritesDatabaseId,
        favoritesDocumentId: first.favoritesDocumentId,
        spaces: expect.arrayContaining([
          expect.objectContaining({
            id: first.personalSpaceId,
            filesDatabaseId: files.id,
            filesDocumentId: files.documentId,
          }),
        ]),
      });
      await expect(
        deleteContentDatabaseAction.run({ databaseId: files.id }),
      ).rejects.toThrow("System Content databases cannot be deleted");
      await expect(
        deleteDocumentAction.run({ id: files.documentId }),
      ).rejects.toThrow("System Content database documents cannot be deleted");
      await expect(
        addDatabaseItemAction.run({
          target: {
            authorityScope: { kind: "personal", id: OWNER },
            spaceId: workspaces.spaceId!,
            databaseId: workspaces.id,
            databaseDocumentId: workspaces.documentId,
          },
          expectedSchemaRevision: "sha256:system-database",
          idempotencyKey: "reject-system-workspace-create",
          title: "Not a workspace",
        }),
      ).rejects.toThrow(
        "This is the Workspaces catalog, which only lists workspaces",
      );
    });
  });

  it("automatically reconciles legacy top-level documents into Files", async () => {
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: "legacy-top-level-page",
      ownerEmail: OWNER,
      orgId: null,
      spaceId: null,
      parentId: null,
      title: "Legacy page",
      content: "Still here",
      position: 40,
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      ensureContentSpacesAction.run({}),
    );
    const [document] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, "legacy-top-level-page"));
    expect(document.spaceId).toBe(result.personalSpaceId);
    await expect(
      getDb()
        .select()
        .from(schema.contentDatabaseItems)
        .where(
          and(
            eq(
              schema.contentDatabaseItems.databaseId,
              result.personalFilesDatabaseId,
            ),
            eq(schema.contentDatabaseItems.documentId, "legacy-top-level-page"),
          ),
        ),
    ).resolves.toHaveLength(1);
  });

  it("provisions every current organization membership and keeps organization Files documents org-visible", async () => {
    await addOrganization("org-alpha", "Alpha");
    await addOrganization("org-beta", "Beta");
    await addMember("owner-alpha", "org-alpha", OWNER, "owner");
    await addMember("owner-beta", "org-beta", OWNER, "admin");
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    expect(result.spaceIds).toEqual(
      expect.arrayContaining([
        organizationContentSpaceId("org-alpha"),
        organizationContentSpaceId("org-beta"),
      ]),
    );
    const orgSpaces = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.orgId, "org-alpha"));
    expect(orgSpaces).toHaveLength(1);
    const [files] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.spaceId, orgSpaces[0]!.id),
          eq(schema.contentDatabases.systemRole, "files"),
        ),
      );
    const [document] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, files!.documentId));
    expect(document).toMatchObject({
      ownerEmail: OWNER,
      orgId: "org-alpha",
      visibility: "org",
    });
    const catalogItems = await getDb()
      .select()
      .from(schema.contentDatabaseItems)
      .where(
        eq(schema.contentDatabaseItems.databaseId, result.catalogDatabaseId),
      );
    expect(catalogItems.map((item: any) => item.position).sort()).toEqual([
      0, 1, 2,
    ]);
  });

  it("uses Favorites membership as a per-user state without replacing Files membership", async () => {
    const provisioned = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () => provisionContentSpaces(getDb(), WORKSPACE_OWNER),
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: "favorite-membership-page",
      ownerEmail: WORKSPACE_OWNER,
      orgId: null,
      spaceId: provisioned.personalSpaceId,
      title: "Membership page",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    await runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
      ensureContentSpacesAction.run({}),
    );

    const favorite = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () =>
        updateDocumentAction.run({
          id: "favorite-membership-page",
          isFavorite: true,
          reuseLabels: [],
        }),
    );
    expect(favorite.isFavorite).toBe(true);
    const memberships = await getDb()
      .select({ databaseId: schema.contentDatabaseItems.databaseId })
      .from(schema.contentDatabaseItems)
      .where(
        eq(schema.contentDatabaseItems.documentId, "favorite-membership-page"),
      );
    expect(memberships.map((row) => row.databaseId)).toEqual(
      expect.arrayContaining([
        provisioned.personalFilesDatabaseId,
        provisioned.favoritesDatabaseId,
      ]),
    );

    const unfavorite = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () =>
        updateDocumentAction.run({
          id: "favorite-membership-page",
          isFavorite: false,
          reuseLabels: [],
        }),
    );
    expect(unfavorite.isFavorite).toBe(false);
    const remainingMemberships = await getDb()
      .select({ databaseId: schema.contentDatabaseItems.databaseId })
      .from(schema.contentDatabaseItems)
      .where(
        eq(schema.contentDatabaseItems.documentId, "favorite-membership-page"),
      );
    expect(remainingMemberships.map((row) => row.databaseId)).toContain(
      provisioned.personalFilesDatabaseId,
    );
    expect(remainingMemberships.map((row) => row.databaseId)).not.toContain(
      provisioned.favoritesDatabaseId,
    );

    await runWithRequestContext({ userEmail: WORKSPACE_OWNER }, () =>
      updateDocumentAction.run({
        id: "favorite-membership-page",
        isFavorite: true,
        reuseLabels: [],
      }),
    );
    const removed = await runWithRequestContext(
      { userEmail: WORKSPACE_OWNER },
      () =>
        deleteDocumentAction.run({
          id: "favorite-membership-page",
          databaseDocumentId: provisioned.favoritesDocumentId,
        }),
    );
    expect(removed).toEqual({ success: true, deleted: 0, removed: 1 });
    await expect(
      getDb()
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(eq(schema.documents.id, "favorite-membership-page")),
    ).resolves.toHaveLength(1);
  });

  it("preserves the Content workspace name when the organization is renamed", async () => {
    const orgId = "org-renamed";
    const spaceId = organizationContentSpaceId(orgId);
    await addOrganization(orgId, "Before rename");
    await addMember("owner-renamed", orgId, OWNER, "owner");
    const provisioned = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );

    await getDbExec().execute({
      sql: "UPDATE organizations SET name = $1 WHERE id = $2",
      args: ["After rename", orgId],
    });
    const rerun = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    expect(rerun.created).toEqual({
      spaces: 0,
      databases: 0,
      documents: 0,
      catalogItems: 0,
    });

    const [space] = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, spaceId));
    expect(space?.name).toBe("Before rename");

    const [reference] = await getDb()
      .select({ title: schema.documents.title })
      .from(schema.contentSpaceCatalogItems)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentSpaceCatalogItems.documentId),
      )
      .where(
        and(
          eq(
            schema.contentSpaceCatalogItems.catalogDatabaseId,
            provisioned.catalogDatabaseId,
          ),
          eq(schema.contentSpaceCatalogItems.spaceId, spaceId),
        ),
      );
    expect(reference?.title).toBe("Before rename");
  });

  it("lets an ordinary member provision organization Files on first login", async () => {
    const orgId = "org-viewer-provisioning";
    const spaceId = organizationContentSpaceId(orgId);
    await addOrganization(orgId, "Viewer Provisioning");
    await addMember("viewer-provisioning", orgId, MEMBER);

    const viewerResult = await runWithRequestContext(
      { userEmail: MEMBER },
      () => provisionContentSpaces(getDb(), MEMBER),
    );
    expect(viewerResult.spaceIds).toContain(spaceId);
    const [organizationSpace] = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, spaceId));
    expect(organizationSpace).toMatchObject({
      id: spaceId,
      orgId,
      ownerEmail: OWNER,
      kind: "organization",
    });
    const [filesDatabase] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.spaceId, spaceId),
          eq(schema.contentDatabases.systemRole, "files"),
        ),
      );
    expect(filesDatabase).toMatchObject({
      orgId,
      ownerEmail: OWNER,
      systemRole: "files",
      blocksSeeded: 1,
    });
    const filesProperties = await getDb()
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(
        eq(schema.documentPropertyDefinitions.databaseId, filesDatabase!.id),
      );
    expect(filesProperties).toHaveLength(3);
    expect(filesProperties.map((property) => property.systemRole)).toEqual(
      expect.arrayContaining([null, "files_parent", "files_source"]),
    );
    await runWithRequestContext({ userEmail: MEMBER }, async () => {
      await expect(resolveContentSpaceAccess(spaceId)).resolves.toMatchObject({
        role: "viewer",
      });
      await expect(listContentSpacesAction.run({})).resolves.toMatchObject({
        spaces: expect.arrayContaining([
          expect.objectContaining({ id: spaceId, role: "viewer" }),
        ]),
      });
      await expect(
        getDocumentAction.run({ id: filesDatabase!.documentId }),
      ).resolves.toMatchObject({
        id: filesDatabase!.documentId,
        database: expect.objectContaining({ systemRole: "files" }),
        accessRole: "viewer",
      });
    });
  });

  it("does not let a stale catalog reference grant a non-member visibility", async () => {
    await addOrganization("org-shared", "Shared");
    await addMember("owner-shared", "org-shared", OWNER, "owner");
    await addMember("member-shared", "org-shared", MEMBER);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    await runWithRequestContext({ userEmail: MEMBER }, () =>
      provisionContentSpaces(getDb(), MEMBER),
    );
    const spaceId = organizationContentSpaceId("org-shared");
    await getDbExec().execute({
      sql: "DELETE FROM org_members WHERE id = $1",
      args: ["member-shared"],
    });
    await runWithRequestContext({ userEmail: MEMBER }, async () => {
      await expect(resolveContentSpaceAccess(spaceId)).rejects.toThrow(
        "Content space not found.",
      );
      await expect(listContentSpacesAction.run({})).resolves.toMatchObject({
        spaces: expect.not.arrayContaining([
          expect.objectContaining({ id: spaceId }),
        ]),
      });
      const [workspacesDatabase] = await getDb()
        .select()
        .from(schema.contentDatabases)
        .where(
          and(
            eq(schema.contentDatabases.ownerEmail, MEMBER),
            eq(schema.contentDatabases.systemRole, "workspaces"),
          ),
        );
      const catalog = await getContentDatabaseAction.run({
        databaseId: workspacesDatabase!.id,
      });
      expect(catalog.items.map((item) => item.document.title)).not.toContain(
        "Shared",
      );
    });
  });

  it("limits delegated organization members to viewer access in their exact org", async () => {
    const email = "delegated-content-member@example.com";
    const orgId = "org-content-delegated-member";
    const otherOrgId = "org-content-delegated-member-other";
    await getDbExec().execute({
      sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES ($1, $2, $3, $4), ($5, $6, $3, $4)",
      args: [
        orgId,
        "Delegated Content Org",
        email,
        0,
        otherOrgId,
        "Other Delegated Content Org",
      ],
    });
    await getDbExec().execute({
      sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5), ($6, $7, $3, $8, $5)",
      args: [
        "delegated-content-admin",
        orgId,
        email,
        "admin",
        0,
        "delegated-content-owner-other",
        otherOrgId,
        "owner",
      ],
    });
    await runWithRequestContext({ userEmail: email }, () =>
      provisionContentSpaces(getDb(), email),
    );

    const spaceId = organizationContentSpaceId(orgId);
    await runWithRequestContext(
      {
        userEmail: email,
        orgId,
        a2aIdentityAssurance: "org-member",
      },
      async () => {
        await expect(
          getContentOrganizationMembership(orgId, email),
        ).resolves.toMatchObject({ role: "member" });
        await expect(resolveContentSpaceAccess(spaceId)).resolves.toMatchObject(
          { role: "viewer" },
        );
        await expect(
          resolveContentSpaceAccess(spaceId, "editor"),
        ).rejects.toMatchObject({ statusCode: 403 });
        await expect(
          getContentOrganizationMembership(otherOrgId, email),
        ).resolves.toBeNull();
        await expect(
          listContentOrganizationMemberships(email),
        ).resolves.toMatchObject([{ orgId, role: "member" }]);
      },
    );

    await runWithRequestContext(
      {
        userEmail: email,
        orgId,
        a2aIdentityAssurance: "org-member",
      },
      () =>
        expect(listContentOrganizationMemberships(OWNER)).resolves.toEqual([]),
    );
  });

  it("treats a chat channel's account as a plain member only under a verified grant", async () => {
    const channel = "integration@slack";
    const orgId = "org-content-channel-member";
    const otherOrgId = "org-content-channel-member-other";
    await addOrganization(orgId, "Channel Member Org");
    await addOrganization(otherOrgId, "Other Channel Member Org");
    await addMember("channel-member-org-owner", orgId, OWNER, "owner");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documents)
      .values([
        {
          id: "channel-org-page",
          ownerEmail: OWNER,
          orgId,
          spaceId: organizationContentSpaceId(orgId),
          title: "Workspace page",
          visibility: "org",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "channel-private-page",
          ownerEmail: OWNER,
          orgId,
          spaceId: organizationContentSpaceId(orgId),
          title: "Private page",
          visibility: "private",
          createdAt: now,
          updatedAt: now,
        },
      ]);
    const grant = {
      userEmail: channel,
      orgId,
      requesterEmail: MEMBER,
    };

    await runWithRequestContext({ userEmail: channel, orgId }, async () => {
      await expect(
        getContentOrganizationMembership(orgId, channel),
      ).resolves.toBeNull();
      await expect(
        getDocumentAction.run({ id: "channel-org-page" }),
      ).rejects.toBeTruthy();
    });

    await runWithRequestContext(
      { userEmail: channel, orgId, verifiedChannelMember: grant },
      async () => {
        await expect(
          getContentOrganizationMembership(orgId, channel),
        ).resolves.toMatchObject({ role: "member", createdBy: OWNER });
        await expect(
          getContentOrganizationMembership(otherOrgId, channel),
        ).resolves.toBeNull();
        await expect(
          listContentOrganizationMemberships(channel),
        ).resolves.toMatchObject([{ orgId, role: "member" }]);
        await expect(
          resolveContentSpaceAccess(organizationContentSpaceId(orgId)),
        ).resolves.toMatchObject({ role: "viewer" });
        await expect(
          getDocumentAction.run({ id: "channel-org-page" }),
        ).resolves.toMatchObject({ id: "channel-org-page" });
        await expect(
          getDocumentAction.run({ id: "channel-private-page" }),
        ).rejects.toBeTruthy();
      },
    );
  });

  it("gives organization-space management to organization owners and admins only", async () => {
    const orgId = "org-space-roles";
    const people = {
      owner: "space-roles-owner@example.com",
      admin: "space-roles-admin@example.com",
      member: "space-roles-member@example.com",
    } as const;
    await addOrganization(orgId, "Space Roles", people.owner);
    for (const [role, email] of Object.entries(people)) {
      await addMember(`space-roles-${role}`, orgId, email, role);
    }
    const spaceId = organizationContentSpaceId(orgId);

    for (const [orgRole, spaceRole, managing] of [
      ["owner", "owner", "owner"],
      ["admin", "editor", "editor"],
      ["member", "viewer", 403],
    ] as const) {
      await runWithRequestContext({ userEmail: people[orgRole] }, async () => {
        await provisionContentSpaces(getDb(), people[orgRole]);
        await expect(
          resolveContentSpaceAccess(spaceId, "contributor"),
        ).resolves.toMatchObject({ role: spaceRole });
        await expect(
          resolveContentSpaceAccess(spaceId, "editor").then(
            (access) => access.role,
            (error) => error.statusCode,
          ),
        ).resolves.toBe(managing);
        const listed = await listContentSpacesAction.run({});
        expect(
          listed.spaces.find((space) => space.id === spaceId),
        ).toMatchObject({ role: spaceRole, canCreateDatabase: true });
      });
    }
  });

  // Favorites tests share a fixture because the database is created once
  // for the whole file.
  let orgFavorites:
    | Promise<{
        favoritesMember: string;
        memberProvisioned: Awaited<ReturnType<typeof provisionContentSpaces>>;
        now: string;
      }>
    | undefined;
  function seedOrgFavorites() {
    return (orgFavorites ??= (async () => {
      const favoritesMember = "favorites-member@example.com";
      await addOrganization("org-favorites-a", "Favorites A");
      await addOrganization("org-favorites-b", "Favorites B");
      await addOrganization("org-favorites-other", "Favorites Other");
      await addMember("owner-favorites-a", "org-favorites-a", OWNER, "owner");
      await addMember("owner-favorites-b", "org-favorites-b", OWNER, "owner");
      await addMember(
        "owner-favorites-other",
        "org-favorites-other",
        OWNER,
        "owner",
      );
      await addMember("member-favorites-a", "org-favorites-a", favoritesMember);
      await addMember("member-favorites-b", "org-favorites-b", favoritesMember);
      await runWithRequestContext({ userEmail: OWNER }, () =>
        provisionContentSpaces(getDb(), OWNER),
      );
      const now = new Date().toISOString();
      await getDb()
        .insert(schema.documents)
        .values([
          {
            id: "favorite-org-a",
            ownerEmail: OWNER,
            orgId: "org-favorites-a",
            spaceId: organizationContentSpaceId("org-favorites-a"),
            title: "Favorite A",
            isFavorite: 1,
            visibility: "org",
            createdAt: now,
            updatedAt: now,
          },
          {
            id: "favorite-org-b",
            ownerEmail: OWNER,
            orgId: "org-favorites-b",
            spaceId: organizationContentSpaceId("org-favorites-b"),
            title: "Favorite B",
            isFavorite: 1,
            visibility: "org",
            createdAt: now,
            updatedAt: now,
          },
          {
            id: "private-org-a",
            ownerEmail: OWNER,
            orgId: "org-favorites-a",
            spaceId: organizationContentSpaceId("org-favorites-a"),
            title: "Private A",
            isFavorite: 1,
            visibility: "private",
            createdAt: now,
            updatedAt: now,
          },
          {
            id: "favorite-unrelated",
            ownerEmail: OWNER,
            orgId: "org-favorites-other",
            spaceId: organizationContentSpaceId("org-favorites-other"),
            title: "Unrelated",
            isFavorite: 1,
            visibility: "org",
            createdAt: now,
            updatedAt: now,
          },
        ]);

      const memberProvisioned = await runWithRequestContext(
        { userEmail: favoritesMember, orgId: "org-favorites-a" },
        () => provisionContentSpaces(getDb(), favoritesMember),
      );
      return { favoritesMember, memberProvisioned, now };
    })());
  }

  it("shows only visible organization documents in the personal favorites database", async () => {
    const { favoritesMember, memberProvisioned } = await seedOrgFavorites();
    const favorites = await runWithRequestContext(
      { userEmail: favoritesMember, orgId: "org-favorites-a" },
      () =>
        getContentDatabaseAction.run({
          databaseId: memberProvisioned.favoritesDatabaseId,
        }),
    );
    if (!("items" in favorites)) {
      throw new Error("Expected Favorites database items.");
    }
    const favoriteIds = favorites.items.map((item) => item.document.id);
    expect(favoriteIds).toEqual(
      expect.arrayContaining(["favorite-org-a", "favorite-org-b"]),
    );
    expect(favoriteIds).not.toContain("private-org-a");
    expect(favoriteIds).not.toContain("favorite-unrelated");

    const delegatedFavorites = await runWithRequestContext(
      {
        userEmail: favoritesMember,
        orgId: "org-favorites-a",
        a2aIdentityAssurance: "org-member",
      },
      () =>
        getContentDatabaseAction.run({
          databaseId: memberProvisioned.favoritesDatabaseId,
        }),
    );
    if (!("items" in delegatedFavorites)) {
      throw new Error("Expected delegated Favorites database items.");
    }
    const delegatedFavoriteIds = delegatedFavorites.items.map(
      (item) => item.document.id,
    );
    expect(delegatedFavoriteIds).toContain("favorite-org-a");
    expect(delegatedFavoriteIds).not.toContain("favorite-org-b");
  });

  it("keeps private and unrelated organizations' favorites out of a member's lists", async () => {
    const { favoritesMember, memberProvisioned } = await seedOrgFavorites();
    const asMember = <T>(run: () => Promise<T>) =>
      runWithRequestContext(
        { userEmail: favoritesMember, orgId: "org-favorites-a" },
        run,
      );
    const listed = await asMember(() => listDocumentsAction.run({}));
    const favorites = await asMember(() =>
      getContentDatabaseAction.run({
        databaseId: memberProvisioned.favoritesDatabaseId,
      }),
    );
    expect(favorites, JSON.stringify(favorites)).toHaveProperty("items");
    if (!("items" in favorites)) {
      throw new Error("Expected Favorites database items.");
    }
    const favoriteIds = favorites.items.map((item) => item.document.id);
    for (const id of ["private-org-a", "favorite-unrelated"]) {
      expect(listed.documents.map((document) => document.id)).not.toContain(id);
      expect(favoriteIds).not.toContain(id);
    }
  });

  it("pins another member's private legacy favorite for an organization admin only when it is shared with them", async () => {
    const orgId = "org-favorites-admin";
    const admin = "favorites-org-admin@example.com";
    const member = "favorites-private-member@example.com";
    await addOrganization(orgId, "Favorites Admin", admin);
    await addMember("favorites-admin-admin", orgId, admin, "admin");
    await addMember("favorites-admin-member", orgId, member);
    await runWithRequestContext({ userEmail: member }, () =>
      provisionContentSpaces(getDb(), member),
    );
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documents)
      .values(
        ["favorites-admin-private", "favorites-admin-shared"].map((id) => ({
          id,
          ownerEmail: member,
          orgId,
          spaceId: organizationContentSpaceId(orgId),
          title: "Member's private favorite",
          isFavorite: 1,
          visibility: "private",
          createdAt: now,
          updatedAt: now,
        })),
      );
    await getDb().insert(schema.documentShares).values({
      id: "favorites-admin-shared-admin-share",
      resourceId: "favorites-admin-shared",
      principalType: "user",
      principalId: admin,
      role: "viewer",
      createdBy: member,
      createdAt: now,
    });

    const adminProvisioned = await runWithRequestContext(
      { userEmail: admin },
      () => provisionContentSpaces(getDb(), admin),
    );

    const pinned = await getDb()
      .select({ documentId: schema.contentDatabaseItems.documentId })
      .from(schema.contentDatabaseItems)
      .where(
        eq(
          schema.contentDatabaseItems.databaseId,
          adminProvisioned.favoritesDatabaseId,
        ),
      );
    expect(pinned.map((item) => item.documentId)).toEqual([
      "favorites-admin-shared",
    ]);
  });

  it("lists favorites across every authorized organization", async () => {
    const { favoritesMember, memberProvisioned, now } =
      await seedOrgFavorites();

    const result = await runWithRequestContext(
      { userEmail: favoritesMember, orgId: "org-favorites-a" },
      () => listDocumentsAction.run({}),
    );
    const ids = result.documents.map((document) => document.id);
    expect(ids).toEqual(
      expect.arrayContaining(["favorite-org-a", "favorite-org-b"]),
    );
    expect(
      result.documents.find(
        (document) => document.id === memberProvisioned.favoritesDocumentId,
      )?.database,
    ).toMatchObject({ systemRole: "favorites" });
    const favorites = await runWithRequestContext(
      { userEmail: favoritesMember, orgId: "org-favorites-a" },
      () =>
        getContentDatabaseAction.run({
          databaseId: memberProvisioned.favoritesDatabaseId,
        }),
    );
    expect(favorites).toMatchObject({
      database: { systemRole: "favorites" },
      items: expect.arrayContaining([
        expect.objectContaining({
          document: expect.objectContaining({ id: "favorite-org-a" }),
        }),
        expect.objectContaining({
          document: expect.objectContaining({ id: "favorite-org-b" }),
        }),
      ]),
    });

    await getDb().insert(schema.documentPropertyDefinitions).values({
      id: "favorites-personal-note",
      ownerEmail: favoritesMember,
      orgId: null,
      databaseId: memberProvisioned.favoritesDatabaseId,
      name: "Personal note",
      type: "text",
      position: 10,
      createdAt: now,
      updatedAt: now,
    });
    const propertyUpdate = await runWithRequestContext(
      { userEmail: favoritesMember, orgId: "org-favorites-a" },
      () =>
        setDocumentPropertyAction.run({
          documentId: "favorite-org-b",
          databaseId: memberProvisioned.favoritesDatabaseId,
          propertyId: "favorites-personal-note",
          value: "Cross-workspace metadata",
        }),
    );
    expect(propertyUpdate).toMatchObject({
      databaseId: memberProvisioned.favoritesDatabaseId,
      properties: expect.arrayContaining([
        expect.objectContaining({
          definition: expect.objectContaining({
            id: "favorites-personal-note",
          }),
          value: "Cross-workspace metadata",
        }),
      ]),
    });
  });

  it("denies an unrelated authenticated user from a personal space", async () => {
    const spaceId = personalContentSpaceId(OWNER);
    await runWithRequestContext({ userEmail: OUTSIDER }, () =>
      expect(resolveContentSpaceAccess(spaceId)).rejects.toThrow(
        "Content space not found.",
      ),
    );
  });
});
