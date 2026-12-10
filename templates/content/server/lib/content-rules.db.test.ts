import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { and, asc, eq, inArray } from "drizzle-orm";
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

const state = vi.hoisted(() => ({
  labOn: true,
  autoDrain: false,
  beforeRuleWrite: null as null | (() => Promise<void>),
}));

vi.mock("@agent-native/core/labs/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/labs/server")>();
  return {
    ...actual,
    getUserLabEnabled: vi.fn(async () => state.labOn),
    assertLabEnabled: vi.fn(async () => {
      if (!state.labOn) throw new Error("Lab off");
    }),
  };
});

vi.mock("../../actions/_database-row-mutation.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../actions/_database-row-mutation.js")
    >();
  return {
    ...actual,
    getDatabaseMutationContract: vi.fn(
      async (
        ...args: Parameters<typeof actual.getDatabaseMutationContract>
      ) => {
        const hook = state.beforeRuleWrite;
        state.beforeRuleWrite = null;
        if (hook) await hook();
        return actual.getDatabaseMutationContract(...args);
      },
    ),
  };
});

vi.mock("./content-rules.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./content-rules.js")>();
  return {
    ...actual,
    drainContentRuleRuns: vi.fn(
      async (context: Parameters<typeof actual.drainContentRuleRuns>[0]) =>
        state.autoDrain ? actual.drainContentRuleRuns(context) : 0,
    ),
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-rules-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "owner@example.com";
const COLLEAGUE = "colleague@example.com";
const STAGES = [
  { id: "todo", name: "To do", color: "gray" },
  { id: "doing", name: "Doing", color: "blue" },
  { id: "done", name: "Done", color: "green" },
];

let getDb: (typeof import("../db/index.js"))["getDb"];
let schema: typeof import("../db/schema.js");
let rules: typeof import("./content-rules.js");
let webhooks: typeof import("../../actions/_content-webhooks.js");
let createDatabase: typeof import("../../actions/create-content-database.js").default;
let configureProperty: typeof import("../../actions/configure-document-property.js").default;
let deleteProperty: typeof import("../../actions/delete-document-property.js").default;
let getDatabase: typeof import("../../actions/get-content-database.js").default;
let createRow: typeof import("../../actions/add-database-item.js").default;
let updateRow: typeof import("../../actions/update-database-item.js").default;
let setProperty: typeof import("../../actions/set-document-property.js").default;
let createRuleAction: typeof import("../../actions/create-content-rule.js").default;
let patchRows: typeof import("../../actions/patch-database-items.js").default;

const as = async <T>(email: string, run: () => T): Promise<Awaited<T>> =>
  await runWithRequestContext({ userEmail: email }, async () => await run());
const asOwner = <T>(run: () => T) => as(OWNER, run);

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  rules = await import("./content-rules.js");
  webhooks = await import("../../actions/_content-webhooks.js");
  createDatabase = (await import("../../actions/create-content-database.js"))
    .default;
  configureProperty = (
    await import("../../actions/configure-document-property.js")
  ).default;
  deleteProperty = (await import("../../actions/delete-document-property.js"))
    .default;
  getDatabase = (await import("../../actions/get-content-database.js")).default;
  createRow = (await import("../../actions/add-database-item.js")).default;
  updateRow = (await import("../../actions/update-database-item.js")).default;
  setProperty = (await import("../../actions/set-document-property.js"))
    .default;
  createRuleAction = (await import("../../actions/create-content-rule.js"))
    .default;
  patchRows = (await import("../../actions/patch-database-items.js")).default;
  const plugin = (await import("../plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  state.labOn = true;
  state.autoDrain = false;
  state.beforeRuleWrite = null;
});

function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} not found.`);
  return value;
}

async function contractOf(databaseId: string, email = OWNER) {
  const response = await as(email, () => getDatabase.run({ databaseId }));
  if (!("database" in response) || !response.mutationContract) {
    throw new Error("Fixture collection has no mutation contract.");
  }
  return response.mutationContract;
}

async function fixture() {
  const created = await asOwner(() => createDatabase.run({ title: "Tasks" }));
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
  const stage = await addProperty("Stage", "status", { options: STAGES });
  const doneOn = await addProperty("Done on", "date");
  const closedBy = await addProperty("Closed by", "person");
  const reviewed = await addProperty("Reviewed", "checkbox");
  return { databaseId, databaseDocumentId, stage, doneOn, closedBy, reviewed };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

async function addRow(
  ids: Fixture,
  title: string,
  propertyValues: Record<string, unknown> = {},
  email = OWNER,
) {
  const contract = await contractOf(ids.databaseId, email);
  const response = await as(email, () =>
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
  return response.receipt.row;
}

async function setValue(
  ids: Fixture,
  documentId: string,
  propertyId: string,
  value: unknown,
  email = OWNER,
) {
  await as(email, () =>
    setProperty.run({
      documentId,
      databaseId: ids.databaseId,
      propertyId,
      value,
    } as never),
  );
}

async function createRule(
  ids: Fixture,
  rule: Omit<Parameters<typeof rules.createContentRule>[0], "databaseId">,
  email = OWNER,
) {
  return as(email, () =>
    rules.createContentRule({ databaseId: ids.databaseId, ...rule }),
  );
}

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

async function onlyRun(ruleId: string) {
  const runs = await runsFor(ruleId);
  expect(runs).toHaveLength(1);
  return found(runs[0], "Run");
}

async function drain() {
  let settled = 0;
  for (;;) {
    const claimed = await rules.claimContentRuleRuns(50);
    if (!claimed.length) return settled;
    for (const run of claimed) {
      await rules.executeContentRuleRun(run);
      settled += 1;
    }
  }
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

const doneSetsDate = (ids: Fixture) =>
  createRule(ids, {
    trigger: { kind: "property.changed", propertyId: ids.stage, to: ["done"] },
    action: {
      kind: "set",
      propertyId: ids.doneOn,
      value: { kind: "today" },
    },
  });

describe("Content rules", () => {
  it("sets a column once when a row is added", async () => {
    const ids = await fixture();
    const rule = await createRule(ids, {
      trigger: { kind: "row.added" },
      action: {
        kind: "set",
        propertyId: ids.stage,
        value: { kind: "fixed", value: "todo" },
      },
    });
    const row = await addRow(ids, "Write the brief");

    expect(await drain()).toBeGreaterThanOrEqual(1);
    expect(await cellValue(row.documentId, ids.stage)).toBe("todo");
    const run = await onlyRun(rule.id);
    expect(run).toMatchObject({
      status: "done",
      repeat: false,
      eventType: "row.added",
      actorEmail: OWNER,
      actorKind: "human",
    });

    const listed = await asOwner(() =>
      rules.listContentRuleRuns({ databaseId: ids.databaseId }),
    );
    expect(listed).toEqual([
      expect.objectContaining({
        ruleId: rule.id,
        documentId: row.documentId,
        rowTitle: "Write the brief",
        status: "done",
      }),
    ]);
  });

  it("sets the date when the status changes to Done, from a row page or the table", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const fromPage = await addRow(ids, "From the row page");
    const fromTable = await addRow(ids, "From the table");

    await setValue(ids, fromPage.documentId, ids.stage, "doing");
    await setValue(ids, fromPage.documentId, ids.stage, "done");
    const contract = await contractOf(ids.databaseId);
    await asOwner(() =>
      updateRow.run({
        target: {
          spaceId: contract.target.spaceId,
          databaseId: contract.target.databaseId,
          databaseDocumentId: contract.target.databaseDocumentId,
        },
        expectedSchemaRevision: contract.schemaRevision,
        idempotencyKey: `edit-${crypto.randomUUID()}`,
        itemId: fromTable.itemId,
        documentId: fromTable.documentId,
        expectedRowRevision: fromTable.rowRevision,
        propertyValues: { [ids.stage]: "done" },
      }),
    );

    expect(await runsFor(rule.id)).toHaveLength(2);
    await drain();
    for (const row of [fromPage, fromTable]) {
      expect(await cellValue(row.documentId, ids.doneOn)).toMatchObject({
        start: today(),
      });
    }
    expect((await runsFor(rule.id)).map((run) => run.status)).toEqual([
      "done",
      "done",
    ]);
  });

  it("runs right after the change commits", async () => {
    const ids = await fixture();
    await doneSetsDate(ids);
    const row = await addRow(ids, "Ship it");
    state.autoDrain = true;

    await setValue(ids, row.documentId, ids.stage, "done");

    await vi.waitFor(
      async () =>
        expect(await cellValue(row.documentId, ids.doneOn)).toMatchObject({
          start: today(),
        }),
      { timeout: 10_000, interval: 100 },
    );
  });

  it("sets the person who made the change", async () => {
    const ids = await fixture();
    await createRule(ids, {
      trigger: {
        kind: "property.changed",
        propertyId: ids.reviewed,
        to: ["true"],
      },
      action: {
        kind: "set",
        propertyId: ids.closedBy,
        value: { kind: "actor" },
      },
    });
    const row = await addRow(ids, "Check the copy");

    await setValue(ids, row.documentId, ids.reviewed, true);
    await drain();

    expect(await cellValue(row.documentId, ids.closedBy)).toEqual([OWNER]);
  });

  it("skips rows the condition leaves out, and values already set", async () => {
    const ids = await fixture();
    const rule = await createRule(ids, {
      trigger: { kind: "property.changed", propertyId: ids.reviewed },
      condition: { propertyId: ids.stage, anyOf: ["done"] },
      action: {
        kind: "set",
        propertyId: ids.closedBy,
        value: { kind: "fixed", value: [COLLEAGUE] },
      },
    });
    const row = await addRow(ids, "Edit pass");

    await setValue(ids, row.documentId, ids.reviewed, true);
    await drain();
    await setValue(ids, row.documentId, ids.stage, "done");
    await setValue(ids, row.documentId, ids.reviewed, false);
    await drain();
    await setValue(ids, row.documentId, ids.reviewed, true);
    await drain();

    expect(await cellValue(row.documentId, ids.closedBy)).toEqual([COLLEAGUE]);
    const runs = await runsFor(rule.id);
    expect(runs.map((run) => [run.status, run.reason])).toEqual([
      ["skipped", "condition-false"],
      ["done", null],
      ["skipped", "already-set"],
    ]);
  });

  it("changes nothing when a run is retried after it already wrote", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Retry me");
    await setValue(ids, row.documentId, ids.stage, "done");
    await drain();
    const first = await onlyRun(rule.id);
    expect(first.status).toBe("done");

    await setValue(ids, row.documentId, ids.doneOn, { start: "2020-01-01" });
    await getDb()
      .update(schema.contentRuleRuns)
      .set({ status: "pending", settledAt: null })
      .where(eq(schema.contentRuleRuns.id, first.id));
    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "done",
      repeat: true,
    });
    expect(await cellValue(row.documentId, ids.doneOn)).toMatchObject({
      start: "2020-01-01",
    });
  });

  it("retries a run that fails, shows the error, then gives up", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Lost column");
    await setValue(ids, row.documentId, ids.stage, "done");
    await asOwner(() =>
      deleteProperty.run({
        documentId: ids.databaseDocumentId,
        databaseId: ids.databaseId,
        propertyId: ids.doneOn,
      }),
    );

    await drain();
    const waiting = await onlyRun(rule.id);
    expect(waiting.status).toBe("pending");
    expect(waiting.attempts).toBe(1);
    expect(waiting.lastError).toMatch(/column this rule sets was deleted/);
    expect(Date.parse(waiting.nextAttemptAt)).toBeGreaterThan(Date.now());
    const listed = await asOwner(() =>
      rules.listContentRuleRuns({ databaseId: ids.databaseId }),
    );
    expect(listed[0]).toMatchObject({
      status: "pending",
      error: waiting.lastError,
      nextAttemptAt: waiting.nextAttemptAt,
    });

    await getDb()
      .update(schema.contentRuleRuns)
      .set({
        attempts: webhooks.CONTENT_WEBHOOK_MAX_ATTEMPTS - 1,
        nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
      })
      .where(eq(schema.contentRuleRuns.id, waiting.id));
    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "failed",
      attempts: webhooks.CONTENT_WEBHOOK_MAX_ATTEMPTS,
    });
  });

  it("starts no rule from a rule's own change", async () => {
    const ids = await fixture();
    const first = await doneSetsDate(ids);
    const second = await createRule(ids, {
      trigger: { kind: "property.changed", propertyId: ids.doneOn },
      action: {
        kind: "set",
        propertyId: ids.reviewed,
        value: { kind: "fixed", value: true },
      },
    });
    const looping = await createRule(ids, {
      trigger: { kind: "property.changed", propertyId: ids.stage },
      action: {
        kind: "set",
        propertyId: ids.stage,
        value: { kind: "fixed", value: "doing" },
      },
    });
    const row = await addRow(ids, "Loop check");

    await setValue(ids, row.documentId, ids.stage, "done");
    await drain();

    expect((await onlyRun(first.id)).status).toBe("done");
    expect((await onlyRun(looping.id)).status).toBe("done");
    expect(await runsFor(second.id)).toHaveLength(0);
    expect(await cellValue(row.documentId, ids.reviewed)).not.toBe(true);
  });

  it("skips waiting runs once a rule is turned off or changed", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Toggle");

    await setValue(ids, row.documentId, ids.stage, "done");
    await asOwner(() =>
      rules.updateContentRule({
        ruleId: rule.id,
        expectedVersion: rule.version,
        enabled: false,
      }),
    );
    await setValue(ids, row.documentId, ids.stage, "todo");
    await drain();

    const offRuns = await runsFor(rule.id);
    expect(offRuns.map((run) => [run.status, run.reason])).toEqual([
      ["skipped", "rule-off"],
    ]);
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();

    const on = await asOwner(() =>
      rules.updateContentRule({ ruleId: rule.id, enabled: true }),
    );
    await setValue(ids, row.documentId, ids.stage, "done");
    await asOwner(() =>
      rules.updateContentRule({
        ruleId: rule.id,
        expectedVersion: on.version,
        action: {
          kind: "set",
          propertyId: ids.reviewed,
          value: { kind: "fixed", value: true },
        },
      }),
    );
    await drain();

    expect((await runsFor(rule.id)).slice(-1)[0]).toMatchObject({
      status: "skipped",
      reason: "rule-changed",
    });
    await expect(
      asOwner(() =>
        rules.updateContentRule({
          ruleId: rule.id,
          expectedVersion: on.version,
          enabled: false,
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "CONTENT_RULE_VERSION_CONFLICT" });
  });

  it("does nothing while the owner's Rules Lab is off", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Lab check");
    await setValue(ids, row.documentId, ids.stage, "done");
    state.labOn = false;

    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "skipped",
      reason: "lab-off",
    });
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
    await expect(
      asOwner(() =>
        createRuleAction.run({
          databaseId: ids.databaseId,
          trigger: { kind: "row.added" },
          action: {
            kind: "set",
            propertyId: ids.stage,
            value: { kind: "fixed", value: "todo" },
          },
        }),
      ),
    ).rejects.toThrow("Lab off");
  });

  it("takes edit access to add a rule, and pauses one whose owner loses it", async () => {
    const ids = await fixture();
    const action = {
      kind: "set" as const,
      propertyId: ids.doneOn,
      value: { kind: "today" as const },
    };
    await expect(
      createRule(ids, { trigger: { kind: "row.added" }, action }, COLLEAGUE),
    ).rejects.toThrow();

    const shareId = `share-${crypto.randomUUID()}`;
    await getDb().insert(schema.documentShares).values({
      id: shareId,
      resourceId: ids.databaseDocumentId,
      principalType: "user",
      principalId: COLLEAGUE,
      role: "editor",
      createdBy: OWNER,
      createdAt: new Date().toISOString(),
    });
    const rule = await createRule(
      ids,
      {
        trigger: { kind: "property.changed", propertyId: ids.stage },
        action,
      },
      COLLEAGUE,
    );
    expect(rule.createdBy).toBe(COLLEAGUE);
    const row = await addRow(ids, "Shared row");

    await getDb()
      .delete(schema.documentShares)
      .where(eq(schema.documentShares.id, shareId));
    await setValue(ids, row.documentId, ids.stage, "done");
    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "skipped",
      reason: "owner-lost-access",
    });
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
    const [listed] = await asOwner(() =>
      rules.listContentRules(ids.databaseId),
    );
    expect(listed).toMatchObject({
      id: rule.id,
      pausedReason: "owner-lost-access",
    });

    const resumed = await asOwner(() =>
      rules.updateContentRule({ ruleId: rule.id, enabled: true }),
    );
    expect(resumed).toMatchObject({ pausedReason: null });
    await setValue(ids, row.documentId, ids.stage, "todo");
    await drain();
    expect(await cellValue(row.documentId, ids.doneOn)).toMatchObject({
      start: today(),
    });
  });

  it("shows a run whose condition column is gone as failing, not skipped", async () => {
    const ids = await fixture();
    const rule = await createRule(ids, {
      trigger: { kind: "property.changed", propertyId: ids.stage },
      condition: { propertyId: ids.reviewed, anyOf: ["true"] },
      action: {
        kind: "set",
        propertyId: ids.doneOn,
        value: { kind: "today" },
      },
    });
    const row = await addRow(ids, "Unevaluable");
    await setValue(ids, row.documentId, ids.stage, "done");
    await asOwner(() =>
      deleteProperty.run({
        documentId: ids.databaseDocumentId,
        databaseId: ids.databaseId,
        propertyId: ids.reviewed,
      }),
    );

    await drain();

    const run = await onlyRun(rule.id);
    expect(run.status).toBe("pending");
    expect(run.lastError).toMatch(/column this rule checks was deleted/);
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
  });

  it("refuses a value or option that doesn't fit its column", async () => {
    const ids = await fixture();
    await expect(
      createRule(ids, {
        trigger: { kind: "row.added" },
        action: {
          kind: "set",
          propertyId: ids.closedBy,
          value: { kind: "today" },
        },
      }),
    ).rejects.toThrow();
    await expect(
      createRule(ids, {
        trigger: {
          kind: "property.changed",
          propertyId: ids.stage,
          to: ["missing-option"],
        },
        action: {
          kind: "set",
          propertyId: ids.doneOn,
          value: { kind: "today" },
        },
      }),
    ).rejects.toThrow();
  });

  it("reports a run that already wrote as done, even once its rule is off", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Wrote, then off");
    await setValue(ids, row.documentId, ids.stage, "done");
    await drain();
    const first = await onlyRun(rule.id);
    await asOwner(() =>
      rules.updateContentRule({
        ruleId: rule.id,
        expectedVersion: rule.version,
        enabled: false,
      }),
    );
    await getDb()
      .update(schema.contentRuleRuns)
      .set({ status: "pending", settledAt: null })
      .where(eq(schema.contentRuleRuns.id, first.id));

    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "done",
      repeat: true,
    });
  });

  it("writes nothing once another worker has taken the run over", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Taken over");
    await setValue(ids, row.documentId, ids.stage, "done");
    const claimed = found(
      (await rules.claimContentRuleRuns(50)).find(
        (run) => run.ruleId === rule.id,
      ),
      "Claimed run",
    );
    await getDb()
      .update(schema.contentRuleRuns)
      .set({ leaseToken: "another-worker" })
      .where(eq(schema.contentRuleRuns.id, claimed.id));

    await rules.executeContentRuleRun(claimed);

    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
    expect(await onlyRun(rule.id)).toMatchObject({
      status: "pending",
      leaseToken: "another-worker",
    });
  });

  it("hands back runs it claimed but had no time to start", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Out of time");
    await setValue(ids, row.documentId, ids.stage, "done");
    let checks = 0;
    const signal = {
      get aborted() {
        checks += 1;
        return checks > 1;
      },
    } as unknown as AbortSignal;
    state.autoDrain = true;

    const settled = await rules.drainContentRuleRuns({
      deadlineAt: Date.now() + 60_000,
      signal,
    });

    expect(settled).toBe(0);
    expect(await onlyRun(rule.id)).toMatchObject({
      status: "pending",
      leaseToken: null,
      leaseExpiresAt: null,
      attempts: 0,
    });
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
  });

  it("records every run when one bulk change starts more than a batch of them", async () => {
    const ids = await fixture();
    const ruleIds: string[] = [];
    for (let index = 0; index < 26; index += 1) {
      const rule = await createRule(ids, {
        trigger: { kind: "property.changed", propertyId: ids.stage },
        action: {
          kind: "set",
          propertyId: ids.doneOn,
          value: { kind: "today" },
        },
      });
      ruleIds.push(rule.id);
    }
    const rows: Array<Awaited<ReturnType<typeof addRow>>> = [];
    for (let index = 0; index < 20; index += 1) {
      rows.push(await addRow(ids, `Bulk ${index + 1}`));
    }
    const contract = await contractOf(ids.databaseId);

    await asOwner(() =>
      patchRows.run({
        target: {
          spaceId: contract.target.spaceId,
          databaseId: contract.target.databaseId,
          databaseDocumentId: contract.target.databaseDocumentId,
        },
        expectedSchemaRevision: contract.schemaRevision,
        idempotencyKey: `bulk-${crypto.randomUUID()}`,
        rows: rows.map((row) => ({
          itemId: row.itemId,
          documentId: row.documentId,
          expectedRowRevision: row.rowRevision,
          propertyEntries: [
            {
              propertyId: ids.stage,
              propertyType: "status" as const,
              value: "done",
            },
          ],
        })),
      }),
    );

    const recorded = await getDb()
      .select({ id: schema.contentRuleRuns.id })
      .from(schema.contentRuleRuns)
      .where(inArray(schema.contentRuleRuns.ruleId, ruleIds));
    expect(recorded).toHaveLength(520);
    await getDb()
      .delete(schema.contentRuleRuns)
      .where(inArray(schema.contentRuleRuns.ruleId, ruleIds));
  });

  it("skips a run whose rule is turned off while it runs, even when the row changed too", async () => {
    const ids = await fixture();
    const rule = await doneSetsDate(ids);
    const row = await addRow(ids, "Off mid-run");
    await setValue(ids, row.documentId, ids.stage, "done");
    state.beforeRuleWrite = async () => {
      await getDb()
        .update(schema.contentRules)
        .set({ enabled: false })
        .where(eq(schema.contentRules.id, rule.id));
      await setValue(ids, row.documentId, ids.reviewed, true);
    };

    await drain();

    expect(await onlyRun(rule.id)).toMatchObject({
      status: "skipped",
      reason: "rule-off",
    });
    expect(await cellValue(row.documentId, ids.doneOn)).toBeNull();
  });

  it("keeps rules off a collection synced from another source, whichever came first", async () => {
    const existing = await fixture();
    const rule = await doneSetsDate(existing);
    const row = await addRow(existing, "Synced later");
    await getDb()
      .insert(schema.contentDatabaseSources)
      .values({
        id: `source-${crypto.randomUUID()}`,
        ownerEmail: OWNER,
        databaseId: existing.databaseId,
        sourceType: "builder",
        sourceName: "Builder",
        sourceTable: "articles",
      });
    await setValue(existing, row.documentId, existing.stage, "done");
    expect(await runsFor(rule.id)).toHaveLength(0);

    const ids = await fixture();
    await getDb()
      .insert(schema.contentDatabaseSources)
      .values({
        id: `source-${crypto.randomUUID()}`,
        ownerEmail: OWNER,
        databaseId: ids.databaseId,
        sourceType: "builder",
        sourceName: "Builder",
        sourceTable: "articles",
      });

    await expect(
      createRule(ids, {
        trigger: { kind: "row.added" },
        action: {
          kind: "set",
          propertyId: ids.stage,
          value: { kind: "fixed", value: "todo" },
        },
      }),
    ).rejects.toThrow(/synced from another source/);
  });
});
