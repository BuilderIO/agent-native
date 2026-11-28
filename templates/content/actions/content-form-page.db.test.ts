import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { formPageQuestionBlocks } from "../shared/form-canvas.js";
import { formQuestionBlockRaw } from "../shared/form-question-block.js";
import {
  parsePropertyOptions,
  serializePropertyOptions,
} from "../shared/properties.js";

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-form-page-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "form-page-owner@example.com";
const VIEWER = "form-page-viewer@example.com";

type Schema = typeof import("../server/db/schema.js");
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let createPage: typeof import("./create-content-form-page.js").default;
let getPage: typeof import("./get-content-form-page.js").default;
let addQuestion: typeof import("./add-content-form-question.js").default;
let updateQuestion: typeof import("./update-content-form-question.js").default;
let getSettings: typeof import("./get-content-form-settings.js").default;
let submitCollectionForm: typeof import("./submit-content-database-form.js").default;
let editDocument: typeof import("./edit-document.js").default;
let documentRevisionToken: typeof import("../server/lib/document-revision.js").documentRevisionToken;
let spaceId: string;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  createPage = (await import("./create-content-form-page.js")).default;
  getPage = (await import("./get-content-form-page.js")).default;
  addQuestion = (await import("./add-content-form-question.js")).default;
  updateQuestion = (await import("./update-content-form-question.js")).default;
  getSettings = (await import("./get-content-form-settings.js")).default;
  submitCollectionForm = (await import("./submit-content-database-form.js"))
    .default;
  editDocument = (await import("./edit-document.js")).default;
  ({ documentRevisionToken } =
    await import("../server/lib/document-revision.js"));
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);

  const { systemIdsForContentSpace } = await import("./_content-spaces.js");
  spaceId = `form_page_space_${Date.now()}`;
  const filesIds = systemIdsForContentSpace(spaceId, "files");
  const now = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id: filesIds.documentId,
    spaceId,
    ownerEmail: OWNER,
    title: "Files",
    content: "",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  await getDb().insert(schema.contentDatabases).values({
    id: filesIds.databaseId,
    spaceId,
    systemRole: "files",
    ownerEmail: OWNER,
    documentId: filesIds.documentId,
    title: "Files",
    createdAt: now,
    updatedAt: now,
  });
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

function as<T>(userEmail: string, run: () => Promise<T>): Promise<T> {
  return Promise.resolve(runWithRequestContext({ userEmail }, run));
}

type Seeded = Awaited<ReturnType<typeof seedStudy>>;

async function seedStudy() {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 9);
  const ids = {
    databaseId: `study_db_${suffix}`,
    databaseDocumentId: `study_doc_${suffix}`,
    rowId: `study_row_${suffix}`,
    viewId: "intake",
    bodyId: `body_${suffix}`,
    emailId: `email_${suffix}`,
    armId: `arm_${suffix}`,
    notesId: `notes_${suffix}`,
    idId: `id_${suffix}`,
  };
  await db.insert(schema.documents).values([
    {
      id: ids.databaseDocumentId,
      spaceId,
      ownerEmail: OWNER,
      title: "Sleep study participants",
      content: "",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: ids.rowId,
      spaceId,
      ownerEmail: OWNER,
      parentId: ids.databaseDocumentId,
      title: "Participant 001",
      content: "",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.documentShares).values({
    id: `study_viewer_${suffix}`,
    resourceId: ids.databaseDocumentId,
    principalType: "user",
    principalId: VIEWER,
    role: "viewer",
    createdBy: OWNER,
    createdAt: now,
  });
  await db.insert(schema.contentDatabases).values({
    id: ids.databaseId,
    spaceId,
    ownerEmail: OWNER,
    documentId: ids.databaseDocumentId,
    title: "Sleep study participants",
    primaryBlocksPropertyId: ids.bodyId,
    blocksSeeded: 1,
    viewConfigJson: JSON.stringify({
      activeViewId: "grid",
      views: [
        { id: "grid", name: "All participants", type: "table" },
        {
          id: ids.viewId,
          name: "Intake",
          type: "form",
          formQuestions: [
            { key: "name", enabled: true, required: true },
            { key: ids.emailId, enabled: true, required: true },
            { key: ids.armId, enabled: true, required: false },
            { key: ids.notesId, enabled: false, required: false },
            { key: ids.bodyId, enabled: false, required: false },
          ],
        },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: `study_item_${suffix}`,
    ownerEmail: OWNER,
    databaseId: ids.databaseId,
    documentId: ids.rowId,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  const definition = (
    id: string,
    name: string,
    type: string,
    position: number,
    optionsJson?: string,
  ) => ({
    id,
    ownerEmail: OWNER,
    databaseId: ids.databaseId,
    name,
    type,
    position,
    ...(optionsJson ? { optionsJson } : {}),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.documentPropertyDefinitions).values([
    definition(
      ids.bodyId,
      "Content",
      "blocks",
      0,
      serializePropertyOptions({ blocks: { primary: true } }),
    ),
    definition(ids.emailId, "Email", "email", 1),
    definition(
      ids.armId,
      "Study arm",
      "select",
      2,
      serializePropertyOptions({
        options: [
          { id: "arm_a", name: "Morning light", color: "yellow" },
          { id: "arm_b", name: "Evening light", color: "blue" },
        ],
      }),
    ),
    definition(ids.notesId, "Coordinator notes", "text", 3),
    definition(ids.idId, "Participant number", "id", 4),
  ]);
  return ids;
}

async function makePage(ids: Seeded) {
  return as(OWNER, () =>
    createPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
  );
}

async function pageOf(documentId: string) {
  const pages = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  const page = pages.find((candidate) => candidate.id === documentId);
  if (!page) throw new Error(`No page ${documentId}`);
  return page;
}

async function columnsOf(ids: Seeded) {
  return getDb()
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, ids.databaseId));
}

async function columnOf(id: string) {
  const columns = await getDb()
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.id, id));
  return columns.find((column) => column.id === id);
}

describe("a form's page", () => {
  it("is made inside the collection as a page, not a row, asking what the Form view asked", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);

    expect(made.created).toBe(true);
    const page = await pageOf(made.documentId);
    expect(page).toMatchObject({
      parentId: ids.databaseDocumentId,
      ownerEmail: OWNER,
      spaceId,
      title: "Intake",
    });
    const rows = await getDb()
      .select()
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, ids.databaseId),
          eq(schema.contentDatabaseItems.documentId, made.documentId),
        ),
      );
    expect(rows).toEqual([]);
    expect(
      formPageQuestionBlocks(page.content).map((block) => block.propertyId),
    ).toEqual(["name", ids.emailId, ids.armId]);
    expect(page.content).toContain('propertyId="name" required');
    expect(page.content).toContain(
      `propertyId="${ids.armId}" required={false}`,
    );

    const settings = await as(OWNER, () =>
      getSettings.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(settings.canvasDocumentId).toBe(made.documentId);
    expect(made.form.pageDocumentId).toBe(made.documentId);
    expect(made.form.columns.map((column) => column.id)).toEqual([
      "name",
      ids.bodyId,
      ids.emailId,
      ids.armId,
      ids.notesId,
    ]);
  });

  it("leaves the row's page body out when a new Form view asks every column", async () => {
    const ids = await seedStudy();
    const database = await getDb()
      .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    const config = JSON.parse(database[0]?.viewConfigJson ?? "{}");
    config.views = config.views.map((view: { id: string }) =>
      view.id === ids.viewId
        ? { id: ids.viewId, name: "Form", type: "form" }
        : view,
    );
    await getDb()
      .update(schema.contentDatabases)
      .set({ viewConfigJson: JSON.stringify(config) })
      .where(eq(schema.contentDatabases.id, ids.databaseId));

    const made = await makePage(ids);
    expect(
      formPageQuestionBlocks((await pageOf(made.documentId)).content).map(
        (block) => block.propertyId,
      ),
    ).toEqual(["name", ids.emailId, ids.armId, ids.notesId]);
  });

  it("returns the page it already has instead of making a second one", async () => {
    const ids = await seedStudy();
    const first = await makePage(ids);
    const second = await makePage(ids);

    expect(second).toMatchObject({
      created: false,
      documentId: first.documentId,
    });
    const children = await getDb()
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .where(eq(schema.documents.parentId, ids.databaseDocumentId));
    expect(children.map((child) => child.id).sort()).toEqual(
      [first.documentId, ids.rowId].sort(),
    );
  });

  it("makes one page for a retried key", async () => {
    const ids = await seedStudy();
    const key = "form-page-key-0001";
    const [first, second] = [
      await as(OWNER, () =>
        createPage.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          idempotencyKey: key,
        }),
      ),
      await as(OWNER, () =>
        createPage.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          idempotencyKey: key,
        }),
      ),
    ];
    expect(second.documentId).toBe(first.documentId);
  });

  it("makes a new page once the attached one is in the trash", async () => {
    const ids = await seedStudy();
    const first = await makePage(ids);
    await getDb()
      .update(schema.documents)
      .set({ trashedAt: new Date().toISOString() })
      .where(eq(schema.documents.id, first.documentId));

    const before = await as(OWNER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(before.form).toMatchObject({
      pageDocumentId: first.documentId,
      pageAvailable: false,
    });
    const second = await makePage(ids);
    expect(second.created).toBe(true);
    expect(second.documentId).not.toBe(first.documentId);
  });

  it("is refused to someone who can only view the collection", async () => {
    const ids = await seedStudy();
    await expect(
      as(VIEWER, () =>
        createPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
      ),
    ).rejects.toThrow(/editor/i);
  });

  it("is found from the page, with whether the reader can edit the collection", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);

    const owner = await as(OWNER, () =>
      getPage.run({ documentId: made.documentId }),
    );
    expect(owner.form).toMatchObject({
      databaseId: ids.databaseId,
      viewId: ids.viewId,
      viewName: "Intake",
      pageAvailable: true,
      canEdit: true,
    });
    const viewer = await as(VIEWER, () =>
      getPage.run({ documentId: made.documentId }),
    );
    expect(viewer.form?.canEdit).toBe(false);
    const row = await as(OWNER, () => getPage.run({ documentId: ids.rowId }));
    expect(row.form).toBeNull();
  });

  it("makes the Form view ask the page's questions", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        required: true,
      }),
    );

    await expect(
      as(OWNER, () =>
        submitCollectionForm.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          title: "Participant 002",
          propertyValues: { [ids.emailId]: "p002@example.com" },
          idempotencyKey: "collection-key-0002",
        }),
      ),
    ).rejects.toThrow(/Study arm/);
  });
});

describe("a question added to a form's page", () => {
  it("gets a column named after its wording, and asks for it at the end of the page", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "How many hours do you usually sleep?",
        kind: "number",
        required: true,
        help: "A rough average is fine.",
      }),
    );

    expect(added.createdColumn).toBe(true);
    const column = await columnOf(added.column.id);
    expect(column).toMatchObject({
      name: "How many hours do you usually sleep?",
      type: "number",
      databaseId: ids.databaseId,
      ownerEmail: OWNER,
    });
    const blocks = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    );
    expect(blocks.at(-1)).toMatchObject({
      propertyId: added.column.id,
      blockId: added.blockId,
    });
    expect(blocks.at(-1)?.raw).toContain('help="A rough average is fine."');
  });

  it("makes one column and one question for a retried id", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const input = {
      databaseId: ids.databaseId,
      viewId: ids.viewId,
      wording: "Which nights can you come in?",
      kind: "multi_select" as const,
      choices: ["Monday", "Tuesday", "monday", " "],
      propertyId: "nightsColumn0001",
    };
    const first = await as(OWNER, () => addQuestion.run(input));
    const second = await as(OWNER, () => addQuestion.run(input));

    expect(second.createdColumn).toBe(false);
    expect(second.blockId).toBe(first.blockId);
    const nights = (await columnsOf(ids)).filter(
      (column) => column.id === "nightsColumn0001",
    );
    expect(nights).toHaveLength(1);
    expect(
      parsePropertyOptions(nights[0]?.optionsJson).options?.map(
        (option) => option.name,
      ),
    ).toEqual(["Monday", "Tuesday"]);
    const asked = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).filter((block) => block.propertyId === "nightsColumn0001");
    expect(asked).toHaveLength(1);
  });

  it("refuses an id another collection's column already has", async () => {
    const ids = await seedStudy();
    const other = await seedStudy();
    await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "Bedtime",
        kind: "text",
        propertyId: "sharedColumn0001",
        placeOnPage: false,
      }),
    );
    await expect(
      as(OWNER, () =>
        addQuestion.run({
          databaseId: other.databaseId,
          viewId: other.viewId,
          wording: "Bedtime",
          kind: "text",
          propertyId: "sharedColumn0001",
          placeOnPage: false,
        }),
      ),
    ).rejects.toThrow(/already used/);
    expect((await columnOf("sharedColumn0001"))?.databaseId).toBe(
      ids.databaseId,
    );
  });

  it("only makes the column when told to leave the page alone", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const before = (await pageOf(made.documentId)).content;
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "Untitled question",
        kind: "text",
        propertyId: "pendingColumn001",
        placeOnPage: false,
      }),
    );
    expect(added).toMatchObject({ blockId: null, pageDocumentId: null });
    expect((await pageOf(made.documentId)).content).toBe(before);
    expect(await columnOf("pendingColumn001")).toMatchObject({
      name: "Untitled question",
    });
  });

  it("brings in a column the collection has, after the question it names", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.notesId,
        after: "name",
      }),
    );

    expect(added.createdColumn).toBe(false);
    expect(added.column.name).toBe("Coordinator notes");
    const order = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).map((block) => block.propertyId);
    expect(order).toEqual(["name", ids.notesId, ids.emailId, ids.armId]);
    expect(await columnsOf(ids)).toHaveLength(5);
    await expect(
      as(OWNER, () =>
        addQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.notesId,
        }),
      ),
    ).rejects.toThrow(/already asks/);
  });

  it("can't ask for a computed column", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await expect(
      as(OWNER, () =>
        addQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.idId,
        }),
      ),
    ).rejects.toThrow(/can ask about/);
  });
});

describe("changing a question", () => {
  it("renames only its column's name, keeping choices another editor added meanwhile", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const before = await columnOf(ids.armId);
    await getDb()
      .update(schema.documentPropertyDefinitions)
      .set({
        optionsJson: serializePropertyOptions({
          options: [
            ...(parsePropertyOptions(before?.optionsJson).options ?? []),
            { id: "arm_c", name: "No light", color: "gray" },
          ],
        }),
      })
      .where(eq(schema.documentPropertyDefinitions.id, ids.armId));

    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        wording: "Which light schedule were you given?",
      }),
    );

    const after = await columnOf(ids.armId);
    expect(after?.name).toBe("Which light schedule were you given?");
    expect(
      parsePropertyOptions(after?.optionsJson).options?.map(
        (option) => option.id,
      ),
    ).toEqual(["arm_a", "arm_b", "arm_c"]);
  });

  it("ends with the last of several renames sent in turn", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    for (const wording of ["W", "Wh", "What's your email?"]) {
      await as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.emailId,
          wording,
        }),
      );
    }
    expect((await columnOf(ids.emailId))?.name).toBe("What's your email?");
  });

  it("keeps the Name question's wording", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: "name",
          wording: "Full name",
        }),
      ),
    ).rejects.toThrow(/wording and kind stay/);
  });

  it("sets required, help and placeholder on the page, and clears help with null", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.emailId,
        required: false,
        help: "We only use it to send your appointment.",
        placeholder: "you@example.com",
      }),
    );
    let block = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).find((candidate) => candidate.propertyId === ids.emailId);
    expect(block?.raw).toContain("required={false}");
    expect(block?.raw).toContain(
      'help="We only use it to send your appointment."',
    );
    expect(block?.raw).toContain('placeholder="you@example.com"');

    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.emailId,
        help: null,
      }),
    );
    block = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).find((candidate) => candidate.propertyId === ids.emailId);
    expect(block?.raw).not.toContain("help=");
    expect(block?.raw).toContain('placeholder="you@example.com"');
  });

  it("changes the kind of answer only while the column holds no answers", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "Do you nap?",
        kind: "text",
      }),
    );
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: added.column.id,
        kind: "checkbox",
      }),
    );
    expect((await columnOf(added.column.id))?.type).toBe("checkbox");

    await getDb()
      .insert(schema.documentPropertyValues)
      .values({
        id: `value_${added.column.id}`,
        ownerEmail: OWNER,
        documentId: ids.rowId,
        propertyId: added.column.id,
        valueJson: "true",
      });
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: added.column.id,
          kind: "text",
        }),
      ),
    ).rejects.toThrow(/already holds answers/);
    expect((await columnOf(added.column.id))?.type).toBe("checkbox");
  });
});

describe("a choice question's choices", () => {
  it("adds new choices and keeps a choice someone picked", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        addChoices: ["Dim light", "morning light"],
      }),
    );
    expect(
      parsePropertyOptions(
        (await columnOf(ids.armId))?.optionsJson,
      ).options?.map((option) => option.name),
    ).toEqual(["Morning light", "Evening light", "Dim light"]);

    await getDb()
      .insert(schema.documentPropertyValues)
      .values({
        id: `value_arm_${ids.rowId}`,
        ownerEmail: OWNER,
        documentId: ids.rowId,
        propertyId: ids.armId,
        valueJson: JSON.stringify("arm_a"),
      });
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.armId,
          removeChoices: ["arm_a"],
        }),
      ),
    ).rejects.toThrow(/already picked/);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        removeChoices: ["arm_b"],
      }),
    );
    expect(
      parsePropertyOptions(
        (await columnOf(ids.armId))?.optionsJson,
      ).options?.map((option) => option.id),
    ).not.toContain("arm_b");
  });
});

describe("removing a question from the page", () => {
  it("keeps its column and every answer in it", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    await getDb()
      .insert(schema.documentPropertyValues)
      .values({
        id: `value_email_${ids.rowId}`,
        ownerEmail: OWNER,
        documentId: ids.rowId,
        propertyId: ids.emailId,
        valueJson: JSON.stringify("p001@example.com"),
      });
    const page = await pageOf(made.documentId);
    const block = formPageQuestionBlocks(page.content).find(
      (candidate) => candidate.propertyId === ids.emailId,
    );
    if (!block) throw new Error("The page doesn't ask for the email.");

    await as(OWNER, () =>
      editDocument.run(
        {
          id: made.documentId,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: "remove-email-question",
          edits: [{ find: `${block.raw}\n`, replace: "" }],
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );

    expect(
      formPageQuestionBlocks((await pageOf(made.documentId)).content),
    ).not.toContainEqual(expect.objectContaining({ propertyId: ids.emailId }));
    expect(await columnOf(ids.emailId)).toMatchObject({ name: "Email" });
    const values = await getDb()
      .select()
      .from(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.propertyId, ids.emailId),
          eq(schema.documentPropertyValues.documentId, ids.rowId),
        ),
      );
    expect(values.map((value) => value.valueJson)).toEqual([
      JSON.stringify("p001@example.com"),
    ]);
  });
});

describe("the page body seed", () => {
  it("round-trips question blocks byte for byte", () => {
    const raw = formQuestionBlockRaw("form-question-a1", {
      propertyId: "abc",
      required: false,
      help: 'Say "x > y" if you must',
    });
    const blocks = formPageQuestionBlocks(`Intro\n${raw}\n## Next`);
    expect(blocks).toEqual([
      { blockId: "form-question-a1", propertyId: "abc", raw },
    ]);
  });
});
