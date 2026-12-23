import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// guard:allow-unscoped — isolated PGlite fixtures intentionally inspect rows directly.

const receiver = vi.hoisted(() => ({
  requests: [] as Array<{
    url: string;
    headers: Record<string, string>;
    body: string;
  }>,
}));

vi.mock("@agent-native/core/extensions/url-safety", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/extensions/url-safety")
    >();
  return {
    ...actual,
    isBlockedExtensionUrlWithDns: vi.fn(async (url: string) =>
      actual.isBlockedExtensionUrl(url),
    ),
    ssrfSafeFetch: vi.fn(async (url: string, init: RequestInit) => {
      receiver.requests.push({
        url,
        headers: { ...(init.headers as Record<string, string>) },
        body: init.body as string,
      });
      return new Response(null, { status: 200 });
    }),
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-row-webhooks-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "row-owner@example.com";
const RECEIVER_URL = "https://hooks.example.com/rows";

type Schema = typeof import("../server/db/schema.js");

let getDb: (typeof import("../server/db/index.js"))["getDb"];
let schema: Schema;
let hooks: typeof import("./_content-webhooks.js");
let createDatabase: typeof import("./create-content-database.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let createRow: typeof import("./add-database-item.js").default;
let upsertRow: typeof import("./upsert-database-item-by-key.js").default;
let setProperty: typeof import("./set-document-property.js").default;
let duplicateRow: typeof import("./duplicate-database-item.js").default;
let duplicateRows: typeof import("./duplicate-database-items.js").default;
let submitForm: typeof import("./submit-content-database-form.js").default;
let createWebhook: typeof import("./create-content-webhook.js").default;

const asOwner = <T>(run: () => Promise<T>) =>
  runWithRequestContext({ userEmail: OWNER }, run) as Promise<T>;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  process.env.SECRETS_ENCRYPTION_KEY = "content-row-webhooks-test-key";
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  hooks = await import("./_content-webhooks.js");
  createDatabase = (await import("./create-content-database.js")).default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  getDatabase = (await import("./get-content-database.js")).default;
  createRow = (await import("./add-database-item.js")).default;
  upsertRow = (await import("./upsert-database-item-by-key.js")).default;
  setProperty = (await import("./set-document-property.js")).default;
  duplicateRow = (await import("./duplicate-database-item.js")).default;
  duplicateRows = (await import("./duplicate-database-items.js")).default;
  submitForm = (await import("./submit-content-database-form.js")).default;
  createWebhook = (await import("./create-content-webhook.js")).default;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  receiver.requests.length = 0;
});

async function collection() {
  const created = await asOwner(() =>
    createDatabase.run({ title: "Incoming requests" }),
  );
  const ids = {
    databaseId: created.database.id,
    databaseDocumentId: created.database.documentId,
  };
  const addProperty = async (
    name: string,
    type: "text" | "number" | "select",
    options?: Parameters<typeof configureProperty.run>[0]["options"],
    naturalKey?: boolean,
  ) => {
    const response = await asOwner(() =>
      configureProperty.run({
        documentId: ids.databaseDocumentId,
        databaseId: ids.databaseId,
        name,
        type,
        options,
        naturalKey,
      }),
    );
    const property = response.properties.find(
      (candidate) => candidate.definition.name === name,
    );
    if (!property) throw new Error(`Property ${name} was not created.`);
    return property.definition.id;
  };
  const turn = await addProperty("Whose turn", "select", {
    options: [
      { id: "alice", name: "Alice", color: "blue" },
      { id: "agent", name: "Agent", color: "green" },
    ],
  });
  const notes = await addProperty("Notes", "text");
  return { ...ids, properties: { turn, notes }, addProperty };
}

async function contract(databaseId: string) {
  const response = await asOwner(() => getDatabase.run({ databaseId }));
  if (!("database" in response) || !response.mutationContract)
    throw new Error("Fixture database has no mutation contract.");
  return response.mutationContract;
}

function envelope(
  discovered: Awaited<ReturnType<typeof contract>>,
  idempotencyKey: string,
) {
  return {
    target: {
      spaceId: discovered.target.spaceId,
      databaseId: discovered.target.databaseId,
      databaseDocumentId: discovered.target.databaseDocumentId,
    },
    expectedSchemaRevision: discovered.schemaRevision,
    idempotencyKey,
  };
}

async function addRow(
  ids: Awaited<ReturnType<typeof collection>>,
  title: string,
  values: Record<string, unknown> = {},
  caller?: "mcp",
) {
  const discovered = await contract(ids.databaseId);
  const row = await asOwner(() =>
    createRow.run(
      {
        ...envelope(discovered, `add-${crypto.randomUUID()}`),
        title,
        ...(Object.keys(values).length ? { propertyValues: values } : {}),
      },
      caller ? { caller, userEmail: OWNER } : undefined,
    ),
  );
  return {
    itemId: row.receipt.row.itemId,
    documentId: row.receipt.row.documentId,
  };
}

async function watch(
  ids: Awaited<ReturnType<typeof collection>>,
  options: {
    events?: Array<"row.created" | "property.changed" | "source.synced">;
    propertyIds?: string[];
  } = {},
) {
  const { webhook } = await asOwner(() =>
    createWebhook.run({
      url: `${RECEIVER_URL}?n=${crypto.randomUUID()}`,
      databaseId: ids.databaseId,
      events: options.events ?? ["row.created"],
      ...(options.propertyIds ? { propertyIds: options.propertyIds } : {}),
    }),
  );
  return webhook.id;
}

async function deliveries(webhookId: string) {
  return getDb()
    .select()
    .from(schema.contentWebhookDeliveries)
    .where(eq(schema.contentWebhookDeliveries.webhookId, webhookId))
    .orderBy(schema.contentWebhookDeliveries.sequence);
}

async function settled(webhookId: string, count: number) {
  await vi.waitFor(
    async () => {
      const rows = await deliveries(webhookId);
      expect(rows).toHaveLength(count);
      for (const row of rows) {
        expect(row.leaseToken).toBeNull();
        expect(row.attempts).toBeGreaterThan(0);
      }
    },
    { timeout: 10_000, interval: 50 },
  );
  return deliveries(webhookId);
}

function eventsFor(webhookId: string) {
  return receiver.requests
    .map((request) => JSON.parse(request.body))
    .filter((event) => event.webhookId === webhookId);
}

describe("row.created webhooks", () => {
  it("adding a row sends one event with its title, values and where it came from", async () => {
    const ids = await collection();
    const everything = await watch(ids);
    const turnOnly = await watch(ids, { propertyIds: [ids.properties.turn] });

    const row = await addRow(ids, "Fix the login page", {
      [ids.properties.turn]: "alice",
      [ids.properties.notes]: "Reported twice",
    });

    const [delivery] = await settled(everything, 1);
    expect(delivery).toMatchObject({
      eventType: "row.created",
      status: "delivered",
      documentId: row.documentId,
      databaseId: ids.databaseId,
    });
    const [event] = eventsFor(everything);
    expect(event).toMatchObject({
      id: delivery.id,
      type: "row.created",
      documentId: row.documentId,
      databaseId: ids.databaseId,
      actor: { email: OWNER },
      data: {
        itemId: row.itemId,
        title: "Fix the login page",
        origin: "app",
        truncated: false,
      },
    });
    expect(event.data.properties).toEqual([
      {
        propertyId: ids.properties.turn,
        propertyName: "Whose turn",
        propertyType: "select",
        value: "alice",
        label: "Alice",
      },
      {
        propertyId: ids.properties.notes,
        propertyName: "Notes",
        propertyType: "text",
        value: "Reported twice",
        label: null,
      },
    ]);

    await settled(turnOnly, 1);
    const [narrow] = eventsFor(turnOnly);
    expect(
      narrow.data.properties.map(
        (property: { propertyId: string }) => property.propertyId,
      ),
    ).toEqual([ids.properties.turn]);
  });

  it("names an agent as the row's origin and its actor", async () => {
    const ids = await collection();
    const webhookId = await watch(ids);
    await addRow(ids, "Filed by an agent", {}, "mcp");
    await settled(webhookId, 1);
    const [event] = eventsFor(webhookId);
    expect(event.actor).toMatchObject({ kind: "agent", email: OWNER });
    expect(event.data).toMatchObject({
      origin: "agent",
      title: "Filed by an agent",
      properties: [],
    });
  });

  it("an upsert that creates sends one event and one that updates sends none", async () => {
    const ids = await collection();
    const key = await ids.addProperty("Request ID", "text", undefined, true);
    const webhookId = await watch(ids);
    const discovered = await contract(ids.databaseId);
    const created = await asOwner(() =>
      upsertRow.run({
        ...envelope(discovered, "upsert-create"),
        keyValue: "REQ-1",
        expectedRowRevision: null,
        title: "First version",
      }),
    );
    expect(created.receipt.outcome).toBe("created");
    await asOwner(() =>
      upsertRow.run({
        ...envelope(discovered, "upsert-update"),
        keyValue: "REQ-1",
        expectedRowRevision: created.receipt.row.rowRevision,
        title: "Second version",
      }),
    );
    const [delivery] = await settled(webhookId, 1);
    expect(delivery.documentId).toBe(created.receipt.row.documentId);
    const [event] = eventsFor(webhookId);
    expect(event.data.title).toBe("First version");
    expect(event.data.properties).toEqual([
      expect.objectContaining({
        propertyId: key,
        value: "REQ-1",
      }),
    ]);
  });

  it("duplicating one row or several sends one event per copy", async () => {
    const ids = await collection();
    const first = await addRow(ids, "Original one", {
      [ids.properties.notes]: "copied",
    });
    const second = await addRow(ids, "Original two");
    const webhookId = await watch(ids);

    const copy = await asOwner(() =>
      duplicateRow.run({ itemId: first.itemId }),
    );
    await settled(webhookId, 1);
    await asOwner(() =>
      duplicateRows.run({
        databaseId: ids.databaseId,
        itemIds: [first.itemId, second.itemId],
      }),
    );
    const rows = await settled(webhookId, 3);
    expect(rows.map((row) => row.sequence)).toEqual(
      [...rows.map((row) => row.sequence)].sort((a, b) => a - b),
    );
    const events = eventsFor(webhookId);
    expect(events).toHaveLength(3);
    for (const event of events) {
      expect(event.type).toBe("row.created");
      expect(event.data.origin).toBe("duplicate");
      expect(event.actor).toMatchObject({ email: OWNER });
    }
    expect(JSON.stringify(copy)).toContain(events[0].documentId);
    expect(events[0].data.properties).toEqual([
      expect.objectContaining({
        propertyId: ids.properties.notes,
        value: "copied",
      }),
    ]);
    const originals = new Set([first.documentId, second.documentId]);
    for (const event of events)
      expect(originals.has(event.documentId)).toBe(false);
  });

  it("a form answer sends one event marked as from a form", async () => {
    const ids = await collection();
    await getDb()
      .update(schema.contentDatabases)
      .set({
        viewConfigJson: JSON.stringify({
          activeViewId: "intake",
          views: [
            {
              id: "intake",
              name: "Intake",
              type: "form",
              formQuestions: [
                { key: "name", enabled: true, required: true },
                { key: ids.properties.notes, enabled: true, required: false },
              ],
            },
          ],
        }),
      })
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    const webhookId = await watch(ids);
    const result = await asOwner(() =>
      submitForm.run({
        databaseId: ids.databaseId,
        viewId: "intake",
        title: "From the form",
        propertyValues: { Notes: "Sent through the form" },
      }),
    );
    const [delivery] = await settled(webhookId, 1);
    expect(delivery.documentId).toBe(result.createdDocumentId);
    const [event] = eventsFor(webhookId);
    expect(event.data).toMatchObject({
      title: "From the form",
      origin: "form",
      properties: [
        expect.objectContaining({
          propertyId: ids.properties.notes,
          value: "Sent through the form",
        }),
      ],
    });
  });

  it("a new row's event goes out before a change made to it afterwards", async () => {
    const ids = await collection();
    const webhookId = await watch(ids, {
      events: ["row.created", "property.changed"],
    });
    const row = await addRow(ids, "Ordered", {
      [ids.properties.turn]: "alice",
    });
    await asOwner(() =>
      setProperty.run({
        documentId: row.documentId,
        databaseId: ids.databaseId,
        propertyId: ids.properties.turn,
        value: "agent",
      }),
    );
    const rows = await settled(webhookId, 2);
    expect(rows.map((delivery) => delivery.eventType)).toEqual([
      "row.created",
      "property.changed",
    ]);
    expect(rows[0].sequence).toBeLessThan(rows[1].sequence);
  });

  it("sends nothing for a webhook that didn't ask for new rows, or for a system collection's rows", async () => {
    const ids = await collection();
    const changesOnly = await watch(ids, { events: ["property.changed"] });
    const rowsToo = await watch(ids);
    const row = await addRow(ids, "Only one event");
    await settled(rowsToo, 1);
    expect(await deliveries(changesOnly)).toEqual([]);

    const [database] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    const queued = await hooks.enqueueRowCreatedWebhooks(
      getDb(),
      [
        {
          database: { ...database, systemRole: "files" },
          itemId: row.itemId,
          documentId: row.documentId,
        },
      ],
      "app",
    );
    expect(queued).toBe(0);
    expect(await deliveries(rowsToo)).toHaveLength(1);
  });

  it("queues nothing when the row's write rolls back", async () => {
    const ids = await collection();
    const webhookId = await watch(ids);
    const row = await addRow(ids, "Kept");
    await settled(webhookId, 1);
    const [database] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, ids.databaseId));
    await expect(
      getDb().transaction(async (tx) => {
        const queued = await hooks.enqueueRowCreatedWebhooks(
          tx as unknown as ReturnType<typeof getDb>,
          [{ database, itemId: row.itemId, documentId: row.documentId }],
          "app",
        );
        expect(queued).toBe(1);
        throw new Error("roll back");
      }),
    ).rejects.toThrow("roll back");
    expect(await deliveries(webhookId)).toHaveLength(1);
  });

  it("refuses new-row and sync events on a webhook that watches one page", async () => {
    const ids = await collection();
    const row = await addRow(ids, "A page");
    for (const events of [["row.created"], ["source.synced"]] as const) {
      await expect(
        asOwner(() =>
          createWebhook.run({
            url: RECEIVER_URL,
            documentId: row.documentId,
            events: [...events],
          }),
        ),
      ).rejects.toMatchObject({ errorCode: "WEBHOOK_EVENT_NEEDS_COLLECTION" });
    }
    const stored = await getDb()
      .select()
      .from(schema.contentWebhooks)
      .where(eq(schema.contentWebhooks.scopeId, row.documentId));
    expect(stored).toEqual([]);
  });
});
