import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { SUB_ITEM_LOOP_MESSAGE } from "../shared/properties.js";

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
  `content-sub-items-${process.pid}-${Date.now()}.pglite`,
);
const owner = `sub-items-owner-${Date.now()}@example.com`;

let getDb: typeof import("../server/db/index.js").getDb;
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

const asOwner = <T>(run: () => Promise<T>) =>
  runWithRequestContext({ userEmail: owner }, run);

let spaceId: string;
let tasks: { id: string; documentId: string };
let other: { id: string; documentId: string };
let parentPropertyId: string;
let launch: string;
let design: string;
let sketches: string;
let budget: string;

async function newDatabase(title: string) {
  const created = await asOwner(() =>
    createDatabase.run({
      spaceId,
      title,
      idempotencyKey: `sub-items-${title}`,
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

function setParent(documentId: string, value: string[] | null) {
  return asOwner(() =>
    setProperty.run({
      documentId,
      databaseId: tasks.id,
      propertyId: parentPropertyId,
      value,
    }),
  );
}

async function parentProperty(documentId: string) {
  const listed = await asOwner(() =>
    listProperties.run({ documentId, databaseId: tasks.id }),
  );
  const property = listed.properties.find(
    (candidate) => candidate.definition.id === parentPropertyId,
  );
  if (!property) throw new Error("Expected the Parent column");
  return property;
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${path}`;
  const db = await import("../server/db/index.js");
  getDb = db.getDb;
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
  const spaces = await import("./_content-spaces.js");
  await asOwner(() => spaces.provisionContentSpaces(getDb(), owner));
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

describe("sub-items", () => {
  it("won't add a Parent column while the Sub-items Lab is off", async () => {
    labs.on = false;
    try {
      await expect(
        asOwner(() =>
          configureProperty.run({
            documentId: tasks.documentId,
            databaseId: tasks.id,
            name: "Parent",
            type: "relation",
            options: { relation: { databaseId: tasks.id, parent: true } },
          }),
        ),
      ).rejects.toThrow("Lab off");
    } finally {
      labs.on = true;
    }
  });

  it("adds one Parent column that links rows of its own collection", async () => {
    const result = await asOwner(() =>
      configureProperty.run({
        documentId: tasks.documentId,
        databaseId: tasks.id,
        name: "Parent",
        type: "relation",
        options: { relation: { parent: true } },
      }),
    );
    const created = result.properties.find(
      (property) => property.definition.name === "Parent",
    );
    expect(created?.definition.options.relation).toEqual({
      databaseId: tasks.id,
      parent: true,
    });
    if (!created) throw new Error("Expected the Parent column");
    parentPropertyId = created.definition.id;

    await expect(
      asOwner(() =>
        configureProperty.run({
          documentId: tasks.documentId,
          databaseId: tasks.id,
          name: "Second parent",
          type: "relation",
          options: { relation: { databaseId: tasks.id, parent: true } },
        }),
      ),
    ).rejects.toThrow(/already has a Parent column/);
    await expect(
      asOwner(() =>
        configureProperty.run({
          documentId: tasks.documentId,
          databaseId: tasks.id,
          name: "Client parent",
          type: "relation",
          options: { relation: { databaseId: other.id, parent: true } },
        }),
      ),
    ).rejects.toThrow();
  });

  it("keeps the column a Parent column when it is renamed", async () => {
    await asOwner(() =>
      configureProperty.run({
        id: parentPropertyId,
        documentId: tasks.documentId,
        databaseId: tasks.id,
        name: "Parent task",
        type: "relation",
      }),
    );
    const property = await parentProperty(launch);
    expect(property.definition.name).toBe("Parent task");
    expect(property.definition.options.relation).toEqual({
      databaseId: tasks.id,
      parent: true,
    });
  });

  it("nests rows two levels deep and lists each row's sub-items", async () => {
    await setParent(design, [launch]);
    await setParent(sketches, [design]);

    const launchParent = await parentProperty(launch);
    expect(launchParent.subItems?.map((item) => item.documentId)).toEqual([
      design,
    ]);
    const designParent = await parentProperty(design);
    expect(designParent.value).toEqual([launch]);
    expect(designParent.relationTargets?.map((item) => item.title)).toEqual([
      "Launch",
    ]);
    expect(designParent.subItems?.map((item) => item.title)).toEqual([
      "Sketches",
    ]);
    expect((await parentProperty(sketches)).subItems).toEqual([]);
  });

  it("refuses a row as its own parent or under its own sub-item, the same way everywhere", async () => {
    await expect(setParent(launch, [launch])).rejects.toThrow(
      SUB_ITEM_LOOP_MESSAGE,
    );
    await expect(setParent(launch, [sketches])).rejects.toThrow(
      SUB_ITEM_LOOP_MESSAGE,
    );

    const bulk = await asOwner(() =>
      updateItems.run({
        databaseId: tasks.id,
        documentIds: [launch, budget],
        propertyId: parentPropertyId,
        value: [sketches],
      }),
    );
    expect(bulk.updated).toBe(1);
    expect(bulk.results).toEqual([
      expect.objectContaining({
        documentId: launch,
        success: false,
        error: SUB_ITEM_LOOP_MESSAGE,
      }),
      expect.objectContaining({ documentId: budget, success: true }),
    ]);
    expect((await parentProperty(launch)).value).toBeNull();
    expect((await parentProperty(budget)).value).toEqual([sketches]);
    await setParent(budget, null);
  });

  it("gives a row at most one parent", async () => {
    await expect(setParent(budget, [launch, design])).rejects.toThrow(
      /only one parent/,
    );
    expect((await parentProperty(budget)).value).toBeNull();
  });

  it("lets an agent add the Parent column and turn on nesting for a view", async () => {
    const projects = await newDatabase("Projects");
    const target = {
      spaceId,
      databaseId: projects.id,
      databaseDocumentId: projects.documentId,
    };
    const before = await contract(projects.id);
    const view = before.database.viewConfig.views.at(0);
    if (!view) throw new Error("Expected a default view");
    await expect(
      asOwner(() =>
        updateView.run({
          operation: "update",
          target,
          expectedSchemaRevision: before.mutationContract.schemaRevision,
          expectedConfigurationRevision: before.configurationRevision,
          idempotencyKey: "nest-without-parent",
          viewId: view.id,
          patch: { nestSubItems: true },
        }),
      ),
    ).rejects.toThrow(/no Parent column/);

    const created = (await asOwner(() =>
      configureProperty.run({
        operation: "create",
        target,
        expectedSchemaRevision: before.mutationContract.schemaRevision,
        idempotencyKey: "agent-parent",
        definition: {
          name: "Parent",
          type: "relation",
          relatedDatabaseId: projects.id,
          parent: true,
        },
      } as never),
    )) as { value: { options: { relation?: unknown } } };
    expect(created.value.options.relation).toEqual({
      databaseId: projects.id,
      parent: true,
    });

    const withParent = await contract(projects.id);
    await asOwner(() =>
      updateView.run({
        operation: "update",
        target,
        expectedSchemaRevision: withParent.mutationContract.schemaRevision,
        expectedConfigurationRevision: withParent.configurationRevision,
        idempotencyKey: "nest-with-parent",
        viewId: view.id,
        patch: { nestSubItems: true },
      }),
    );
    const after = await contract(projects.id);
    expect(
      after.database.viewConfig.views.find(
        (candidate) => candidate.id === view.id,
      )?.nestSubItems,
    ).toBe(true);
  });

  it("saves nesting turned off and every row reopened through a full view save", async () => {
    const target = {
      spaceId,
      databaseId: tasks.id,
      databaseDocumentId: tasks.documentId,
    };
    const replaceView = async (
      idempotencyKey: string,
      fields: { nestSubItems: boolean; collapsedSubItemIds: string[] },
    ) => {
      const current = await contract(tasks.id);
      const config = current.database.viewConfig;
      await asOwner(() =>
        updateView.run({
          operation: "replace",
          target,
          expectedSchemaRevision: current.mutationContract.schemaRevision,
          expectedConfigurationRevision: current.configurationRevision,
          idempotencyKey,
          viewConfig: {
            ...config,
            views: config.views.map((candidate, index) =>
              index === 0 ? { ...candidate, ...fields } : candidate,
            ),
          },
        } as never),
      );
      return (await contract(tasks.id)).database.viewConfig.views.at(0);
    };

    expect(
      await replaceView("nest-on", {
        nestSubItems: true,
        collapsedSubItemIds: [launch],
      }),
    ).toMatchObject({ nestSubItems: true, collapsedSubItemIds: [launch] });
    expect(
      await replaceView("nest-off", {
        nestSubItems: false,
        collapsedSubItemIds: [],
      }),
    ).toMatchObject({ nestSubItems: false, collapsedSubItemIds: [] });
  });

  it("moves a trashed parent's sub-items up a level, and nests them again on restore", async () => {
    const titles = async (documentId: string) =>
      ((await parentProperty(documentId)).subItems ?? []).map(
        (target) => target.title,
      );
    await setParent(budget, [sketches]);
    expect(await titles(launch)).toEqual(["Design"]);

    await asOwner(() => deleteDocument.run({ id: design } as never));
    expect(await titles(launch)).toEqual(["Sketches"]);
    const lifted = await parentProperty(sketches);
    expect(lifted.value).toEqual([design]);
    expect(lifted.relationTargets ?? []).toEqual([]);
    expect(lifted.subItemParentInTrash).toEqual({
      parentId: design,
      nearestAncestorId: launch,
    });
    const read = await asOwner(() => getDatabase.run({ databaseId: tasks.id }));
    if (!("items" in read)) throw new Error("Expected collection rows");
    const row = read.items.find((item) => item.document.id === sketches);
    expect(
      row?.properties.find((p) => p.definition.id === parentPropertyId)
        ?.subItemParentInTrash,
    ).toEqual({ parentId: design, nearestAncestorId: launch });
    expect(await titles(sketches)).toEqual(["Budget"]);

    await asOwner(() => restoreDocument.run({ id: design } as never));
    expect(await titles(launch)).toEqual(["Design"]);
    const restored = await parentProperty(sketches);
    expect(restored.subItemParentInTrash).toBeUndefined();
    expect(restored.relationTargets?.map((target) => target.title)).toEqual([
      "Design",
    ]);
  });
});
