import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ActionRunContext } from "@agent-native/core/action";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { firstRow } from "../server/lib/first-row.js";
import type { ContentDatabaseItem } from "../shared/api.js";
import { contentFormBlockRaw } from "../shared/content-form-block.js";
import { databasePropertyValueText } from "../shared/database-csv-export.js";
import { formQuestionBlockRaw } from "../shared/form-question-block.js";

// guard:allow-unscoped — isolated PGlite fixtures inspect rows directly.

const afterFormRead = vi.hoisted(() => ({
  current: null as (() => Promise<void>) | null,
}));

vi.mock("./_content-forms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_content-forms.js")>();
  return {
    ...actual,
    loadEditableContentForm: async (
      form: Parameters<typeof actual.loadEditableContentForm>[0],
    ) => {
      const loaded = await actual.loadEditableContentForm(form);
      await afterFormRead.current?.();
      return loaded;
    },
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-form-inline-${process.pid}-${Date.now()}.pglite`,
);
const DANA = "dana@sleep-lab.example";
const SAM = "sam@sleep-lab.example";
const PUBLIC_VIEWER =
  "public-0b6f2c1e-8f61-4c1d-9b84-2b7d55a9e3f1@agent-native.local";

type Schema = typeof import("../server/db/schema.js");
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let createDatabase: typeof import("./create-content-database.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let createFormPage: typeof import("./create-content-form-page.js").default;
let configureForm: typeof import("./configure-content-form.js").default;
let getForm: typeof import("./get-content-form.js").default;
let submitForm: typeof import("./submit-content-form.js").default;
let locateForm: typeof import("./get-content-form-location.js").default;
let showAnswers: typeof import("./show-content-form-answers.js").default;
let updateView: typeof import("./update-content-database-view.js").default;
let createDocument: typeof import("./create-document.js").default;
let getDocument: typeof import("./get-document.js").default;
let databaseUtils: typeof import("./_database-utils.js");
let flood: typeof import("./_content-form-flood.js");

const http: ActionRunContext = { caller: "http" };

function as<T>(userEmail: string | null, run: () => Promise<T>): Promise<T> {
  return Promise.resolve(
    runWithRequestContext(
      userEmail ? { userEmail, orgScope: "personal" } : {},
      run,
    ),
  );
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  createDatabase = (await import("./create-content-database.js")).default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  createFormPage = (await import("./create-content-form-page.js")).default;
  configureForm = (await import("./configure-content-form.js")).default;
  getForm = (await import("./get-content-form.js")).default;
  submitForm = (await import("./submit-content-form.js")).default;
  locateForm = (await import("./get-content-form-location.js")).default;
  showAnswers = (await import("./show-content-form-answers.js")).default;
  updateView = (await import("./update-content-database-view.js")).default;
  createDocument = (await import("./create-document.js")).default;
  getDocument = (await import("./get-document.js")).default;
  databaseUtils = await import("./_database-utils.js");
  flood = await import("./_content-form-flood.js");
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  flood.resetContentFormFloodForTests();
  afterFormRead.current = null;
});

async function study() {
  const created = await as(DANA, () =>
    createDatabase.run({ title: "Sleep study participants" }),
  );
  const databaseId = created.database.id;
  const databaseDocumentId = created.database.documentId;
  const property = await as(DANA, () =>
    configureProperty.run({
      documentId: databaseDocumentId,
      databaseId,
      name: "Clinician notes",
      type: "text",
    }),
  );
  const notesId = property.properties.find(
    (candidate) => candidate.definition.name === "Clinician notes",
  )?.definition.id;
  await as(DANA, () =>
    updateView.run({
      databaseId,
      viewConfig: {
        activeViewId: "default",
        views: [
          { id: "default", name: "Triage board", type: "table" },
          { id: "intake", name: "Sleep study intake", type: "form" },
        ],
      },
    }),
  );
  const page = await as(DANA, () =>
    createFormPage.run({ databaseId, viewId: "intake" }),
  );
  await getDb()
    .update(schema.documents)
    .set({
      content: [
        "Welcome to the sleep study.",
        formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
      ].join("\n\n"),
    })
    .where(eq(schema.documents.id, page.documentId));
  const settings = await as(DANA, () =>
    configureForm.run({ databaseId, viewId: "intake", audience: "anonymous" }),
  );
  if (!settings.link || !notesId) throw new Error("The study wasn't set up.");
  return {
    databaseId,
    databaseDocumentId,
    canvasDocumentId: page.documentId,
    notesId,
    token: settings.link.token,
  };
}

type Study = Awaited<ReturnType<typeof study>>;

async function formColumnId(ids: Study) {
  const rows = await getDb()
    .select({ id: schema.documentPropertyDefinitions.id })
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, ids.databaseId),
        eq(schema.documentPropertyDefinitions.type, "form_response"),
      ),
    );
  return rows.map((row) => row.id);
}

async function removeFormColumn(ids: Study) {
  await getDb()
    .delete(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, ids.databaseId),
        eq(schema.documentPropertyDefinitions.type, "form_response"),
      ),
    );
}

async function answer(
  ids: Study,
  sender: string | null,
  name: string,
  key: string,
) {
  const sent = await as(sender, () =>
    submitForm.run(
      {
        link: ids.token,
        idempotencyKey: key,
        answers: [{ question: "name", value: name }],
      },
      http,
    ),
  );
  if (sent.outcome !== "submitted") throw new Error("The answer wasn't sent.");
  return sent.receipt;
}

function formValue(item: ContentDatabaseItem | undefined, columnId: string) {
  return item?.properties.find(
    (property) => property.definition.id === columnId,
  )?.value;
}

async function viewIds(ids: Study) {
  const database = firstRow(
    await getDb()
      .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId)),
  );
  const config = JSON.parse(database?.viewConfigJson ?? "{}") as {
    views?: Array<{ id: string }>;
  };
  return (config.views ?? []).map((view) => view.id);
}

describe("a form on a page, read by someone who can't see its collection", () => {
  it("gets the form through the page's block and nothing of the collection", async () => {
    const ids = await study();
    const host = await as(DANA, () =>
      createDocument.run({
        title: "Sleep study: project page",
        content: [
          "Recruits answer the intake form below.",
          contentFormBlockRaw("content-form-1", { link: ids.token }),
        ].join("\n\n"),
      }),
    );
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: `share-${host.id}`,
        resourceId: host.id,
        principalType: "user",
        principalId: SAM,
        role: "viewer",
        createdBy: DANA,
        createdAt: new Date().toISOString(),
      });

    const page = await as(SAM, () => getDocument.run({ id: host.id }, http));
    const read = await as(SAM, () =>
      getForm.run({ link: ids.token, answeringAs: "anonymous" }, http),
    );
    const location = await as(SAM, () =>
      locateForm.run({ link: ids.token }, http),
    );
    const seen = JSON.stringify({ page, read, location });

    expect(page.content).toContain(`link="${ids.token}"`);
    expect(read.title).toBe("Sleep study intake");
    expect(read.questions.map((question) => question.key)).toEqual(["name"]);
    expect(location).toBeNull();
    for (const hidden of [
      ids.databaseId,
      ids.databaseDocumentId,
      ids.canvasDocumentId,
      ids.notesId,
      "Sleep study participants",
      "Triage board",
      "Clinician notes",
      DANA,
    ]) {
      expect(seen).not.toContain(hidden);
    }
  });

  it("says whether the page a block sits on is the form's own page, to any reader, naming no page", async () => {
    const ids = await study();

    const onItsPage = await as(null, () =>
      getForm.run(
        {
          link: ids.token,
          answeringAs: "anonymous",
          hostDocumentId: ids.canvasDocumentId,
        },
        http,
      ),
    );
    const onAnotherPage = await as(SAM, () =>
      getForm.run(
        {
          link: ids.token,
          answeringAs: "anonymous",
          hostDocumentId: "sleep-study-project-page",
        },
        http,
      ),
    );
    const onTheLinkPage = await as(null, () =>
      getForm.run({ link: ids.token, answeringAs: "anonymous" }, http),
    );

    expect(onItsPage.hostIsFormPage).toBe(true);
    expect(onAnotherPage.hostIsFormPage).toBe(false);
    expect(onTheLinkPage.hostIsFormPage).toBe(false);
    expect(JSON.stringify(onItsPage)).not.toContain(ids.canvasDocumentId);
  });

  it("tells the collection's editors where the form lives, and nobody else", async () => {
    const ids = await study();

    const forDana = await as(DANA, () =>
      locateForm.run({ link: ids.token }, http),
    );
    const forSam = await as(SAM, () =>
      locateForm.run({ link: ids.token }, http),
    );

    expect(forDana).toEqual({
      databaseId: ids.databaseId,
      databaseDocumentId: ids.databaseDocumentId,
      viewId: "intake",
      viewName: "Sleep study intake",
      canvasDocumentId: ids.canvasDocumentId,
    });
    expect(forSam).toBeNull();
  });

  it("asks a public page's visitor to sign in to a signed-in form instead of answering as the page's visitor id", async () => {
    const ids = await study();
    await as(DANA, () =>
      configureForm.run({
        databaseId: ids.databaseId,
        viewId: "intake",
        audience: "signed_in",
      }),
    );

    await expect(
      as(PUBLIC_VIEWER, () =>
        getForm.run({ link: ids.token, answeringAs: "anonymous" }, http),
      ),
    ).rejects.toMatchObject({ errorCode: "sign_in_required" });
    await expect(
      as(PUBLIC_VIEWER, () =>
        submitForm.run(
          {
            link: ids.token,
            idempotencyKey: "public-viewer-answer-1",
            answers: [{ question: "name", value: "Visitor" }],
          },
          http,
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "sign_in_required" });
  });
});

describe("the collection's Form column", () => {
  it("is added once, when the form's page is made", async () => {
    const ids = await study();
    await as(DANA, () =>
      createFormPage.run({ databaseId: ids.databaseId, viewId: "intake" }),
    );
    expect(await formColumnId(ids)).toHaveLength(1);
  });

  it("is put back when a form made before it opens its existing page", async () => {
    const ids = await study();
    await removeFormColumn(ids);
    expect(await formColumnId(ids)).toHaveLength(0);

    const opened = await as(DANA, () =>
      createFormPage.run({ databaseId: ids.databaseId, viewId: "intake" }),
    );

    expect(opened).toMatchObject({
      documentId: ids.canvasDocumentId,
      created: false,
    });
    expect(await formColumnId(ids)).toHaveLength(1);
  });

  it("is added once when the form's settings attach its page", async () => {
    const ids = await study();
    await removeFormColumn(ids);
    const attach = () =>
      as(DANA, () =>
        configureForm.run({
          databaseId: ids.databaseId,
          viewId: "intake",
          canvasDocumentId: ids.canvasDocumentId,
        }),
      );

    await attach();
    const added = await formColumnId(ids);
    await attach();

    expect(added).toHaveLength(1);
    expect(await formColumnId(ids)).toEqual(added);
  });

  it("takes the next free name when the collection has its own Form property, which formulas keep reading", async () => {
    const created = await as(DANA, () =>
      createDatabase.run({ title: "Clinic referrals" }),
    );
    const databaseId = created.database.id;
    const databaseDocumentId = created.database.documentId;
    const own = await as(DANA, () =>
      configureProperty.run({
        documentId: databaseDocumentId,
        databaseId,
        name: "Form",
        type: "text",
      }),
    );
    const ownFormId = own.properties.find(
      (property) => property.definition.name === "Form",
    )?.definition.id;
    const echoId = `referral-echo-${databaseId}`;
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documentPropertyDefinitions)
      .values({
        id: echoId,
        ownerEmail: DANA,
        databaseId,
        name: "Referral form",
        type: "formula",
        optionsJson: JSON.stringify({ formula: "{Form}" }),
        position: 50,
        createdAt: now,
        updatedAt: now,
      });
    if (!ownFormId) throw new Error("The Form property wasn't made.");
    await getDb()
      .insert(schema.documents)
      .values({
        id: `referral-${databaseId}`,
        ownerEmail: DANA,
        parentId: databaseDocumentId,
        title: "Ada",
        content: "",
        createdAt: now,
        updatedAt: now,
      });
    await getDb()
      .insert(schema.contentDatabaseItems)
      .values({
        id: `referral-item-${databaseId}`,
        ownerEmail: DANA,
        databaseId,
        documentId: `referral-${databaseId}`,
        position: 0,
      });
    await getDb()
      .insert(schema.documentPropertyValues)
      .values({
        id: `referral-form-${databaseId}`,
        ownerEmail: DANA,
        documentId: `referral-${databaseId}`,
        propertyId: ownFormId,
        valueJson: JSON.stringify("GP-12"),
        createdAt: now,
        updatedAt: now,
      });
    await as(DANA, () =>
      updateView.run({
        databaseId,
        viewConfig: {
          activeViewId: "default",
          views: [
            { id: "default", name: "Referrals", type: "table" },
            { id: "intake", name: "Referral intake", type: "form" },
          ],
        },
      }),
    );

    await as(DANA, () => createFormPage.run({ databaseId, viewId: "intake" }));
    const shown = await as(DANA, () =>
      showAnswers.run({ databaseId, viewId: "intake" }),
    );
    const response = await as(DANA, () =>
      databaseUtils.getContentDatabaseResponse(databaseId),
    );
    const byName = new Map(
      response.properties.map((property) => [
        property.definition.name,
        property.definition,
      ]),
    );
    const views = response.database.viewConfig.views;

    expect(byName.get("Form")).toMatchObject({ id: ownFormId, type: "text" });
    expect(byName.get("Form 2")).toMatchObject({
      id: shown.formColumnId,
      type: "form_response",
    });
    expect(
      response.items[0]?.properties.find(
        (property) => property.definition.id === echoId,
      )?.value,
    ).toBe("GP-12");
    expect(
      views.find((view) => view.id === shown.answersViewId)?.filters,
    ).toEqual([
      {
        key: shown.formColumnId,
        label: "Form 2",
        operator: "contains",
        value: "intake",
      },
    ]);
  });

  it("says which form a record came through and how its sender was known, and anonymous says only that", async () => {
    const ids = await study();
    const [columnId = ""] = await formColumnId(ids);
    const anonymous = await answer(ids, SAM, "Robin", "anon-answer-0001");
    await as(DANA, () =>
      configureForm.run({
        databaseId: ids.databaseId,
        viewId: "intake",
        audience: "signed_in",
      }),
    );
    const signedIn = await answer(ids, SAM, "Sam", "signed-answer-0001");

    const response = await as(DANA, () =>
      databaseUtils.getContentDatabaseResponse(ids.databaseId),
    );
    const byDocument = new Map(
      response.items.map((item) => [item.document.id, item]),
    );
    const anonymousItem = byDocument.get(anonymous.record.documentId);
    const definition = response.properties.find(
      (property) => property.definition.id === columnId,
    );

    expect(formValue(anonymousItem, columnId)).toEqual([
      "intake",
      "Sleep study intake",
      "anonymous",
    ]);
    expect(JSON.stringify(anonymousItem)).not.toContain(SAM);
    expect(
      formValue(byDocument.get(signedIn.record.documentId), columnId),
    ).toEqual(["intake", "Sleep study intake", SAM]);
    expect(
      definition &&
        databasePropertyValueText(
          definition,
          formValue(anonymousItem, columnId),
        ),
    ).toBe("Sleep study intake · anonymous");
  });

  it("filters a view to one form's answers", async () => {
    const ids = await study();
    const [columnId = ""] = await formColumnId(ids);
    const sent = await answer(ids, null, "Robin", "filter-answer-0001");
    await getDb()
      .insert(schema.documents)
      .values({
        id: `typed-${ids.databaseId}`,
        ownerEmail: DANA,
        parentId: ids.databaseDocumentId,
        title: "Typed in the table",
        content: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    await getDb()
      .insert(schema.contentDatabaseItems)
      .values({
        id: `typed-item-${ids.databaseId}`,
        ownerEmail: DANA,
        databaseId: ids.databaseId,
        documentId: `typed-${ids.databaseId}`,
        position: 99,
      });

    const filtered = await as(DANA, () =>
      databaseUtils.getContentDatabaseResponse(ids.databaseId, {
        tableQuery: {
          search: "",
          filters: [
            {
              key: columnId,
              label: "Form",
              operator: "contains",
              value: "intake",
            },
          ],
          sorts: [],
          filterMode: "and",
        },
      }),
    );

    expect(filtered.items.map((item) => item.document.id)).toEqual([
      sent.record.documentId,
    ]);
  });
});

describe("See answers", () => {
  it("adds one table view filtered to the form, and reuses it after", async () => {
    const ids = await study();
    const [columnId] = await formColumnId(ids);

    const first = await as(DANA, () =>
      showAnswers.run({
        databaseId: ids.databaseId,
        viewId: "intake",
        name: "Intake answers",
      }),
    );
    const again = await as(DANA, () =>
      showAnswers.run({ databaseId: ids.databaseId, viewId: "intake" }),
    );
    const database = firstRow(
      await getDb()
        .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, ids.databaseId)),
    );
    const views = JSON.parse(database?.viewConfigJson ?? "{}").views as Array<{
      id: string;
      name: string;
      type: string;
      filters: unknown[];
    }>;

    expect(first).toMatchObject({
      databaseId: ids.databaseId,
      databaseDocumentId: ids.databaseDocumentId,
      formColumnId: columnId,
      created: true,
    });
    expect(again).toMatchObject({
      answersViewId: first.answersViewId,
      created: false,
    });
    expect(views.find((view) => view.id === first.answersViewId)).toEqual(
      expect.objectContaining({
        name: "Intake answers",
        type: "table",
        filters: [
          {
            key: columnId,
            label: "Form",
            operator: "contains",
            value: "intake",
          },
        ],
      }),
    );
  });

  it("makes no view for a form removed while it was opening, and refuses as for any removed form", async () => {
    const ids = await study();
    const before = await viewIds(ids);
    afterFormRead.current = async () => {
      afterFormRead.current = null;
      const database = firstRow(
        await getDb()
          .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
          .from(schema.contentDatabases)
          .where(eq(schema.contentDatabases.id, ids.databaseId)),
      );
      const config = JSON.parse(database?.viewConfigJson ?? "{}") as {
        views?: Array<{ id: string }>;
      };
      await getDb()
        .update(schema.contentDatabases)
        .set({
          viewConfigJson: JSON.stringify({
            ...config,
            views: (config.views ?? []).filter((view) => view.id !== "intake"),
          }),
        })
        .where(eq(schema.contentDatabases.id, ids.databaseId));
    };

    await expect(
      as(DANA, () =>
        showAnswers.run({ databaseId: ids.databaseId, viewId: "intake" }),
      ),
    ).rejects.toMatchObject({ errorCode: "not_a_form_view" });
    expect(await viewIds(ids)).toEqual(
      before.filter((viewId) => viewId !== "intake"),
    );
  });

  it("is refused to someone who can't edit the collection", async () => {
    const ids = await study();
    await expect(
      as(SAM, () =>
        showAnswers.run({ databaseId: ids.databaseId, viewId: "intake" }),
      ),
    ).rejects.toThrow();
  });

  it("writes nothing for a collection moved to another workspace while it was opening", async () => {
    const ids = await study();
    await removeFormColumn(ids);
    const before = await viewIds(ids);
    afterFormRead.current = async () => {
      afterFormRead.current = null;
      await getDb()
        .update(schema.contentDatabases)
        .set({ spaceId: "space_another_lab" })
        .where(eq(schema.contentDatabases.id, ids.databaseId));
    };

    await expect(
      as(DANA, () =>
        showAnswers.run({ databaseId: ids.databaseId, viewId: "intake" }),
      ),
    ).rejects.toMatchObject({ errorCode: "DATABASE_MOVED" });
    expect(await viewIds(ids)).toEqual(before);
    expect(await formColumnId(ids)).toHaveLength(0);
  });

  it("writes nothing for someone whose edit access ends while it was opening", async () => {
    const ids = await study();
    await removeFormColumn(ids);
    const shareId = `share-${ids.databaseDocumentId}-sam`;
    await getDb().insert(schema.documentShares).values({
      id: shareId,
      resourceId: ids.databaseDocumentId,
      principalType: "user",
      principalId: SAM,
      role: "editor",
      createdBy: DANA,
      createdAt: new Date().toISOString(),
    });
    const before = await viewIds(ids);
    afterFormRead.current = async () => {
      afterFormRead.current = null;
      await getDb()
        .delete(schema.documentShares)
        .where(eq(schema.documentShares.id, shareId));
    };

    await expect(
      as(SAM, () =>
        showAnswers.run({ databaseId: ids.databaseId, viewId: "intake" }),
      ),
    ).rejects.toThrow("Requires editor role");
    expect(await viewIds(ids)).toEqual(before);
    expect(await formColumnId(ids)).toHaveLength(0);
  });

  it("takes an outside agent over MCP from a form's link to the view of its answers", async () => {
    const ids = await study();
    const agent: ActionRunContext = { caller: "mcp", userEmail: DANA };

    const location = await as(DANA, () =>
      locateForm.run({ link: ids.token }, agent),
    );
    const shown = await as(DANA, () =>
      showAnswers.run(
        {
          databaseId: location?.databaseId ?? "",
          viewId: location?.viewId ?? "",
        },
        agent,
      ),
    );

    expect(location).toMatchObject({
      databaseId: ids.databaseId,
      viewId: "intake",
    });
    expect(shown).toMatchObject({
      databaseId: ids.databaseId,
      created: true,
    });
    expect(await viewIds(ids)).toContain(shown.answersViewId);
  });
});
