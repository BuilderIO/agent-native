import { runActionCleanup } from "@agent-native/core/action";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => {
  const rows: Array<Record<string, any>> = [];
  let id = 0;
  let stateJsonWrites = 0;
  const advisoryLocks = new Map<string, Promise<void>>();
  let beforeNextTransaction: (() => Promise<void>) | undefined;
  const aiFilterBackfills = Object.fromEntries(
    [
      "id",
      "ownerEmail",
      "ruleSetKey",
      "status",
      "stateJson",
      "undoToken",
      "undoExpiresAt",
      "expiresAt",
      "claimId",
      "claimedAt",
      "createdAt",
      "updatedAt",
    ].map((name) => [name, { name }]),
  );

  function matches(condition: any, row: Record<string, any>): boolean {
    if (condition?.op === "and")
      return condition.conditions.every((part: any) => matches(part, row));
    if (condition?.op === "or")
      return condition.conditions.some((part: any) => matches(part, row));
    if (condition?.op === "eq")
      return row[condition.column.name] === condition.value;
    if (condition?.op === "gt")
      return row[condition.column.name] > condition.value;
    if (condition?.op === "lt")
      return row[condition.column.name] < condition.value;
    if (condition?.op === "inArray")
      return condition.values.includes(row[condition.column.name]);
    if (condition?.op === "isNull") return row[condition.column.name] == null;
    if (
      condition?.strings?.join("").includes("retryAfterAt") &&
      condition.values.some((value: unknown) => typeof value === "number")
    ) {
      const retryAfterAt = JSON.parse(row.stateJson).retryAfterAt;
      const now = condition.values.find(
        (value: unknown) => typeof value === "number",
      );
      return (
        typeof now === "number" &&
        (typeof retryAfterAt !== "number" || retryAfterAt <= now)
      );
    }
    return false;
  }

  const db = {
    select: () => ({
      from: () => ({
        where: (condition: unknown) => {
          const result = () => rows.filter((row) => matches(condition, row));
          return {
            orderBy: () => ({
              limit: async (count: number) => result().slice(0, count),
            }),
            limit: async (count: number) => result().slice(0, count),
            for: () => ({
              then: (resolve: (value: Record<string, any>[]) => unknown) =>
                Promise.resolve(result()).then(resolve),
            }),
            then: (resolve: (value: Record<string, any>[]) => unknown) =>
              Promise.resolve(result()).then(resolve),
          };
        },
      }),
    }),
    insert: () => ({
      values: (value: Record<string, any>) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (
              rows.some(
                (row) =>
                  row.ownerEmail === value.ownerEmail &&
                  row.ruleSetKey === value.ruleSetKey &&
                  ["queued", "running", "undoing"].includes(row.status),
              )
            ) {
              return [];
            }
            rows.push(structuredClone(value));
            return [{ id: value.id }];
          },
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, any>) => ({
        where: (condition: unknown) => {
          if (Object.prototype.hasOwnProperty.call(values, "stateJson"))
            stateJsonWrites += 1;
          const updated = rows.filter((row) => matches(condition, row));
          for (const row of updated)
            Object.assign(row, structuredClone(values));
          const result = () => updated.map((row) => ({ ...row }));
          return {
            returning: async (projection?: Record<string, any>) =>
              result().map((row) =>
                projection
                  ? Object.fromEntries(
                      Object.entries(projection).map(([key, column]) => [
                        key,
                        row[column.name],
                      ]),
                    )
                  : row,
              ),
            then: (
              resolve: (value: Record<string, any>[]) => unknown,
              reject: (error: unknown) => unknown,
            ) => Promise.resolve(result()).then(resolve, reject),
          };
        },
      }),
    }),
    transaction: async (callback: (tx: any) => unknown) => {
      const before = beforeNextTransaction;
      beforeNextTransaction = undefined;
      await before?.();
      const releases: Array<() => void> = [];
      const tx = {
        ...db,
        execute: async (query: { values?: unknown[] }) => {
          const key = String(query.values?.[0] ?? "");
          const previous = advisoryLocks.get(key) ?? Promise.resolve();
          let release = () => {};
          const pending = new Promise<void>((resolve) => {
            release = resolve;
          });
          advisoryLocks.set(key, pending);
          await previous;
          releases.push(() => {
            release();
            if (advisoryLocks.get(key) === pending) advisoryLocks.delete(key);
          });
          return { rows: [] };
        },
      };
      try {
        return await callback(tx);
      } finally {
        releases.reverse().forEach((release) => release());
      }
    },
  };

  return {
    rows,
    db,
    schema: { aiFilterBackfills },
    nextId: () => `backfill-${++id}`,
    setBeforeNextTransaction: (callback: () => Promise<void>) => {
      beforeNextTransaction = callback;
    },
    getStateJsonWrites: () => stateJsonWrites,
    resetStateJsonWrites: () => {
      stateJsonWrites = 0;
    },
    resetId: () => {
      id = 0;
    },
  };
});

const mocks = vi.hoisted(() => ({
  rules: [] as Array<Record<string, any>>,
  emails: [] as Array<Record<string, any>>,
  getAiFilterState: vi.fn(),
  listAutomationRules: vi.fn(),
  getClientsWithErrors: vi.fn(),
  readLocalEmails: vi.fn(),
  withLocalEmailMutationLock: vi.fn(),
  writeLocalEmails: vi.fn(),
  getUserSetting: vi.fn(),
  mutateUserSetting: vi.fn(),
  buildLabelCache: vi.fn(),
  ensureGmailLabel: vi.fn(),
  gmailBatchGetThreads: vi.fn(),
  gmailGetThread: vi.fn(),
  gmailListThreads: vi.fn(),
  gmailModifyMessage: vi.fn(),
  gmailModifyThread: vi.fn(),
  syncInboxLabelDelta: vi.fn(),
  evaluateAiFilterBackfillRules: vi.fn(),
}));

const dispatch = vi.hoisted(() => ({ fireInternalDispatch: vi.fn() }));

vi.mock("@agent-native/core/action", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/action")>();
  return {
    ...actual,
    runActionCleanup: vi.fn(actual.runActionCleanup),
    defineAction: (config: unknown) => config,
    fail: (message: string, details: Record<string, unknown>) => {
      throw Object.assign(new Error(message), details);
    },
  };
});
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  fireInternalDispatch: dispatch.fireInternalDispatch,
}));
vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getUserSetting,
  mutateUserSetting: mocks.mutateUserSetting,
}));
vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ op: "and", conditions }),
  asc: (column: unknown) => column,
  desc: (column: unknown) => column,
  eq: (column: unknown, value: unknown) => ({ op: "eq", column, value }),
  gt: (column: unknown, value: unknown) => ({ op: "gt", column, value }),
  inArray: (column: unknown, values: unknown[]) => ({
    op: "inArray",
    column,
    values,
  }),
  isNull: (column: unknown) => ({ op: "isNull", column }),
  lt: (column: unknown, value: unknown) => ({ op: "lt", column, value }),
  or: (...conditions: unknown[]) => ({ op: "or", conditions }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings,
    values,
  }),
}));
vi.mock("nanoid", () => ({ nanoid: () => database.nextId() }));
vi.mock("../db/index.js", () => ({ db: database.db, schema: database.schema }));
vi.mock("./ai-filter.js", () => ({
  getAiFilterState: mocks.getAiFilterState,
  recordAiFilterDecisions: vi.fn(),
}));
vi.mock("./automation-engine.js", () => ({
  evaluateAiFilterBackfillRules: mocks.evaluateAiFilterBackfillRules,
}));
vi.mock("./automations.js", () => ({
  listAutomationRules: mocks.listAutomationRules,
}));
vi.mock("./automation-actions.js", () => ({
  buildLabelCache: mocks.buildLabelCache,
  ensureGmailLabel: mocks.ensureGmailLabel,
}));
vi.mock("./google-api.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./google-api.js")>()),
  gmailBatchGetThreads: mocks.gmailBatchGetThreads,
  gmailGetThread: mocks.gmailGetThread,
  gmailListThreads: mocks.gmailListThreads,
  gmailModifyMessage: mocks.gmailModifyMessage,
  gmailModifyThread: mocks.gmailModifyThread,
}));
vi.mock("./google-auth.js", () => ({
  getClientsWithErrors: mocks.getClientsWithErrors,
}));
vi.mock("./inbox-store-sync.js", () => ({
  syncInboxLabelDelta: mocks.syncInboxLabelDelta,
}));
vi.mock("./local-email-store.js", () => ({
  readLocalEmails: mocks.readLocalEmails,
  withLocalEmailMutationLock: mocks.withLocalEmailMutationLock,
  writeLocalEmails: mocks.writeLocalEmails,
}));

import { AI_FILTER_LABEL } from "../../shared/ai-filter.js";
import { aiPriorityEmailKey } from "../../shared/ai-priority.js";
import {
  aiFilterBackfillRetryDelay,
  checkpointAppliedBackfillMutation,
  processMailAiFilterBackfills,
  readMailAiFilterBackfill,
  requestMailAiFilterBackfillUndo,
  sanitizeBackfillError,
  startMailAiFilterBackfill,
} from "./ai-filter-backfill.js";
import type { RuleEvaluation, RuleMatch } from "./automation-engine.js";

const ownerEmail = "mail-test@example.test";

function ruleEvaluation(
  matches: Map<string, RuleMatch[]>,
  failures: RuleEvaluation["failures"] = [],
): RuleEvaluation {
  return {
    matches,
    evaluatedCount: matches.size,
    failedCount: failures.length,
    failures,
    model: null,
  };
}

function rule(id: string): Record<string, any> {
  return {
    id,
    ownerEmail,
    domain: "mail",
    kind: "ai-filter",
    enabled: true,
    name: `Rule ${id}`,
    condition: "Important messages",
    actions: [{ type: "label", labelName: `Label ${id}` }],
    updatedAt: "2026-09-26T00:00:00.000Z",
  };
}

function localEmail(id = "saved-incoming") {
  return {
    id,
    threadId: "thread-a",
    from: { name: "Sender", email: "sender@example.test" },
    to: [],
    subject: "Review needed",
    snippet: "Can you review this?",
    body: "",
    date: "2026-09-25T10:00:00.000Z",
    isRead: true,
    isStarred: false,
    isArchived: false,
    isTrashed: false,
    isDraft: false,
    isSent: false,
    labelIds: ["inbox"],
  };
}

function backfillState(rules: Array<Record<string, any>>) {
  return {
    version: 1,
    aiFilterSettings: {
      autoFilter: true,
      autoFilterThreshold: 0.9,
      suggestionThreshold: 0.7,
      feedback: [],
    },
    rules: rules.map(({ id, name, condition, actions }) => ({
      id,
      name,
      condition,
      actions,
    })),
    ruleUpdatedAt: Object.fromEntries(
      rules.map(({ id, updatedAt }) => [id, updatedAt]),
    ),
    candidates: [
      {
        key: "local:thread-a",
        threadId: "thread-a",
        email: {
          id: "thread-a",
          threadId: "thread-a",
          from: "Sender sender@example.test",
          to: "",
          subject: "Review needed",
          snippet: "Can you review this?",
          labelIds: ["inbox"],
          date: "2026-09-25T10:00:00.000Z",
          isArchived: false,
          isTrashed: false,
        },
        messageIds: ["saved-incoming"],
      },
    ],
    candidateIndex: 0,
    evaluations: {
      "local:thread-a": rules.map(({ id }) => ({
        ruleId: id,
        confidence: 0.95,
      })),
    },
    processedIds: [],
    seenMatchIds: [],
    pendingDecisions: [],
    failedKeys: [],
    undoProcessedIds: [],
    undoFailedKeys: [],
    snapshots: {},
    matchedThreadKeys: [],
    appliedThreadKeys: [],
    processedThreads: 0,
    restoredThreads: 0,
    perRule: rules.map(({ id, name }) => ({
      ruleId: id,
      name,
      matchedCount: 0,
      appliedCount: 0,
      suggestedCount: 0,
      previews: [],
    })),
  };
}

function runningRow(rules: Array<Record<string, any>>) {
  const now = Date.now();
  return {
    id: "run-a",
    ownerEmail,
    ruleSetKey: JSON.stringify(rules.map(({ id }) => id).sort()),
    status: "running",
    stateJson: JSON.stringify(backfillState(rules)),
    undoToken: "undo-token",
    undoExpiresAt: now + 60_000,
    expiresAt: now + 60_000,
    claimId: null,
    claimedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe("startMailAiFilterBackfill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.evaluateAiFilterBackfillRules.mockReset();
    database.rows.splice(0, database.rows.length);
    database.resetId();
    database.resetStateJsonWrites();
    mocks.rules = [];
    mocks.emails = [];
    mocks.getAiFilterState.mockResolvedValue({
      enabled: true,
      autoFilter: true,
      autoFilterThreshold: 0.9,
      suggestionThreshold: 0.7,
      feedback: [],
    });
    mocks.listAutomationRules.mockImplementation(async () => mocks.rules);
    mocks.getClientsWithErrors.mockResolvedValue({ clients: [], errors: [] });
    mocks.readLocalEmails.mockImplementation(async () =>
      structuredClone(mocks.emails),
    );
    mocks.withLocalEmailMutationLock.mockImplementation(
      async (_ownerEmail: string, callback: () => Promise<unknown>) =>
        callback(),
    );
    mocks.writeLocalEmails.mockImplementation(
      async (_ownerEmail: string, emails: Array<Record<string, any>>) => {
        mocks.emails = structuredClone(emails);
      },
    );
    mocks.getUserSetting.mockResolvedValue({ labels: [] });
    mocks.mutateUserSetting.mockResolvedValue(undefined);
    mocks.buildLabelCache.mockResolvedValue(new Map());
    mocks.ensureGmailLabel.mockResolvedValue("label-id");
    dispatch.fireInternalDispatch.mockResolvedValue(undefined);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("does not claim a backfill after the sweep deadline", async () => {
    database.rows.push({
      ...runningRow([rule("rule-a")]),
      status: "queued",
    });

    await expect(
      processMailAiFilterBackfills(undefined, undefined, Date.now() - 1),
    ).rejects.toThrow("Mail AI-filter backfill sweep deadline reached.");

    expect(database.rows[0].claimId).toBeNull();
    expect(database.rows[0].status).toBe("queued");
  });

  it("queues without synchronously resolving model availability", async () => {
    mocks.rules = [rule("rule-a")];

    const result = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);

    expect(result).toMatchObject({ status: "queued" });
    expect(database.rows).toHaveLength(1);
  });

  it("keeps a queued run recoverable after an ambiguous handoff failure", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("A2A_SECRET", "test-secret");
    mocks.rules = [rule("rule-a")];
    dispatch.fireInternalDispatch.mockRejectedValueOnce(
      new Error("background response timed out"),
    );

    const result = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);

    expect(result).toMatchObject({ status: "queued" });
    expect(database.rows).toHaveLength(1);
    expect(database.rows[0].status).toBe("queued");
    expect(JSON.parse(database.rows[0].stateJson).error).toBeUndefined();
  });

  it("requires the deployment signing secret before creating a Netlify run", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("A2A_SECRET", "");
    mocks.rules = [rule("rule-a")];

    await expect(
      startMailAiFilterBackfill(ownerEmail, ["rule-a"]),
    ).rejects.toMatchObject({
      errorCode: "ai_filter_backfill_signing_secret_missing",
      statusCode: 503,
    });

    expect(database.rows).toHaveLength(0);
    expect(dispatch.fireInternalDispatch).not.toHaveBeenCalled();
  });

  it("treats bounded model timeouts as retryable", () => {
    const timeout = Object.assign(new Error("model timed out"), {
      name: "TimeoutError",
    });
    expect(aiFilterBackfillRetryDelay(timeout)).toBe(30_000);
  });

  it("redacts OAuth credentials from persisted error details", () => {
    const error = sanitizeBackfillError(
      `{"refresh_token":"example-refresh,part}","client_secret":"example-secret,part}","access_token":"example-access&part","id_token":"example-id\\"quoted,part}"} token=example-token`,
    );

    expect(error).not.toContain("example-refresh");
    expect(error).not.toContain("example-secret");
    expect(error).not.toContain("example-access");
    expect(error).not.toContain("example-id");
    expect(error).not.toContain("example-token");
    expect(error.match(/\[redacted\]/g)).toHaveLength(5);
  });

  it("clears the run claim through runActionCleanup when a backfill finishes", async () => {
    const finishedRule = rule("finished-rule");
    mocks.rules = [finishedRule];
    const state = backfillState([finishedRule]);
    state.candidates = [];
    const run = {
      ...runningRow([finishedRule]),
      id: "finished-run",
      status: "queued",
      stateJson: JSON.stringify(state),
      createdAt: Date.now(),
    };
    database.rows.push(run);
    vi.mocked(runActionCleanup).mockClear();

    await processMailAiFilterBackfills(ownerEmail);

    expect(run.status).toBe("completed");
    expect(run.claimId).toBeNull();
    expect(runActionCleanup).toHaveBeenCalled();
  });

  it("skips delayed retries before bounding worker queue candidates", async () => {
    const delayedRules = Array.from({ length: 8 }, (_, index) =>
      rule(`delayed-${index}`),
    );
    const readyRule = rule("ready-rule");
    mocks.rules = [...delayedRules, readyRule];
    const retryAfterAt = Date.now() + 60_000;
    for (const [index, delayedRule] of delayedRules.entries()) {
      const state = backfillState([delayedRule]) as Record<string, any>;
      state.retryAfterAt = retryAfterAt;
      state.candidates = [];
      database.rows.push({
        ...runningRow([delayedRule]),
        id: `delayed-${index}`,
        status: "queued",
        stateJson: JSON.stringify(state),
        createdAt: Date.now() + index,
      });
    }
    const readyState = backfillState([readyRule]);
    readyState.candidates = [];
    const readyRun = {
      ...runningRow([readyRule]),
      id: "ready-run",
      status: "queued",
      stateJson: JSON.stringify(readyState),
      createdAt: Date.now() + 100,
    };
    database.rows.push(readyRun);

    await processMailAiFilterBackfills(ownerEmail);

    expect(readyRun.status).toBe("completed");
    expect(
      database.rows
        .slice(0, delayedRules.length)
        .every((row) => row.status === "queued"),
    ).toBe(true);
  });

  it("does not let an older delayed overlap block a ready run", async () => {
    const olderRule = {
      ...rule("rule-a"),
      updatedAt: "2026-09-25T00:00:00.000Z",
    };
    const currentRule = rule("rule-a");
    mocks.rules = [currentRule];
    const delayedState = backfillState([olderRule]) as Record<string, any>;
    delayedState.retryAfterAt = Date.now() + 60_000;
    delayedState.candidates = [];
    const delayedRun = {
      ...runningRow([olderRule]),
      id: "delayed-run",
      status: "queued",
      stateJson: JSON.stringify(delayedState),
      createdAt: Date.now() - 1_000,
    };
    const readyState = backfillState([currentRule]);
    readyState.candidates = [];
    const readyRun = {
      ...runningRow([currentRule]),
      id: "ready-run",
      status: "queued",
      stateJson: JSON.stringify(readyState),
      createdAt: Date.now(),
    };
    database.rows.push(delayedRun, readyRun);

    await processMailAiFilterBackfills(ownerEmail);

    expect(readyRun.status).toBe("completed");
    expect(delayedRun.status).toBe("queued");
  });

  it("retries wrapped credential refresh failures in the worker", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [],
      errors: [
        {
          email: "account@example.test",
          error: "temporary refresh failure",
          retryable: true,
        },
      ],
    });
    const row = runningRow([activeRule]);
    const state: any = JSON.parse(row.stateJson);
    state.candidates = [];
    state.incompleteCoverage = true;
    state.error = "unavailable@example.test: refresh failed";
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors
      .mockResolvedValueOnce({
        clients: [],
        errors: [
          {
            email: "account@example.test",
            error: "temporary refresh failure",
            retryable: true,
          },
        ],
      })
      .mockResolvedValue({ clients: [], errors: [] });

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const retried = JSON.parse(row.stateJson);
    expect(retried.retryCount).toBe(1);
    expect(retried.retryAfterAt).toBeGreaterThan(Date.now());
    expect(retried.incompleteCoverage).toBe(true);
    expect(retried.error).toBe("unavailable@example.test: refresh failed");

    retried.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(retried);
    await processMailAiFilterBackfills(ownerEmail);

    const recovered = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(recovered.incompleteCoverage).toBe(true);
    expect(recovered.error).toBe("unavailable@example.test: refresh failed");
  });

  it("preserves the incomplete-coverage reason when a candidate retry fails", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    mocks.emails = [localEmail()];
    const row = runningRow([activeRule]);
    const state: any = JSON.parse(row.stateJson);
    state.incompleteCoverage = true;
    state.error =
      "unavailable@example.test: Gmail account authorization could not be refreshed.";
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.writeLocalEmails.mockRejectedValueOnce(new TypeError("fetch failed"));

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const retried = JSON.parse(row.stateJson);
    expect(retried.error).toBe(state.error);
    expect(retried.failedKeys).toEqual(["local:thread-a"]);

    retried.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(retried);
    await processMailAiFilterBackfills(ownerEmail);

    const recovered = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(recovered.incompleteCoverage).toBe(true);
    expect(recovered.error).toBe(state.error);
    expect(recovered.failedKeys).toEqual([]);
  });

  it("reports terminal candidate failures alongside partial coverage", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    mocks.emails = [localEmail()];
    const row = runningRow([activeRule]);
    const state: any = JSON.parse(row.stateJson);
    state.incompleteCoverage = true;
    state.error = "unavailable@example.test: refresh failed.";
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.writeLocalEmails.mockRejectedValueOnce(
      new Error(`Mail write failed permanently. ${"x".repeat(600)}`),
    );

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.error).toContain("Mail write failed permanently.");
    expect(saved.error).toContain(state.error);
    expect(saved.error.match(/Mail write failed permanently\./g)).toHaveLength(
      1,
    );
    expect(saved.error.length).toBeLessThanOrEqual(500);
    expect(saved.failedKeys).toEqual(["local:thread-a"]);
    expect(saved.failedRuleId).toBe(activeRule.id);
  });

  it("reports terminal errors outside candidate processing alongside partial coverage", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const row = runningRow([activeRule]);
    const state: any = JSON.parse(row.stateJson);
    state.incompleteCoverage = true;
    state.error = "unavailable@example.test: refresh failed.";
    state.evaluations = {};
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.evaluateAiFilterBackfillRules.mockRejectedValueOnce(
      new Error("Rule evaluation failed permanently."),
    );

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.error).toContain("Rule evaluation failed permanently.");
    expect(saved.error).toContain(state.error);
  });

  it("applies a rule to available Gmail accounts and reports incomplete coverage", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    state.candidates = [];
    state.evaluations = {};
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [
        { email: "available@example.test", accessToken: "available-token" },
      ],
      errors: [{ email: "unavailable@example.test", error: "Refresh failed." }],
    });
    mocks.gmailListThreads.mockResolvedValue({
      threads: [{ id: "thread-healthy" }],
    });
    mocks.gmailBatchGetThreads.mockResolvedValue([
      {
        data: {
          id: "thread-healthy",
          messages: [
            {
              id: "message-healthy",
              internalDate: String(Date.now()),
              labelIds: ["INBOX"],
              payload: {
                headers: [
                  { name: "From", value: "Sender <sender@example.test>" },
                  { name: "Subject", value: "Review needed" },
                ],
              },
            },
          ],
        },
      },
    ]);
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map([
          [
            aiPriorityEmailKey("available@example.test", "thread-healthy"),
            [{ ruleId: activeRule.id, match: true, confidence: 0.95 }],
          ],
        ]),
      ),
    );
    mocks.gmailGetThread
      .mockResolvedValueOnce({
        messages: [{ id: "message-healthy", labelIds: ["INBOX"] }],
      })
      .mockResolvedValueOnce({
        messages: [{ id: "message-healthy", labelIds: ["INBOX", "label-id"] }],
      });
    mocks.gmailModifyThread.mockResolvedValue({ historyId: "history-1" });
    mocks.syncInboxLabelDelta.mockResolvedValue(undefined);

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.candidateIndex).toBe(1);
    expect(saved.processedThreads).toBe(1);
    expect(saved.perRule[0].appliedCount).toBe(1);
    expect(saved.incompleteCoverage).toBe(true);
    expect(saved.error).toContain(
      "unavailable@example.test: Gmail account authorization could not be refreshed.",
    );
    expect(mocks.gmailModifyThread).toHaveBeenCalledWith(
      "available-token",
      "thread-healthy",
      ["label-id"],
      [],
    );
  });

  it.each(["inbox sync", "post-mutation read"] as const)(
    "checkpoints Gmail changes before a failing %s",
    async (failurePoint) => {
      mocks.gmailGetThread.mockReset();
      mocks.gmailModifyThread.mockReset();
      mocks.syncInboxLabelDelta.mockReset();
      const activeRule = rule("rule-a");
      const state: any = backfillState([activeRule]);
      const candidate = state.candidates[0];
      const key = "account@example.test:thread-gmail";
      state.candidates = [
        {
          ...candidate,
          key,
          accountEmail: "account@example.test",
          threadId: "thread-gmail",
          email: {
            ...candidate.email,
            id: "thread-gmail",
            threadId: "thread-gmail",
            accountEmail: "account@example.test",
          },
          messageIds: ["message-gmail"],
        },
      ];
      state.evaluations = {
        [key]: [{ ruleId: activeRule.id, confidence: 0.95 }],
      };
      const row = runningRow([activeRule]);
      row.stateJson = JSON.stringify(state);
      database.rows.push(row);
      mocks.rules = [activeRule];
      mocks.getClientsWithErrors.mockResolvedValue({
        clients: [
          { email: "account@example.test", accessToken: "account-token" },
        ],
        errors: [],
      });
      mocks.gmailGetThread
        .mockResolvedValueOnce({
          messages: [{ id: "message-gmail", labelIds: ["INBOX"] }],
        })
        .mockRejectedValueOnce(new Error("Post-mutation read failed."));
      mocks.gmailModifyThread.mockResolvedValue({ historyId: "history-1" });
      if (failurePoint === "inbox sync") {
        mocks.syncInboxLabelDelta.mockRejectedValue(
          new Error("Inbox sync failed."),
        );
      } else {
        mocks.syncInboxLabelDelta.mockResolvedValue(undefined);
      }

      await processMailAiFilterBackfills(ownerEmail);

      const status = await readMailAiFilterBackfill(ownerEmail, row.id);
      expect(row.status).toBe("failed");
      expect(status.appliedThreads).toBe(1);
      expect(status.failedRuleId).toBeUndefined();
      expect(status.undoToken).toBe(row.undoToken);
      expect(JSON.parse(row.stateJson).appliedThreadKeys).toEqual([key]);
    },
  );

  it.each(["outer", "part"] as const)(
    "retries a Gmail capture after a %s batch 503",
    async (failure) => {
      const activeRule = rule("rule-a");
      mocks.rules = [activeRule];
      const state: any = backfillState([activeRule]);
      state.candidates = [];
      state.evaluations = {};
      const row = runningRow([activeRule]);
      row.stateJson = JSON.stringify(state);
      database.rows.push(row);
      mocks.getClientsWithErrors.mockResolvedValue({
        clients: [{ email: "account@example.test", accessToken: "token" }],
        errors: [],
      });
      mocks.gmailListThreads.mockResolvedValue({
        threads: [{ id: "thread-a" }],
      });
      mocks.gmailBatchGetThreads.mockReset();
      if (failure === "outer") {
        mocks.gmailBatchGetThreads.mockRejectedValueOnce(
          Object.assign(new Error("Gmail batch unavailable"), { status: 503 }),
        );
      } else {
        mocks.gmailBatchGetThreads.mockResolvedValueOnce([
          { id: "thread-a", data: null, error: "unavailable", status: 503 },
        ]);
      }
      mocks.gmailBatchGetThreads.mockResolvedValueOnce([
        { id: "thread-a", data: { id: "thread-a", messages: [] } },
      ]);

      await processMailAiFilterBackfills(ownerEmail);

      const retry = JSON.parse(row.stateJson);
      expect(row.status).toBe("queued");
      expect(retry.retryCount).toBe(1);
      expect(retry.retryAfterAt).toBeGreaterThan(Date.now());
      expect(retry.candidates).toEqual([]);
      retry.retryAfterAt = Date.now() - 1;
      row.stateJson = JSON.stringify(retry);
      await processMailAiFilterBackfills(ownerEmail);

      expect(row.status).toBe("completed");
      expect(mocks.gmailBatchGetThreads).toHaveBeenCalledTimes(2);
    },
  );

  it("retries partial Gmail refresh failures before capturing candidates", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    state.candidates = [];
    state.evaluations = {};
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors
      .mockResolvedValueOnce({
        clients: [
          { email: "available@example.test", accessToken: "available-token" },
        ],
        errors: [
          {
            email: "retrying@example.test",
            error: "Temporary refresh failure.",
            retryable: true,
          },
        ],
      })
      .mockResolvedValue({
        clients: [
          { email: "available@example.test", accessToken: "available-token" },
          { email: "retrying@example.test", accessToken: "retrying-token" },
        ],
        errors: [],
      });
    mocks.gmailListThreads.mockResolvedValue({ threads: [] });

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const retry = JSON.parse(row.stateJson);
    expect(retry.retryCount).toBe(1);
    expect(retry.candidates).toEqual([]);
    expect(retry.incompleteCoverage).toBeUndefined();

    retry.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(retry);
    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("completed");
    expect(mocks.getClientsWithErrors).toHaveBeenCalledTimes(2);
    expect(mocks.gmailListThreads).toHaveBeenCalledTimes(2);
  });

  it("retries partial Gmail refresh failures before skipping candidates", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    state.incompleteCoverage = true;
    state.error = "earlier@example.test: refresh failed.";
    state.retryCount = 5;
    const template = state.candidates[0];
    state.candidates = Array.from({ length: 11 }, (_, index) => {
      const accountEmail =
        index === 10 ? "retrying@example.test" : "available@example.test";
      const threadId = `thread-${index}`;
      return {
        key: `${accountEmail}:${threadId}`,
        accountEmail,
        threadId,
        email: {
          ...template.email,
          id: threadId,
          threadId,
          accountEmail,
        },
        messageIds: [`message-${index}`],
      };
    });
    state.evaluations = Object.fromEntries(
      state.candidates.map((candidate: Record<string, any>) => [
        candidate.key,
        [],
      ]),
    );
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors
      .mockResolvedValueOnce({
        clients: [
          { email: "available@example.test", accessToken: "available-token" },
          { email: "retrying@example.test", accessToken: "retrying-token" },
        ],
        errors: [],
      })
      .mockResolvedValueOnce({
        clients: [
          { email: "available@example.test", accessToken: "available-token" },
        ],
        errors: [
          {
            email: "retrying@example.test",
            error: "Temporary refresh failure.",
            retryable: true,
          },
        ],
      })
      .mockResolvedValue({
        clients: [
          { email: "available@example.test", accessToken: "available-token" },
          { email: "retrying@example.test", accessToken: "retrying-token" },
        ],
        errors: [],
      });

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("running");
    const retry = JSON.parse(row.stateJson);
    expect(retry.candidateIndex).toBe(10);
    expect(retry.processedThreads).toBe(10);
    expect(retry.retryCount).toBe(5);

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const queued = JSON.parse(row.stateJson);
    expect(queued.candidateIndex).toBe(10);
    expect(queued.processedThreads).toBe(10);
    expect(queued.retryCount).toBe(6);
    expect(queued.error).toBe(state.error);
    expect(queued.failedKeys).toEqual([]);

    queued.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(queued);
    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.candidateIndex).toBe(11);
    expect(saved.processedThreads).toBe(11);
    expect(saved.retryCount).toBe(6);
    expect(saved.error).toBe(state.error);
    expect(saved.incompleteCoverage).toBe(true);
    expect(saved.failedKeys).toEqual([]);
    expect(mocks.getClientsWithErrors).toHaveBeenCalledTimes(3);
  });

  it("skips unavailable Gmail matches that need no action and continues applying reachable mail", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    const template = state.candidates[0];
    state.candidates = [
      {
        accountEmail: "unavailable@example.test",
        threadId: "thread-shared",
      },
      {
        accountEmail: "unavailable@example.test",
        threadId: "thread-ignored",
      },
      {
        accountEmail: "available@example.test",
        threadId: "thread-shared",
      },
    ].map(({ accountEmail, threadId }) => ({
      key: `${accountEmail}:${threadId}`,
      accountEmail,
      threadId,
      email: { ...template.email, id: threadId, threadId, accountEmail },
      messageIds: [`message-${threadId}`],
    }));
    state.evaluations = Object.fromEntries(
      state.candidates.map((candidate: Record<string, any>) => [
        candidate.key,
        candidate.threadId === "thread-ignored"
          ? [{ ruleId: activeRule.id, confidence: 0.1 }]
          : [{ ruleId: activeRule.id, confidence: 0.95 }],
      ]),
    );
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [
        { email: "available@example.test", accessToken: "available-token" },
      ],
      errors: [{ email: "unavailable@example.test", error: "Refresh failed." }],
    });
    mocks.gmailGetThread
      .mockResolvedValueOnce({
        messages: [{ id: "message-shared", labelIds: ["INBOX"] }],
      })
      .mockResolvedValueOnce({
        messages: [{ id: "message-shared", labelIds: ["INBOX", "label-id"] }],
      });
    mocks.gmailModifyThread.mockResolvedValue({ historyId: "history-1" });
    mocks.syncInboxLabelDelta.mockResolvedValue(undefined);

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.candidateIndex).toBe(3);
    expect(saved.processedThreads).toBe(3);
    expect(saved.failedKeys).toEqual([
      "unavailable@example.test:thread-shared",
    ]);
    expect(saved.perRule[0].appliedCount).toBe(1);
    expect(saved.incompleteCoverage).toBe(true);
    expect(mocks.gmailModifyThread).toHaveBeenCalledTimes(1);
    expect(mocks.gmailModifyThread).toHaveBeenCalledWith(
      "available-token",
      "thread-shared",
      ["label-id"],
      [],
    );
  });

  it("continues undoing other snapshots after a persistent per-thread 503", async () => {
    const activeRule = rule("rule-a");
    const state = backfillState([activeRule]);
    const accountEmail = "account@example.test";
    for (const threadId of ["thread-failed", "thread-healthy"]) {
      const key = `${accountEmail}:${threadId}`;
      Object.assign(state.snapshots, {
        [key]: {
          key,
          accountEmail,
          threadId,
          local: false,
          messages: [
            {
              id: `message-${threadId}`,
              labels: { INBOX: false },
              afterLabels: { INBOX: true },
            },
          ],
        },
      });
    }
    const row = runningRow([activeRule]);
    row.status = "undoing";
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [{ email: accountEmail, accessToken: "token" }],
      errors: [],
    });
    let healthyLabels = ["INBOX"];
    mocks.gmailGetThread.mockReset();
    mocks.gmailGetThread.mockImplementation(async (_token, threadId) => {
      if (threadId === "thread-failed") {
        throw Object.assign(new Error("Thread unavailable"), { status: 503 });
      }
      return {
        messages: [{ id: "message-thread-healthy", labelIds: healthyLabels }],
      };
    });
    mocks.gmailModifyMessage
      .mockReset()
      .mockImplementation(async (_token, _id, add, remove) => {
        healthyLabels = [
          ...healthyLabels.filter((label) => !remove.includes(label)),
          ...add,
        ];
        return {};
      });
    mocks.syncInboxLabelDelta.mockReset().mockResolvedValue(undefined);

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.undoFailedKeys).toEqual([`${accountEmail}:thread-failed`]);
    expect(saved.undoProcessedIds).toEqual([`${accountEmail}:thread-healthy`]);
    expect(saved.restoredThreads).toBe(1);
    expect(saved.error).toContain("Thread unavailable");
    expect(healthyLabels).toEqual([]);
    expect(mocks.gmailModifyMessage).toHaveBeenCalledWith(
      "token",
      "message-thread-healthy",
      [],
      ["INBOX"],
    );
  });

  it("retries wrapped credential refresh failures while undoing Gmail changes", async () => {
    const activeRule = rule("rule-a");
    const state = backfillState([activeRule]);
    Object.assign(state.snapshots, {
      "account@example.test:thread-a": {
        key: "account@example.test:thread-a",
        accountEmail: "account@example.test",
        threadId: "thread-a",
        local: false,
        messages: [
          {
            id: "gmail-message",
            labels: { INBOX: false },
            afterLabels: { INBOX: true },
          },
        ],
      },
    });
    const row = runningRow([activeRule]);
    row.status = "undoing";
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [],
      errors: [
        {
          email: "account@example.test",
          error: "temporary refresh failure",
          retryable: true,
        },
      ],
    });

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("undoing");
    const saved = JSON.parse(row.stateJson);
    expect(saved.retryCount).toBe(1);
    expect(saved.retryAfterAt).toBeGreaterThan(Date.now());
    expect(mocks.gmailGetThread).not.toHaveBeenCalled();
  });

  it("preserves an explicit undo retry reset when an in-flight run fails", async () => {
    const archiveRule = rule("rule-archive");
    archiveRule.actions = [{ type: "archive" }];
    mocks.rules = [archiveRule];
    mocks.emails = [localEmail()];
    const row = runningRow([archiveRule]);
    const state = JSON.parse(row.stateJson);
    state.retryCount = 5;
    state.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.writeLocalEmails.mockImplementation(
      async (_email: string, emails: Array<Record<string, any>>) => {
        mocks.emails = structuredClone(emails);
        await requestMailAiFilterBackfillUndo(
          ownerEmail,
          row.id,
          row.undoToken,
        );
        throw new TypeError("fetch failed");
      },
    );

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("undoing");
    expect(row.claimId).toBeNull();
    expect(saved.retryCount).toBe(0);
    expect(saved).not.toHaveProperty("retryAfterAt");
    expect(saved).not.toHaveProperty("error");
  });

  it("resets exhausted retries when an explicit undo is requested", async () => {
    mocks.rules = [rule("rule-a")];
    const started = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);
    const row = database.rows[0];
    const state = JSON.parse(row.stateJson);
    state.retryCount = 6;
    state.retryAfterAt = Date.now() + 60_000;
    row.status = "failed";
    row.stateJson = JSON.stringify(state);

    await requestMailAiFilterBackfillUndo(
      ownerEmail,
      started.runId,
      row.undoToken,
    );

    const undoState = JSON.parse(row.stateJson);
    expect(row.status).toBe("undoing");
    expect(undoState.retryCount).toBe(0);
    expect(undoState).not.toHaveProperty("retryAfterAt");
  });

  it("rejects an omitted selection above the enabled-rule limit before inserting a run", async () => {
    mocks.rules = Array.from({ length: 33 }, (_, index) =>
      rule(`rule-${index}`),
    );

    await expect(startMailAiFilterBackfill(ownerEmail)).rejects.toMatchObject({
      errorCode: "too_many_ai_filter_rules",
      statusCode: 400,
    });
    expect(database.rows).toHaveLength(0);
  });

  it("reuses a concurrent start for the same canonical rule set", async () => {
    mocks.rules = [rule("rule-a"), rule("rule-b")];

    const results = await Promise.allSettled([
      startMailAiFilterBackfill(ownerEmail, ["rule-b", "rule-a"]),
      startMailAiFilterBackfill(ownerEmail, ["rule-a", "rule-b"]),
    ]);

    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
    expect(results.map((result: any) => result.value.runId)).toEqual([
      database.rows[0].id,
      database.rows[0].id,
    ]);
    expect(database.rows).toHaveLength(1);
    expect(database.rows[0].ruleSetKey).toBe(
      JSON.stringify([
        ["rule-a", mocks.rules[0].updatedAt],
        ["rule-b", mocks.rules[1].updatedAt],
      ]),
    );
  });

  it("resumes a failed same-version run with saved undo snapshots", async () => {
    mocks.rules = [rule("rule-a")];
    const started = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);
    const row = database.rows[0];
    const undoToken = row.undoToken;
    const state = JSON.parse(row.stateJson);
    state.snapshots["local:thread-a"] = {
      key: "local:thread-a",
      threadId: "thread-a",
      local: true,
      messages: [{ id: "saved-incoming", labels: {} }],
    };
    state.retryCount = 6;
    state.retryAfterAt = Date.now() + 60_000;
    state.error = "fetch failed";
    row.status = "failed";
    row.undoExpiresAt = Date.now() - 1;
    row.stateJson = JSON.stringify(state);

    const resumed = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);

    expect(resumed).toEqual({ runId: started.runId, status: "queued" });
    expect(database.rows).toHaveLength(1);
    expect(row.status).toBe("queued");
    expect(row.undoToken).toBe(undoToken);
    expect(row.undoExpiresAt).toBeGreaterThan(Date.now());
    expect(row.expiresAt).toBeGreaterThan(Date.now());
    expect(JSON.parse(row.stateJson)).toMatchObject({
      retryCount: 0,
      snapshots: state.snapshots,
    });
    expect(JSON.parse(row.stateJson)).not.toHaveProperty("retryAfterAt");
    expect(JSON.parse(row.stateJson)).not.toHaveProperty("error");
  });

  it("rewinds failed rule evaluations before resuming a saved backfill", async () => {
    mocks.rules = [rule("rule-a"), rule("rule-b")];
    const started = await startMailAiFilterBackfill(ownerEmail, [
      "rule-a",
      "rule-b",
    ]);
    const row = database.rows[0];
    if (!row) throw new Error("Expected a saved backfill row.");
    const state: any = backfillState(mocks.rules);
    state.candidateIndex = 1;
    state.processedThreads = 1;
    state.evaluatedCount = 1;
    state.failedCount = 1;
    state.incompleteCoverage = true;
    state.decisionFailures = [
      { emailId: "thread-a", ruleId: "rule-b", reason: "invalid_response" },
    ];
    state.snapshots["local:thread-a"] = {
      key: "local:thread-a",
      threadId: "thread-a",
      local: true,
      messages: [{ id: "saved-incoming", labels: {} }],
    };
    row.status = "failed";
    row.stateJson = JSON.stringify(state);

    const resumed = await startMailAiFilterBackfill(ownerEmail, [
      "rule-a",
      "rule-b",
    ]);

    expect(resumed).toEqual({ runId: started.runId, status: "queued" });
    expect(JSON.parse(row.stateJson)).toMatchObject({
      candidateIndex: 0,
      processedThreads: 0,
      evaluatedCount: 0,
      failedCount: 0,
      decisionFailures: [],
      snapshots: state.snapshots,
    });
    expect(JSON.parse(row.stateJson)).not.toHaveProperty("incompleteCoverage");
    expect(JSON.parse(row.stateJson).evaluations).not.toHaveProperty(
      "local:thread-a",
    );
  });

  it("rejects concurrent starts whose rule sets overlap", async () => {
    mocks.rules = [rule("rule-a"), rule("rule-b")];

    const results = await Promise.allSettled([
      startMailAiFilterBackfill(ownerEmail, ["rule-a"]),
      startMailAiFilterBackfill(ownerEmail, ["rule-a", "rule-b"]),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    expect(database.rows).toHaveLength(1);
  });

  it("rejects a repeat start while that rule set is being undone", async () => {
    mocks.rules = [rule("rule-a")];
    database.rows.push({
      id: "undoing-run",
      ownerEmail,
      ruleSetKey: '["rule-a"]',
      status: "undoing",
      stateJson: JSON.stringify(backfillState(mocks.rules)),
      expiresAt: Date.now() + 60_000,
      updatedAt: Date.now(),
    });

    await expect(
      startMailAiFilterBackfill(ownerEmail, ["rule-a"]),
    ).rejects.toMatchObject({ errorCode: "ai_filter_backfill_active" });
    expect(database.rows).toHaveLength(1);
  });

  it("claims the current undoing status when Undo races the scheduler read", async () => {
    mocks.rules = [rule("rule-a")];
    const started = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);
    const row = database.rows[0];
    database.setBeforeNextTransaction(async () => {
      await requestMailAiFilterBackfillUndo(
        ownerEmail,
        started.runId,
        row.undoToken,
      );
    });

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("undone");
    expect(mocks.evaluateAiFilterBackfillRules).not.toHaveBeenCalled();
    expect(mocks.writeLocalEmails).not.toHaveBeenCalled();
  });

  it("fails without checkpointing when evaluation omits a captured thread", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    mocks.emails = [localEmail()];
    const state = { ...backfillState([activeRule]), evaluations: {} };
    database.rows.push({
      ...runningRow([activeRule]),
      stateJson: JSON.stringify(state),
    });
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(new Map()),
    );

    await processMailAiFilterBackfills(ownerEmail);

    const row: (typeof database.rows)[number] | undefined = database.rows[0];
    if (!row) throw new Error("Expected a saved backfill row.");
    expect(row.status).toBe("failed");
    const saved = JSON.parse(row.stateJson);
    expect(saved.evaluations).toEqual({});
    expect(saved.candidateIndex).toBe(0);
    expect(saved.error).toMatch("did not classify every thread");
    expect(mocks.writeLocalEmails).not.toHaveBeenCalled();
  });

  it("checkpoints an explicit no-match classification", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    mocks.emails = [localEmail()];
    const feedback = [
      {
        id: "feedback-a",
        disposition: "spam" as const,
        sender: "sender@example.test",
        subject: "Review needed",
        createdAt: 1,
      },
    ];
    const baseState = backfillState([activeRule]);
    const state = {
      ...baseState,
      evaluations: {},
      aiFilterSettings: {
        ...baseState.aiFilterSettings,
        feedback,
      },
    };
    database.rows.push({
      ...runningRow([activeRule]),
      stateJson: JSON.stringify(state),
    });
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map([[aiPriorityEmailKey(undefined, "thread-a"), []]]),
      ),
    );

    await processMailAiFilterBackfills(ownerEmail);

    expect(database.rows[0].status).toBe("completed");
    const saved = JSON.parse(database.rows[0].stateJson);
    expect(saved.evaluations["local:thread-a"]).toEqual([]);
    expect(saved.processedThreads).toBe(1);
    expect(mocks.evaluateAiFilterBackfillRules).toHaveBeenCalledWith(
      expect.any(Array),
      expect.any(Array),
      ownerEmail,
      feedback,
    );
  });

  it("applies successful rule matches while retaining a failed sibling rule", async () => {
    const matchedRule = rule("rule-a");
    const failedRule = rule("rule-b");
    mocks.rules = [matchedRule, failedRule];
    mocks.emails = [localEmail()];
    const state = {
      ...backfillState([matchedRule, failedRule]),
      evaluations: {},
    };
    database.rows.push({
      ...runningRow([matchedRule, failedRule]),
      stateJson: JSON.stringify(state),
    });
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map([
          [
            aiPriorityEmailKey(undefined, "thread-a"),
            [{ ruleId: "rule-a", match: true, confidence: 0.95 }],
          ],
        ]),
        [
          {
            emailId: "thread-a",
            ruleId: "rule-b",
            reason: "invalid_response",
            retryable: false,
          },
        ],
      ),
    );
    mocks.emails = [localEmail()];

    await processMailAiFilterBackfills(ownerEmail);

    const row: (typeof database.rows)[number] | undefined = database.rows[0];
    if (!row) throw new Error("Expected a saved failed backfill row.");
    expect(row.status).toBe("failed");
    const saved = JSON.parse(row.stateJson);
    expect(saved.incompleteCoverage).toBe(true);
    expect(saved.decisionFailures).toEqual([
      {
        emailId: "thread-a",
        ruleId: "rule-b",
        reason: "invalid_response",
        retryable: false,
      },
    ]);
    expect(saved.evaluations["local:thread-a"]).toEqual([
      { ruleId: "rule-a", confidence: 0.95 },
    ]);
    expect(saved.processedThreads).toBe(1);
    expect(saved.appliedThreadKeys).toEqual(["local:thread-a"]);
    expect(saved.snapshots).toHaveProperty("local:thread-a");
    expect(mocks.writeLocalEmails).toHaveBeenCalled();
  });

  it("preserves a successful rule match across retries of its failed sibling", async () => {
    const matchedRule = rule("rule-a");
    const retryingRule = rule("rule-b");
    mocks.rules = [matchedRule, retryingRule];
    mocks.emails = [localEmail()];
    const key = aiPriorityEmailKey(undefined, "thread-a");
    const state = {
      ...backfillState([matchedRule, retryingRule]),
      evaluations: {},
    };
    const row = runningRow([matchedRule, retryingRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.evaluateAiFilterBackfillRules
      .mockResolvedValueOnce(
        ruleEvaluation(
          new Map([
            [key, [{ ruleId: matchedRule.id, match: true, confidence: 0.95 }]],
          ]),
          [
            {
              emailId: "thread-a",
              ruleId: retryingRule.id,
              reason: "provider_error",
              retryable: true,
            },
          ],
        ),
      )
      .mockResolvedValueOnce(
        ruleEvaluation(
          new Map([
            [key, [{ ruleId: matchedRule.id, match: true, confidence: 0.95 }]],
          ]),
          [
            {
              emailId: "thread-a",
              ruleId: retryingRule.id,
              reason: "provider_error",
              retryable: true,
            },
          ],
        ),
      )
      .mockResolvedValueOnce(
        ruleEvaluation(
          new Map([
            [key, [{ ruleId: matchedRule.id, match: true, confidence: 0.95 }]],
          ]),
        ),
      );

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    let saved = JSON.parse(row.stateJson);
    expect(saved.evaluations["local:thread-a"]).toEqual([
      { ruleId: matchedRule.id, confidence: 0.95 },
    ]);
    saved.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(saved);

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    saved = JSON.parse(row.stateJson);
    expect(saved.evaluations["local:thread-a"]).toEqual([
      { ruleId: matchedRule.id, confidence: 0.95 },
    ]);
    saved.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(saved);

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("completed");
    saved = JSON.parse(row.stateJson);
    expect(saved.appliedThreadKeys).toEqual(["local:thread-a"]);
    expect(saved.decisionFailures).toEqual([]);
    expect(mocks.writeLocalEmails).toHaveBeenCalled();
    expect(mocks.evaluateAiFilterBackfillRules).toHaveBeenCalledTimes(3);
  });

  it("drops stale positive matches that retry negative while retaining a failed sibling", async () => {
    const previouslyMatchedRule = rule("rule-a");
    const stillFailedRule = rule("rule-b");
    mocks.rules = [previouslyMatchedRule, stillFailedRule];
    mocks.emails = [localEmail()];
    const key = aiPriorityEmailKey(undefined, "thread-a");
    const state: any = {
      ...backfillState([previouslyMatchedRule, stillFailedRule]),
      evaluations: {
        "local:thread-a": [
          { ruleId: previouslyMatchedRule.id, confidence: 0.95 },
          { ruleId: stillFailedRule.id, confidence: 0.9 },
        ],
      },
      evaluatedCount: 1,
      failedCount: 1,
      decisionFailures: [
        {
          emailId: "thread-a",
          ruleId: stillFailedRule.id,
          reason: "provider_error",
          retryable: true,
        },
      ],
      incompleteCoverage: true,
      retryCount: 1,
    };
    const row = runningRow([previouslyMatchedRule, stillFailedRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    const retry = ruleEvaluation(new Map([[key, []]]), [
      {
        emailId: "thread-a",
        ruleId: stillFailedRule.id,
        reason: "provider_error",
        retryable: true,
      },
    ]);
    retry.evaluatedCount = 1;
    retry.failedCount = 1;
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(retry);

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("completed");
    expect(saved.evaluations["local:thread-a"]).toEqual([
      { ruleId: stillFailedRule.id, confidence: 0.9 },
    ]);
    expect(saved.decisionFailures).toEqual([]);
    expect(saved.evaluatedCount).toBe(2);
    expect(saved.failedCount).toBe(0);
    expect(saved.retryCount).toBe(0);
  });

  it("resets the retry budget after a successful decision batch despite incomplete coverage", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    const template = state.candidates[0];
    const firstCandidate = {
      ...template,
      key: "local:thread-a",
      threadId: "thread-a",
      email: { ...template.email, id: "thread-a", threadId: "thread-a" },
    };
    const secondCandidate = {
      ...template,
      key: "local:thread-b",
      threadId: "thread-b",
      email: { ...template.email, id: "thread-b", threadId: "thread-b" },
    };
    state.candidates = [firstCandidate, secondCandidate];
    state.candidateIndex = 1;
    state.evaluations = {
      [firstCandidate.key]: [],
      [secondCandidate.key]: [],
    };
    state.decisionFailures = [
      {
        emailId: firstCandidate.email.id,
        ruleId: activeRule.id,
        reason: "invalid_response",
        retryable: false,
      },
      {
        emailId: secondCandidate.email.id,
        ruleId: activeRule.id,
        reason: "provider_error",
        retryable: true,
      },
    ];
    state.incompleteCoverage = true;
    state.retryCount = 5;
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map([[aiPriorityEmailKey(undefined, "thread-b"), []]]),
      ),
    );

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(row.stateJson);
    expect(row.status).toBe("failed");
    expect(saved.candidateIndex).toBe(2);
    expect(saved.retryCount).toBe(0);
    expect(saved.incompleteCoverage).toBe(true);
    expect(saved.decisionFailures).toEqual([
      expect.objectContaining({
        emailId: "thread-a",
        retryable: false,
      }),
    ]);
  });

  it("keeps replenishing the retry budget as later batches recover", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    const template = state.candidates[0];
    state.candidates = Array.from({ length: 70 }, (_, index) => {
      const threadId = `thread-${index}`;
      return {
        ...template,
        key: `local:${threadId}`,
        threadId,
        email: { ...template.email, id: threadId, threadId },
      };
    });
    state.evaluations = Object.fromEntries(
      state.candidates.map((candidate: any) => [candidate.key, []]),
    );
    state.decisionFailures = [
      {
        emailId: "thread-0",
        ruleId: activeRule.id,
        reason: "invalid_response",
        retryable: false,
      },
    ];
    state.incompleteCoverage = true;
    const retryCandidates = Array.from(
      { length: 7 },
      (_, index) => state.candidates[index * 10 + 1],
    );
    for (const candidate of retryCandidates) {
      if (!candidate) throw new Error("Expected a retry candidate.");
      delete state.evaluations[candidate.key];
    }
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);

    for (const candidate of retryCandidates) {
      if (!candidate) throw new Error("Expected a retry candidate.");
      const key = aiPriorityEmailKey(undefined, candidate.email.id);
      mocks.evaluateAiFilterBackfillRules
        .mockResolvedValueOnce(
          ruleEvaluation(new Map([[key, []]]), [
            {
              emailId: candidate.email.id,
              ruleId: activeRule.id,
              reason: "provider_error",
              retryable: true,
            },
          ]),
        )
        .mockResolvedValueOnce(ruleEvaluation(new Map([[key, []]])));

      await processMailAiFilterBackfills(ownerEmail);
      const retry = JSON.parse(row.stateJson);
      expect(row.status).toBe("queued");
      expect(retry.retryCount).toBe(1);
      retry.retryAfterAt = Date.now() - 1;
      row.stateJson = JSON.stringify(retry);

      await processMailAiFilterBackfills(ownerEmail);
      const progressed = JSON.parse(row.stateJson);
      expect(progressed.retryCount).toBe(0);
      expect(progressed.candidateIndex).toBeGreaterThanOrEqual(10);
      if (progressed.candidateIndex < 70) {
        expect(row.status).toBe("running");
      }
      if (progressed.candidateIndex < 70) {
        row.stateJson = JSON.stringify(progressed);
      }
    }

    expect(row.status).toBe("failed");
    const completed = JSON.parse(row.stateJson);
    expect(completed.candidateIndex).toBe(70);
    expect(completed.retryCount).toBe(0);
    expect(completed.decisionFailures).toEqual([
      expect.objectContaining({
        emailId: "thread-0",
        retryable: false,
      }),
    ]);
    expect(mocks.evaluateAiFilterBackfillRules).toHaveBeenCalledTimes(14);
  });

  it("retries transient decision failures before advancing candidates", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const key = aiPriorityEmailKey(undefined, "thread-a");
    const state = { ...backfillState([activeRule]), evaluations: {} };
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.evaluateAiFilterBackfillRules
      .mockResolvedValueOnce(
        ruleEvaluation(new Map([[key, []]]), [
          {
            emailId: "thread-a",
            ruleId: "rule-a",
            reason: "provider_error",
            retryable: true,
          },
        ]),
      )
      .mockResolvedValueOnce(ruleEvaluation(new Map([[key, []]])));

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const retry = JSON.parse(row.stateJson);
    expect(retry.candidateIndex).toBe(0);
    expect(retry.processedThreads).toBe(0);
    expect(retry.retryCount).toBe(1);
    expect(retry.retryAfterAt).toBeGreaterThan(Date.now());
    expect(retry.decisionFailures).toEqual([
      expect.objectContaining({ reason: "provider_error", retryable: true }),
    ]);

    retry.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(retry);
    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("completed");
    const completed = JSON.parse(row.stateJson);
    expect(completed.candidateIndex).toBe(1);
    expect(completed.processedThreads).toBe(1);
    expect(completed.decisionFailures).toEqual([]);
    expect(completed.failedCount).toBe(0);
    expect(completed).not.toHaveProperty("retryAfterAt");
    expect(mocks.evaluateAiFilterBackfillRules).toHaveBeenCalledTimes(2);
  });

  it("terminalizes retryable decision failures after the backfill retry budget", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const key = aiPriorityEmailKey(undefined, "thread-a");
    const state: any = {
      ...backfillState([activeRule]),
      evaluations: {},
      retryCount: 6,
    };
    const row = runningRow([activeRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(new Map([[key, []]]), [
        {
          emailId: "thread-a",
          ruleId: "rule-a",
          reason: "provider_error",
          retryable: true,
        },
      ]),
    );

    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("failed");
    const terminal = JSON.parse(row.stateJson);
    expect(terminal.candidateIndex).toBe(1);
    expect(terminal.processedThreads).toBe(1);
    expect(terminal.retryCount).toBe(6);
    expect(terminal.decisionFailures).toEqual([
      expect.objectContaining({ reason: "provider_error", retryable: true }),
    ]);
    expect(terminal).not.toHaveProperty("retryAfterAt");
  });

  it("retries a candidate when only one of its failed rules is retryable", async () => {
    const retryingRule = rule("rule-a");
    const terminalRule = rule("rule-b");
    mocks.rules = [retryingRule, terminalRule];
    const key = aiPriorityEmailKey(undefined, "thread-a");
    const state = {
      ...backfillState([retryingRule, terminalRule]),
      evaluations: {},
    };
    const row = runningRow([retryingRule, terminalRule]);
    row.stateJson = JSON.stringify(state);
    database.rows.push(row);
    const partialEvaluation = ruleEvaluation(new Map([[key, []]]), [
      {
        emailId: "thread-a",
        ruleId: "rule-a",
        reason: "provider_error",
        retryable: true,
      },
      {
        emailId: "thread-a",
        ruleId: "rule-b",
        reason: "invalid_response",
        retryable: false,
      },
    ]);
    mocks.evaluateAiFilterBackfillRules
      .mockResolvedValueOnce(partialEvaluation)
      .mockResolvedValueOnce(partialEvaluation);

    await processMailAiFilterBackfills(ownerEmail);

    const retry = JSON.parse(row.stateJson);
    expect(row.status).toBe("queued");
    expect(retry.candidateIndex).toBe(0);
    expect(retry.retryCount).toBe(1);

    retry.retryAfterAt = Date.now() - 1;
    row.stateJson = JSON.stringify(retry);
    await processMailAiFilterBackfills(ownerEmail);

    expect(row.status).toBe("queued");
    const retried = JSON.parse(row.stateJson);
    expect(retried.candidateIndex).toBe(0);
    expect(retried.retryCount).toBe(2);
    expect(mocks.evaluateAiFilterBackfillRules).toHaveBeenCalledTimes(2);
  });

  it("persists non-mutating progress once per backfill batch", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = { ...backfillState([activeRule]), evaluations: {} };
    state.candidates = ["thread-a", "thread-b", "thread-c"].map(
      (threadId, index) => ({
        ...state.candidates[0],
        key: `local:${threadId}`,
        threadId,
        email: {
          ...state.candidates[0].email,
          id: threadId,
          threadId,
        },
        messageIds: [`message-${index}`],
      }),
    );
    database.rows.push({
      ...runningRow([activeRule]),
      stateJson: JSON.stringify(state),
    });
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map(
          state.candidates.map((candidate: any) => [
            aiPriorityEmailKey(undefined, candidate.email.id),
            [],
          ]),
        ),
      ),
    );
    database.resetStateJsonWrites();

    await processMailAiFilterBackfills(ownerEmail);

    expect(database.getStateJsonWrites()).toBe(2);
    const saved = JSON.parse(database.rows[0].stateJson);
    expect(database.rows[0].status).toBe("completed");
    expect(saved.candidateIndex).toBe(3);
    expect(saved.processedThreads).toBe(3);
  });

  it("maps shared Gmail thread IDs back to the matching account candidate", async () => {
    const activeRule = rule("rule-a");
    mocks.rules = [activeRule];
    const state: any = backfillState([activeRule]);
    state.evaluations = {};
    state.candidates = ["first@example.test", "second@example.test"].map(
      (accountEmail) => ({
        key: `${accountEmail}:thread-shared`,
        accountEmail,
        threadId: "thread-shared",
        email: {
          ...state.candidates[0].email,
          id: "thread-shared",
          threadId: "thread-shared",
          accountEmail,
        },
        messageIds: ["message-shared"],
      }),
    );
    database.rows.push({
      ...runningRow([activeRule]),
      stateJson: JSON.stringify(state),
    });
    mocks.evaluateAiFilterBackfillRules.mockResolvedValue(
      ruleEvaluation(
        new Map([
          [aiPriorityEmailKey("first@example.test", "thread-shared"), []],
          [
            aiPriorityEmailKey("second@example.test", "thread-shared"),
            [{ ruleId: activeRule.id, match: true, confidence: 0.95 }],
          ],
        ]),
      ),
    );
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [
        { email: "first@example.test", accessToken: "first-token" },
        { email: "second@example.test", accessToken: "second-token" },
      ],
      errors: [],
    });
    mocks.gmailGetThread.mockResolvedValue({
      messages: [{ id: "message-shared", labelIds: ["INBOX"] }],
    });
    mocks.gmailModifyThread.mockResolvedValue({ historyId: "history-1" });
    mocks.syncInboxLabelDelta.mockResolvedValue(undefined);

    await processMailAiFilterBackfills(ownerEmail);

    const saved = JSON.parse(database.rows[0].stateJson);
    expect(saved.evaluations).toMatchObject({
      "first@example.test:thread-shared": [],
      "second@example.test:thread-shared": [
        { ruleId: activeRule.id, confidence: 0.95 },
      ],
    });
    expect(saved.matchedThreadKeys).toEqual([
      "second@example.test:thread-shared",
    ]);
    expect(mocks.gmailModifyThread).toHaveBeenCalledTimes(1);
    expect(mocks.gmailModifyThread).toHaveBeenCalledWith(
      "second-token",
      "thread-shared",
      ["label-id"],
      [],
    );
  });

  it("queues edited rules behind an active run and retires its undo before applying the replacement", async () => {
    const previousRule = rule("rule-a");
    const active: Record<string, any> = runningRow([previousRule]);
    active.claimId = "active-claim";
    active.claimedAt = Date.now();
    const activeState = backfillState([previousRule]);
    (activeState.snapshots as Record<string, any>)["local:thread-a"] = {
      key: "local:thread-a",
      threadId: "thread-a",
      local: true,
      messages: [{ id: "saved-incoming", labels: {}, archived: false }],
    };
    active.stateJson = JSON.stringify(activeState);
    database.rows.push(active);

    const editedRule = {
      ...previousRule,
      updatedAt: "2026-09-26T00:00:01.000Z",
    };
    mocks.rules = [editedRule];
    const replacement = await startMailAiFilterBackfill(ownerEmail, ["rule-a"]);
    const queued = database.rows.find((row) => row.id === replacement.runId)!;
    expect(queued.status).toBe("queued");

    await processMailAiFilterBackfills(ownerEmail);
    expect(queued.status).toBe("queued");
    expect(active.undoToken).toBe("undo-token");

    active.status = "failed";
    active.claimId = null;
    active.claimedAt = null;
    active.undoToken = "partial-run-undo";
    active.undoExpiresAt = Date.now() + 60_000;
    await processMailAiFilterBackfills(ownerEmail);

    expect(active.undoToken).toBeNull();
    expect(active.undoExpiresAt).toBeNull();
    expect(queued.status).toBe("completed");
  });

  it("waits for an in-flight mutation checkpoint before undoing and preserves newer replies", async () => {
    const archiveRule = rule("rule-archive");
    archiveRule.actions = [{ type: "archive" }];
    mocks.rules = [archiveRule];
    mocks.emails = [localEmail()];
    const run = runningRow(mocks.rules);
    const initialState = JSON.parse(run.stateJson);
    initialState.retryCount = 5;
    initialState.retryAfterAt = Date.now() - 1;
    initialState.error = "stale worker error";
    database.rows.push({ ...run, stateJson: JSON.stringify(initialState) });

    let requestedUndo = false;
    let writeCount = 0;
    mocks.writeLocalEmails.mockImplementation(
      async (_email: string, emails: Array<Record<string, any>>) => {
        mocks.emails = structuredClone(emails);
        writeCount += 1;
        if (requestedUndo) return;
        requestedUndo = true;
        await requestMailAiFilterBackfillUndo(
          ownerEmail,
          "run-a",
          "undo-token",
        );
        await processMailAiFilterBackfills(ownerEmail);
        expect(database.rows[0].status).toBe("undoing");
        expect(mocks.emails[0].isArchived).toBe(true);
      },
    );

    await processMailAiFilterBackfills(ownerEmail);

    expect(database.rows[0].status).toBe("undoing");
    expect(writeCount).toBe(1);
    expect(
      JSON.parse(database.rows[0].stateJson).snapshots["local:thread-a"]
        .messages[0].afterArchived,
    ).toBe(true);
    const checkpointed = JSON.parse(database.rows[0].stateJson);
    expect(checkpointed.retryCount).toBe(0);
    expect(checkpointed).not.toHaveProperty("retryAfterAt");
    expect(checkpointed).not.toHaveProperty("error");

    const reply = {
      ...localEmail("new-reply"),
      isArchived: true,
      labelIds: [],
    };
    mocks.emails.push(reply);
    await processMailAiFilterBackfills(ownerEmail);

    expect(database.rows[0].status).toBe("undone");
    expect(mocks.emails[0].isArchived).toBe(false);
    expect(mocks.emails[0].labelIds).toContain("inbox");
    expect(mocks.emails[1]).toEqual(reply);
  });

  it("rechecks settings and rule versions for every matched rule before applying", async () => {
    const first = rule("rule-first");
    first.actions = [{ type: "archive" }];
    const second = rule("rule-second");
    second.actions = [{ type: "archive" }];
    const third = rule("rule-third");
    mocks.rules = [first, second, third];
    mocks.emails = [localEmail()];
    database.rows.push(runningRow(mocks.rules));

    let writeCount = 0;
    mocks.writeLocalEmails.mockImplementation(
      async (_email: string, emails: Array<Record<string, any>>) => {
        mocks.emails = structuredClone(emails);
        writeCount += 1;
        if (writeCount === 1) {
          mocks.getAiFilterState.mockResolvedValue({
            enabled: true,
            autoFilter: false,
            autoFilterThreshold: 0.99,
            suggestionThreshold: 0.7,
            feedback: [],
          });
          mocks.rules = [first, second, { ...third, updatedAt: "changed" }];
        }
      },
    );

    await processMailAiFilterBackfills(ownerEmail);

    expect(database.rows[0].status).toBe("failed");
    expect(writeCount).toBe(2);
    expect(mocks.emails[0].isArchived).toBe(true);
    expect(mocks.emails[0].labelIds).toContain(AI_FILTER_LABEL.toLowerCase());
    expect(mocks.emails[0].labelIds).not.toContain("label rule-third");
  });

  it("checkpoints the expected Gmail labels before inbox cache sync can fail", async () => {
    const tagRule = rule("rule-tag-archive");
    tagRule.actions = [
      { type: "label", labelName: "Tag A" },
      { type: "archive" },
    ];
    mocks.rules = [tagRule];
    const state = backfillState(mocks.rules);
    const candidate = state.candidates[0];
    candidate.key = "gmail:account@example.test:thread-a";
    Object.assign(candidate, { accountEmail: "account@example.test" });
    Object.assign(state.evaluations, {
      [candidate.key]: [{ ruleId: tagRule.id, confidence: 0.95 }],
    });
    database.rows.push({
      ...runningRow(mocks.rules),
      stateJson: JSON.stringify(state),
    });
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [{ email: "account@example.test", accessToken: "test-token" }],
      errors: [],
    });
    mocks.ensureGmailLabel.mockResolvedValue("tag-a-id");
    mocks.gmailGetThread
      .mockResolvedValueOnce({
        messages: [{ id: "gmail-message", labelIds: ["INBOX"] }],
      })
      .mockResolvedValueOnce({
        messages: [{ id: "gmail-message", labelIds: ["tag-a-id"] }],
      });
    mocks.gmailModifyThread.mockResolvedValue({ historyId: "history-1" });
    mocks.syncInboxLabelDelta.mockResolvedValue(undefined);

    await processMailAiFilterBackfills(ownerEmail);

    expect(mocks.gmailModifyThread).toHaveBeenCalledWith(
      "test-token",
      "thread-a",
      ["tag-a-id"],
      ["INBOX"],
    );
    expect(database.rows[0].status).toBe("completed");
    const saved = JSON.parse(database.rows[0].stateJson).snapshots[
      candidate.key
    ];
    expect(saved.messages[0].afterLabels).toEqual({
      "tag-a-id": true,
      INBOX: false,
    });
    expect(saved.messages[0].afterArchived).toBe(true);
    expect(
      mocks.listAutomationRules.mock.calls.some(
        ([, ruleId]) => ruleId === tagRule.id,
      ),
    ).toBe(true);
  });

  it("checkpoints an applied mutation while an undo request owns the run", async () => {
    const undoState = { ...backfillState([]), retryCount: 0 };
    database.rows.push({
      ...runningRow([]),
      status: "undoing",
      claimId: "claimed-worker",
      stateJson: JSON.stringify(undoState),
    });
    const workerState: any = backfillState([]);
    workerState.retryCount = 5;
    workerState.retryAfterAt = Date.now() + 60_000;
    workerState.error = "stale worker error";
    workerState.snapshots["local:thread-a"] = {
      key: "local:thread-a",
      threadId: "thread-a",
      local: true,
      messages: [],
    };

    await expect(
      checkpointAppliedBackfillMutation("run-a", "claimed-worker", workerState),
    ).resolves.toBe(false);

    expect(database.rows[0].status).toBe("undoing");
    const saved = JSON.parse(database.rows[0].stateJson);
    expect(saved.snapshots["local:thread-a"]).toEqual(
      workerState.snapshots["local:thread-a"],
    );
    expect(saved.retryCount).toBe(0);
    expect(saved).not.toHaveProperty("retryAfterAt");
    expect(saved).not.toHaveProperty("error");
  });
});
