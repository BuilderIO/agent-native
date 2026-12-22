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
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  contentRecordAutomationGate,
  resetContentRecordAutomationGateForTests,
} from "../server/lib/content-record-automation-gate.js";
import {
  CONTENT_RECORD_CREATED_EVENT,
  type ContentRecordCreatedPayload,
} from "../server/lib/content-record-events.js";
import type { GitHubPullRequestRecord } from "../shared/github-pull-requests.js";

const github = vi.hoisted(() => ({
  found: [] as GitHubPullRequestRecord[],
}));

vi.mock("../server/lib/github-source-client.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/github-source-client.js")
  >()),
  searchGitHubPullRequests: async () => ({
    pullRequests: github.found,
    total: github.found.length,
  }),
  readGitHubPullRequests: async (
    _target: unknown,
    refs: Array<{ owner: string; repo: string; number: number }>,
  ) =>
    refs.map(
      (ref) =>
        github.found.find(
          (pr) =>
            pr.owner === ref.owner &&
            pr.repo === ref.repo &&
            pr.number === ref.number,
        ) ?? null,
    ),
}));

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
let createPullRequestCollection: typeof import("./create-github-pull-request-collection.js").default;
let spaceId: string;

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
  createPullRequestCollection = (
    await import("./create-github-pull-request-collection.js")
  ).default;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
  await runWithRequestContext({ userEmail: OWNER }, async () => {
    const { provisionContentSpaces } = await import("./_content-spaces.js");
    await provisionContentSpaces(getDb(), OWNER);
    const listSpaces = (await import("./list-content-spaces.js")).default;
    spaceId = (await listSpaces.run({})).spaces[0].id;
  });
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
    getActions: () =>
      ({
        "add-database-item": addRow,
        "create-github-pull-request-collection": createPullRequestCollection,
      }) as never,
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
    orgId: null,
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

  it("doesn't run again for records a connected source brings in during its run", async () => {
    requests.length = 0;
    github.found = [
      {
        owner: "acme",
        repo: "sleep-app",
        number: 7,
        title: "Log naps alongside nights",
        url: "https://github.com/acme/sleep-app/pull/7",
        author: "octocat",
        state: "open",
        draft: false,
        review: "waiting",
        checks: "passing",
        createdAt: "2026-11-27T09:00:00.000Z",
        updatedAt: "2026-11-29T09:00:00.000Z",
        closedAt: null,
      },
    ];
    const ids = await collection("Sleep study releases");
    const ran = scripted([
      callsTool("prs-1", "create-github-pull-request-collection", {
        spaceId,
        title: "Sleep app pull requests",
        search: "repo:acme/sleep-app is:open",
        idempotencyKey: "made-by-the-automation-prs",
      }),
      ENDS,
    ]);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      addRow.run(
        { ...ids.envelope("automation-row-3"), title: "Ada" },
        { caller: "http" },
      ),
    );
    await ran;
    const pullRequests = await getDb()
      .select({ itemId: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentDatabaseItems.documentId),
      )
      .innerJoin(
        schema.contentDatabases,
        eq(schema.contentDatabases.id, schema.contentDatabaseItems.databaseId),
      )
      .where(
        and(
          eq(schema.documents.title, "Log naps alongside nights"),
          isNull(schema.contentDatabases.systemRole),
        ),
      );
    expect(pullRequests).toHaveLength(1);
    const decision = await decisionFor(pullRequests[0]?.itemId ?? "");

    expect(decision).toMatchObject({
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
    const saved = recordIn(ids, { orgId: "org_clinic" });

    expect(await gateFor("org_clinic", saved)).toBe(true);
    expect(await gateFor("org_lab", saved)).toBe(false);
    expect(await gateFor(undefined, saved)).toBe(false);
  });

  it("runs no automation for a record saved before its collection moved to another organization", async () => {
    const ids = await collection("Clinic referrals");
    await inOrganization(ids, "org_clinic");
    const saved = recordIn(ids, { orgId: "org_clinic" });
    await inOrganization(ids, "org_lab");

    expect(await gateFor("org_clinic", saved)).toBe(false);
    expect(await gateFor("org_lab", saved)).toBe(false);
    await inOrganization(ids, null);
    expect(await gateFor(undefined, saved)).toBe(false);
    expect(await gateFor(undefined, recordIn(ids))).toBe(true);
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

  it("runs for a form's answers until one arrives over the form's hourly limit, logging once an hour for each form", async () => {
    resetContentRecordAutomationGateForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const ids = await collection("Open intake");
      const answer = (viewId: string, overHourlyLimit: boolean) =>
        recordIn(ids, {
          origin: "form",
          form: { viewId, sender: "anonymous", overHourlyLimit },
        });

      expect(await gateFor(undefined, answer("intake", false))).toBe(true);
      expect(await gateFor(undefined, answer("intake", true))).toBe(false);
      expect(await gateFor(undefined, answer("intake", true))).toBe(false);
      expect(await gateFor(undefined, answer("screening", true))).toBe(false);
      expect(warn).toHaveBeenCalledTimes(2);
      expect(String(warn.mock.calls[0]?.[0])).toContain("intake");
      expect(String(warn.mock.calls[1]?.[0])).toContain("screening");
    } finally {
      warn.mockRestore();
    }
  });
});
