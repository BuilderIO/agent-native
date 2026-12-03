import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { and, asc, eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { firstRow } from "./first-row.js";

// guard:allow-unscoped — isolated PGlite fixtures intentionally inspect rows directly.

type TaskStatus = "running" | "completed" | "errored";

const agents = vi.hoisted(() => ({
  spawned: [] as Array<Record<string, unknown>>,
  statuses: new Map<string, TaskStatus>(),
  threads: new Map<string, unknown>(),
  aiReady: true,
}));

vi.mock("@agent-native/core/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/server")>();
  return {
    ...actual,
    spawnTask: vi.fn(async (options: Record<string, unknown>) => {
      const index = agents.spawned.push(options);
      const taskId = `task-${index}`;
      agents.statuses.set(taskId, "running");
      agents.threads.set(`thread-${index}`, options.scope);
      return {
        taskId,
        threadId: `thread-${index}`,
        runId: `run-task-${taskId}`,
        description: String(options.description),
        status: "running",
        preview: "",
        summary: "",
        currentStep: "",
        createdAt: Date.now(),
      };
    }),
    getTask: vi.fn(async (taskId: string) => {
      const status = agents.statuses.get(taskId);
      return status
        ? {
            taskId,
            status,
            error: status === "errored" ? "The model refused." : undefined,
          }
        : undefined;
    }),
    getThread: vi.fn(async (id: string) =>
      agents.threads.has(id) ? { id, scope: agents.threads.get(id) } : null,
    ),
    isAgentChatAiSetupReady: vi.fn(async () => agents.aiReady),
  };
});

vi.mock("@agent-native/core/labs/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/labs/server")>();
  return {
    ...actual,
    getUserLabEnabled: vi.fn(async () => true),
    assertLabEnabled: vi.fn(async () => undefined),
  };
});

vi.mock("./content-rules.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./content-rules.js")>();
  return { ...actual, drainContentRuleRuns: vi.fn(async () => 0) };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-rule-fills-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "owner@example.com";
const DAY_MS = 24 * 60 * 60_000;

let getDb: (typeof import("../db/index.js"))["getDb"];
let schema: typeof import("../db/schema.js");
let rules: typeof import("./content-rules.js");
let columnFill: typeof import("./column-fill.js");
let createDatabase: typeof import("../../actions/create-content-database.js").default;
let configureProperty: typeof import("../../actions/configure-document-property.js").default;
let getDatabase: typeof import("../../actions/get-content-database.js").default;
let createRow: typeof import("../../actions/add-database-item.js").default;
let setProperty: typeof import("../../actions/set-document-property.js").default;

const asOwner = async <T>(run: () => T): Promise<Awaited<T>> =>
  await runWithRequestContext({ userEmail: OWNER }, async () => await run());

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  rules = await import("./content-rules.js");
  columnFill = await import("./column-fill.js");
  createDatabase = (await import("../../actions/create-content-database.js"))
    .default;
  configureProperty = (
    await import("../../actions/configure-document-property.js")
  ).default;
  getDatabase = (await import("../../actions/get-content-database.js")).default;
  createRow = (await import("../../actions/add-database-item.js")).default;
  setProperty = (await import("../../actions/set-document-property.js"))
    .default;
  const plugin = (await import("../plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  agents.spawned.length = 0;
  agents.statuses.clear();
  agents.threads.clear();
  agents.aiReady = true;
});

function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} not found.`);
  return value;
}

function agentRun(index: number) {
  return {
    threadId: `thread-${index}`,
    turnId: `run-task-task-${index}`,
  } as never;
}

async function fixture() {
  const created = await asOwner(() =>
    createDatabase.run({ title: "Articles" }),
  );
  const databaseId = created.database.id;
  const databaseDocumentId = created.database.documentId;
  const addProperty = async (name: string, type: string, options?: unknown) => {
    const response = (await asOwner(() =>
      configureProperty.run({
        documentId: databaseDocumentId,
        databaseId,
        name,
        type,
        ...(options ? { options } : {}),
      } as never),
    )) as { properties: Array<{ definition: { id: string; name: string } }> };
    return found(
      response.properties.find(
        (candidate) => candidate.definition.name === name,
      ),
      `Property ${name}`,
    ).definition.id;
  };
  const summary = await addProperty("Summary", "text");
  const reviewed = await addProperty("Reviewed", "checkbox");
  return { databaseId, databaseDocumentId, summary, reviewed };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

async function addRow(
  ids: Fixture,
  title: string,
  propertyValues: Record<string, unknown> = {},
) {
  const response = await asOwner(() =>
    getDatabase.run({ databaseId: ids.databaseId }),
  );
  if (!("database" in response) || !response.mutationContract) {
    throw new Error("Fixture collection has no mutation contract.");
  }
  const contract = response.mutationContract;
  const row = await asOwner(() =>
    createRow.run({
      target: {
        spaceId: contract.target.spaceId,
        databaseId: contract.target.databaseId,
        databaseDocumentId: contract.target.databaseDocumentId,
      },
      expectedSchemaRevision: contract.schemaRevision,
      idempotencyKey: `seed-${crypto.randomUUID()}`,
      title,
      propertyValues,
    }),
  );
  return row.receipt.row.documentId;
}

const fillSummary = (ids: Fixture) =>
  asOwner(() =>
    rules.createContentRule({
      databaseId: ids.databaseId,
      trigger: { kind: "row.added" },
      action: {
        kind: "fill-ai",
        propertyId: ids.summary,
        instruction: "A one-line summary of the page",
      },
    }),
  );

async function cellValue(documentId: string, propertyId: string) {
  const row = firstRow(
    await getDb()
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.documentId, documentId),
          eq(schema.documentPropertyValues.propertyId, propertyId),
        ),
      ),
  );
  return row ? JSON.parse(row.valueJson) : null;
}

async function runsFor(ruleId: string) {
  return getDb()
    .select()
    .from(schema.contentRuleRuns)
    .where(eq(schema.contentRuleRuns.ruleId, ruleId))
    .orderBy(asc(schema.contentRuleRuns.createdAt));
}

async function runFor(ruleId: string, documentId: string) {
  const runs = await runsFor(ruleId);
  return found(
    runs.find((run) => run.documentId === documentId),
    `Run for ${documentId}`,
  );
}

async function fillOf(runId: string) {
  return found(
    firstRow(
      await getDb()
        .select()
        .from(schema.contentColumnFills)
        .where(eq(schema.contentColumnFills.ruleRunId, runId)),
    ),
    `Fill for run ${runId}`,
  );
}

async function drain() {
  for (;;) {
    const claimed = await rules.claimContentRuleRuns(50);
    if (!claimed.length) return;
    for (const run of claimed) await rules.executeContentRuleRun(run);
  }
}

async function seedFills(
  ids: Fixture,
  ruleId: string,
  count: number,
  status: string,
  oldestAt: number,
) {
  await getDb()
    .insert(schema.contentColumnFills)
    .values(
      Array.from({ length: count }, (_, index) => ({
        id: `seed-${ruleId}-${status}-${index}`,
        ownerEmail: OWNER,
        databaseId: ids.databaseId,
        databaseDocumentId: ids.databaseDocumentId,
        propertyId: ids.summary,
        instruction: "Seeded",
        status,
        total: 1,
        ruleId,
        ruleRunId: `seed-run-${ruleId}-${status}-${index}`,
        createdAt: new Date(oldestAt + index * 1_000).toISOString(),
        updatedAt: new Date(oldestAt + index * 1_000).toISOString(),
      })),
    );
}

describe("Rules that fill a column with AI", () => {
  it("can't be saved without AI set up, or on a column Fill with AI can't fill", async () => {
    const ids = await fixture();
    agents.aiReady = false;
    await expect(fillSummary(ids)).rejects.toMatchObject({
      errorCode: "AI_SETUP_REQUIRED",
    });
    const off = await asOwner(() =>
      rules.createContentRule({
        databaseId: ids.databaseId,
        enabled: false,
        trigger: { kind: "row.added" },
        action: {
          kind: "fill-ai",
          propertyId: ids.summary,
          instruction: "A one-line summary of the page",
        },
      }),
    );
    await expect(
      asOwner(() => rules.updateContentRule({ ruleId: off.id, enabled: true })),
    ).rejects.toMatchObject({ errorCode: "AI_SETUP_REQUIRED" });

    agents.aiReady = true;
    await expect(
      asOwner(() =>
        rules.createContentRule({
          databaseId: ids.databaseId,
          trigger: { kind: "row.added" },
          action: {
            kind: "fill-ai",
            propertyId: ids.reviewed,
            instruction: "Whether it was reviewed",
          },
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "CONTENT_RULE_INVALID" });

    const rule = await fillSummary(ids);
    expect(rule).toMatchObject({
      enabled: true,
      action: {
        kind: "fill-ai",
        propertyId: ids.summary,
        instruction: "A one-line summary of the page",
      },
      dailyFills: { used: 0, limit: 200, resumesAt: null },
    });
  });

  it("fills an empty cell when a row is added, and the run shows what it wrote", async () => {
    const ids = await fixture();
    const rule = await fillSummary(ids);
    const row = await addRow(ids, "Getting started");

    await drain();
    const filling = await runFor(rule.id, row);
    expect(filling).toMatchObject({
      status: "filling",
      leaseToken: null,
      settledAt: null,
    });
    const fill = await fillOf(filling.id);
    expect(fill).toMatchObject({
      ruleId: rule.id,
      ownerEmail: OWNER,
      propertyId: ids.summary,
      instruction: "A one-line summary of the page",
      total: 1,
    });
    expect(agents.spawned).toHaveLength(1);
    const task = found(agents.spawned[0], "Agent task");
    expect(task).toMatchObject({
      ownerEmail: OWNER,
      quiet: true,
      allowedActionNames: ["get-document", "fill-column-cell"],
    });
    expect(String(task.instructions)).toContain(
      "A one-line summary of the page",
    );
    const listed = await asOwner(() =>
      columnFill.listColumnFills(ids.databaseId),
    );
    expect(listed).toEqual([
      expect.objectContaining({
        id: fill.id,
        ruleId: rule.id,
        cells: [
          expect.objectContaining({ documentId: row, status: "running" }),
        ],
      }),
    ]);

    const saved = await asOwner(() =>
      columnFill.fillColumnCell(
        { fillId: fill.id, documentId: row, value: "How to get started." },
        agentRun(1),
      ),
    );
    expect(saved).toEqual({ status: "filled", message: "Saved." });
    expect(await cellValue(row, ids.summary)).toBe("How to get started.");
    expect(await runFor(rule.id, row)).toMatchObject({
      status: "done",
      reason: null,
      lastError: null,
    });
    const runs = await asOwner(() =>
      rules.listContentRuleRuns({ databaseId: ids.databaseId }),
    );
    expect(runs).toEqual([
      expect.objectContaining({
        documentId: row,
        status: "done",
        value: "How to get started.",
      }),
    ]);
    const listedRules = await asOwner(() =>
      rules.listContentRules(ids.databaseId),
    );
    expect(listedRules.map((each) => each.dailyFills)).toEqual([
      {
        used: 1,
        limit: 200,
        resumesAt: null,
      },
    ]);
  });

  it("skips a row whose cell already has a value and leaves the value alone", async () => {
    const ids = await fixture();
    const rule = await fillSummary(ids);
    const row = await addRow(ids, "Already written", {
      [ids.summary]: "Written by hand.",
    });

    await drain();
    expect(await runFor(rule.id, row)).toMatchObject({
      status: "skipped",
      reason: "already-set",
    });
    expect(agents.spawned).toHaveLength(0);
    expect(await cellValue(row, ids.summary)).toBe("Written by hand.");
  });

  it("starts no other rule with the AI's write", async () => {
    const ids = await fixture();
    const rule = await fillSummary(ids);
    const followUp = await asOwner(() =>
      rules.createContentRule({
        databaseId: ids.databaseId,
        trigger: { kind: "property.changed", propertyId: ids.summary },
        action: {
          kind: "set",
          propertyId: ids.reviewed,
          value: { kind: "fixed", value: true },
        },
      }),
    );
    const row = await addRow(ids, "Filled by AI");
    await drain();
    const fill = await fillOf((await runFor(rule.id, row)).id);
    await asOwner(() =>
      columnFill.fillColumnCell(
        { fillId: fill.id, documentId: row, value: "A summary." },
        agentRun(1),
      ),
    );

    expect(await cellValue(row, ids.summary)).toBe("A summary.");
    expect(await runsFor(followUp.id)).toHaveLength(0);

    const byHand = await addRow(ids, "Written by a person");
    await asOwner(() =>
      setProperty.run({
        documentId: byHand,
        databaseId: ids.databaseId,
        propertyId: ids.summary,
        value: "A person's summary.",
      } as never),
    );
    expect(await runsFor(followUp.id)).toEqual([
      expect.objectContaining({ documentId: byHand }),
    ]);
  });

  it("waits while five of the rule's fills run, and after 200 fills in a day", async () => {
    const ids = await fixture();
    const paced = await fillSummary(ids);
    await seedFills(ids, paced.id, 5, "running", Date.now() - 60_000);
    const pacedRow = await addRow(ids, "Sixth at once");
    const before = Date.now();
    await drain();
    const waiting = await runFor(paced.id, pacedRow);
    expect(waiting).toMatchObject({
      status: "pending",
      reason: null,
      attempts: 0,
      leaseToken: null,
    });
    expect(Date.parse(waiting.nextAttemptAt)).toBeGreaterThan(before);
    expect(Date.parse(waiting.nextAttemptAt)).toBeLessThanOrEqual(
      Date.now() + 20_000,
    );

    const capped = await fillSummary(ids);
    const oldestAt = Date.now() - 2 * 60 * 60_000;
    await seedFills(ids, capped.id, 200, "done", oldestAt);
    const resumesAt = new Date(oldestAt + DAY_MS).toISOString();
    const cappedRow = await addRow(ids, "The 201st");
    agents.spawned.length = 0;
    await drain();

    expect(await runFor(capped.id, cappedRow)).toMatchObject({
      status: "pending",
      reason: "daily-limit",
      attempts: 0,
      nextAttemptAt: resumesAt,
    });
    expect(agents.spawned).toHaveLength(0);
    const listed = await asOwner(() => rules.listContentRules(ids.databaseId));
    expect(listed.find((rule) => rule.id === capped.id)?.dailyFills).toEqual({
      used: 200,
      limit: 200,
      resumesAt,
    });
    const runs = await asOwner(() =>
      rules.listContentRuleRuns({ databaseId: ids.databaseId }),
    );
    expect(
      runs.find(
        (run) => run.documentId === cappedRow && run.ruleId === capped.id,
      ),
    ).toMatchObject({
      status: "pending",
      reason: "daily-limit",
      nextAttemptAt: resumesAt,
    });
  });

  it("fails without the owner's AI, skips an empty page, and fills again on Try again", async () => {
    const ids = await fixture();
    const rule = await fillSummary(ids);

    agents.aiReady = false;
    const noAi = await addRow(ids, "No AI");
    await drain();
    expect(await runFor(rule.id, noAi)).toMatchObject({
      status: "failed",
      lastError: "AI isn't set up for the person who saved this rule.",
    });
    expect(agents.spawned).toHaveLength(0);

    agents.aiReady = true;
    const empty = await addRow(ids, "Empty page");
    await drain();
    const emptyFill = await fillOf((await runFor(rule.id, empty)).id);
    await asOwner(() =>
      columnFill.fillColumnCell(
        {
          fillId: emptyFill.id,
          documentId: empty,
          value: null,
          reason: "The page is empty.",
        },
        agentRun(1),
      ),
    );
    expect(await runFor(rule.id, empty)).toMatchObject({
      status: "skipped",
      reason: "nothing-to-fill",
      lastError: "The page is empty.",
    });

    const refused = await addRow(ids, "Model refused");
    await drain();
    const refusedRun = await runFor(rule.id, refused);
    const refusedFill = await fillOf(refusedRun.id);
    agents.statuses.set("task-2", "errored");
    await columnFill.advanceColumnFill(refusedFill.id);
    expect(await runFor(rule.id, refused)).toMatchObject({
      status: "failed",
      lastError: "The model refused.",
    });

    await asOwner(() =>
      columnFill.retryColumnFillCell({
        fillId: refusedFill.id,
        documentId: refused,
      }),
    );
    expect(await runFor(rule.id, refused)).toMatchObject({
      status: "filling",
      lastError: null,
      settledAt: null,
    });
    expect(agents.spawned).toHaveLength(3);
    await asOwner(() =>
      columnFill.fillColumnCell(
        { fillId: refusedFill.id, documentId: refused, value: "Second try." },
        agentRun(3),
      ),
    );
    expect(await runFor(rule.id, refused)).toMatchObject({ status: "done" });
    expect(await cellValue(refused, ids.summary)).toBe("Second try.");
  });

  it("lets a person fill the column by hand while a rule fills a row", async () => {
    const ids = await fixture();
    const other = await addRow(ids, "By hand");
    const rule = await fillSummary(ids);
    const fromRule = await addRow(ids, "From the rule");
    await drain();
    expect(await runFor(rule.id, fromRule)).toMatchObject({
      status: "filling",
    });

    const byHand = await asOwner(() =>
      columnFill.startColumnFill({
        databaseId: ids.databaseId,
        propertyId: ids.summary,
        instruction: "One sentence",
        rewrite: false,
        documentIds: [other],
      }),
    );
    expect(byHand).toMatchObject({ ruleId: null, status: "running" });
    const listed = await asOwner(() =>
      columnFill.listColumnFills(ids.databaseId),
    );
    expect(listed.map((fill) => fill.ruleId)).toEqual([null, rule.id]);
  });

  it("saves nothing once its rule is deleted", async () => {
    const ids = await fixture();
    const rule = await fillSummary(ids);
    const row = await addRow(ids, "Orphaned");
    await drain();
    const fill = await fillOf((await runFor(rule.id, row)).id);
    await asOwner(() => rules.deleteContentRule(rule.id));

    const saved = await asOwner(() =>
      columnFill.fillColumnCell(
        { fillId: fill.id, documentId: row, value: "Too late." },
        agentRun(1),
      ),
    );
    expect(saved.status).toBe("failed");
    expect(await cellValue(row, ids.summary)).toBeNull();
    await expect(
      asOwner(() =>
        columnFill.retryColumnFillCell({ fillId: fill.id, documentId: row }),
      ),
    ).rejects.toMatchObject({ errorCode: "CONTENT_RULE_NOT_FOUND" });
  });
});
