import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ActionRunContext } from "@agent-native/core/action";
import {
  appStateSessionIdForUser,
  appStateDelete,
  appStateGet,
} from "@agent-native/core/application-state";
import { getDbExec } from "@agent-native/core/db";
import { subscribe, unsubscribe } from "@agent-native/core/event-bus";
import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { contentRecordAutomationGate } from "../server/lib/content-record-automation-gate.js";
import {
  CONTENT_FORM_ANSWERS_PER_HOUR,
  CONTENT_RECORD_CREATED_EVENT,
  type ContentRecordCreatedPayload,
} from "../server/lib/content-record-events.js";
import { firstRow } from "../server/lib/first-row.js";
import { formQuestionBlockRaw } from "../shared/form-question-block.js";

// guard:allow-unscoped — isolated PGlite fixtures inspect rows directly.

const refreshSignal = vi.hoisted(() => ({ fails: false }));

vi.mock("@agent-native/core/application-state", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/application-state")
    >();
  return {
    ...actual,
    writeAppState: async (...args: Parameters<typeof actual.writeAppState>) => {
      if (refreshSignal.fails && args[0] === "refresh-signal") {
        throw new Error("The refresh signal could not be written.");
      }
      return actual.writeAppState(...args);
    },
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-record-events-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "dana@sleep-lab.example";
const TEAMMATE = "sam@sleep-lab.example";
const LAB_ORG = "org_sleep_lab";
const ownerPersonal = appStateSessionIdForUser(OWNER, null);
const ownerOrg = appStateSessionIdForUser(OWNER, LAB_ORG);
async function clearRefreshSignals() {
  for (const session of [ownerPersonal, ownerOrg])
    await appStateDelete(session, "refresh-signal");
}

type Schema = typeof import("../server/db/schema.js");
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let createDatabase: typeof import("./create-content-database.js").default;
let createInlineDatabase: typeof import("./create-inline-content-database.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let addRow: typeof import("./add-database-item.js").default;
let upsertRow: typeof import("./upsert-database-item-by-key.js").default;
let duplicateRow: typeof import("./duplicate-database-item.js").default;
let duplicateRows: typeof import("./duplicate-database-items.js").default;
let createDocument: typeof import("./create-document.js").default;
let configureForm: typeof import("./configure-content-form.js").default;
let submitForm: typeof import("./submit-content-form.js").default;
let saveDraft: typeof import("./save-content-form-draft.js").default;
let submitCollectionForm: typeof import("./submit-content-database-form.js").default;
let flood: typeof import("./_content-form-flood.js");

const heard: Array<{ payload: ContentRecordCreatedPayload; owner?: string }> =
  [];
let subscription = "";

const app: ActionRunContext = { caller: "http" };
const agent: ActionRunContext = { caller: "tool" };
const automationRun: ActionRunContext = {
  caller: "tool",
  automation: {
    triggerId: "automation_enrich",
    triggerName: "Enrich new participants",
  },
};

function as<T>(userEmail: string | null, run: () => Promise<T>): Promise<T> {
  return Promise.resolve(
    runWithRequestContext(
      userEmail ? { userEmail, orgScope: "personal" } : {},
      run,
    ),
  );
}

function fromSlack<T>(run: () => Promise<T>): Promise<T> {
  return Promise.resolve(
    runWithRequestContext(
      {
        userEmail: OWNER,
        orgScope: "personal",
        integration: {
          taskId: "slack-task",
          incoming: {
            platform: "slack",
            externalThreadId: "C1:1700000000.000100",
            text: "New participant: Ada",
            senderId: "U1",
            platformContext: {},
            timestamp: Date.now(),
          },
        } as never,
      },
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
  createInlineDatabase = (await import("./create-inline-content-database.js"))
    .default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  getDatabase = (await import("./get-content-database.js")).default;
  addRow = (await import("./add-database-item.js")).default;
  upsertRow = (await import("./upsert-database-item-by-key.js")).default;
  duplicateRow = (await import("./duplicate-database-item.js")).default;
  duplicateRows = (await import("./duplicate-database-items.js")).default;
  createDocument = (await import("./create-document.js")).default;
  configureForm = (await import("./configure-content-form.js")).default;
  submitForm = (await import("./submit-content-form.js")).default;
  saveDraft = (await import("./save-content-form-draft.js")).default;
  submitCollectionForm = (await import("./submit-content-database-form.js"))
    .default;
  flood = await import("./_content-form-flood.js");
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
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
    args: [LAB_ORG, "Sleep lab", OWNER, Date.now()],
  });
  await getDbExec().execute({
    sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5), ($6, $2, $7, $8, $5)",
    args: [
      "sleep-lab-owner",
      LAB_ORG,
      OWNER,
      "owner",
      Date.now(),
      "sleep-lab-teammate",
      TEAMMATE,
      "member",
    ],
  });
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  heard.length = 0;
  flood.resetContentFormFloodForTests();
  subscription = subscribe(CONTENT_RECORD_CREATED_EVENT, (payload, meta) => {
    heard.push({
      payload: payload as ContentRecordCreatedPayload,
      ...(meta.owner ? { owner: meta.owner } : {}),
    });
  });
});

afterEach(() => {
  unsubscribe(subscription);
  refreshSignal.fails = false;
});

async function collection(title = "Sleep study participants") {
  const created = await as(OWNER, () => createDatabase.run({ title }));
  return {
    databaseId: created.database.id,
    databaseDocumentId: created.database.documentId,
  };
}

type Collection = Awaited<ReturnType<typeof collection>>;

async function envelope(ids: Collection, idempotencyKey: string) {
  const response = await as(OWNER, () =>
    getDatabase.run({ databaseId: ids.databaseId }),
  );
  if (!("database" in response) || !response.mutationContract) {
    throw new Error("The collection has no mutation contract.");
  }
  const contract = response.mutationContract;
  return {
    target: {
      spaceId: contract.target.spaceId,
      databaseId: contract.target.databaseId,
      databaseDocumentId: contract.target.databaseDocumentId,
    },
    expectedSchemaRevision: contract.schemaRevision,
    idempotencyKey,
  };
}

async function addProperty(
  ids: Collection,
  name: string,
  type: "text" | "date",
  naturalKey = false,
) {
  const response = await as(OWNER, () =>
    configureProperty.run({
      documentId: ids.databaseDocumentId,
      databaseId: ids.databaseId,
      name,
      type,
      ...(naturalKey ? { naturalKey } : {}),
    }),
  );
  const property = response.properties.find(
    (candidate) => candidate.definition.name === name,
  );
  if (!property) throw new Error(`Property ${name} was not created.`);
  return property.definition.id;
}

async function withForm(
  ids: Collection,
  bedtimeId: string,
  audience: "anonymous" | "signed_in" | "organization" = "anonymous",
) {
  const db = getDb();
  const database = firstRow(
    await db
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId)),
  );
  if (!database) throw new Error("The collection is missing.");
  const viewConfig = JSON.parse(database.viewConfigJson) as {
    views?: unknown[];
  };
  await db
    .update(schema.contentDatabases)
    .set({
      viewConfigJson: JSON.stringify({
        ...viewConfig,
        views: [
          ...(viewConfig.views ?? []),
          { id: "intake", name: "Intake", type: "form" },
        ],
      }),
    })
    .where(eq(schema.contentDatabases.id, ids.databaseId));
  const canvasDocumentId = `intake_canvas_${Math.random().toString(36).slice(2, 9)}`;
  const now = new Date().toISOString();
  await db.insert(schema.documents).values({
    id: canvasDocumentId,
    spaceId: database.spaceId,
    ownerEmail: OWNER,
    parentId: ids.databaseDocumentId,
    title: "Sleep study intake",
    content: [
      "Welcome to the sleep study.",
      formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
      formQuestionBlockRaw("q-bedtime", {
        propertyId: bedtimeId,
        required: false,
      }),
    ].join("\n\n"),
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  const settings = await as(OWNER, () =>
    configureForm.run({
      databaseId: ids.databaseId,
      viewId: "intake",
      canvasDocumentId,
      audience,
    }),
  );
  if (!settings.link) throw new Error("The form has no link.");
  return { viewId: "intake", link: settings.link.token };
}

async function earlierAnswers(
  ids: Collection,
  viewId: string,
  count: number,
  minutesAgo: number,
) {
  const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  await getDb()
    .insert(schema.contentFormSubmissions)
    .values(
      Array.from({ length: count }, (_, index) => {
        const id = `${ids.databaseId}-${minutesAgo}-${index}`;
        return {
          id,
          databaseId: ids.databaseId,
          viewId,
          documentId: `${id}-page`,
          itemId: `${id}-item`,
          channel: "link",
          senderKind: "anonymous",
          senderEmail: null,
          idempotencyKey: `${id}-key`,
          answersDigest: "digest",
          receiptJson: "{}",
          createdAt,
        };
      }),
    );
}

async function answerThroughLink(
  sender: string | null,
  link: string,
  idempotencyKey: string,
) {
  const sent = await as(sender, () =>
    submitForm.run(
      { link, idempotencyKey, answers: [{ question: "name", value: "Ada" }] },
      app,
    ),
  );
  if (sent.outcome !== "submitted") throw new Error("The answer wasn't sent.");
  const event = heard.find(
    (candidate) => candidate.payload.itemId === sent.receipt.record.itemId,
  );
  if (!event) throw new Error("No event was sent for the answer.");
  return event.payload;
}

function heardFor(ids: Collection) {
  return heard.filter((event) => event.payload.databaseId === ids.databaseId);
}

async function itemCount(ids: Collection) {
  return (
    await getDb()
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, ids.databaseId))
  ).length;
}

describe("content.record.created", () => {
  it("is sent once for a row a person adds in the table, after the row is saved, naming only the collection and the record", async () => {
    const ids = await collection();
    const call = await envelope(ids, "table-row-1");
    const result = await as(OWNER, () =>
      addRow.run({ ...call, title: "Ada" }, app),
    );

    const events = heardFor(ids);
    expect(events).toEqual([
      {
        owner: OWNER,
        payload: {
          databaseId: ids.databaseId,
          databaseDocumentId: ids.databaseDocumentId,
          orgId: null,
          itemId: result.receipt.row.itemId,
          documentId: result.receipt.row.documentId,
          origin: "app",
          form: null,
        },
      },
    ]);
    const saved = firstRow(
      await getDb()
        .select({ id: schema.contentDatabaseItems.id })
        .from(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.id, result.receipt.row.itemId)),
    );
    expect(saved?.id).toBe(result.receipt.row.itemId);
    expect(JSON.stringify(events)).not.toContain("Ada");
  });

  it("names an agent's add as the agent's, and sends nothing when the agent resends the same key", async () => {
    const ids = await collection();
    const call = await envelope(ids, "agent-row-1");
    const first = await as(OWNER, () =>
      addRow.run({ ...call, title: "Grace" }, agent),
    );
    const again = await as(OWNER, () =>
      addRow.run({ ...call, title: "Grace" }, agent),
    );

    expect(again.receipt.row.itemId).toBe(first.receipt.row.itemId);
    expect(heardFor(ids).map((event) => event.payload)).toEqual([
      expect.objectContaining({
        itemId: first.receipt.row.itemId,
        origin: "agent",
        form: null,
      }),
    ]);
  });

  it("names a record an automation run adds or copies as the automation's", async () => {
    const ids = await collection();
    const call = await envelope(ids, "automation-row-1");
    const added = await as(OWNER, () =>
      addRow.run({ ...call, title: "Follow up with Ada" }, automationRun),
    );
    const copied = await as(OWNER, () =>
      duplicateRow.run({ itemId: added.receipt.row.itemId }, automationRun),
    );

    expect(heardFor(ids).map((event) => event.payload)).toEqual([
      expect.objectContaining({
        itemId: added.receipt.row.itemId,
        origin: "automation",
      }),
      expect.objectContaining({
        itemId: copied.duplicatedItemId,
        origin: "automation",
      }),
    ]);
  });

  it("is sent when an upsert makes a record, and not when it updates one", async () => {
    const ids = await collection();
    const emailId = await addProperty(ids, "Participant email", "text", true);
    const makeCall = await envelope(ids, "upsert-1");
    const made = await as(OWNER, () =>
      upsertRow.run(
        {
          ...makeCall,
          keyValue: "ada@example.com",
          expectedRowRevision: null,
          title: "Ada",
        },
        agent,
      ),
    );
    const updateCall = await envelope(ids, "upsert-2");
    await as(OWNER, () =>
      upsertRow.run(
        {
          ...updateCall,
          keyValue: "ada@example.com",
          expectedRowRevision: made.receipt.row.rowRevision,
          title: "Ada Lovelace",
        },
        agent,
      ),
    );

    expect(emailId).toBeTruthy();
    expect(heardFor(ids).map((event) => event.payload.itemId)).toEqual([
      made.receipt.row.itemId,
    ]);
  });

  it("is sent for each copy a duplicate makes", async () => {
    const ids = await collection();
    const call = await envelope(ids, "dup-source");
    const original = await as(OWNER, () =>
      addRow.run({ ...call, title: "Ada" }, app),
    );
    heard.length = 0;
    const one = await as(OWNER, () =>
      duplicateRow.run({ itemId: original.receipt.row.itemId }, app),
    );
    const many = await as(OWNER, () =>
      duplicateRows.run(
        {
          databaseId: ids.databaseId,
          itemIds: [original.receipt.row.itemId, one.duplicatedItemId],
        },
        app,
      ),
    );

    const events = heardFor(ids).map((event) => event.payload);
    expect(events.map((event) => event.origin)).toEqual([
      "duplicate",
      "duplicate",
      "duplicate",
    ]);
    expect(events.map((event) => event.itemId).sort()).toEqual(
      [
        one.duplicatedItemId,
        ...(many.duplicatedItems ?? []).map((item) => item.id),
      ].sort(),
    );
  });

  it("is sent for each row a page table brings into a new collection", async () => {
    const host = await as(OWNER, () =>
      createDocument.run({ title: "Project page" }),
    );
    const made = await as(OWNER, () =>
      createInlineDatabase.run({
        hostDocumentId: host.id,
        title: "Participants",
        table: {
          properties: ["Bedtime"],
          rows: [
            ["Ada", "22:30"],
            ["Grace", "23:00"],
          ],
        },
      }),
    );

    const events = heard.filter(
      (event) => event.payload.databaseId === made.block.databaseId,
    );
    expect(events.map((event) => event.payload.origin)).toEqual([
      "import",
      "import",
    ]);
    expect(
      await itemCount({
        databaseId: made.block.databaseId,
        databaseDocumentId: made.block.databaseDocumentId,
      }),
    ).toBe(2);
  });

  it("is sent for an anonymous answer through a form's link with the form and sender kind, never the answers, and once per idempotency key", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId);
    heard.length = 0;

    await as(null, () =>
      saveDraft.run(
        {
          link: form.link,
          answers: [{ question: "name", value: "Draft only" }],
        },
        app,
      ),
    ).catch(() => null);
    expect(heardFor(ids)).toEqual([]);

    const answer = {
      link: form.link,
      idempotencyKey: "anonymous-answer-0001",
      answers: [
        { question: "name", value: "Ada" },
        { question: bedtimeId, value: "2026-11-30" },
      ],
    };
    await clearRefreshSignals();
    const sent = await as(TEAMMATE, () => submitForm.run(answer, app));
    expect(await appStateGet(ownerPersonal, "refresh-signal")).toMatchObject({
      ts: expect.any(Number),
    });
    expect(await appStateGet(ownerOrg, "refresh-signal")).toBeNull();
    const resent = await as(TEAMMATE, () => submitForm.run(answer, app));
    if (sent.outcome !== "submitted" || resent.outcome !== "submitted") {
      throw new Error("The answer wasn't sent.");
    }

    expect(resent.replayed).toBe(true);
    expect(heardFor(ids)).toEqual([
      {
        owner: OWNER,
        payload: {
          databaseId: ids.databaseId,
          databaseDocumentId: ids.databaseDocumentId,
          orgId: null,
          itemId: sent.receipt.record.itemId,
          documentId: sent.receipt.record.documentId,
          origin: "form",
          form: {
            viewId: form.viewId,
            sender: "anonymous",
            overHourlyLimit: false,
          },
        },
      },
    ]);
    const said = JSON.stringify(heardFor(ids));
    expect(said).not.toContain(TEAMMATE);
    expect(said).not.toContain("Ada");
    expect(said).not.toContain("2026-11-30");
  });

  it("is still sent once for an answer through a form's link when the refresh signal after it can't be written", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId);
    heard.length = 0;
    const answer = {
      link: form.link,
      idempotencyKey: "refresh-fails-0001",
      answers: [{ question: "name", value: "Ada" }],
    };

    refreshSignal.fails = true;
    await expect(as(null, () => submitForm.run(answer, app))).rejects.toThrow(
      "The refresh signal could not be written.",
    );
    refreshSignal.fails = false;
    const resent = await as(null, () => submitForm.run(answer, app));
    if (resent.outcome !== "submitted")
      throw new Error("The answer wasn't kept.");

    expect(resent.replayed).toBe(true);
    expect(await itemCount(ids)).toBe(1);
    expect(heardFor(ids).map((event) => event.payload)).toEqual([
      expect.objectContaining({
        itemId: resent.receipt.record.itemId,
        origin: "form",
        form: {
          viewId: form.viewId,
          sender: "anonymous",
          overHourlyLimit: false,
        },
      }),
    ]);
  });

  it("is sent for an answer in the collection's own Form view, as the signed-in sender's", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId);
    heard.length = 0;

    const sent = await as(OWNER, () =>
      submitCollectionForm.run(
        {
          databaseId: ids.databaseId,
          viewId: form.viewId,
          title: "Grace",
          idempotencyKey: "form-view-answer-01",
        },
        app,
      ),
    );

    expect(heardFor(ids).map((event) => event.payload)).toEqual([
      expect.objectContaining({
        documentId: sent.createdDocumentId,
        origin: "form",
        form: {
          viewId: form.viewId,
          sender: "signed_in",
          overHourlyLimit: false,
        },
      }),
    ]);
  });

  it("names Slack intake as Slack's", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId);
    heard.length = 0;

    const sent = await fromSlack(() =>
      submitCollectionForm.run(
        {
          databaseId: ids.databaseId,
          viewId: form.viewId,
          title: "From Slack",
          idempotencyKey: "slack-intake-0001",
        },
        agent,
      ),
    );

    expect(heardFor(ids).map((event) => event.payload)).toEqual([
      expect.objectContaining({
        documentId: sent.createdDocumentId,
        origin: "slack",
        form: {
          viewId: form.viewId,
          sender: "signed_in",
          overHourlyLimit: false,
        },
      }),
    ]);
  });

  it("says an answer is over its form's hourly limit only past the limit in the hour up to it, and the gate holds to that however late the run is", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId);
    await earlierAnswers(
      ids,
      form.viewId,
      CONTENT_FORM_ANSWERS_PER_HOUR - 1,
      10,
    );
    await earlierAnswers(ids, form.viewId, 30, 61);
    heard.length = 0;

    const last = await answerThroughLink(null, form.link, "hourly-limit-0100");
    const over = await answerThroughLink(null, form.link, "hourly-limit-0101");

    expect(last.form).toMatchObject({ overHourlyLimit: false });
    expect(over.form).toMatchObject({ overHourlyLimit: true });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.setSystemTime(Date.now() + 3 * 60 * 60_000);
    try {
      const gate = (payload: ContentRecordCreatedPayload) =>
        contentRecordAutomationGate({
          automationId: "automation_enrich",
          orgId: undefined,
          eventOwner: OWNER,
          eventName: CONTENT_RECORD_CREATED_EVENT,
          payload,
        });
      expect(await gate(last)).toBe(true);
      expect(await gate(over)).toBe(false);
    } finally {
      vi.useRealTimers();
      warn.mockRestore();
    }
  });

  it("holds a signed-in form's answers to the hourly limit too", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    const form = await withForm(ids, bedtimeId, "signed_in");
    await earlierAnswers(ids, form.viewId, CONTENT_FORM_ANSWERS_PER_HOUR, 10);
    heard.length = 0;

    const over = await answerThroughLink(
      TEAMMATE,
      form.link,
      "signed-in-answer-0101",
    );

    expect(over.form).toEqual({
      viewId: form.viewId,
      sender: "signed_in",
      overHourlyLimit: true,
    });
  });

  it("never holds an organization-only form's answers to the hourly limit, and names the collection's organization", async () => {
    const ids = await collection();
    const bedtimeId = await addProperty(ids, "When do you go to bed?", "date");
    await getDb()
      .update(schema.contentDatabases)
      .set({ orgId: LAB_ORG })
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    await getDb()
      .update(schema.documents)
      .set({ orgId: LAB_ORG })
      .where(eq(schema.documents.id, ids.databaseDocumentId));
    const form = await withForm(ids, bedtimeId, "organization");
    await earlierAnswers(ids, form.viewId, CONTENT_FORM_ANSWERS_PER_HOUR, 10);
    heard.length = 0;

    await clearRefreshSignals();
    const answer = await answerThroughLink(
      TEAMMATE,
      form.link,
      "organization-0101",
    );
    expect(await appStateGet(ownerOrg, "refresh-signal")).toMatchObject({
      ts: expect.any(Number),
    });
    expect(await appStateGet(ownerPersonal, "refresh-signal")).toBeNull();

    expect(answer).toMatchObject({
      orgId: LAB_ORG,
      form: { sender: "signed_in", overHourlyLimit: false },
    });
  });

  it("isn't sent for a page joining its space's Files", async () => {
    const before = heard.length;
    await as(OWNER, () => createDocument.run({ title: "Loose notes" }));
    expect(heard.length).toBe(before);
  });
});
