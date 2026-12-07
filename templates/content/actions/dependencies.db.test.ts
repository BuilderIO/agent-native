import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { DEPENDENCY_LOOP_MESSAGE } from "../shared/properties.js";

const labs = vi.hoisted(() => ({ on: true }));

vi.mock("@agent-native/core/labs/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/labs/server")>();
  return {
    ...actual,
    getUserLabEnabled: vi.fn(async () => labs.on),
    assertLabEnabled: vi.fn(async () => {
      if (!labs.on) throw new Error("Lab off");
    }),
  };
});

const path = join(
  tmpdir(),
  `content-dependencies-${process.pid}-${Date.now()}.pglite`,
);
const owner = `dependencies-owner-${Date.now()}@example.com`;

let createDatabase: typeof import("./create-content-database.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let addItem: typeof import("./add-database-item.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let setProperty: typeof import("./set-document-property.js").default;
let updateItems: typeof import("./update-database-items.js").default;
let listProperties: typeof import("./list-document-properties.js").default;
let updateView: typeof import("./update-content-database-view.js").default;
let deleteDocument: typeof import("./delete-document.js").default;
let restoreDocument: typeof import("./restore-document.js").default;
let updateItem: typeof import("./update-database-item.js").default;
let submitForm: typeof import("./submit-content-database-form.js").default;
let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/index.js").schema;

const asOwner = <T>(run: () => Promise<T>) =>
  runWithRequestContext({ userEmail: owner }, run);
const collaborator = `dependencies-collaborator-${Date.now()}@example.com`;
const asCollaborator = <T>(run: () => Promise<T>) =>
  runWithRequestContext({ userEmail: collaborator }, run);

async function share(documentId: string, role: "viewer" | "editor") {
  await getDb()
    .insert(schema.documentShares)
    .values({
      id: `share-${crypto.randomUUID()}`,
      resourceId: documentId,
      principalType: "user",
      principalId: collaborator,
      role,
      createdBy: owner,
      createdAt: new Date().toISOString(),
    });
}

async function rowOf(documentId: string) {
  const read = await asOwner(() => getDatabase.run({ databaseId: tasks.id }));
  if (!("items" in read) || !read.mutationContract) {
    throw new Error("Expected collection rows");
  }
  const item = read.items.find((row) => row.document.id === documentId);
  if (!item) throw new Error(`Expected row ${documentId}`);
  return { read, item };
}

async function rename(documentId: string, title: string) {
  const { read, item } = await rowOf(documentId);
  const contract = read.mutationContract;
  const rowRevision = item.rowRevision;
  if (!contract || !rowRevision) throw new Error("Expected a row revision");
  return asOwner(() =>
    updateItem.run({
      target: contract.target,
      expectedSchemaRevision: contract.schemaRevision,
      idempotencyKey: `rename-${documentId}-${title}`,
      itemId: item.id,
      documentId,
      expectedRowRevision: rowRevision,
      title,
    }),
  );
}

let spaceId: string;
let tasks: { id: string; documentId: string };
let other: { id: string; documentId: string };
let blockedById: string;
let blockingId: string;
let launch: string;
let design: string;
let sketches: string;
let budget: string;

async function newDatabase(title: string) {
  const created = await asOwner(() =>
    createDatabase.run({
      spaceId,
      title,
      idempotencyKey: `dependencies-${title}`,
    }),
  );
  return {
    id: created.database.id,
    documentId: created.database.documentId,
  };
}

async function contract(databaseId: string) {
  const read = await asOwner(() => getDatabase.run({ databaseId, limit: 0 }));
  if (
    !("mutationContract" in read) ||
    !read.mutationContract ||
    !("configurationRevision" in read)
  ) {
    throw new Error("Expected a database mutation contract");
  }
  return read;
}

async function newRow(databaseId: string, title: string) {
  const read = await contract(databaseId);
  const row = await asOwner(() =>
    addItem.run({
      target: read.mutationContract.target,
      expectedSchemaRevision: read.mutationContract.schemaRevision,
      idempotencyKey: `row-${databaseId}-${title}`,
      title,
    }),
  );
  return row.receipt.row.documentId;
}

function addColumn(
  database: { id: string; documentId: string },
  name: string,
  relation: Record<string, unknown>,
) {
  return asOwner(() =>
    configureProperty.run({
      documentId: database.documentId,
      databaseId: database.id,
      name,
      type: "relation",
      options: { relation } as never,
    }),
  );
}

function setBlockedBy(documentId: string, value: string[] | null) {
  return asOwner(() =>
    setProperty.run({
      documentId,
      databaseId: tasks.id,
      propertyId: blockedById,
      value,
    }),
  );
}

function setBlocking(documentId: string, value: string[] | null) {
  return asOwner(() =>
    setProperty.run({
      documentId,
      databaseId: tasks.id,
      propertyId: blockingId,
      value,
    }),
  );
}

async function propertyOf(documentId: string, propertyId: string) {
  const listed = await asOwner(() =>
    listProperties.run({ documentId, databaseId: tasks.id }),
  );
  const property = listed.properties.find(
    (candidate) => candidate.definition.id === propertyId,
  );
  if (!property) throw new Error(`Expected property ${propertyId}`);
  return property;
}

const blockedByOf = async (documentId: string) =>
  (await propertyOf(documentId, blockedById)).value ?? null;
const blockingOf = async (documentId: string) =>
  (await propertyOf(documentId, blockingId)).value ?? null;

async function tableValues(propertyId: string) {
  const read = await asOwner(() => getDatabase.run({ databaseId: tasks.id }));
  if (!("items" in read)) throw new Error("Expected collection rows");
  return new Map(
    read.items.map((item) => [
      item.document.id,
      item.properties.find((property) => property.definition.id === propertyId)
        ?.value ?? null,
    ]),
  );
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${path}`;
  const db = await import("../server/db/index.js");
  await (await import("../server/plugins/db.js")).default(undefined as never);
  createDatabase = (await import("./create-content-database.js")).default;
  getDatabase = (await import("./get-content-database.js")).default;
  addItem = (await import("./add-database-item.js")).default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  setProperty = (await import("./set-document-property.js")).default;
  updateItems = (await import("./update-database-items.js")).default;
  listProperties = (await import("./list-document-properties.js")).default;
  updateView = (await import("./update-content-database-view.js")).default;
  deleteDocument = (await import("./delete-document.js")).default;
  restoreDocument = (await import("./restore-document.js")).default;
  updateItem = (await import("./update-database-item.js")).default;
  submitForm = (await import("./submit-content-database-form.js")).default;
  getDb = db.getDb;
  schema = db.schema;
  const spaces = await import("./_content-spaces.js");
  await asOwner(() => spaces.provisionContentSpaces(db.getDb(), owner));
  const listSpaces = (await import("./list-content-spaces.js")).default;
  const space = (await asOwner(() => listSpaces.run({}))).spaces.at(0);
  if (!space) throw new Error("Expected a Content space");
  spaceId = space.id;

  tasks = await newDatabase("Tasks");
  other = await newDatabase("Clients");
  launch = await newRow(tasks.id, "Launch");
  design = await newRow(tasks.id, "Design");
  sketches = await newRow(tasks.id, "Sketches");
  budget = await newRow(tasks.id, "Budget");
}, 180_000);

afterAll(() => rmSync(path, { recursive: true, force: true }));

describe("dependencies", () => {
  it("won't add a Dependencies column while the Dependencies Lab is off", async () => {
    labs.on = false;
    try {
      await expect(
        addColumn(tasks, "Blocked by", { dependency: "blocked_by" }),
      ).rejects.toThrow("Lab off");
    } finally {
      labs.on = true;
    }
  });

  it("adds Blocked by first, then Blocking, both linking rows of their own collection", async () => {
    await expect(
      addColumn(tasks, "Blocking", { dependency: "blocking" }),
    ).rejects.toThrow(/Make the Blocked by column first/);
    await expect(
      addColumn(tasks, "Blocked by", {
        databaseId: other.id,
        dependency: "blocked_by",
      }),
    ).rejects.toThrow(/their own collection/);
    await expect(
      addColumn(tasks, "Blocked by", {
        parent: true,
        dependency: "blocked_by",
      }),
    ).rejects.toThrow();

    const withBlockedBy = await addColumn(tasks, "Blocked by", {
      dependency: "blocked_by",
    });
    const blockedBy = withBlockedBy.properties.find(
      (property) => property.definition.name === "Blocked by",
    );
    expect(blockedBy?.definition.options.relation).toEqual({
      databaseId: tasks.id,
      dependency: "blocked_by",
    });
    if (!blockedBy) throw new Error("Expected the Blocked by column");
    blockedById = blockedBy.definition.id;

    const withBlocking = await addColumn(tasks, "Blocking", {
      dependency: "blocking",
    });
    const blocking = withBlocking.properties.find(
      (property) => property.definition.name === "Blocking",
    );
    expect(blocking?.definition.options.relation).toEqual({
      databaseId: tasks.id,
      dependency: "blocking",
    });
    if (!blocking) throw new Error("Expected the Blocking column");
    blockingId = blocking.definition.id;

    await expect(
      addColumn(tasks, "Second blocked by", { dependency: "blocked_by" }),
    ).rejects.toThrow(/already has a Blocked by column/);
    await expect(
      addColumn(tasks, "Second blocking", { dependency: "blocking" }),
    ).rejects.toThrow(/already has a Blocking column/);
  });

  it("shows a link set on Blocked by on the other row's Blocking, on its page and in the table", async () => {
    await setBlockedBy(design, [launch]);
    await setBlockedBy(sketches, [launch]);

    expect(await blockedByOf(design)).toEqual([launch]);
    expect(await blockingOf(launch)).toEqual([design, sketches]);
    const launchBlocking = await propertyOf(launch, blockingId);
    expect(launchBlocking.relationTargets?.map((row) => row.title)).toEqual([
      "Design",
      "Sketches",
    ]);
    const table = await tableValues(blockingId);
    expect(table.get(launch)).toEqual([design, sketches]);
    expect(table.get(design)).toBeNull();
  });

  it("works out a formula on Blocking after Blocking is filled in", async () => {
    const formulaId = `blocking-formula-${Date.now()}`;
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documentPropertyDefinitions)
      .values({
        id: formulaId,
        ownerEmail: owner,
        databaseId: tasks.id,
        name: "Holds up",
        type: "formula",
        optionsJson: JSON.stringify({
          formula: 'concat("Holds up ", {Blocking})',
        }),
        position: 90,
        createdAt: now,
        updatedAt: now,
      });
    try {
      const onPage = (await propertyOf(launch, formulaId)).value;
      const inTable = (await tableValues(formulaId)).get(launch);
      for (const value of [onPage, inTable]) {
        expect(value).toEqual(expect.stringContaining(design));
        expect(value).toEqual(expect.stringContaining(sketches));
      }
    } finally {
      await getDb()
        .delete(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.id, formulaId));
    }
  });

  it("writes Blocked by on the other rows when Blocking is set on one row", async () => {
    await setBlocking(launch, [sketches, budget]);

    expect(await blockedByOf(design)).toBeNull();
    expect(await blockedByOf(sketches)).toEqual([launch]);
    expect(await blockedByOf(budget)).toEqual([launch]);
    expect(await blockingOf(launch)).toEqual([sketches, budget]);

    await setBlocking(launch, [sketches]);
    expect(await blockedByOf(budget)).toBeNull();
    expect(await blockingOf(launch)).toEqual([sketches]);

    await setBlocking(launch, null);
    expect(await blockedByOf(sketches)).toBeNull();
    expect(await blockingOf(launch)).toBeNull();
  });

  it("refuses a self-block and a loop from either side, the same way, and changes nothing", async () => {
    await expect(setBlockedBy(launch, [launch])).rejects.toThrow(
      DEPENDENCY_LOOP_MESSAGE,
    );
    await expect(setBlocking(launch, [launch])).rejects.toThrow(
      DEPENDENCY_LOOP_MESSAGE,
    );

    await setBlockedBy(design, [launch]);
    await setBlockedBy(sketches, [design]);
    await expect(setBlockedBy(launch, [sketches])).rejects.toThrow(
      DEPENDENCY_LOOP_MESSAGE,
    );
    await expect(setBlocking(sketches, [launch])).rejects.toThrow(
      DEPENDENCY_LOOP_MESSAGE,
    );
    await expect(setBlocking(design, [budget, launch])).rejects.toThrow(
      DEPENDENCY_LOOP_MESSAGE,
    );
    expect(await blockedByOf(launch)).toBeNull();
    expect(await blockedByOf(budget)).toBeNull();
    expect(await blockingOf(sketches)).toBeNull();

    const bulk = await asOwner(() =>
      updateItems.run({
        databaseId: tasks.id,
        documentIds: [launch, budget],
        propertyId: blockedById,
        value: [sketches],
      }),
    );
    expect(bulk.updated).toBe(1);
    expect(bulk.results).toEqual([
      expect.objectContaining({
        documentId: launch,
        success: false,
        error: DEPENDENCY_LOOP_MESSAGE,
      }),
      expect.objectContaining({ documentId: budget, success: true }),
    ]);
    expect(await blockedByOf(launch)).toBeNull();
    expect(await blockedByOf(budget)).toEqual([sketches]);
    await setBlockedBy(budget, null);
  });

  it("still refuses a loop while the Lab is off", async () => {
    labs.on = false;
    try {
      await expect(setBlockedBy(launch, [sketches])).rejects.toThrow(
        DEPENDENCY_LOOP_MESSAGE,
      );
    } finally {
      labs.on = true;
    }
  });

  it("won't filter a view on Blocking", async () => {
    const before = await contract(tasks.id);
    const view = before.database.viewConfig.views.at(0);
    if (!view) throw new Error("Expected a default view");
    await expect(
      asOwner(() =>
        updateView.run({
          operation: "update",
          target: {
            spaceId,
            databaseId: tasks.id,
            databaseDocumentId: tasks.documentId,
          },
          expectedSchemaRevision: before.mutationContract.schemaRevision,
          expectedConfigurationRevision: before.configurationRevision,
          idempotencyKey: "filter-on-blocking",
          viewId: view.id,
          patch: {
            filters: [
              {
                key: blockingId,
                label: "Blocking",
                operator: "is_not_empty",
                value: "",
              },
            ],
          },
        } as never),
      ),
    ).rejects.toThrow(/Blocking can't be filtered on yet/);
  });

  it("sorts and filters on Blocking in the reader, where its values are filled in", async () => {
    const read = await asOwner(() =>
      getDatabase.run({
        databaseId: tasks.id,
        tableQuery: {
          search: "",
          filters: [],
          sorts: [{ key: blockingId, label: "Blocking", direction: "asc" }],
          filterMode: "and",
        },
      }),
    );
    expect("tableQueryMode" in read && read.tableQueryMode).toBe(
      "client-required",
    );
  });

  it("won't save a Blocking filter through a whole-view replace", async () => {
    const before = await contract(tasks.id);
    const views = before.database.viewConfig.views.map((view, index) =>
      index === 0
        ? {
            ...view,
            filters: [
              {
                key: blockingId,
                label: "Blocking",
                operator: "is_not_empty",
                value: "",
              },
            ],
          }
        : view,
    );
    await expect(
      asOwner(() =>
        updateView.run({
          operation: "replace",
          target: {
            spaceId,
            databaseId: tasks.id,
            databaseDocumentId: tasks.documentId,
          },
          expectedSchemaRevision: before.mutationContract.schemaRevision,
          expectedConfigurationRevision: before.configurationRevision,
          idempotencyKey: "replace-filter-on-blocking",
          viewConfig: { ...before.database.viewConfig, views },
        } as never),
      ),
    ).rejects.toThrow(/Blocking can't be filtered on yet/);
  });

  it("keeps a row's revision when another row's Blocked by names it", async () => {
    expect(await blockingOf(launch)).toEqual([design]);
    await expect(rename(launch, "Launch day")).resolves.toMatchObject({
      receipt: {
        readback: {
          propertyGenerations: expect.not.objectContaining({
            [blockingId]: expect.anything(),
          }),
        },
      },
    });
    await expect(rename(launch, "Launch")).resolves.toBeTruthy();
  });

  it("gives Blocking no generation to guard", async () => {
    const { item } = await rowOf(launch);
    expect(item.propertyGenerations).not.toHaveProperty(blockingId);
    expect(item.propertyGenerations).toHaveProperty(blockedById);
    await expect(
      asOwner(() =>
        setProperty.run({
          documentId: launch,
          databaseId: tasks.id,
          propertyId: blockingId,
          value: null,
          expectedGeneration: 0,
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "PROPERTY_GENERATION_UNSUPPORTED" });
    expect(await blockedByOf(design)).toEqual([launch]);
    const saved = await setBlocking(launch, [design]);
    expect(saved.generation).toBeUndefined();
  });

  it("changes a row's Blocked by, from either side, only for someone who can edit that row", async () => {
    await share(tasks.documentId, "editor");
    await share(sketches, "editor");
    await share(budget, "viewer");
    const before = await blockedByOf(budget);
    await expect(
      asCollaborator(() =>
        setProperty.run({
          documentId: sketches,
          databaseId: tasks.id,
          propertyId: blockingId,
          value: [budget],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "DEPENDENCY_ROW_NOT_EDITABLE" });
    await expect(
      asCollaborator(() =>
        setProperty.run({
          documentId: budget,
          databaseId: tasks.id,
          propertyId: blockedById,
          value: [sketches],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "DEPENDENCY_ROW_NOT_EDITABLE" });
    expect(await blockedByOf(budget)).toEqual(before);
  });

  it("leaves Blocking out of a collection form, so a form can't store it", async () => {
    const stored = (
      await getDb()
        .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, tasks.id))
    ).at(0);
    if (!stored) throw new Error("Expected the collection");
    const config = JSON.parse(stored.viewConfigJson) as {
      views?: unknown[];
    };
    await getDb()
      .update(schema.contentDatabases)
      .set({
        viewConfigJson: JSON.stringify({
          ...config,
          views: [
            ...(config.views ?? []),
            { id: "dependency-form", name: "Ask", type: "form" },
          ],
        }),
      })
      .where(eq(schema.contentDatabases.id, tasks.id));
    try {
      await expect(
        asOwner(() =>
          submitForm.run({
            databaseId: tasks.id,
            viewId: "dependency-form",
            title: "From the form",
            propertyEntries: [{ property: blockingId, value: null }],
          }),
        ),
      ).rejects.toThrow(/not enabled in this form/);
    } finally {
      await getDb()
        .update(schema.contentDatabases)
        .set({ viewConfigJson: stored.viewConfigJson })
        .where(eq(schema.contentDatabases.id, tasks.id));
    }
  });

  it("hides a trashed row from Blocking and keeps its link, and shows it again on restore", async () => {
    expect(await blockingOf(launch)).toEqual([design]);

    await asOwner(() => deleteDocument.run({ id: design } as never));
    const whileTrashed = await propertyOf(launch, blockingId);
    expect(whileTrashed.relationTargets ?? []).toEqual([]);
    expect(whileTrashed.dependencyLinksInTrash).toEqual([design]);

    await setBlocking(launch, [budget]);
    expect(await blockedByOf(budget)).toEqual([launch]);

    await expect(setBlocking(design, [budget])).rejects.toThrow(
      /not rows of the related database/,
    );
    expect(await blockedByOf(budget)).toEqual([launch]);

    await asOwner(() => restoreDocument.run({ id: design } as never));
    expect(await blockedByOf(design)).toEqual([launch]);
    const restored = await propertyOf(launch, blockingId);
    expect(restored.relationTargets?.map((row) => row.title)).toEqual([
      "Design",
      "Budget",
    ]);
    expect(restored.dependencyLinksInTrash).toBeUndefined();

    await asOwner(() => deleteDocument.run({ id: launch } as never));
    const blockerTrashed = await propertyOf(budget, blockedById);
    expect(blockerTrashed.value).toEqual([launch]);
    expect(blockerTrashed.dependencyLinksInTrash).toEqual([launch]);
    const tableRead = await asOwner(() =>
      getDatabase.run({ databaseId: tasks.id }),
    );
    if (!("items" in tableRead)) throw new Error("Expected collection rows");
    expect(
      tableRead.items
        .find((item) => item.document.id === budget)
        ?.properties.find((property) => property.definition.id === blockedById)
        ?.dependencyLinksInTrash,
    ).toEqual([launch]);
    await asOwner(() => restoreDocument.run({ id: launch } as never));
    expect(
      (await propertyOf(budget, blockedById)).dependencyLinksInTrash,
    ).toBeUndefined();
    await setBlocking(launch, [design]);
  });

  it("lets an agent add both columns, read them, add a blocker, and be refused a loop", async () => {
    const projects = await newDatabase("Projects");
    const plan = await newRow(projects.id, "Plan");
    const build = await newRow(projects.id, "Build");
    const target = {
      spaceId,
      databaseId: projects.id,
      databaseDocumentId: projects.documentId,
    };
    const create = async (
      name: string,
      dependency: "blocked_by" | "blocking",
    ) => {
      const read = await contract(projects.id);
      return (await asOwner(() =>
        configureProperty.run({
          operation: "create",
          target,
          expectedSchemaRevision: read.mutationContract.schemaRevision,
          idempotencyKey: `agent-${dependency}`,
          definition: {
            name,
            type: "relation",
            relatedDatabaseId: projects.id,
            dependency,
          },
        } as never),
      )) as { value: { id: string; options: { relation?: unknown } } };
    };
    await expect(create("Blocking", "blocking")).rejects.toThrow(
      /Make the Blocked by column first/,
    );
    const agentBlockedBy = await create("Blocked by", "blocked_by");
    expect(agentBlockedBy.value.options.relation).toEqual({
      databaseId: projects.id,
      dependency: "blocked_by",
    });
    const agentBlocking = await create("Blocking", "blocking");

    await asOwner(() =>
      setProperty.run({
        documentId: build,
        databaseId: projects.id,
        propertyId: agentBlockedBy.value.id,
        value: [plan],
      }),
    );
    const read = await asOwner(() =>
      getDatabase.run({ databaseId: projects.id }),
    );
    if (!("items" in read)) throw new Error("Expected collection rows");
    const valueOf = (documentId: string, propertyId: string) =>
      read.items
        .find((item) => item.document.id === documentId)
        ?.properties.find((property) => property.definition.id === propertyId)
        ?.value ?? null;
    expect(valueOf(build, agentBlockedBy.value.id)).toEqual([plan]);
    expect(valueOf(plan, agentBlocking.value.id)).toEqual([build]);

    await expect(
      asOwner(() =>
        setProperty.run({
          documentId: plan,
          databaseId: projects.id,
          propertyId: agentBlockedBy.value.id,
          value: [build],
        }),
      ),
    ).rejects.toThrow(DEPENDENCY_LOOP_MESSAGE);
  });
});
