import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { EngineEvent } from "@agent-native/core/agent/engine";
import { runWithRequestContext } from "@agent-native/core/server";
import {
  defineAutomation,
  initTriggerDispatcher,
  setAutomationEventGate,
} from "@agent-native/core/triggers";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ANONYMOUS_FORM_ANSWERS_PER_HOUR,
  contentRecordAutomationGate,
  resetContentRecordAutomationGateForTests,
} from "../server/lib/content-record-automation-gate.js";
import {
  CONTENT_RECORD_CREATED_EVENT,
  type ContentRecordCreatedPayload,
} from "../server/lib/content-record-events.js";

// guard:allow-unscoped — isolated PGlite fixtures set and inspect rows directly.

const TEST_DB_PATH = join(
  tmpdir(),
  `content-record-automation-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "dana@sleep-lab.example";

type Schema = typeof import("../server/db/schema.js");
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let createDatabase: typeof import("./create-content-database.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let addRow: typeof import("./add-database-item.js").default;

const requests: string[] = [];
let turns: EngineEvent[][] = [];
let lastTurnDone: () => void = () => {};

function scripted(script: EngineEvent[][]): Promise<void> {
  turns = [...script];
  return new Promise<void>((resolve) => {
    lastTurnDone = resolve;
  });
}

function callsTool(id: string, name: string, input: unknown): EngineEvent[] {
  return [
    {
      type: "assistant-content",
      parts: [{ type: "tool-call", id, name, input }],
    },
    { type: "stop", reason: "tool_use" },
  ];
}

const ENDS: EngineEvent[] = [
  { type: "assistant-content", parts: [{ type: "text", text: "Done." }] },
  { type: "stop", reason: "end_turn" },
];

const scriptedEngine = {
  name: "content-record-test-engine",
  label: "Content record test engine",
  defaultModel: "test-model",
  supportedModels: ["test-model"],
  acceptsCustomModels: true,
  capabilities: {
    thinking: false,
    promptCaching: false,
    vision: false,
    computerUse: false,
    parallelToolCalls: false,
  },
  async *stream(opts: { messages: unknown }): AsyncIterable<EngineEvent> {
    requests.push(JSON.stringify(opts.messages));
    const turn = turns.shift();
    if (!turn) {
      throw new Error("The test engine was asked for a turn it wasn't given.");
    }
    yield* turn;
    if (turns.length === 0) lastTurnDone();
  },
};

interface GateDecision {
  payload: ContentRecordCreatedPayload;
  allowed: boolean;
}
const decisions: GateDecision[] = [];
const decisionWaiters: Array<() => void> = [];

function decisionFor(itemId: string): Promise<GateDecision> {
  return new Promise((resolve) => {
    const check = () => {
      const found = decisions.find(
        (decision) => decision.payload.itemId === itemId,
      );
      if (!found) return false;
      resolve(found);
      return true;
    };
    if (!check()) decisionWaiters.push(() => void check());
  });
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  createDatabase = (await import("./create-content-database.js")).default;
  getDatabase = (await import("./get-content-database.js")).default;
  addRow = (await import("./add-database-item.js")).default;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
  setAutomationEventGate(async (input) => {
    const allowed = await contentRecordAutomationGate(input);
    if (input.eventName === CONTENT_RECORD_CREATED_EVENT) {
      decisions.push({
        payload: input.payload as ContentRecordCreatedPayload,
        allowed,
      });
      for (const waiter of decisionWaiters.splice(0)) waiter();
    }
    return allowed;
  });
  await initTriggerDispatcher({
    appId: "content",
    getActions: () => ({ "add-database-item": addRow }) as never,
    getSystemPrompt: async () => "You keep a sleep study's records.",
    engine: scriptedEngine as never,
    model: "test-model",
  });
}, 60_000);

afterAll(() => {
  setAutomationEventGate(undefined);
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

async function collection(title: string) {
  const created = await runWithRequestContext({ userEmail: OWNER }, () =>
    createDatabase.run({ title }),
  );
  const response = await runWithRequestContext({ userEmail: OWNER }, () =>
    getDatabase.run({ databaseId: created.database.id }),
  );
  if (!("database" in response) || !response.mutationContract) {
    throw new Error("The collection has no mutation contract.");
  }
  const { target, schemaRevision } = response.mutationContract;
  return {
    databaseId: created.database.id,
    databaseDocumentId: created.database.documentId,
    envelope: (idempotencyKey: string) => ({
      target: {
        spaceId: target.spaceId,
        databaseId: target.databaseId,
        databaseDocumentId: target.databaseDocumentId,
      },
      expectedSchemaRevision: schemaRevision,
      idempotencyKey,
    }),
  };
}

type Collection = Awaited<ReturnType<typeof collection>>;

function recordIn(
  ids: Collection,
  record: Partial<ContentRecordCreatedPayload> = {},
): ContentRecordCreatedPayload {
  return {
    databaseId: ids.databaseId,
    databaseDocumentId: ids.databaseDocumentId,
    itemId: "item_gate",
    documentId: "page_gate",
    origin: "app",
    form: null,
    ...record,
  };
}

function gateFor(orgId: string | undefined, payload: unknown) {
  return contentRecordAutomationGate({
    automationId: "automation_gate",
    orgId,
    eventOwner: OWNER,
    eventName: CONTENT_RECORD_CREATED_EVENT,
    payload,
  });
}

async function inOrganization(ids: Collection, orgId: string | null) {
  await getDb()
    .update(schema.contentDatabases)
    .set({ orgId })
    .where(eq(schema.contentDatabases.id, ids.databaseId));
}

async function anonymousAnswers(
  ids: Collection,
  count: number,
  minutesAgo: number,
) {
  const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  await getDb()
    .insert(schema.contentFormSubmissions)
    .values(
      Array.from({ length: count }, (_, index) => ({
        id: `${ids.databaseId}-${minutesAgo}-${index}`,
        databaseId: ids.databaseId,
        viewId: "intake",
        documentId: `${ids.databaseId}-page-${minutesAgo}-${index}`,
        itemId: `${ids.databaseId}-item-${minutesAgo}-${index}`,
        channel: "link",
        senderKind: "anonymous",
        senderEmail: null,
        idempotencyKey: `${ids.databaseId}-key-${minutesAgo}-${index}`,
        answersDigest: "digest",
        receiptJson: "{}",
        createdAt,
      })),
    );
}

describe("an Automation triggered by content.record.created", () => {
  it("runs once for a new record in the owner's collection", async () => {
    await defineAutomation(
      { userEmail: OWNER, caller: "frontend" },
      {
        name: "Enrich new participants",
        scope: "personal",
        triggerType: "event",
        event: CONTENT_RECORD_CREATED_EVENT,
        body: "Look up the new participant and fill in what's missing.",
      },
    );
    const ids = await collection("Sleep study participants");
    const ran = scripted([
      callsTool("no-op-1", "automation-no-op", {
        reason: "This test record needs no enrichment.",
      }),
      ENDS,
    ]);
    const added = await runWithRequestContext({ userEmail: OWNER }, () =>
      addRow.run(
        { ...ids.envelope("automation-row-1"), title: "Ada" },
        { caller: "http" },
      ),
    );

    await ran;
    expect(requests).toHaveLength(2);
    expect(requests[0]).toContain(CONTENT_RECORD_CREATED_EVENT);
    expect(requests[0]).toContain(added.receipt.row.itemId);
  });

  it("saves a record its own run adds without running again for it", async () => {
    requests.length = 0;
    const ids = await collection("Sleep study follow-ups");
    const ran = scripted([
      callsTool("add-1", "add-database-item", {
        ...ids.envelope("made-by-the-automation"),
        title: "Follow up with Ada",
      }),
      ENDS,
    ]);
    const added = await runWithRequestContext({ userEmail: OWNER }, () =>
      addRow.run(
        { ...ids.envelope("automation-row-2"), title: "Ada" },
        { caller: "http" },
      ),
    );
    await ran;
    const items = await getDb()
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, ids.databaseId));
    const madeByRun = items.find(
      (item) => item.id !== added.receipt.row.itemId,
    );
    if (!madeByRun) throw new Error("The automation's record wasn't saved.");

    const first = await decisionFor(added.receipt.row.itemId);
    const second = await decisionFor(madeByRun.id);

    expect(items).toHaveLength(2);
    expect(first).toMatchObject({ allowed: true, payload: { origin: "app" } });
    expect(second).toMatchObject({
      allowed: false,
      payload: { origin: "automation" },
    });
    expect(requests).toHaveLength(2);
  });
});

describe("the gate on content.record.created automations", () => {
  it("runs an organization's automation only on that organization's collections", async () => {
    const ids = await collection("Clinic intake");
    await inOrganization(ids, "org_clinic");

    expect(await gateFor("org_clinic", recordIn(ids))).toBe(true);
    expect(await gateFor("org_lab", recordIn(ids))).toBe(false);
    expect(await gateFor(undefined, recordIn(ids))).toBe(false);
  });

  it("runs only an automation with no organization on a personal collection", async () => {
    const ids = await collection("Personal sleep log");
    await inOrganization(ids, null);

    expect(await gateFor(undefined, recordIn(ids))).toBe(true);
    expect(await gateFor("org_clinic", recordIn(ids))).toBe(false);
  });

  it("refuses a record an automation made, a collection that's gone and a payload that isn't the event's", async () => {
    const ids = await collection("Lab follow-ups");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(
        await gateFor(undefined, recordIn(ids, { origin: "automation" })),
      ).toBe(false);
      expect(
        await gateFor(undefined, recordIn(ids, { databaseId: "gone" })),
      ).toBe(false);
      expect(await gateFor(undefined, { databaseId: ids.databaseId })).toBe(
        false,
      );
      expect(error).toHaveBeenCalledOnce();
    } finally {
      error.mockRestore();
    }
  });

  it("passes every other event through", async () => {
    expect(
      await contentRecordAutomationGate({
        automationId: "automation_gate",
        orgId: "org_clinic",
        eventOwner: OWNER,
        eventName: "content.page.published",
        payload: { origin: "automation" },
      }),
    ).toBe(true);
  });

  it("runs for anonymous answers up to the hourly cap and stops past it, logging once", async () => {
    resetContentRecordAutomationGateForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const under = await collection("Open intake under the cap");
      const over = await collection("Open intake over the cap");
      await anonymousAnswers(under, ANONYMOUS_FORM_ANSWERS_PER_HOUR, 5);
      await anonymousAnswers(under, 20, 61);
      await anonymousAnswers(over, ANONYMOUS_FORM_ANSWERS_PER_HOUR + 1, 5);
      const anonymous = { viewId: "intake", sender: "anonymous" as const };
      const signedIn = { viewId: "intake", sender: "signed_in" as const };

      expect(
        await gateFor(
          undefined,
          recordIn(under, { origin: "form", form: anonymous }),
        ),
      ).toBe(true);
      expect(
        await gateFor(
          undefined,
          recordIn(over, { origin: "form", form: anonymous }),
        ),
      ).toBe(false);
      expect(
        await gateFor(
          undefined,
          recordIn(over, { origin: "form", form: anonymous }),
        ),
      ).toBe(false);
      expect(
        await gateFor(
          undefined,
          recordIn(over, { origin: "form", form: signedIn }),
        ),
      ).toBe(true);
      expect(warn).toHaveBeenCalledOnce();
      expect(String(warn.mock.calls[0]?.[0])).toContain(over.databaseId);
    } finally {
      warn.mockRestore();
    }
  });
});
