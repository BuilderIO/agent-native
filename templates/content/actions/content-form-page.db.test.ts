import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ActionContractError } from "@agent-native/core";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runAsPersonalUser } from "../server/test-support/personal-user.js";
import { formPageQuestionBlocks } from "../shared/form-canvas.js";
import { formQuestionBlockRaw } from "../shared/form-question-block.js";
import {
  parsePropertyOptions,
  serializePropertyOptions,
} from "../shared/properties.js";

const hooks: {
  beforeAttach?: (() => Promise<void>) | undefined;
  failAttach?: boolean | undefined;
  formRowReads?: Array<(() => Promise<void>) | null> | undefined;
  afterFormRowRead?: (() => Promise<void>) | undefined;
  editResult?: unknown;
  editErrors?: Error[] | undefined;
  beforeQuestionsLoad?: (() => Promise<void>) | undefined;
  afterCollectionLock?: ((tx: unknown) => Promise<void>) | undefined;
  afterAccessCheck?: (() => Promise<void>) | undefined;
} = {};

vi.mock("@agent-native/core/sharing", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/sharing")>();
  return {
    ...actual,
    assertAccess: async (...args: Parameters<typeof actual.assertAccess>) => {
      const access = await actual.assertAccess(...args);
      const after = hooks.afterAccessCheck;
      hooks.afterAccessCheck = undefined;
      if (after) await after();
      return access;
    },
  };
});

vi.mock("./_content-form-questions.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./_content-form-questions.js")>();
  return {
    ...actual,
    readContentFormRow: async (
      ...args: Parameters<typeof actual.readContentFormRow>
    ) => {
      const before = hooks.formRowReads?.shift();
      if (before) await before();
      const row = await actual.readContentFormRow(...args);
      const after = hooks.afterFormRowRead;
      hooks.afterFormRowRead = undefined;
      if (after) await after();
      return row;
    },
    loadContentFormQuestions: async (
      ...args: Parameters<typeof actual.loadContentFormQuestions>
    ) => {
      const before = hooks.beforeQuestionsLoad;
      hooks.beforeQuestionsLoad = undefined;
      if (before) await before();
      return actual.loadContentFormQuestions(...args);
    },
  };
});

vi.mock("./_content-database-mutation-lock.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./_content-database-mutation-lock.js")
    >();
  return {
    ...actual,
    lockContentDatabaseMutation: async (
      ...args: Parameters<typeof actual.lockContentDatabaseMutation>
    ) => {
      await actual.lockContentDatabaseMutation(...args);
      const after = hooks.afterCollectionLock;
      hooks.afterCollectionLock = undefined;
      if (after) await after(args[0]);
    },
  };
});

vi.mock("./_content-forms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_content-forms.js")>();
  return {
    ...actual,
    configureContentForm: async (
      ...args: Parameters<typeof actual.configureContentForm>
    ) => {
      const before = hooks.beforeAttach;
      hooks.beforeAttach = undefined;
      if (before) await before();
      if (hooks.failAttach) {
        hooks.failAttach = false;
        throw new Error("The connection dropped.");
      }
      return actual.configureContentForm(...args);
    },
  };
});

vi.mock("./edit-document.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./edit-document.js")>();
  return {
    default: {
      ...actual.default,
      run: async (...args: Parameters<typeof actual.default.run>) => {
        const error = hooks.editErrors?.shift();
        if (error) throw error;
        if (hooks.editResult !== undefined) return hooks.editResult;
        return actual.default.run(...args);
      },
    },
  };
});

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
const COLLECTION_VIEWER = "form-page-collection-viewer@example.com";
const COLLECTION_EDITOR = "form-page-collection-editor@example.com";
const PAGE_READER = "form-page-page-reader@example.com";
const RESPONDENT = "form-page-respondent@example.com";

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
let createDocument: typeof import("./create-document.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let configureForm: typeof import("./_content-forms.js").configureContentForm;
let getForm: typeof import("./get-content-form.js").default;
let submitForm: typeof import("./submit-content-form.js").default;
let updateDocument: typeof import("./update-document.js").default;
let tabs: typeof import("../server/test-support/open-editor-tab.js");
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
  createDocument = (await import("./create-document.js")).default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  configureForm = (await import("./_content-forms.js")).configureContentForm;
  getForm = (await import("./get-content-form.js")).default;
  submitForm = (await import("./submit-content-form.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  tabs = await import("../server/test-support/open-editor-tab.js");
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
  return Promise.resolve(runAsPersonalUser(userEmail, run));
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

  it("shows its title and body with the form to someone only the collection is shared with", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: `study_collection_viewer_${ids.databaseId}`,
        resourceId: ids.databaseDocumentId,
        principalType: "user",
        principalId: COLLECTION_VIEWER,
        role: "viewer",
        createdBy: OWNER,
        createdAt: now,
      });
    const { resolveAccess } = await import("@agent-native/core/sharing");
    expect(
      await as(COLLECTION_VIEWER, () =>
        resolveAccess("document", made.documentId),
      ),
    ).toBeNull();
    await expect(
      as(COLLECTION_VIEWER, () => getPage.run({ documentId: made.documentId })),
    ).rejects.toThrow();

    const page = await pageOf(made.documentId);
    const read = await as(COLLECTION_VIEWER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(read.form).toMatchObject({
      pageDocumentId: made.documentId,
      canEdit: false,
      page: {
        title: "Intake",
        content: page.content,
        revision: documentRevisionToken(page.bodyRevision, page.content),
      },
    });
    expect(read.form?.fill?.status).toBe("ready");
  });

  it("shows no other page's body with the form", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const now = new Date().toISOString();
    const elsewhere = `payroll_${ids.databaseId}`;
    const someoneElses = `coordinator_draft_${ids.databaseId}`;
    await getDb()
      .insert(schema.documents)
      .values([
        {
          id: elsewhere,
          spaceId,
          ownerEmail: OWNER,
          title: "Payroll",
          content: "Salaries for the study team",
          visibility: "private",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: someoneElses,
          spaceId,
          ownerEmail: "coordinator@example.com",
          parentId: ids.databaseDocumentId,
          title: "Coordinator draft",
          content: "Private notes on participant 001",
          visibility: "private",
          createdAt: now,
          updatedAt: now,
        },
      ]);

    await expect(
      as(VIEWER, () => getPage.run({ documentId: elsewhere })),
    ).rejects.toThrow();
    for (const pageId of [elsewhere, someoneElses]) {
      await getDb()
        .update(schema.contentForms)
        .set({ canvasDocumentId: pageId })
        .where(
          and(
            eq(schema.contentForms.databaseId, ids.databaseId),
            eq(schema.contentForms.viewId, ids.viewId),
          ),
        );
      const read = await as(VIEWER, () =>
        getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
      );
      expect(read.form).toMatchObject({
        pageDocumentId: pageId,
        pageAvailable: false,
        page: null,
        fill: null,
      });
    }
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
    const columns = await columnsOf(ids);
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
    expect(await columnsOf(ids)).toHaveLength(columns.length);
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
    ).rejects.toThrow(/still used/);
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

async function setViewConfig(
  ids: Seeded,
  change: (view: Record<string, unknown>) => Record<string, unknown>,
) {
  const rows = await getDb()
    .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, ids.databaseId));
  const config = JSON.parse(rows.at(0)?.viewConfigJson ?? "{}");
  config.views = config.views.map((view: Record<string, unknown>) =>
    view.id === "grid" ? change(view) : view,
  );
  await getDb()
    .update(schema.contentDatabases)
    .set({ viewConfigJson: JSON.stringify(config) })
    .where(eq(schema.contentDatabases.id, ids.databaseId));
}

async function formLink(ids: Seeded) {
  const settings = await as(OWNER, () =>
    getSettings.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
  );
  if (!settings.link) throw new Error("The form has no link.");
  return `https://content.example${settings.link.path}`;
}

async function detachWithPrivateNotes(ids: Seeded, pageId: string) {
  await getDb()
    .update(schema.contentForms)
    .set({ canvasDocumentId: null })
    .where(
      and(
        eq(schema.contentForms.databaseId, ids.databaseId),
        eq(schema.contentForms.viewId, ids.viewId),
      ),
    );
  const page = await pageOf(pageId);
  await getDb()
    .update(schema.documents)
    .set({
      content: "Private notes on the acquisition",
      bodyRevision: page.bodyRevision + 1,
    })
    .where(eq(schema.documents.id, pageId));
}

async function deleteViewWithPrivateNotes(ids: Seeded, pageId: string) {
  const rows = await getDb()
    .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, ids.databaseId));
  const config = JSON.parse(rows.at(0)?.viewConfigJson ?? "{}");
  config.views = config.views.filter(
    (view: { id: string }) => view.id !== ids.viewId,
  );
  await getDb()
    .update(schema.contentDatabases)
    .set({ viewConfigJson: JSON.stringify(config) })
    .where(eq(schema.contentDatabases.id, ids.databaseId));
  const page = await pageOf(pageId);
  await getDb()
    .update(schema.documents)
    .set({
      content: "Private notes on the acquisition",
      bodyRevision: page.bodyRevision + 1,
    })
    .where(eq(schema.documents.id, pageId));
}

async function liveChildren(ids: Seeded) {
  const children = await getDb()
    .select({ id: schema.documents.id, trashedAt: schema.documents.trashedAt })
    .from(schema.documents)
    .where(eq(schema.documents.parentId, ids.databaseDocumentId));
  return children
    .filter((child) => child.trashedAt === null && child.id !== ids.rowId)
    .map((child) => child.id);
}

async function setValue(ids: Seeded, propertyId: string, value: unknown) {
  await getDb()
    .insert(schema.documentPropertyValues)
    .values({
      id: `value_${propertyId}_${Math.random().toString(36).slice(2, 8)}`,
      ownerEmail: OWNER,
      documentId: ids.rowId,
      propertyId,
      valueJson: JSON.stringify(value),
    });
}

describe("making a form's page at the same time", () => {
  it("gives two callers with different keys the same one page", async () => {
    const ids = await seedStudy();
    const [first, second] = await Promise.all(
      ["form-page-key-race-a", "form-page-key-race-b"].map((key) =>
        as(OWNER, () =>
          createPage.run({
            databaseId: ids.databaseId,
            viewId: ids.viewId,
            idempotencyKey: key,
          }),
        ),
      ),
    );
    expect(second.documentId).toBe(first.documentId);
    expect(await liveChildren(ids)).toEqual([first.documentId]);
  });

  it("keeps a page another caller attached first and trashes its own", async () => {
    const ids = await seedStudy();
    let winner = "";
    hooks.beforeAttach = async () => {
      const made = await as(OWNER, () =>
        createDocument.run(
          {
            title: "Intake",
            parentId: ids.databaseDocumentId,
            content: "Their page",
          },
          { caller: "tool", userEmail: OWNER },
        ),
      );
      winner = made.id;
      await as(OWNER, () =>
        configureForm(
          {
            databaseId: ids.databaseId,
            viewId: ids.viewId,
            canvasDocumentId: winner,
          },
          { caller: "tool", userEmail: OWNER },
        ),
      );
    };
    const made = await makePage(ids);
    expect(made).toMatchObject({ documentId: winner, created: false });
    expect(await liveChildren(ids)).toEqual([winner]);
  });

  it("replays a retried key whose page was made but never attached", async () => {
    const ids = await seedStudy();
    const run = () =>
      as(OWNER, () =>
        createPage.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          idempotencyKey: "form-page-key-lost-attach",
        }),
      );
    hooks.failAttach = true;
    await expect(run()).rejects.toThrow(/connection dropped/);
    const [orphan] = await liveChildren(ids);
    const retried = await run();
    expect(retried.documentId).toBe(orphan);
    expect(retried.form.pageDocumentId).toBe(orphan);
    expect(await liveChildren(ids)).toEqual([orphan]);
  });

  it("trashes the page it made when the view stopped being a Form view", async () => {
    const ids = await seedStudy();
    hooks.beforeAttach = async () => {
      const rows = await getDb()
        .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, ids.databaseId));
      const config = JSON.parse(rows.at(0)?.viewConfigJson ?? "{}");
      config.views = config.views.filter(
        (view: { id: string }) => view.id !== ids.viewId,
      );
      await getDb()
        .update(schema.contentDatabases)
        .set({ viewConfigJson: JSON.stringify(config) })
        .where(eq(schema.contentDatabases.id, ids.databaseId));
    };
    await expect(makePage(ids)).rejects.toThrow(/form view/);
    expect(await liveChildren(ids)).toEqual([]);
  });
});

describe("a form's question actions stay on the form's page", () => {
  it("won't rename a column the page doesn't ask", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.notesId,
          wording: "Renamed from a form",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "question_not_on_page" });
    expect((await columnOf(ids.notesId))?.name).toBe("Coordinator notes");
  });

  it("won't remove a choice a saved view filters on", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await setViewConfig(ids, (view) => ({
      ...view,
      filters: [
        {
          id: "f1",
          key: ids.armId,
          label: "Study arm",
          operator: "is",
          value: "arm_b",
        },
      ],
    }));
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.armId,
          removeChoices: ["arm_b"],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "OPTION_IN_USE" });
    expect(
      parsePropertyOptions((await columnOf(ids.armId))?.optionsJson).options,
    ).toHaveLength(2);
  });
});

describe("changing a question's kind of answer", () => {
  it("keeps the kind while a saved view filters on its column, even with no answers", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await setViewConfig(ids, (view) => ({
      ...view,
      filters: [
        {
          id: "f1",
          key: ids.armId,
          label: "Study arm",
          operator: "is",
          value: "arm_a",
        },
      ],
    }));
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.armId,
          kind: "text",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "column_in_saved_view" });
    const arm = await columnOf(ids.armId);
    expect(arm?.type).toBe("select");
    expect(parsePropertyOptions(arm?.optionsJson).options).toHaveLength(2);
  });

  it("counts a date with only an end left as an answer", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "When did the study end for you?",
        kind: "date",
      }),
    );
    await setValue(ids, added.column.id, {
      start: "",
      end: "2026-03-02",
      includeTime: false,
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
    ).rejects.toMatchObject({ errorCode: "column_has_answers" });
    expect((await columnOf(added.column.id))?.type).toBe("date");
  });

  it("changes nothing when a rename comes with a kind change it can't make", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await setValue(ids, ids.emailId, "p001@example.com");
    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.emailId,
          wording: "Contact",
          kind: "text",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "column_has_answers" });
    expect(await columnOf(ids.emailId)).toMatchObject({
      name: "Email",
      type: "email",
    });
  });
});

describe("a stale read of a column the form changed", () => {
  it("can't put its old type back or delete the column's answers", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "Nights awake",
        kind: "text",
      }),
    );
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: added.column.id,
        kind: "number",
      }),
    );
    await setValue(ids, added.column.id, 42);

    await expect(
      as(OWNER, () =>
        configureProperty.run({
          id: added.column.id,
          documentId: ids.databaseDocumentId,
          databaseId: ids.databaseId,
          name: "Nights spent awake",
          type: "text",
          expectedType: "text",
          expectedOptions: [],
          options: {},
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "PROPERTY_CHANGED" });
    expect(await columnOf(added.column.id)).toMatchObject({
      name: "Nights awake",
      type: "number",
    });
    const values = await getDb()
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.propertyId, added.column.id));
    expect(values.map((value) => value.valueJson)).toEqual(["42"]);
  });

  it("can't drop a choice it never saw", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        addChoices: ["No light"],
      }),
    );
    await expect(
      as(OWNER, () =>
        configureProperty.run({
          id: ids.armId,
          documentId: ids.databaseDocumentId,
          databaseId: ids.databaseId,
          name: "Light schedule",
          type: "select",
          expectedType: "select",
          expectedOptions: [
            { id: "arm_a", name: "Morning light" },
            { id: "arm_b", name: "Evening light" },
          ],
          options: {
            options: [
              { id: "arm_a", name: "Morning light", color: "yellow" },
              { id: "arm_b", name: "Evening light", color: "blue" },
            ],
          },
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "PROPERTY_CHANGED" });
    expect(
      parsePropertyOptions((await columnOf(ids.armId))?.optionsJson).options,
    ).toHaveLength(3);
  });

  it("still lets a fresh read change the type", async () => {
    const ids = await seedStudy();
    await as(OWNER, () =>
      configureProperty.run({
        id: ids.notesId,
        documentId: ids.databaseDocumentId,
        databaseId: ids.databaseId,
        name: "Coordinator notes",
        type: "number",
        expectedType: "text",
        expectedOptions: [],
        options: {},
      }),
    );
    expect((await columnOf(ids.notesId))?.type).toBe("number");
  });
});

describe("a question's settings saved next to someone else's edit", () => {
  it("keeps the help a collaborator wrote while required was being saved", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    hooks.formRowReads = [
      null,
      async () => {
        const page = await pageOf(made.documentId);
        const block = formPageQuestionBlocks(page.content).find(
          (candidate) => candidate.propertyId === ids.emailId,
        );
        if (!block) throw new Error("The page doesn't ask for the email.");
        await as(OWNER, () =>
          editDocument.run(
            {
              id: made.documentId,
              baseRevision: documentRevisionToken(
                page.bodyRevision,
                page.content,
              ),
              idempotencyKey: "collaborator-help",
              edits: [
                {
                  find: block.raw,
                  replace: formQuestionBlockRaw(block.blockId, {
                    propertyId: ids.emailId,
                    required: true,
                    help: "Your work email is fine.",
                  }),
                },
              ],
            },
            { caller: "tool", userEmail: OWNER },
          ),
        );
      },
    ];
    try {
      await as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.emailId,
          required: false,
        }),
      );
    } finally {
      hooks.formRowReads = undefined;
    }
    const block = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).find((candidate) => candidate.propertyId === ids.emailId);
    expect(block?.raw).toContain("required={false}");
    expect(block?.raw).toContain('help="Your work email is fine."');
  });

  it("reports a save that changed nothing on the page", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const before = (await pageOf(made.documentId)).content;
    hooks.editResult = {
      applied: 0,
      total: 1,
      preservationRequired: { reason: "structure", checkpointId: "cp" },
      receipt: { outcome: "preservation-required" },
    };
    try {
      await expect(
        as(OWNER, () =>
          updateQuestion.run({
            databaseId: ids.databaseId,
            viewId: ids.viewId,
            propertyId: ids.emailId,
            required: false,
          }),
        ),
      ).rejects.toMatchObject({ errorCode: "form_page_not_changed" });
    } finally {
      hooks.editResult = undefined;
    }
    expect((await pageOf(made.documentId)).content).toBe(before);
  });
});

describe("each question edit is its own edit", () => {
  it("asks a column again after its question was taken off the page", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const ask = () =>
      as(OWNER, () =>
        addQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.notesId,
        }),
      );
    await ask();
    const page = await pageOf(made.documentId);
    const block = formPageQuestionBlocks(page.content).find(
      (candidate) => candidate.propertyId === ids.notesId,
    );
    if (!block) throw new Error("The page doesn't ask for the notes.");
    await as(OWNER, () =>
      editDocument.run(
        {
          id: made.documentId,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: "remove-notes-question",
          edits: [{ find: `\n${block.raw}`, replace: "" }],
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );
    await ask();
    expect(
      formPageQuestionBlocks((await pageOf(made.documentId)).content).filter(
        (candidate) => candidate.propertyId === ids.notesId,
      ),
    ).toHaveLength(1);
  });

  it("goes back to an earlier setting, and takes help as long as a question allows", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    for (const required of [false, true, false]) {
      await as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.emailId,
          required,
        }),
      );
    }
    const help = "h".repeat(1_000);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.emailId,
        help,
      }),
    );
    const block = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).find((candidate) => candidate.propertyId === ids.emailId);
    expect(block?.raw).toContain("required={false}");
    expect(block?.raw).toContain(help);
  });
});

describe("a refused question addition", () => {
  it("makes no column when the question it should follow isn't on the page", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const before = (await columnsOf(ids)).length;
    await expect(
      as(OWNER, () =>
        addQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          wording: "Anything else?",
          kind: "text",
          after: "not-a-question",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "question_not_on_page" });
    expect(await columnsOf(ids)).toHaveLength(before);
  });
});

describe("the form's questions for answering it in the app", () => {
  it("are the engine's: each column once, at its first question", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    const copy = formQuestionBlockRaw("form-question-copy", {
      propertyId: ids.emailId,
      required: false,
    });
    await as(OWNER, () =>
      editDocument.run(
        {
          id: made.documentId,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: "duplicate-email-question",
          edits: [{ find: page.content, replace: `${page.content}\n${copy}` }],
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );
    const read = await as(OWNER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    const blocks = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    );
    expect(read.form?.fill).toEqual({
      status: "ready",
      questions: [
        { key: "name", blockId: blocks[0]?.blockId, required: true },
        { key: ids.emailId, blockId: blocks[1]?.blockId, required: true },
        { key: ids.armId, blockId: blocks[2]?.blockId, required: false },
      ],
    });
  });
});

async function addFormView(ids: Seeded, viewId: string) {
  const rows = await getDb()
    .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, ids.databaseId));
  const config = JSON.parse(rows.at(0)?.viewConfigJson ?? "{}");
  config.views.push({ id: viewId, name: "Follow-up", type: "form" });
  await getDb()
    .update(schema.contentDatabases)
    .set({ viewConfigJson: JSON.stringify(config) })
    .where(eq(schema.contentDatabases.id, ids.databaseId));
}

async function appendToPage(documentId: string, text: string, key: string) {
  const page = await pageOf(documentId);
  await as(OWNER, () =>
    editDocument.run(
      {
        id: documentId,
        baseRevision: documentRevisionToken(page.bodyRevision, page.content),
        idempotencyKey: key,
        edits: [{ find: page.content, replace: `${page.content}\n${text}` }],
      },
      { caller: "tool", userEmail: OWNER },
    ),
  );
}

async function orphanKeyedPage(ids: Seeded, key: string) {
  hooks.failAttach = true;
  await expect(
    as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: key,
      }),
    ),
  ).rejects.toThrow(/connection dropped/);
  const [orphan] = await liveChildren(ids);
  if (!orphan) throw new Error("The keyed page wasn't made.");
  return orphan;
}

describe("a retried key whose page lost the race", () => {
  it("keeps the page when another Form view uses it", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-other-view");
    await addFormView(ids, "followup");
    await as(OWNER, () =>
      configureForm(
        {
          databaseId: ids.databaseId,
          viewId: "followup",
          canvasDocumentId: orphan,
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );
    const attached = await makePage(ids);

    const retried = await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-other-view",
      }),
    );
    expect(retried.documentId).toBe(attached.documentId);
    expect((await pageOf(orphan)).trashedAt).toBeNull();
  });

  it("keeps the page once someone wrote on it", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-edited");
    await appendToPage(orphan, "Draft intro for the study", "orphan-intro");
    const attached = await makePage(ids);

    await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-edited",
      }),
    );
    const kept = await pageOf(orphan);
    expect(kept.trashedAt).toBeNull();
    expect(kept.content).toContain("Draft intro for the study");
    expect((await pageOf(attached.documentId)).trashedAt).toBeNull();
  });

  it("keeps the page once someone renamed it", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-renamed");
    await as(OWNER, () =>
      updateDocument.run(
        { id: orphan, title: "Intake, second draft" },
        { caller: "tool", userEmail: OWNER },
      ),
    );
    await makePage(ids);

    await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-renamed",
      }),
    );
    expect(await pageOf(orphan)).toMatchObject({
      trashedAt: null,
      title: "Intake, second draft",
    });
  });

  it("keeps the page while an editor has it open", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-open");
    await tabs.openEditorTab(orphan, OWNER);
    await makePage(ids);

    await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-open",
      }),
    );
    expect((await pageOf(orphan)).trashedAt).toBeNull();
  });

  it("keeps the page an editor opened while cleanup waited for the collection", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-opened-late");
    await makePage(ids);
    hooks.afterCollectionLock = () => tabs.openEditorTab(orphan, OWNER);
    try {
      await as(OWNER, () =>
        createPage.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          idempotencyKey: "form-page-key-opened-late",
        }),
      );
    } finally {
      hooks.afterCollectionLock = undefined;
    }
    expect((await pageOf(orphan)).trashedAt).toBeNull();
  });

  it("keeps the page a collaborative editor saved without changing its body", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-collab-save");
    await makePage(ids);
    const { saveYDocState } = await import("@agent-native/core/collab");
    hooks.afterCollectionLock = () =>
      saveYDocState(orphan, new Uint8Array([0, 0]), "");
    try {
      await as(OWNER, () =>
        createPage.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          idempotencyKey: "form-page-key-collab-save",
        }),
      );
    } finally {
      hooks.afterCollectionLock = undefined;
    }
    const kept = await pageOf(orphan);
    expect(kept.trashedAt).toBeNull();
    expect(kept.liveBodySwitchedAt).toBeNull();
  });

  it("keeps the page while a tab whose presence can't be read has it open", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-unreadable-tab");
    await makePage(ids);
    const { loadAwarenessRowsStrict } =
      await import("@agent-native/core/collab");
    const { getDbExec } = await import("@agent-native/core/db");
    await loadAwarenessRowsStrict(orphan);
    await getDbExec().execute({
      sql: "INSERT INTO _collab_awareness (doc_id, client_id, state, last_seen) VALUES (?, ?, ?, ?)",
      args: [orphan, 11, "{not json", Date.now()],
    });

    await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-unreadable-tab",
      }),
    );
    expect((await pageOf(orphan)).trashedAt).toBeNull();
  });

  it("still trashes the untouched page it made", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-untouched");
    const attached = await makePage(ids);

    await as(OWNER, () =>
      createPage.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        idempotencyKey: "form-page-key-untouched",
      }),
    );
    expect((await pageOf(orphan)).trashedAt).not.toBeNull();
    expect(await liveChildren(ids)).toEqual([attached.documentId]);
  });
});

describe("a stale header or board save", () => {
  it("can't undo a form's rename with a description edit", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.emailId,
        wording: "Your email",
      }),
    );
    await expect(
      as(OWNER, () =>
        configureProperty.run({
          id: ids.emailId,
          documentId: ids.databaseDocumentId,
          databaseId: ids.databaseId,
          name: "Email",
          description: "Where we send appointment reminders",
          type: "email",
          expectedName: "Email",
          expectedType: "email",
          expectedOptions: [],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "PROPERTY_CHANGED" });
    expect(await columnOf(ids.emailId)).toMatchObject({
      name: "Your email",
      description: "",
    });
  });

  it("can't put back a board's choices after the form made the column text", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    const added = await as(OWNER, () =>
      addQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "Shift",
        kind: "select",
        choices: ["Day", "Night"],
      }),
    );
    const read = parsePropertyOptions(
      (await columnOf(added.column.id))?.optionsJson,
    ).options;
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: added.column.id,
        kind: "text",
      }),
    );
    await setValue(ids, added.column.id, "Rotating");

    await expect(
      as(OWNER, () =>
        configureProperty.run({
          id: added.column.id,
          documentId: ids.databaseDocumentId,
          databaseId: ids.databaseId,
          name: "Shift",
          type: "select",
          visibility: "always_show",
          options: {
            options: [
              ...(read ?? []),
              { id: "opt_swing", name: "Swing", color: "gray" },
            ],
          },
          expectedName: "Shift",
          expectedType: "select",
          expectedOptions: (read ?? []).map(({ id, name }) => ({ id, name })),
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "PROPERTY_CHANGED" });
    expect((await columnOf(added.column.id))?.type).toBe("text");
    const values = await getDb()
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.propertyId, added.column.id));
    expect(values.map((value) => value.valueJson)).toEqual([
      JSON.stringify("Rotating"),
    ]);
  });
});

describe("which column a question asks", () => {
  it("is its own propertyId, not one written in its help", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    const arm = formPageQuestionBlocks(page.content).find(
      (block) => block.propertyId === ids.armId,
    );
    if (!arm) throw new Error("The page doesn't ask for the study arm.");
    const handWritten = `<FormQuestion id="${arm.blockId}" help='Pick one, or type propertyId="${ids.notesId}" to ask the coordinator' propertyId="${ids.armId}" required={false} />`;
    await as(OWNER, () =>
      editDocument.run(
        {
          id: made.documentId,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: "hand-written-arm-question",
          edits: [{ find: arm.raw, replace: handWritten }],
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );

    await expect(
      as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.notesId,
          wording: "Renamed through help text",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "question_not_on_page" });
    expect((await columnOf(ids.notesId))?.name).toBe("Coordinator notes");
    await as(OWNER, () =>
      updateQuestion.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        propertyId: ids.armId,
        wording: "Light schedule",
      }),
    );
    expect((await columnOf(ids.armId))?.name).toBe("Light schedule");
  });

  it("is checked again when the rename commits", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    const email = formPageQuestionBlocks(page.content).find(
      (block) => block.propertyId === ids.emailId,
    );
    if (!email) throw new Error("The page doesn't ask for the email.");
    hooks.afterCollectionLock = async (tx) => {
      await (tx as ReturnType<typeof getDb>)
        .update(schema.documents)
        .set({ content: page.content.replace(`\n${email.raw}`, "") })
        .where(eq(schema.documents.id, made.documentId));
    };
    try {
      await expect(
        as(OWNER, () =>
          updateQuestion.run({
            databaseId: ids.databaseId,
            viewId: ids.viewId,
            propertyId: ids.emailId,
            wording: "Contact email",
          }),
        ),
      ).rejects.toMatchObject({ errorCode: "question_not_on_page" });
    } finally {
      hooks.afterCollectionLock = undefined;
    }
    expect((await columnOf(ids.emailId))?.name).toBe("Email");
  });
});

describe("a question's settings that don't land", () => {
  it("aren't reported as saved when the edit was displaced", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const before = (await pageOf(made.documentId)).content;
    hooks.editResult = {
      applied: 1,
      total: 1,
      receipt: { outcome: "displaced-preserved" },
    };
    try {
      await expect(
        as(OWNER, () =>
          updateQuestion.run({
            databaseId: ids.databaseId,
            viewId: ids.viewId,
            propertyId: ids.emailId,
            required: false,
          }),
        ),
      ).rejects.toMatchObject({ errorCode: "form_page_not_changed" });
    } finally {
      hooks.editResult = undefined;
    }
    expect((await pageOf(made.documentId)).content).toBe(before);
  });

  it("are tried again after the page moved past the read", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    hooks.editErrors = [
      new ActionContractError("The document changed after it was read.", {
        errorCode: "STALE_BASE_REVISION",
        statusCode: 409,
      }),
    ];
    try {
      await as(OWNER, () =>
        updateQuestion.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          propertyId: ids.emailId,
          required: false,
        }),
      );
    } finally {
      hooks.editErrors = undefined;
    }
    const block = formPageQuestionBlocks(
      (await pageOf(made.documentId)).content,
    ).find((candidate) => candidate.propertyId === ids.emailId);
    expect(block?.raw).toContain("required={false}");
  });
});

describe("a new question retried with its key", () => {
  it.each([true, false])(
    "makes one column (placeOnPage %s)",
    async (placeOnPage) => {
      const ids = await seedStudy();
      const made = await makePage(ids);
      const input = {
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        wording: "How many naps a week?",
        kind: "number" as const,
        placeOnPage,
        idempotencyKey: `nap-question-${placeOnPage}`,
      };
      const first = await as(OWNER, () => addQuestion.run(input));
      const second = await as(OWNER, () => addQuestion.run(input));

      expect(second.column.id).toBe(first.column.id);
      expect(second.blockId).toBe(first.blockId);
      const naps = (await columnsOf(ids)).filter(
        (column) => column.name === "How many naps a week?",
      );
      expect(naps.map((column) => column.id)).toEqual([first.column.id]);
      expect(
        formPageQuestionBlocks((await pageOf(made.documentId)).content).filter(
          (block) => block.propertyId === first.column.id,
        ),
      ).toHaveLength(placeOnPage ? 1 : 0);
    },
  );
});

describe("the form's questions with its page", () => {
  it("come from the same read as the page body", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    const email = formPageQuestionBlocks(page.content).find(
      (block) => block.propertyId === ids.emailId,
    );
    if (!email) throw new Error("The page doesn't ask for the email.");
    hooks.beforeQuestionsLoad = async () => {
      await getDb()
        .update(schema.documents)
        .set({
          content: page.content.replace(
            email.raw,
            formQuestionBlockRaw("form-question-replaced", {
              propertyId: ids.emailId,
              required: true,
            }),
          ),
        })
        .where(eq(schema.documents.id, made.documentId));
    };
    let read: Awaited<ReturnType<typeof getPage.run>>;
    try {
      read = await as(OWNER, () =>
        getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
      );
    } finally {
      hooks.beforeQuestionsLoad = undefined;
    }
    const body = read.form?.page?.content ?? "";
    const fill = read.form?.fill;
    if (fill?.status !== "ready") throw new Error("The form isn't ready.");
    expect(fill.questions.map((question) => question.blockId)).toEqual(
      formPageQuestionBlocks(body).map((block) => block.blockId),
    );
  });

  it("can't be answered while two questions share a block id", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    const email = formPageQuestionBlocks(page.content).find(
      (block) => block.propertyId === ids.emailId,
    );
    if (!email) throw new Error("The page doesn't ask for the email.");
    await appendToPage(
      made.documentId,
      formQuestionBlockRaw(email.blockId, {
        propertyId: ids.notesId,
        required: true,
      }),
      "same-block-id-question",
    );
    const read = await as(OWNER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(read.form?.fill).toEqual({ status: "unavailable" });

    await expect(
      as(OWNER, () =>
        submitCollectionForm.run({
          databaseId: ids.databaseId,
          viewId: ids.viewId,
          title: "Participant 003",
          propertyValues: {
            [ids.emailId]: "p003@example.com",
            [ids.notesId]: "Prefers mornings",
          },
          idempotencyKey: "collection-key-same-block-id",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "form_unavailable" });
    const link = await formLink(ids);
    await expect(
      as(RESPONDENT, () => getForm.run({ link })),
    ).rejects.toMatchObject({ errorCode: "form_unavailable" });
    await expect(
      as(RESPONDENT, () =>
        submitForm.run({
          link,
          idempotencyKey: "link-key-same-block-id",
          answers: [
            { question: "name", value: "Participant 004" },
            { question: ids.emailId, value: "p004@example.com" },
            { question: ids.notesId, value: "Prefers evenings" },
          ],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "form_unavailable" });
  });

  it("are answered when the page writes them without block ids", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const page = await pageOf(made.documentId);
    await as(OWNER, () =>
      editDocument.run(
        {
          id: made.documentId,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: "questions-without-block-ids",
          edits: [
            {
              find: page.content,
              replace: [
                "Tell us about your sleep.",
                '<FormQuestion propertyId="name" required />',
                `<FormQuestion propertyId="${ids.emailId}" required />`,
                `<FormQuestion propertyId="${ids.notesId}" />`,
              ].join("\n"),
            },
          ],
        },
        { caller: "tool", userEmail: OWNER },
      ),
    );
    expect(
      formPageQuestionBlocks((await pageOf(made.documentId)).content).map(
        (block) => block.blockId,
      ),
    ).toEqual(["", "", ""]);

    const read = await as(OWNER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(read.form?.fill).toEqual({
      status: "ready",
      questions: [
        { key: "name", blockId: null, required: true },
        { key: ids.emailId, blockId: null, required: true },
        { key: ids.notesId, blockId: null, required: false },
      ],
    });

    const submitted = await as(OWNER, () =>
      submitCollectionForm.run({
        databaseId: ids.databaseId,
        viewId: ids.viewId,
        title: "Participant 005",
        propertyValues: {
          [ids.emailId]: "p005@example.com",
          [ids.notesId]: "Prefers mornings",
        },
        idempotencyKey: "collection-key-no-block-ids",
      }),
    );
    expect(submitted.createdDocumentId).toEqual(expect.any(String));

    const link = await formLink(ids);
    const linked = await as(RESPONDENT, () => getForm.run({ link }));
    expect(linked.questions.map((question) => question.key)).toEqual([
      "name",
      ids.emailId,
      ids.notesId,
    ]);
    const answered = await as(RESPONDENT, () =>
      submitForm.run({
        link,
        idempotencyKey: "link-key-no-block-ids",
        answers: [
          { question: "name", value: "Participant 006" },
          { question: ids.emailId, value: "p006@example.com" },
          { question: ids.notesId, value: "Prefers evenings" },
        ],
      }),
    );
    expect(answered).toMatchObject({ outcome: "submitted" });
  });
});

describe("opening a form's page from its Form view", () => {
  it("is offered only to someone the page is shared with", async () => {
    const ids = await seedStudy();
    await makePage(ids);
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: `study_collection_editor_${ids.databaseId}`,
        resourceId: ids.databaseDocumentId,
        principalType: "user",
        principalId: COLLECTION_EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
    const editor = await as(COLLECTION_EDITOR, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(editor.form).toMatchObject({
      canEdit: true,
      page: { canOpen: false },
    });
    const owner = await as(OWNER, () =>
      getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
    );
    expect(owner.form?.page?.canOpen).toBe(true);
  });
});

describe("attaching a page to a second Form view", () => {
  it("is refused when the page went to the trash before the attach locked the collection", async () => {
    const ids = await seedStudy();
    const orphan = await orphanKeyedPage(ids, "form-page-key-attach-race");
    await addFormView(ids, "followup");
    hooks.afterCollectionLock = async (tx) => {
      await (tx as ReturnType<typeof getDb>)
        .update(schema.documents)
        .set({ trashedAt: new Date().toISOString() })
        .where(eq(schema.documents.id, orphan));
    };
    await expect(
      as(OWNER, () =>
        configureForm(
          {
            databaseId: ids.databaseId,
            viewId: "followup",
            canvasDocumentId: orphan,
          },
          { caller: "tool", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "invalid_form_settings" });
    const followup = await as(OWNER, () =>
      getSettings.run({ databaseId: ids.databaseId, viewId: "followup" }),
    );
    expect(followup.canvasDocumentId).toBeNull();
  });
});

describe("a form's page body read while the form lets go of the page", () => {
  it("is the body the form pointed at, never what was written after", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const before = await pageOf(made.documentId);
    hooks.afterFormRowRead = () => detachWithPrivateNotes(ids, made.documentId);
    let read: Awaited<ReturnType<typeof getPage.run>>;
    try {
      read = await as(VIEWER, () =>
        getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
      );
    } finally {
      hooks.afterFormRowRead = undefined;
    }
    expect(JSON.stringify(read)).not.toContain("Private notes");
    expect(read.form).toMatchObject({
      pageDocumentId: made.documentId,
      page: { content: before.content },
    });
  });

  it("is refused through the form's link", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const link = await formLink(ids);
    hooks.beforeQuestionsLoad = () =>
      detachWithPrivateNotes(ids, made.documentId);
    await expect(
      as(RESPONDENT, () => getForm.run({ link })),
    ).rejects.toMatchObject({ errorCode: "form_changed" });
  });
});

describe("a form's page body read while its Form view is deleted", () => {
  it("isn't shown in the collection's Form view", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    hooks.afterAccessCheck = () =>
      deleteViewWithPrivateNotes(ids, made.documentId);
    try {
      await expect(
        as(VIEWER, () =>
          getPage.run({ databaseId: ids.databaseId, viewId: ids.viewId }),
        ),
      ).rejects.toMatchObject({ errorCode: "not_a_form_view" });
    } finally {
      hooks.afterAccessCheck = undefined;
    }
    const settings = await getDb()
      .select({ canvasDocumentId: schema.contentForms.canvasDocumentId })
      .from(schema.contentForms)
      .where(eq(schema.contentForms.databaseId, ids.databaseId));
    expect(settings).toEqual([{ canvasDocumentId: made.documentId }]);
  });

  it("isn't shown through the form's link", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    const link = await formLink(ids);
    hooks.beforeQuestionsLoad = () =>
      deleteViewWithPrivateNotes(ids, made.documentId);
    await expect(
      as(RESPONDENT, () => getForm.run({ link })),
    ).rejects.toMatchObject({ errorCode: "form_unavailable" });
  });
});

describe("a form's page read by someone only the page is shared with", () => {
  it("shows the page and its questions, and nothing else of the collection", async () => {
    const ids = await seedStudy();
    const made = await makePage(ids);
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: `study_page_reader_${ids.databaseId}`,
        resourceId: made.documentId,
        principalType: "user",
        principalId: PAGE_READER,
        role: "viewer",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
    const rows = await getDb()
      .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    const config = JSON.parse(rows.at(0)?.viewConfigJson ?? "{}");
    config.views = config.views.map((view: { id: string }) =>
      view.id === ids.viewId
        ? { ...view, name: "Acquisition of Company X" }
        : view,
    );
    await getDb()
      .update(schema.contentDatabases)
      .set({ viewConfigJson: JSON.stringify(config) })
      .where(eq(schema.contentDatabases.id, ids.databaseId));

    const read = await as(PAGE_READER, () =>
      getPage.run({ documentId: made.documentId }),
    );
    const page = await pageOf(made.documentId);
    expect(Object.keys(read.form ?? {}).sort()).toEqual([
      "canEdit",
      "columns",
      "fill",
      "page",
      "pageAvailable",
      "pageDocumentId",
    ]);
    expect(read.form).toMatchObject({
      pageDocumentId: made.documentId,
      canEdit: false,
      page: { title: "Intake", content: page.content, canOpen: true },
      fill: { status: "ready" },
    });
    expect(read.form?.columns.map((column) => column.id)).toEqual([
      "name",
      ids.emailId,
      ids.armId,
    ]);
    const text = JSON.stringify(read);
    expect(text).not.toContain("Acquisition");
    expect(text).not.toContain(ids.databaseId);
    expect(text).not.toContain(ids.databaseDocumentId);

    const owner = await as(OWNER, () =>
      getPage.run({ documentId: made.documentId }),
    );
    expect(owner.form).toMatchObject({
      databaseId: ids.databaseId,
      viewName: "Acquisition of Company X",
    });
  });
});
