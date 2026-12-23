import { AsyncLocalStorage } from "node:async_hooks";

import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  completeProgressRunMock,
  getCurrentTurnRunEventsMock,
  getProgressRunMock,
  hasNotificationWithMetadataMock,
  insertNotificationMock,
  revokeTaskExecutionLeaseMock,
} = vi.hoisted(() => ({
  completeProgressRunMock: vi.fn(),
  getCurrentTurnRunEventsMock: vi.fn(),
  getProgressRunMock: vi.fn(),
  hasNotificationWithMetadataMock: vi.fn(),
  insertNotificationMock: vi.fn(),
  revokeTaskExecutionLeaseMock: vi.fn(),
}));

let queueRows: Record<string, any>[] = [];
let failNextDispatchStateRead = false;
let failDispatchStateReadAt: number | null = null;
let dispatchStateReadCount = 0;
let reclaimAfterNextDispatchStateRead = false;
let reclaimAfterNextReconciliationClaim = false;
let completeAfterNextDispatchStateRead = false;
let failParentCompletionReadFor: string | null = null;
let rejectNextThreadDataUpdate = false;
let failTaskErrorCasCount = 0;
let failTaskProjectionFor: {
  taskId: string;
  status?: string;
  step?: string;
} | null = null;
let beforeNextAppStateCas: (() => void) | null = null;
let afterContinuationRequeueCommit: ((taskId: string) => Promise<void>) | null =
  null;
let afterNextAttemptCommit: (() => Promise<void>) | null = null;
let transactionTail: Promise<void> = Promise.resolve();
const transactionContext = new AsyncLocalStorage<{ aborted: boolean }>();
function affected(n: number) {
  return { rows: [], rowsAffected: n };
}
const queueDb = {
  execute: vi.fn(async (q: string | { sql: string; args?: any[] }) => {
    const s = (typeof q === "string" ? q : q.sql).replace(/\s+/g, " ").trim();
    const args = typeof q === "string" ? [] : (q.args ?? []);
    if (transactionContext.getStore()?.aborted) {
      throw new Error("current transaction is aborted");
    }
    if (s.includes("CREATE TABLE") || s.includes("CREATE INDEX"))
      return affected(0);
    if (s.includes("WITH current_attempt AS MATERIALIZED")) {
      const [taskId, attempts] = args;
      const row = queueRows.find((candidate) => candidate.task_id === taskId);
      const statuses = s.includes(
        "status IN ('queued', 'running', 'done', 'failed')",
      )
        ? ["queued", "running", "done", "failed"]
        : ["running"];
      const isCurrent =
        row && row.attempts === attempts && statuses.includes(row.status);
      return {
        rows: [{ is_current: Boolean(isCurrent) }],
        rowsAffected: isCurrent ? 1 : 0,
      };
    }
    if (s.includes("INSERT INTO agent_team_run_queue")) {
      queueRows.push({
        task_id: args[0],
        thread_id: args[1],
        run_id: args[2],
        status: "queued",
        owner_email: args[3] ?? null,
        org_id: args[4] ?? null,
        payload: args[5],
        continuation_count: 0,
        attempts: 0,
        created_at: args[6],
        updated_at: args[7],
        reconciliation_attempted_at: null,
      });
      return affected(1);
    }
    if (s.includes("SET reconciliation_attempted_at = ?")) {
      const [attemptedAt, taskId, updatedBefore, attemptedBefore] = args;
      const row = queueRows.find((candidate) => candidate.task_id === taskId);
      if (
        row &&
        row.owner_email &&
        (row.status === "queued" || row.status === "running") &&
        row.updated_at <= updatedBefore &&
        (row.reconciliation_attempted_at === null ||
          row.reconciliation_attempted_at === undefined ||
          row.reconciliation_attempted_at <= attemptedBefore)
      ) {
        row.reconciliation_attempted_at = attemptedAt;
        const attempts = row.attempts;
        if (reclaimAfterNextReconciliationClaim) {
          reclaimAfterNextReconciliationClaim = false;
          await queue.claimAgentTeamRun(String(taskId));
        }
        return { rows: [{ attempts }], rowsAffected: 1 };
      }
      return { rows: [], rowsAffected: 0 };
    }
    if (s.includes("SET status = 'running', attempts = attempts + 1")) {
      const [updatedAt, taskId, stuckCutoff] = args;
      const r = queueRows.find((x) => x.task_id === taskId);
      if (
        r &&
        (r.status === "queued" ||
          (r.status === "running" && r.updated_at < stuckCutoff))
      ) {
        r.status = "running";
        r.attempts += 1;
        r.updated_at = updatedAt;
        return {
          rows: s.includes("RETURNING *") ? [{ ...r }] : [],
          rowsAffected: 1,
        };
      }
      return affected(0);
    }
    if (s.includes("continuation_count = continuation_count + 1")) {
      const [nextStatus, updatedAt, taskId, claimedAttempts] = args;
      const r = queueRows.find(
        (x) =>
          x.task_id === taskId &&
          x.status === "running" &&
          (claimedAttempts === undefined || x.attempts === claimedAttempts),
      );
      if (r) {
        r.continuation_count += 1;
        r.status = nextStatus;
        r.updated_at = updatedAt;
        return affected(1);
      }
      return affected(0);
    }
    if (s.includes("SET status = 'queued', payload = ?, updated_at = ?")) {
      const [payload, updatedAt, taskId, claimedAttempts] = args;
      const row = queueRows.find(
        (candidate) =>
          candidate.task_id === taskId &&
          candidate.status === "running" &&
          candidate.attempts === claimedAttempts,
      );
      if (!row) return affected(0);
      row.status = "queued";
      row.payload = payload;
      row.updated_at = updatedAt;
      return affected(1);
    }
    if (s.includes("SET status = 'queued', updated_at = ?")) {
      const [updatedAt, taskId, claimedAttempts] = args;
      const row = queueRows.find(
        (candidate) =>
          candidate.task_id === taskId &&
          candidate.status === "running" &&
          candidate.attempts === claimedAttempts,
      );
      if (!row) return affected(0);
      row.status = "queued";
      row.updated_at = updatedAt;
      return affected(1);
    }
    if (s.includes("SET status = ?, payload = ?, updated_at = ?")) {
      const [status, payload, updatedAt, taskId, claimedAttempts] = args;
      const row = queueRows.find(
        (candidate) =>
          candidate.task_id === taskId &&
          (claimedAttempts === undefined ||
            candidate.attempts === claimedAttempts) &&
          (candidate.status === "running" || candidate.status === "queued"),
      );
      if (!row) return affected(0);
      row.status = status;
      row.payload = payload;
      row.updated_at = updatedAt;
      return affected(1);
    }
    if (s.includes("AND status = ? AND attempts = ? AND updated_at = ?")) {
      const [status, updatedAt, taskId, expectedStatus, attempts, expectedAt] =
        args;
      const row = queueRows.find((candidate) => candidate.task_id === taskId);
      if (
        row &&
        row.status === expectedStatus &&
        row.attempts === attempts &&
        row.updated_at === expectedAt
      ) {
        row.status = status;
        row.updated_at = updatedAt;
        return affected(1);
      }
      return affected(0);
    }
    if (s.includes("SET status = ?, updated_at = ?")) {
      const [status, updatedAt, taskId, claimedAttempts] = args;
      const r = queueRows.find(
        (x) =>
          x.task_id === taskId &&
          (claimedAttempts === undefined || x.attempts === claimedAttempts) &&
          (!s.includes(
            "AND status IN ('queued', 'running') AND attempts = ?",
          ) ||
            x.status === "running" ||
            x.status === "queued"),
      );
      if (r) {
        r.status = status;
        r.updated_at = updatedAt;
        return affected(1);
      }
      return affected(0);
    }
    if (
      s.includes("SET updated_at = ? WHERE task_id = ? AND status = 'running'")
    ) {
      const [updatedAt, taskId, claimedAttempts] = args;
      const r = queueRows.find(
        (x) =>
          x.task_id === taskId &&
          x.status === "running" &&
          (claimedAttempts === undefined || x.attempts === claimedAttempts),
      );
      if (r) {
        r.updated_at = updatedAt;
        return affected(1);
      }
      return affected(0);
    }
    if (s.includes("SELECT continuation_count")) {
      const r = queueRows.find((x) => x.task_id === args[0]);
      return {
        rows: r ? [{ continuation_count: r.continuation_count }] : [],
        rowsAffected: 0,
      };
    }
    if (s.includes("SELECT status, attempts, updated_at, thread_id, payload")) {
      const r = queueRows.find((x) => x.task_id === args[0]);
      return {
        rows: r
          ? [
              {
                status: r.status,
                attempts: r.attempts,
                updated_at: r.updated_at,
                thread_id: r.thread_id,
                payload: r.payload,
                owner_email: r.owner_email,
                org_id: r.org_id,
              },
            ]
          : [],
        rowsAffected: 0,
      };
    }
    if (s.includes("SELECT task_id FROM agent_team_run_queue")) {
      return {
        rows: queueRows
          .filter(
            (x) =>
              x.owner_email === args[0] &&
              (x.status === "queued" || x.status === "running"),
          )
          .map((x) => ({ task_id: x.task_id })),
        rowsAffected: 0,
      };
    }
    if (
      s.includes(
        "SELECT task_id, owner_email, org_id FROM agent_team_run_queue",
      )
    ) {
      const [updatedBefore, attemptedBefore, limit] = args;
      return {
        rows: queueRows
          .filter(
            (x) =>
              x.owner_email !== null &&
              (x.status === "queued" || x.status === "running") &&
              x.updated_at <= updatedBefore &&
              (x.reconciliation_attempted_at === null ||
                x.reconciliation_attempted_at === undefined ||
                x.reconciliation_attempted_at <= attemptedBefore),
          )
          .sort((a, b) => {
            const aAttempt = a.reconciliation_attempted_at;
            const bAttempt = b.reconciliation_attempted_at;
            return (
              (aAttempt ?? a.updated_at) - (bAttempt ?? b.updated_at) ||
              a.updated_at - b.updated_at ||
              String(a.task_id).localeCompare(String(b.task_id))
            );
          })
          .slice(0, limit)
          .map((x) => ({
            task_id: x.task_id,
            owner_email: x.owner_email,
            org_id: x.org_id,
          })),
        rowsAffected: 0,
      };
    }
    if (s.includes("SELECT * FROM agent_team_run_queue WHERE task_id = ?")) {
      dispatchStateReadCount += 1;
      if (
        failNextDispatchStateRead ||
        dispatchStateReadCount === failDispatchStateReadAt
      ) {
        failNextDispatchStateRead = false;
        failDispatchStateReadAt = null;
        throw new Error("dispatch state read unavailable");
      }
      const r = queueRows.find((x) => x.task_id === args[0]);
      const rows = r ? [{ ...r }] : [];
      if (completeAfterNextDispatchStateRead) {
        completeAfterNextDispatchStateRead = false;
        if (r) {
          r.status = "done";
          r.updated_at = Date.now();
        }
      }
      if (reclaimAfterNextDispatchStateRead) {
        reclaimAfterNextDispatchStateRead = false;
        await queue.claimAgentTeamRun(String(args[0]));
      }
      return { rows, rowsAffected: 0 };
    }
    return affected(0);
  }),
  transaction: vi.fn(async <T>(fn: (tx: any) => Promise<T>) => {
    const previousTransaction = transactionTail;
    let releaseTransaction!: () => void;
    transactionTail = new Promise<void>((resolve) => {
      releaseTransaction = resolve;
    });
    await previousTransaction;
    const rowsBeforeTransaction = structuredClone(queueRows);
    const context = { aborted: false };
    let value: T;
    try {
      value = await transactionContext.run(context, async () => {
        const value = await fn(queueDb);
        if (context.aborted) {
          throw new Error("current transaction is aborted");
        }
        return value;
      });
    } catch (error) {
      queueRows = rowsBeforeTransaction;
      throw error;
    } finally {
      releaseTransaction();
    }
    if (afterNextAttemptCommit) {
      const afterCommit = afterNextAttemptCommit;
      afterNextAttemptCommit = null;
      await afterCommit();
    }
    const requeuedRow = queueRows.find(
      (row) => row.status === "queued" && row.continuation_count > 0,
    );
    if (requeuedRow && afterContinuationRequeueCommit) {
      const afterCommit = afterContinuationRequeueCommit;
      afterContinuationRequeueCommit = null;
      await afterCommit(String(requeuedRow.task_id));
    }
    return value;
  }),
};
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => queueDb,
  withDbExec: (_exec: unknown, fn: () => unknown) => fn(),
  describeDbError: (error: unknown) =>
    error instanceof Error ? error.message : String(error),
  retryOnDdlRace: (fn: () => unknown) => fn(),
}));

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const appState = new Map<string, any>();
type MockRequestContext = {
  userEmail?: string;
  orgId?: string;
  run?: { allowedActionNames?: readonly string[] };
};
const requestContexts: MockRequestContext[] = [];
const requestContextStorage = new AsyncLocalStorage<MockRequestContext>();

function requireMockRequestContext(): void {
  if (!requestContextStorage.getStore()?.userEmail) {
    throw new Error("missing mock request context");
  }
}

vi.mock("../application-state/script-helpers.js", () => ({
  readAppState: vi.fn(async (k: string) => {
    requireMockRequestContext();
    const value = appState.get(k);
    return value == null ? null : structuredClone(value);
  }),
  writeAppState: vi.fn(async (k: string, v: any) => {
    requireMockRequestContext();
    if (
      failTaskProjectionFor &&
      k === `agent-task:${failTaskProjectionFor.taskId}` &&
      (failTaskProjectionFor.status === undefined ||
        v.status === failTaskProjectionFor.status) &&
      (failTaskProjectionFor.step === undefined ||
        v.currentStep === failTaskProjectionFor.step)
    ) {
      failTaskProjectionFor = null;
      throw new Error("task projection write unavailable");
    }
    appState.set(k, structuredClone(v));
  }),
  compareAndSetAppState: vi.fn(async (k: string, expected: any, next: any) => {
    requireMockRequestContext();
    if (
      k.startsWith("agent-task:") &&
      next?.status === "errored" &&
      failTaskErrorCasCount > 0
    ) {
      failTaskErrorCasCount -= 1;
      return false;
    }
    beforeNextAppStateCas?.();
    beforeNextAppStateCas = null;
    if (
      failTaskProjectionFor &&
      k === `agent-task:${failTaskProjectionFor.taskId}` &&
      (failTaskProjectionFor.status === undefined ||
        next?.status === failTaskProjectionFor.status) &&
      (failTaskProjectionFor.step === undefined ||
        next?.currentStep === failTaskProjectionFor.step)
    ) {
      failTaskProjectionFor = null;
      throw new Error("task projection write unavailable");
    }
    const current = appState.has(k) ? appState.get(k) : null;
    if (JSON.stringify(current) !== JSON.stringify(expected)) return false;
    if (next === null) appState.delete(k);
    else appState.set(k, structuredClone(next));
    return true;
  }),
  compareAndSetManyAppState: vi.fn(async (operations: any[]) => {
    requireMockRequestContext();
    beforeNextAppStateCas?.();
    beforeNextAppStateCas = null;
    if (
      operations.some((operation) => {
        const current = appState.has(operation.key)
          ? appState.get(operation.key)
          : null;
        return (
          JSON.stringify(current) !== JSON.stringify(operation.expectedValue)
        );
      })
    ) {
      return false;
    }
    for (const operation of operations) {
      if (operation.nextValue === null) appState.delete(operation.key);
      else appState.set(operation.key, structuredClone(operation.nextValue));
    }
    return true;
  }),
  deleteAppState: vi.fn(async (k: string) => {
    requireMockRequestContext();
    return appState.delete(k);
  }),
  listAppState: vi.fn(async (prefix: string) => {
    requireMockRequestContext();
    if (failParentCompletionReadFor === prefix) {
      failParentCompletionReadFor = null;
      throw new Error("parent completion state unavailable");
    }
    return [...appState.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, v]) => ({ key: k, value: structuredClone(v) }));
  }),
}));

const threadData = new Map<string, string>();
vi.mock("../chat-threads/store.js", () => ({
  createThread: vi.fn(async (_owner: string, opts: any) => ({
    id: "thread-1",
    title: opts?.title ?? "",
  })),
  getThread: vi.fn(async (id: string) => ({
    id,
    threadData: threadData.get(id) ?? null,
    ownerEmail: "owner@example.com",
  })),
  updateThreadData: vi.fn(async (id: string, data: string) => {
    if (rejectNextThreadDataUpdate) {
      rejectNextThreadDataUpdate = false;
      const transaction = transactionContext.getStore();
      if (transaction) transaction.aborted = true;
      throw new Error("database write failed");
    }
    threadData.set(id, data);
    return true;
  }),
}));

const runAgentLoopMock = vi.fn();
const instrumentAgentLoopMock = vi.fn();
const getObservabilityConfigMock = vi.fn();
const abortRunMock = vi.fn();
const abortRunDurablyMock = vi.fn();
const getActiveRunForThreadAsyncMock = vi.fn(async () => null as any);
const getRunMock = vi.fn();
const subscribeToRunMock = vi.fn();
const persistedRunEventIds: string[] = [];
const persistedTerminalRunEventIds: string[] = [];
const persistedRunEvents: Array<{
  threadId: string;
  turnId: string;
  runId: string;
  seq: number;
  event: any;
}> = [];
let heldToolStartEventWrite: Promise<void> | null = null;
let persistedToolStartEventWrites = 0;
let failNextExecutionLeaseClaim = false;
const startRunWork: Promise<void>[] = [];
const activeRunMocks = new Map<string, any>();
const activeRunAbortControllers = new Map<string, AbortController>();
vi.mock("../agent/run-manager.js", () => ({
  startRun: (
    runId: string,
    threadId: string,
    runFn: (send: any, signal: any, control: any) => Promise<void>,
    onComplete?: (run: any) => Promise<void>,
    options?: any,
  ) => {
    const turnId = options?.turnId ?? runId;
    if (options?.executionLease && failNextExecutionLeaseClaim) {
      failNextExecutionLeaseClaim = false;
      return {
        runId,
        threadId,
        turnId,
        events: [],
        status: "aborted",
        abortReason: "execution-lease-busy",
        subscribers: new Set(),
        abort: new AbortController(),
        startedAt: Date.now(),
        finalized: Promise.resolve(),
      };
    }
    const work = (async () => {
      const events: any[] = [];
      const pendingEventWrites: Promise<unknown>[] = [];
      const send = (e: any): Promise<void> => {
        events.push({ seq: events.length, event: e });
        const terminal = [
          "done",
          "error",
          "missing_api_key",
          "loop_limit",
          "auto_continue",
        ].includes(e?.type);
        if (terminal) return Promise.resolve();
        if (e?.type === "tool_start" && heldToolStartEventWrite) {
          const heldWrite = heldToolStartEventWrite;
          heldToolStartEventWrite = null;
          const write = heldWrite.then(() => {
            persistedToolStartEventWrites += 1;
          });
          pendingEventWrites.push(write);
          return write;
        }
        if (options?.persistEvent) {
          const runEvent = events.at(-1)!;
          const write = options
            .persistEvent(async () => {}, {
              terminal: false,
              eventData: JSON.stringify(e),
            })
            .then(() => {
              persistedRunEventIds.push(runId);
              persistedRunEvents.push({
                threadId,
                turnId,
                runId,
                ...runEvent,
              });
            });
          pendingEventWrites.push(write);
          return write;
        }
        return Promise.resolve();
      };
      const control = {
        flushEvents: async () => {
          await Promise.all(pendingEventWrites);
        },
      };
      const abortController = new AbortController();
      activeRunAbortControllers.set(runId, abortController);
      let status: "completed" | "errored" = "completed";
      try {
        await runFn(send, abortController.signal, control);
      } catch {
        status = "errored";
      }
      await Promise.allSettled(pendingEventWrites);
      const run = {
        runId,
        threadId,
        turnId,
        events,
        status,
        subscribers: new Set(),
        abort: abortController,
        startedAt: Date.now(),
      };
      activeRunMocks.set(runId, run);
      try {
        if (onComplete) await onComplete(run);
        if (options?.persistEvent) {
          const terminalEvent = [...events]
            .reverse()
            .find(({ event }) =>
              [
                "done",
                "error",
                "missing_api_key",
                "loop_limit",
                "auto_continue",
              ].includes(event?.type),
            )?.event ?? { type: "done" };
          await options.persistEvent(async () => {}, {
            terminal: true,
            eventData: JSON.stringify(terminalEvent),
          });
          persistedRunEventIds.push(runId);
          persistedTerminalRunEventIds.push(runId);
          if (
            terminalEvent.type === "auto_continue" ||
            terminalEvent.type === "loop_limit"
          ) {
            persistedRunEvents.push({
              threadId,
              turnId,
              runId,
              seq: 1_000_000_000,
              event: terminalEvent,
            });
          }
        }
      } finally {
        activeRunMocks.delete(runId);
        activeRunAbortControllers.delete(runId);
      }
    })();
    startRunWork.push(work);
    return {
      runId,
      threadId,
      turnId: runId,
      events: [],
      status: "running",
      subscribers: new Set(),
      abort: new AbortController(),
      startedAt: Date.now(),
      finalized: work,
    };
  },
  abortRun: (...args: any[]) => {
    abortRunMock(...args);
    activeRunAbortControllers.get(String(args[0]))?.abort(args[1]);
  },
  abortRunDurably: abortRunDurablyMock,
  getActiveRunForThreadAsync: getActiveRunForThreadAsyncMock,
  getRun: getRunMock,
  subscribeToRun: subscribeToRunMock,
}));

const getRunEventsSinceMock = vi.fn(async () => []);
vi.mock("../agent/run-store.js", () => ({
  CHECKPOINT_TERMINAL_EVENT_SEQ: 1_000_000_000,
  ensureRunTables: vi.fn(async () => undefined),
  getRunEventsSince: getRunEventsSinceMock,
  getCurrentTurnRunEventsForThread: getCurrentTurnRunEventsMock,
  lockTaskExecutionLease: vi.fn(async () => undefined),
  revokeTaskExecutionLease: revokeTaskExecutionLeaseMock,
}));

const actionsToEngineToolsMock = vi.fn(
  (_actions: Record<string, { tool: { description: string } }>) =>
    [] as Array<{ name: string }>,
);

function fakeFilterInitialEngineTools(
  tools: Array<{ name: string }>,
  initialToolNames?: string[],
): Array<{ name: string }> {
  if (!initialToolNames) return tools;
  const defaultNames = new Set([
    "resources",
    "framework-search",
    "docs-search",
    "get-framework-context",
    "read-attachment",
  ]);
  const names = new Set(initialToolNames);
  names.add("tool-search");
  for (const tool of tools) {
    if (defaultNames.has(tool.name)) names.add(tool.name);
  }
  return tools.filter((tool) => names.has(tool.name));
}

vi.mock("../agent/production-agent.js", () => ({
  actionsToEngineTools: (actions: any) => actionsToEngineToolsMock(actions),
  filterActionsByAllowedNames: (
    actions: Record<string, unknown>,
    allowedActionNames: string[],
  ) => {
    const unknown = allowedActionNames.filter((name) => !actions[name]);
    if (unknown.length > 0) throw new Error(`Unknown actions: ${unknown}`);
    return Object.fromEntries(
      allowedActionNames.map((name) => [name, actions[name]]),
    );
  },
  filterInitialEngineTools: fakeFilterInitialEngineTools,
  readPersistedAllowedActionNames: (value: unknown) => {
    if (
      typeof value !== "object" ||
      value === null ||
      !Object.prototype.hasOwnProperty.call(value, "allowedActionNames")
    ) {
      return undefined;
    }
    const names = (value as { allowedActionNames?: unknown })
      .allowedActionNames;
    return Array.isArray(names) &&
      names.every((name) => typeof name === "string")
      ? [...new Set(names)]
      : [];
  },
  resolveAgentRequestReasoningEffort: ({ model }: { model: string }) =>
    model === "gpt-5.6" ? "medium" : undefined,
  resolveMainChatMaxOutputTokens: (model: string) =>
    model === "gpt-5.6" ? 64_000 : 8_192,
  appendAgentLoopContinuation: vi.fn(),
  runAgentLoop: (opts: any) => runAgentLoopMock(opts),
}));

vi.mock("../observability/traces.js", () => ({
  getObservabilityConfig: () => getObservabilityConfigMock(),
  instrumentAgentLoop: (opts: any) => instrumentAgentLoopMock(opts),
}));

vi.mock("../agent/tool-search.js", () => ({
  TOOL_SEARCH_ACTION_NAME: "tool-search",
  attachToolSearch: (registry: Record<string, unknown>) => {
    registry["tool-search"] = {
      tool: { description: "Discover callable tools.", parameters: {} },
      run: async () => "{}",
    };
    return registry;
  },
}));

vi.mock("../progress/registry.js", () => ({
  startRun: vi.fn(async () => ({})),
  updateRunProgress: vi.fn(async () => ({})),
  completeRun: completeProgressRunMock,
  getRun: getProgressRunMock,
}));

vi.mock("../notifications/store.js", () => ({
  hasNotificationWithMetadata: hasNotificationWithMetadataMock,
  insertNotification: insertNotificationMock,
}));

vi.mock("../org/context.js", () => ({
  resolveOrgIdForEmail: vi.fn(async () => null),
}));

vi.mock("./request-context.js", () => ({
  getRequestUserEmail: () => requestContextStorage.getStore()?.userEmail,
  getRequestOrgId: () => requestContextStorage.getStore()?.orgId,
  hasRequestContext: () => requestContextStorage.getStore() !== undefined,
  getRequestRunContext: () => requestContextStorage.getStore()?.run,
  runWithRequestContext: (ctx: any, fn: () => any) => {
    requestContexts.push(ctx);
    return requestContextStorage.run(ctx, fn);
  },
}));

const dispatches: Array<{ taskId: string; body?: any; event?: any }> = [];
const fireInternalDispatchMock = vi.fn(async (o: any) => {
  dispatches.push({ taskId: o.taskId, body: o.body, event: o.event });
});
vi.mock("./self-dispatch.js", () => ({
  fireInternalDispatch: fireInternalDispatchMock,
}));

const queue = await import("./agent-teams-run-queue.js");
const {
  listAgentTeamBackgroundTranscriptEvents,
  getTask,
  listTasks,
  markTaskErrored,
  processAgentTeamRun,
  reconcileStaleAgentTeamRuns,
  reconcileAgentTeamRunsForOwner,
  stopAgentTeamBackgroundRun,
} = await import("./agent-teams.js");
const { runWithRequestContext } = await import("./request-context.js");

const OWNER = "owner@example.com";

async function seedTask(
  taskId: string,
  parentRunId?: string,
  allowedActionNames?: string[],
) {
  await queue.enqueueAgentTeamRun({
    taskId,
    threadId: "thread-1",
    runId: `run-task-${taskId}`,
    ownerEmail: OWNER,
    orgId: null,
    payload: {
      description: "do the thing",
      turnId: `run-task-${taskId}`,
      ...(parentRunId ? { parentRunId } : {}),
      ...(allowedActionNames ? { allowedActionNames } : {}),
    },
  });
  appState.set(`agent-task:${taskId}`, {
    taskId,
    threadId: "thread-1",
    ownerEmail: OWNER,
    orgId: null,
    description: "do the thing",
    status: "running",
    preview: "",
    summary: "",
    currentStep: "Starting sub-agent",
    createdAt: Date.now(),
    runId: `run-task-${taskId}`,
  });
}

function resolveConfig() {
  return {
    baseSystemPrompt: "base",
    actions: {},
    engine: { name: "test", defaultModel: "m" } as any,
    model: "gpt-5.6",
  };
}

describe("processAgentTeamRun (durable serverless execution)", () => {
  beforeEach(async () => {
    await Promise.allSettled(startRunWork);
    startRunWork.length = 0;
    queueRows = [];
    failNextDispatchStateRead = false;
    failDispatchStateReadAt = null;
    dispatchStateReadCount = 0;
    reclaimAfterNextDispatchStateRead = false;
    reclaimAfterNextReconciliationClaim = false;
    completeAfterNextDispatchStateRead = false;
    failParentCompletionReadFor = null;
    rejectNextThreadDataUpdate = false;
    failTaskErrorCasCount = 0;
    failTaskProjectionFor = null;
    beforeNextAppStateCas = null;
    afterContinuationRequeueCommit = null;
    afterNextAttemptCommit = null;
    transactionTail = Promise.resolve();
    appState.clear();
    threadData.clear();
    dispatches.length = 0;
    requestContexts.length = 0;
    activeRunMocks.clear();
    queue._agentTeamRunQueueForTests.resetInit();
    runAgentLoopMock.mockReset();
    instrumentAgentLoopMock.mockReset();
    instrumentAgentLoopMock.mockImplementation(
      async ({ runAgentLoop, loopOpts }: any) => runAgentLoop(loopOpts),
    );
    getObservabilityConfigMock.mockReset();
    getObservabilityConfigMock.mockResolvedValue({ enabled: true });
    getRunMock.mockReset();
    getRunMock.mockImplementation(
      (runId: string) => activeRunMocks.get(runId) ?? null,
    );
    abortRunMock.mockReset();
    abortRunDurablyMock
      .mockReset()
      .mockImplementation(async (...args: any[]) => {
        abortRunMock(...args);
        return true;
      });
    getActiveRunForThreadAsyncMock.mockReset();
    getActiveRunForThreadAsyncMock.mockResolvedValue(null);
    persistedRunEventIds.length = 0;
    persistedTerminalRunEventIds.length = 0;
    persistedRunEvents.length = 0;
    heldToolStartEventWrite = null;
    persistedToolStartEventWrites = 0;
    failNextExecutionLeaseClaim = false;
    subscribeToRunMock.mockReset();
    getRunEventsSinceMock.mockReset();
    getRunEventsSinceMock.mockResolvedValue([]);
    getCurrentTurnRunEventsMock.mockReset();
    getCurrentTurnRunEventsMock.mockImplementation(
      async (threadId: string, turnId: string) =>
        persistedRunEvents
          .filter(
            (event) => event.threadId === threadId && event.turnId === turnId,
          )
          .map(({ runId, seq, event }) => ({ runId, seq, event })),
    );
    revokeTaskExecutionLeaseMock.mockReset();
    revokeTaskExecutionLeaseMock.mockResolvedValue(undefined);
    completeProgressRunMock.mockReset();
    completeProgressRunMock.mockResolvedValue({ status: "succeeded" });
    getProgressRunMock.mockReset();
    getProgressRunMock.mockResolvedValue({ status: "succeeded" });
    insertNotificationMock.mockReset();
    insertNotificationMock.mockResolvedValue({ id: "notification-1" });
    hasNotificationWithMetadataMock.mockReset();
    hasNotificationWithMetadataMock.mockResolvedValue(false);
    fireInternalDispatchMock.mockReset();
    fireInternalDispatchMock.mockImplementation(async (o: any) => {
      dispatches.push({ taskId: o.taskId, body: o.body, event: o.event });
    });
    vi.clearAllMocks();
  });

  it("claims, runs, and finalizes a queued sub-agent to completed", async () => {
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "the result" });
    });
    await seedTask("t1");

    const res = await processAgentTeamRun({
      taskId: "t1",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    expect(res.ok).toBe(true);
    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    expect(runAgentLoopMock.mock.calls[0]?.[0]).toMatchObject({
      maxOutputTokens: 64_000,
      reasoningEffort: "medium",
    });
    expect(requestContexts.some((ctx) => ctx.userEmail === OWNER)).toBe(true);

    const task = appState.get("agent-task:t1");
    expect(task.status).toBe("completed");
    expect(task.summary).toContain("the result");
    expect((await queue.getAgentTeamRunDispatchState("t1"))?.status).toBe(
      "done",
    );
    expect(threadData.get("thread-1")).toContain("the result");
  }, 20_000);

  it("sends no completion notification for a quiet task", async () => {
    runAgentLoopMock.mockImplementation(
      async (opts: {
        send: (event: { type: "text"; text: string }) => void;
      }) => {
        opts.send({ type: "text", text: "filled" });
      },
    );
    await seedTask("quiet-task");
    appState.set("agent-task:quiet-task", {
      ...appState.get("agent-task:quiet-task"),
      quiet: true,
    });

    await processAgentTeamRun({
      taskId: "quiet-task",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(appState.get("agent-task:quiet-task").status).toBe("completed");
    expect(insertNotificationMock).not.toHaveBeenCalled();
  });

  it("fails a public task error atomically and fences the active worker", async () => {
    await seedTask("public-error");

    let releaseLoop!: () => void;
    let resolveLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      resolveLoopStarted = resolve;
    });
    const loopGate = new Promise<void>((resolve) => {
      releaseLoop = resolve;
    });
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      resolveLoopStarted();
      await loopGate;
      opts.send({ type: "text", text: "late worker write" });
    });

    const processing = processAgentTeamRun({
      taskId: "public-error",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    try {
      await loopStarted;
      await runWithRequestContext({ userEmail: OWNER }, () =>
        markTaskErrored("public-error", "Parent reported a failure."),
      );

      expect(appState.get("agent-task:public-error")).toMatchObject({
        status: "errored",
        summary: "Parent reported a failure.",
        error: "Parent reported a failure.",
        terminalProgressStatus: "failed",
      });
      expect(
        (await queue.getAgentTeamRunDispatchState("public-error"))?.status,
      ).toBe("failed");
      expect(revokeTaskExecutionLeaseMock).toHaveBeenCalledWith(
        queueDb,
        "thread-1",
        "run-task-public-error",
      );
      expect(abortRunMock).toHaveBeenCalledWith(
        expect.stringContaining("run-task-public-error"),
        "superseded",
      );
      await expect(queue.claimAgentTeamRun("public-error")).resolves.toBeNull();

      releaseLoop();
      await processing;
      expect(appState.get("agent-task:public-error")).toMatchObject({
        status: "errored",
        summary: "Parent reported a failure.",
      });
    } finally {
      releaseLoop();
    }
  }, 20_000);

  it("keeps markTaskErrored inside the requesting owner's scope", async () => {
    await seedTask("public-error-owner");

    await runWithRequestContext({ userEmail: "other@example.com" }, () =>
      markTaskErrored("public-error-owner", "outside owner scope"),
    );

    expect(appState.get("agent-task:public-error-owner")).toMatchObject({
      status: "running",
    });
    expect(
      (await queue.getAgentTeamRunDispatchState("public-error-owner"))?.status,
    ).toBe("queued");
    expect(revokeTaskExecutionLeaseMock).not.toHaveBeenCalled();
  });

  it("surfaces repeated compare-and-set conflicts from markTaskErrored", async () => {
    await seedTask("public-error-races");
    failTaskErrorCasCount = 3;

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        markTaskErrored("public-error-races", "Parent reported a failure."),
      ),
    ).rejects.toThrow("changed repeatedly during concurrent updates");

    expect(appState.get("agent-task:public-error-races")).toMatchObject({
      status: "running",
    });
    expect(
      (await queue.getAgentTeamRunDispatchState("public-error-races"))?.status,
    ).toBe("queued");
  });

  it("requeues a team attempt when its execution lease claim is busy", async () => {
    failNextExecutionLeaseClaim = true;
    await seedTask("lease-claim-busy");

    await expect(
      processAgentTeamRun({
        taskId: "lease-claim-busy",
        mode: "start",
        resolveConfig: async () => resolveConfig(),
      }),
    ).resolves.toEqual({ ok: true });

    await expect(
      queue.getAgentTeamRunDispatchState("lease-claim-busy"),
    ).resolves.toMatchObject({ status: "queued", attempts: 1 });
    expect(appState.get("agent-task:lease-claim-busy")).toMatchObject({
      status: "running",
    });
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("flushes tool_start persistence before dispatching a write", async () => {
    let releaseToolStartWrite!: () => void;
    heldToolStartEventWrite = new Promise<void>((resolve) => {
      releaseToolStartWrite = resolve;
    });
    let toolStartSent = false;
    let actionDispatched = false;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      const persistence = opts.send({
        type: "tool_start",
        id: "send-email-1",
        tool: "send-email",
        input: {},
      });
      expect(persistence).toBeInstanceOf(Promise);
      toolStartSent = true;
      await opts.beforeWrite();
      expect(persistedToolStartEventWrites).toBe(1);
      actionDispatched = true;
    });
    await seedTask("tool-start-event-order");

    const processing = processAgentTeamRun({
      taskId: "tool-start-event-order",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    try {
      await vi.waitFor(() => expect(toolStartSent).toBe(true));
      expect(actionDispatched).toBe(false);
    } finally {
      releaseToolStartWrite();
    }
    await processing;

    expect(actionDispatched).toBe(true);
  });

  it("keeps a committed Stop after a continuation is requeued", async () => {
    const taskId = "continuation-stop-race";
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "partial result" });
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    await seedTask(taskId);
    afterContinuationRequeueCommit = async (requeuedTaskId) => {
      expect(requeuedTaskId).toBe(taskId);
      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          stopAgentTeamBackgroundRun(`run-task-${taskId}`),
        ),
      ).resolves.toEqual({ ok: true });
    };

    await processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      summary: "Task stopped.",
      terminalProgressStatus: "cancelled",
      currentStep: "",
    });
    expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
      "failed",
    );
    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    expect(completeProgressRunMock).toHaveBeenLastCalledWith(
      `run-task-${taskId}`,
      OWNER,
      "cancelled",
      expect.objectContaining({ step: "Task stopped." }),
    );
  });

  it("does not classify a successful answer beginning with Task stopped as cancelled", async () => {
    const taskId = "successful-task-stopped-prefix";
    const response = "Task stopped: here is the requested completed result.";
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: response });
    });
    await seedTask(taskId);
    const task = appState.get(`agent-task:${taskId}`);
    task.parentThreadId = "parent-thread";
    appState.set(`agent-task:${taskId}`, task);

    await processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "completed",
      summary: response,
      terminalProgressStatus: "succeeded",
    });
    expect(
      appState.get(`parent-completion:parent-thread:inj-${taskId}`),
    ).toMatchObject({ taskId, status: "completed", summaryExcerpt: response });
    expect(insertNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({ body: response.slice(0, 300) }),
    );
  });

  it("keeps completed actions terminal when the task projection fails", async () => {
    let completedActionCount = 0;
    const completedResponse = `authoritative completed response ${"full result ".repeat(100)}`;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      completedActionCount += 1;
      opts.send({ type: "text", text: completedResponse });
    });
    await seedTask("terminal-projection-failure");
    const seededTask = appState.get("agent-task:terminal-projection-failure");
    seededTask.summary = "stale summary from a prior attempt";
    seededTask.preview = "stale preview";
    seededTask.parentThreadId = "parent-thread";
    appState.set("agent-task:terminal-projection-failure", seededTask);
    failTaskProjectionFor = {
      taskId: "terminal-projection-failure",
      status: "completed",
    };

    await processAgentTeamRun({
      taskId: "terminal-projection-failure",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    const dispatch = await queue.getAgentTeamRunDispatchState(
      "terminal-projection-failure",
    );
    expect(dispatch?.status).toBe("done");
    expect(dispatch?.payload.transcriptRunIds).toEqual(
      expect.arrayContaining([
        "run-task-terminal-projection-failure",
        "run-task-terminal-projection-failure-c0",
        "run-task-terminal-projection-failure-a1-c0",
      ]),
    );
    expect(appState.get("agent-task:terminal-projection-failure").status).toBe(
      "running",
    );

    const row = queueRows.find(
      (candidate) => candidate.task_id === "terminal-projection-failure",
    );
    if (!row) throw new Error("missing terminal queue row");
    row.updated_at = Date.now() - queue.RUN_PROCESSING_STUCK_AFTER_MS - 1;
    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 0,
      failed: 0,
    });

    const repaired = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("terminal-projection-failure"),
    );
    expect(repaired?.status).toBe("completed");
    expect(repaired?.summary).toBe(completedResponse);
    expect(completedActionCount).toBe(1);
    const injection = [...appState.entries()].find(([key]) =>
      key.startsWith("parent-completion:parent-thread:"),
    )?.[1];
    expect(injection).toMatchObject({ summaryExcerpt: completedResponse });
    expect(insertNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({ body: completedResponse.slice(0, 300) }),
    );
  });

  it("does not stop a task whose queue attempt completed concurrently", async () => {
    await seedTask("stop-after-completion");
    const row = queueRows.find(
      (candidate) => candidate.task_id === "stop-after-completion",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.attempts = 1;
    completeAfterNextDispatchStateRead = true;

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-stop-after-completion"),
      ),
    ).resolves.toEqual({ ok: false, error: "Task is not running" });

    expect(appState.get("agent-task:stop-after-completion")).toMatchObject({
      status: "running",
      summary: "",
    });
    expect(
      (await queue.getAgentTeamRunDispatchState("stop-after-completion"))
        ?.status,
    ).toBe("done");
    expect(abortRunMock).not.toHaveBeenCalled();
    expect(completeProgressRunMock).not.toHaveBeenCalled();
  });

  it("does not stop a legacy task whose projection completed concurrently", async () => {
    const taskId = "legacy-stop-after-completion";
    appState.set(`agent-task:${taskId}`, {
      taskId,
      threadId: "thread-1",
      runId: `run-task-${taskId}`,
      parentThreadId: "parent-thread",
      ownerEmail: OWNER,
      description: "legacy task",
      status: "running",
      preview: "",
      summary: "",
      currentStep: "Working",
      createdAt: Date.now(),
    });
    beforeNextAppStateCas = () => {
      const currentTask = appState.get(`agent-task:${taskId}`);
      appState.set(`agent-task:${taskId}`, {
        ...currentTask,
        status: "completed",
        summary: "The worker completed.",
        currentStep: "",
        terminalProgressStatus: "succeeded",
      });
    };

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      ),
    ).resolves.toEqual({ ok: false, error: "Task is not running" });

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "completed",
      summary: "The worker completed.",
    });
    expect(abortRunMock).not.toHaveBeenCalled();
    expect(completeProgressRunMock).not.toHaveBeenCalled();
  });

  it("keeps a legacy Stop retryable when run abort persistence fails", async () => {
    const taskId = "legacy-stop-abort-persistence-failure";
    appState.set(`agent-task:${taskId}`, {
      taskId,
      threadId: "thread-1",
      runId: `run-task-${taskId}`,
      parentThreadId: "parent-thread",
      ownerEmail: OWNER,
      description: "legacy task",
      status: "running",
      preview: "",
      summary: "",
      currentStep: "Working",
      createdAt: Date.now(),
    });
    abortRunDurablyMock.mockRejectedValueOnce(
      new Error("run abort persistence failed"),
    );

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      ),
    ).rejects.toThrow("run abort persistence failed");

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "running",
      stopRequestedAt: expect.any(Number),
    });

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      ),
    ).resolves.toEqual({ ok: true });
    expect(abortRunDurablyMock).toHaveBeenCalledTimes(2);
    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
    expect(appState.get(`agent-task:${taskId}`)).not.toHaveProperty(
      "stopRequestedAt",
    );
  });

  it("does not let a legacy completion overwrite a concurrent stop", async () => {
    const taskId = "legacy-completion-after-stop";
    appState.set(`agent-task:${taskId}`, {
      taskId,
      threadId: "thread-1",
      runId: `run-task-${taskId}`,
      parentThreadId: "parent-thread",
      ownerEmail: OWNER,
      description: "legacy task",
      status: "running",
      preview: "",
      summary: "",
      currentStep: "Working",
      createdAt: Date.now(),
    });
    getActiveRunForThreadAsyncMock.mockResolvedValue({ status: "completed" });
    beforeNextAppStateCas = () => {
      const currentTask = appState.get(`agent-task:${taskId}`);
      appState.set(`agent-task:${taskId}`, {
        ...currentTask,
        status: "errored",
        summary: "Task stopped.",
        error: "Task stopped.",
        currentStep: "",
        terminalProgressStatus: "cancelled",
      });
    };

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask(taskId),
    );

    expect(task).toMatchObject({
      status: "errored",
      summary: "Task stopped.",
      terminalProgressStatus: "cancelled",
    });
    expect(appState.has(`parent-completion:parent-thread:inj-${taskId}`)).toBe(
      false,
    );
    expect(completeProgressRunMock).not.toHaveBeenCalled();
    expect(insertNotificationMock).not.toHaveBeenCalled();
  });

  it("does not let legacy failure reconciliation overwrite a concurrent stop", async () => {
    const taskId = "legacy-failure-after-stop";
    appState.set(`agent-task:${taskId}`, {
      taskId,
      threadId: "thread-1",
      runId: `run-task-${taskId}`,
      parentThreadId: "parent-thread",
      ownerEmail: OWNER,
      description: "legacy task",
      status: "running",
      preview: "",
      summary: "",
      currentStep: "Working",
      createdAt: Date.now(),
    });
    getActiveRunForThreadAsyncMock.mockResolvedValue({ status: "errored" });
    beforeNextAppStateCas = () => {
      const currentTask = appState.get(`agent-task:${taskId}`);
      appState.set(`agent-task:${taskId}`, {
        ...currentTask,
        status: "errored",
        summary: "Task stopped.",
        error: "Task stopped.",
        currentStep: "",
        terminalProgressStatus: "cancelled",
      });
    };

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask(taskId),
    );

    expect(task).toMatchObject({
      status: "errored",
      summary: "Task stopped.",
      terminalProgressStatus: "cancelled",
    });
    expect(appState.has(`parent-completion:parent-thread:inj-${taskId}`)).toBe(
      false,
    );
    expect(completeProgressRunMock).not.toHaveBeenCalled();
    expect(insertNotificationMock).not.toHaveBeenCalled();
  });

  it("records legacy completion with its parent injection atomically", async () => {
    const taskId = "legacy-completion-with-parent";
    appState.set(`agent-task:${taskId}`, {
      taskId,
      threadId: "thread-1",
      runId: `run-task-${taskId}`,
      parentThreadId: "parent-thread",
      ownerEmail: OWNER,
      description: "legacy task",
      status: "running",
      preview: "",
      summary: "The worker result.",
      currentStep: "Working",
      createdAt: Date.now(),
    });
    getActiveRunForThreadAsyncMock.mockResolvedValue({ status: "completed" });

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask(taskId),
    );

    expect(task).toMatchObject({
      status: "completed",
      summary: "The worker result.",
      parentCompletionEnqueued: true,
    });
    expect(
      appState.get(`parent-completion:parent-thread:inj-${taskId}`),
    ).toMatchObject({
      taskId,
      status: "completed",
      summaryExcerpt: "The worker result.",
    });
  });

  it("does not replay completed actions when terminal transcript persistence fails", async () => {
    let completedActionCount = 0;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      completedActionCount += 1;
      opts.send({
        type: "text",
        text: "Task stopped: the action completed before its transcript save failed.",
      });
    });
    rejectNextThreadDataUpdate = true;
    await seedTask("terminal-transcript-save-failure");
    const seededTask = appState.get(
      "agent-task:terminal-transcript-save-failure",
    );
    seededTask.parentThreadId = "parent-thread";
    appState.set("agent-task:terminal-transcript-save-failure", seededTask);

    await processAgentTeamRun({
      taskId: "terminal-transcript-save-failure",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(completedActionCount).toBe(1);
    expect(
      (
        await queue.getAgentTeamRunDispatchState(
          "terminal-transcript-save-failure",
        )
      )?.status,
    ).toBe("failed");
    expect(
      appState.get("agent-task:terminal-transcript-save-failure"),
    ).toMatchObject({
      status: "errored",
      summary:
        "Task stopped: the action completed before its transcript save failed.",
      error: expect.stringContaining("Automatic retry was stopped"),
      terminalProgressStatus: "failed",
      parentCompletionEnqueued: true,
    });
    expect(
      appState.get(
        "parent-completion:parent-thread:inj-terminal-transcript-save-failure",
      ),
    ).toMatchObject({
      status: "errored",
      summaryExcerpt:
        "Task stopped: the action completed before its transcript save failed.",
    });
    expect(insertNotificationMock).toHaveBeenCalled();
    const failedTerminalRow = queueRows.find(
      (row) => row.task_id === "terminal-transcript-save-failure",
    );
    if (!failedTerminalRow) throw new Error("missing failed terminal row");
    failedTerminalRow.updated_at =
      Date.now() - queue.RUN_PROCESSING_STUCK_AFTER_MS - 1;
    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 0,
      failed: 0,
    });
    expect(completedActionCount).toBe(1);
    expect(dispatches).toHaveLength(0);
  });

  it("does not requeue a continuation when chunk transcript persistence fails", async () => {
    let completedActionCount = 0;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      completedActionCount += 1;
      opts.send({ type: "text", text: "the chunk action completed" });
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    rejectNextThreadDataUpdate = true;
    await seedTask("continuation-transcript-save-failure");

    await processAgentTeamRun({
      taskId: "continuation-transcript-save-failure",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(completedActionCount).toBe(1);
    expect(
      (
        await queue.getAgentTeamRunDispatchState(
          "continuation-transcript-save-failure",
        )
      )?.status,
    ).toBe("failed");
    expect(
      appState.get("agent-task:continuation-transcript-save-failure"),
    ).toMatchObject({
      status: "errored",
      summary: "the chunk action completed",
      error: expect.stringContaining("Automatic retry was stopped"),
    });
    expect(dispatches).toHaveLength(0);
    const failedContinuationRow = queueRows.find(
      (row) => row.task_id === "continuation-transcript-save-failure",
    );
    if (!failedContinuationRow) {
      throw new Error("missing failed continuation row");
    }
    failedContinuationRow.updated_at =
      Date.now() - queue.RUN_PROCESSING_STUCK_AFTER_MS - 1;
    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 0,
      failed: 0,
    });
    expect(completedActionCount).toBe(1);
  });

  it("keeps the continuation and no-progress budget durable if projection fails", async () => {
    let completedActionCount = 0;
    let chunkCount = 0;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      chunkCount += 1;
      if (chunkCount === 1) {
        completedActionCount += 1;
      }
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    await seedTask("continuation-projection-failure");
    failTaskProjectionFor = {
      taskId: "continuation-projection-failure",
      step: "Continuing sub-agent",
    };

    await processAgentTeamRun({
      taskId: "continuation-projection-failure",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    let dispatch = await queue.getAgentTeamRunDispatchState(
      "continuation-projection-failure",
    );
    expect(dispatch).toMatchObject({
      status: "queued",
      continuationCount: 1,
      payload: { noProgressCount: 1 },
    });
    expect(completedActionCount).toBe(1);

    const row = queueRows.find(
      (candidate) => candidate.task_id === "continuation-projection-failure",
    );
    if (!row) throw new Error("missing continuation queue row");
    row.updated_at = Date.now() - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;
    await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("continuation-projection-failure"),
    );
    expect(dispatches.at(-1)).toMatchObject({
      body: { mode: "continue", noProgressCount: 1 },
    });

    await processAgentTeamRun({
      taskId: "continuation-projection-failure",
      mode: "continue",
      resolveConfig: async () => resolveConfig(),
    });
    dispatch = await queue.getAgentTeamRunDispatchState(
      "continuation-projection-failure",
    );
    expect(dispatch).toMatchObject({
      status: "queued",
      continuationCount: 2,
      payload: { noProgressCount: 2 },
    });
    expect(dispatches.at(-1)).toMatchObject({
      body: { mode: "continue", noProgressCount: 2 },
    });
    expect(completedActionCount).toBe(1);
  });

  it("persists the terminal event after the queue row is finalized", async () => {
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "terminal event result" });
    });
    await seedTask("terminal-event");

    await processAgentTeamRun({
      taskId: "terminal-event",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    await vi.waitFor(() =>
      expect(persistedTerminalRunEventIds).toContain(
        "run-task-terminal-event-a1-c0",
      ),
    );
    expect(appState.get("agent-task:terminal-event").status).toBe("completed");
    expect(
      (await queue.getAgentTeamRunDispatchState("terminal-event"))?.status,
    ).toBe("done");
  });

  it("records child-run telemetry with the durable parent correlation", async () => {
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "the traced result" });
    });
    await seedTask("telemetry", "run-parent-123");

    await processAgentTeamRun({
      taskId: "telemetry",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(instrumentAgentLoopMock).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "run-task-telemetry-a1-c0",
        threadId: "thread-1",
        userId: OWNER,
        delegation: {
          protocol: "agent-team",
          callerApp: "agent-teams",
          taskId: "telemetry",
          parentRunId: "run-parent-123",
        },
      }),
    );
  });

  it("fences a reclaimed worker's transcript and gives each retry a new run id", async () => {
    let announceFirstRun!: () => void;
    let releaseFirstRun!: () => void;
    const firstRunStarted = new Promise<void>((resolve) => {
      announceFirstRun = resolve;
    });
    const firstRunGate = new Promise<void>((resolve) => {
      releaseFirstRun = resolve;
    });
    runAgentLoopMock
      .mockImplementationOnce(async (opts: any) => {
        announceFirstRun();
        await firstRunGate;
        opts.send({ type: "text", text: "stale attempt" });
      })
      .mockImplementationOnce(async (opts: any) => {
        opts.send({ type: "text", text: "current attempt" });
      });
    await seedTask("reclaimed");

    const staleAttempt = processAgentTeamRun({
      taskId: "reclaimed",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    await firstRunStarted;

    const row = queueRows.find(
      (candidate) => candidate.task_id === "reclaimed",
    );
    if (!row) throw new Error("missing claimed task row");
    row.updated_at = Date.now() - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;
    await processAgentTeamRun({
      taskId: "reclaimed",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    releaseFirstRun();
    await staleAttempt;

    const task = appState.get("agent-task:reclaimed");
    expect(task.status).toBe("completed");
    expect(task.summary).toContain("current attempt");
    expect(task.summary).not.toContain("stale attempt");
    expect(threadData.get("thread-1")).toContain("current attempt");
    expect(threadData.get("thread-1")).not.toContain("stale attempt");
    expect(
      instrumentAgentLoopMock.mock.calls.map(([options]) => options.runId),
    ).toEqual(["run-task-reclaimed-a1-c0", "run-task-reclaimed-a2-c0"]);
    expect(persistedRunEventIds).toContain("run-task-reclaimed-a2-c0");
    expect(persistedRunEventIds).not.toContain("run-task-reclaimed-a1-c0");
  });

  it("replays a committed side effect when a reclaimed task restarts from its description", async () => {
    let announceCommittedEffect!: () => void;
    let releaseCrashedWorker!: () => void;
    const committedEffect = new Promise<void>((resolve) => {
      announceCommittedEffect = resolve;
    });
    const crashedWorkerGate = new Promise<void>((resolve) => {
      releaseCrashedWorker = resolve;
    });
    let sideEffectCommits = 0;
    const durableReceipt = { result: "message sent" };

    runAgentLoopMock
      .mockImplementationOnce(async () => {
        sideEffectCommits += 1;
        announceCommittedEffect();
        // Model a worker crash after the provider committed but before tool_done.
        await crashedWorkerGate;
      })
      .mockImplementationOnce(async (opts: any) => {
        expect(opts).toMatchObject({
          threadId: "thread-1",
          turnId: "run-task-reclaimed-after-commit",
          recoverCompletedExecutionSteps: true,
        });
        expect(opts.messages).toEqual([
          {
            role: "user",
            content: [{ type: "text", text: "do the thing" }],
          },
        ]);

        // The durable journal gives the successor the committed receipt; it
        // projects that result instead of invoking the provider again.
        await opts.send({
          type: "tool_start",
          id: "send-message-1",
          tool: "send-message",
          input: { text: "hello" },
        });
        await opts.send({
          type: "tool_done",
          id: "send-message-1",
          tool: "send-message",
          input: { text: "hello" },
          result: `Recovered: ${durableReceipt.result}`,
          completedSideEffect: true,
          replayed: true,
        });
        await opts.send({ type: "text", text: "Message sent." });
      });

    await seedTask("reclaimed-after-commit");
    const crashedAttempt = processAgentTeamRun({
      taskId: "reclaimed-after-commit",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    await committedEffect;

    const row = queueRows.find(
      (candidate) => candidate.task_id === "reclaimed-after-commit",
    );
    if (!row) throw new Error("missing claimed task row");
    row.updated_at = Date.now() - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;

    await processAgentTeamRun({
      taskId: "reclaimed-after-commit",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    expect(sideEffectCommits).toBe(1);
    expect(runAgentLoopMock.mock.calls).toHaveLength(2);
    expect(
      instrumentAgentLoopMock.mock.calls.map(([options]) => options.runId),
    ).toEqual([
      "run-task-reclaimed-after-commit-a1-c0",
      "run-task-reclaimed-after-commit-a2-c0",
    ]);
    expect(appState.get("agent-task:reclaimed-after-commit")).toMatchObject({
      status: "completed",
      summary: "Message sent.",
    });

    releaseCrashedWorker();
    await crashedAttempt;
  });

  it("reapplies the persisted action surface in the durable processor", async () => {
    actionsToEngineToolsMock.mockImplementation((actions: any) =>
      Object.keys(actions).map((name) => ({ name })),
    );
    runAgentLoopMock.mockImplementation(async () => {});
    await seedTask("surface", undefined, ["allowed"]);

    await processAgentTeamRun({
      taskId: "surface",
      mode: "start",
      resolveConfig: async () => ({
        ...resolveConfig(),
        actions: {
          allowed: {
            tool: { description: "Allowed", parameters: {} },
            run: async () => "allowed",
          },
          denied: {
            tool: { description: "Denied", parameters: {} },
            run: async () => "denied",
          },
        },
      }),
    });

    expect(actionsToEngineToolsMock).toHaveBeenCalledWith(
      expect.objectContaining({ allowed: expect.any(Object) }),
    );
    expect(actionsToEngineToolsMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ denied: expect.any(Object) }),
    );
  });

  it("runs a spawned task with the prompt and actions it was spawned with", async () => {
    actionsToEngineToolsMock.mockImplementation((actions) =>
      Object.keys(actions).map((name) => ({ name })),
    );
    runAgentLoopMock.mockImplementation(async () => {});
    const entry = (description: string) => ({
      tool: { description, parameters: {} },
      run: async () => description,
    });
    const { spawnTask } = await import("./agent-teams.js");

    const task = await runWithRequestContext(
      {
        userEmail: OWNER,
        run: { allowedActionNames: ["allowed", "parent-only"] },
      },
      () =>
        spawnTask({
          description: "do the thing",
          instructions: "task-specific",
          ownerEmail: OWNER,
          systemPrompt: "SPAWN-TIME PROMPT",
          actions: { allowed: entry("allowed"), outside: entry("outside") },
          parentSend: () => {},
        }),
    );
    await processAgentTeamRun({
      taskId: task.taskId,
      mode: "start",
      resolveConfig: async () => ({
        ...resolveConfig(),
        baseSystemPrompt: "DEPLOYMENT DEFAULT PROMPT",
        resourcePrompt: "<resource>OWNER RESOURCES</resource>",
        actions: {
          allowed: entry("allowed"),
          outside: entry("outside"),
          "parent-only": entry("parent-only"),
        },
      }),
    });

    const loopOpts = runAgentLoopMock.mock.calls[0]?.[0];
    expect(loopOpts.systemPrompt).toContain("SPAWN-TIME PROMPT");
    expect(loopOpts.systemPrompt).toContain("OWNER RESOURCES");
    expect(loopOpts.systemPrompt).toContain("task-specific");
    expect(loopOpts.systemPrompt).not.toContain("DEPLOYMENT DEFAULT PROMPT");
    expect(loopOpts.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "allowed",
    ]);
  });

  it("runs a spawned task on the deployment prompt plus the owner's resources by default", async () => {
    runAgentLoopMock.mockImplementation(async () => {});
    const { spawnTask } = await import("./agent-teams.js");

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      spawnTask({
        description: "do the thing",
        ownerEmail: OWNER,
        allowedActionNames: [],
        parentSend: () => {},
      }),
    );
    await processAgentTeamRun({
      taskId: task.taskId,
      mode: "start",
      resolveConfig: async () => ({
        ...resolveConfig(),
        baseSystemPrompt: "DEPLOYMENT DEFAULT PROMPT",
        resourcePrompt: "<resource>OWNER RESOURCES</resource>",
      }),
    });

    const { systemPrompt } = runAgentLoopMock.mock.calls[0]?.[0];
    expect(systemPrompt).toContain("DEPLOYMENT DEFAULT PROMPT");
    expect(systemPrompt).toContain("OWNER RESOURCES");
  });

  it("restores the persisted surface inside the durable agent loop context", async () => {
    let observedAllowedActionNames: readonly string[] | undefined;
    runAgentLoopMock.mockImplementation(async () => {
      observedAllowedActionNames =
        requestContextStorage.getStore()?.run?.allowedActionNames;
    });
    await seedTask("surface-context", undefined, ["allowed"]);

    await processAgentTeamRun({
      taskId: "surface-context",
      mode: "start",
      resolveConfig: async () => ({
        ...resolveConfig(),
        actions: {
          allowed: {
            tool: { description: "Allowed", parameters: {} },
            run: async () => "allowed",
          },
        },
      }),
    });

    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    expect(observedAllowedActionNames).toEqual(["allowed"]);
  });

  it("treats a malformed persisted sub-agent surface as an empty allowlist", async () => {
    actionsToEngineToolsMock.mockImplementation((actions: any) =>
      Object.keys(actions).map((name) => ({ name })),
    );
    runAgentLoopMock.mockImplementation(async () => {});
    await seedTask("malformed-surface");
    const queued = queueRows.find((row) => row.task_id === "malformed-surface");
    if (!queued) throw new Error("missing malformed-surface queue row");
    queued.payload = JSON.stringify({
      description: "do the thing",
      turnId: "run-task-malformed-surface",
      allowedActionNames: null,
    });
    let resolvedAllowedActionNames: unknown;

    await processAgentTeamRun({
      taskId: "malformed-surface",
      mode: "start",
      resolveConfig: async ({ payload }) => {
        resolvedAllowedActionNames = payload.allowedActionNames;
        return {
          ...resolveConfig(),
          actions: {
            denied: {
              tool: { description: "Denied", parameters: {} },
              run: async () => "denied",
            },
          },
        };
      },
    });

    expect(resolvedAllowedActionNames).toEqual([]);
    expect(actionsToEngineToolsMock).toHaveBeenCalledWith({});
  }, 20_000);

  it("requeues a transient credential lookup before starting any work", async () => {
    const taskId = "owner-lookup-retry";
    await seedTask(taskId);
    const unavailable = Object.assign(new Error("temporarily unavailable"), {
      errorCode: "credential_store_unavailable",
      retryable: true,
    });
    await expect(
      processAgentTeamRun({
        taskId,
        resolveConfig: async () => {
          throw unavailable;
        },
      }),
    ).rejects.toBe(unavailable);
    expect(await queue.getAgentTeamRunDispatchState(taskId)).toMatchObject({
      status: "queued",
      attempts: 1,
      continuationCount: 0,
    });
    expect(appState.get(`agent-task:${taskId}`).status).toBe("running");
    expect(runAgentLoopMock).not.toHaveBeenCalled();

    await processAgentTeamRun({
      taskId,
      resolveConfig: async () => resolveConfig(),
    });
    expect(runAgentLoopMock).toHaveBeenCalledOnce();
  });

  it("stops requeueing when the credential store stays unavailable", async () => {
    const taskId = "owner-lookup-exhausted";
    await seedTask(taskId);
    const unavailable = Object.assign(new Error("temporarily unavailable"), {
      errorCode: "credential_store_unavailable",
      retryable: true,
    });
    const attempt = () =>
      processAgentTeamRun({
        taskId,
        resolveConfig: async () => {
          throw unavailable;
        },
      });
    await expect(attempt()).rejects.toBe(unavailable);
    await expect(attempt()).rejects.toBe(unavailable);
    await expect(attempt()).resolves.toEqual({
      ok: false,
      skipped: "config-failed",
    });
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("fails closed if a persisted sub-agent action no longer exists", async () => {
    await seedTask("missing-surface", undefined, ["removed"]);

    const result = await processAgentTeamRun({
      taskId: "missing-surface",
      mode: "start",
      resolveConfig: async () => ({
        ...resolveConfig(),
        actions: {},
      }),
    });

    expect(result).toEqual({ ok: false, skipped: "config-failed" });
    expect(appState.get("agent-task:missing-surface").status).toBe("errored");
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("defers framework-added tools behind tool-search on the first sub-agent request when an initial tool list is supplied", async () => {
    actionsToEngineToolsMock.mockImplementation(
      (actionsMap: Record<string, { tool: { description: string } }>) =>
        Object.keys(actionsMap).map((name) => ({
          name,
          description: actionsMap[name].tool.description,
          inputSchema: { type: "object", properties: {} },
        })),
    );
    const noopTool = (description: string) => ({
      tool: { description, parameters: { type: "object", properties: {} } },
      run: async () => "ok",
    });
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "the result" });
    });
    await seedTask("t-tool-filter");

    const res = await processAgentTeamRun({
      taskId: "t-tool-filter",
      mode: "start",
      resolveConfig: async () => ({
        baseSystemPrompt: "base",
        actions: {
          "template-team-action": noopTool("A team-relevant app action"),
          "list-integration-memory": noopTool("Framework addition"),
        },
        initialToolNames: ["template-team-action"],
        engine: { name: "test", defaultModel: "m" } as any,
        model: "m",
      }),
    });

    expect(res.ok).toBe(true);
    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    const call = runAgentLoopMock.mock.calls[0]?.[0];
    const firstRequestToolNames = call.tools
      .map((tool: { name: string }) => tool.name)
      .sort();
    const availableToolNames = call.availableTools
      .map((tool: { name: string }) => tool.name)
      .sort();

    expect(firstRequestToolNames).toEqual([
      "template-team-action",
      "tool-search",
    ]);
    expect(firstRequestToolNames).not.toContain("list-integration-memory");
    expect(availableToolNames).toEqual([
      "list-integration-memory",
      "template-team-action",
      "tool-search",
    ]);
  }, 20_000);

  it("is idempotent: a duplicate dispatch does not re-run the agent", async () => {
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "once" });
    });
    await seedTask("t2");

    await processAgentTeamRun({
      taskId: "t2",
      resolveConfig: async () => resolveConfig(),
    });
    const second = await processAgentTeamRun({
      taskId: "t2",
      resolveConfig: async () => resolveConfig(),
    });

    expect(second.skipped).toBeTruthy();
    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
  });

  it("self-fires a continuation at a soft-timeout boundary, then finalizes", async () => {
    runAgentLoopMock
      .mockImplementationOnce(async (opts: any) => {
        opts.send({ type: "text", text: "partial " });
        opts.send({ type: "auto_continue", reason: "run_timeout" });
      })
      .mockImplementationOnce(async (opts: any) => {
        opts.send({ type: "text", text: "and the rest" });
      });
    await seedTask("t3");

    await processAgentTeamRun({
      taskId: "t3",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    expect(appState.get("agent-task:t3").status).toBe("running");
    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]).toMatchObject({
      taskId: "t3",
      body: { mode: "continue" },
    });
    expect(
      (await queue.getAgentTeamRunDispatchState("t3"))?.continuationCount,
    ).toBe(1);

    await processAgentTeamRun({
      taskId: "t3",
      mode: "continue",
      resolveConfig: async () => resolveConfig(),
    });
    expect(runAgentLoopMock).toHaveBeenCalledTimes(2);
    const task = appState.get("agent-task:t3");
    expect(task.status).toBe("completed");
    expect((await queue.getAgentTeamRunDispatchState("t3"))?.status).toBe(
      "done",
    );
  });

  it("persists a chunk terminal event before a fast continuation claim", async () => {
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "partial result" });
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    await seedTask("continuation-terminal-order");
    fireInternalDispatchMock.mockImplementation(async (options: any) => {
      dispatches.push({
        taskId: options.taskId,
        body: options.body,
        event: options.event,
      });
      await queue.claimAgentTeamRun(options.taskId);
    });

    await processAgentTeamRun({
      taskId: "continuation-terminal-order",
      resolveConfig: async () => resolveConfig(),
    });

    expect(persistedTerminalRunEventIds).toContain(
      "run-task-continuation-terminal-order-a1-c0",
    );
    expect(
      await queue.getAgentTeamRunDispatchState("continuation-terminal-order"),
    ).toMatchObject({ status: "running", attempts: 2 });
  });

  it("re-fires stale queued work with the caller event", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    await seedTask("t4");
    const row = queueRows.find((x) => x.task_id === "t4");
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.updated_at = now - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;
    const event = {
      node: {
        req: {
          headers: {
            host: "app.example.test",
            "x-forwarded-proto": "https",
          },
        },
      },
    };

    await runWithRequestContext({ userEmail: OWNER }, () =>
      reconcileAgentTeamRunsForOwner(OWNER, event),
    );

    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]).toMatchObject({
      taskId: "t4",
      body: { mode: "start" },
    });
    expect(dispatches[0].event).toBe(event);
    nowSpy.mockRestore();
  });

  it("keeps stale queued work retryable when self-dispatch rejects", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    await seedTask("t5-dispatch-fail");
    const row = queueRows.find((x) => x.task_id === "t5-dispatch-fail");
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.updated_at = now - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;
    fireInternalDispatchMock.mockRejectedValueOnce(
      new Error(
        "Self-dispatch to /_agent-native/agent-teams/_process-run returned HTTP 503 Service Unavailable",
      ),
    );

    await runWithRequestContext({ userEmail: OWNER }, () =>
      reconcileAgentTeamRunsForOwner(OWNER),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      reconcileAgentTeamRunsForOwner(OWNER),
    );

    const task = appState.get("agent-task:t5-dispatch-fail");
    expect(task.status).toBe("running");
    expect(fireInternalDispatchMock).toHaveBeenCalledTimes(1);
    expect(
      (await queue.getAgentTeamRunDispatchState("t5-dispatch-fail"))?.status,
    ).toBe("running");
    nowSpy.mockRestore();
  });

  it("does not fail a task when its queue state cannot be read", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    await seedTask("t5-queue-read-fail");
    const row = queueRows.find((x) => x.task_id === "t5-queue-read-fail");
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.updated_at = now - 30_000;
    appState.get("agent-task:t5-queue-read-fail").startedAt = now - 120_000;
    failNextDispatchStateRead = true;

    await runWithRequestContext({ userEmail: OWNER }, () =>
      reconcileAgentTeamRunsForOwner(OWNER),
    );

    expect(appState.get("agent-task:t5-queue-read-fail").status).toBe(
      "running",
    );
    expect(
      (await queue.getAgentTeamRunDispatchState("t5-queue-read-fail"))?.status,
    ).toBe("running");
    nowSpy.mockRestore();
  });

  it("keeps direct task readers available when queue state cannot be read", async () => {
    await seedTask("t5-reader-get");
    failNextDispatchStateRead = true;
    const getWarning = vi.spyOn(console, "warn").mockImplementation(() => {});

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("t5-reader-get", { ownerEmail: OWNER }),
    );
    expect(task?.status).toBe("running");

    await seedTask("t5-reader-list");
    failNextDispatchStateRead = true;
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        listTasks({ ownerEmail: OWNER }),
      ),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          taskId: "t5-reader-list",
          status: "running",
        }),
        expect.objectContaining({ taskId: "t5-reader-get", status: "running" }),
      ]),
    );
    getWarning.mockRestore();
  });

  it("does not fail a task from a stale queue snapshot after a worker reclaims it", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    await seedTask("t5-reconcile-reclaim-race");
    const row = queueRows.find(
      (candidate) => candidate.task_id === "t5-reconcile-reclaim-race",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.updated_at = now - queue.RUN_PROCESSING_STUCK_AFTER_MS - 1;
    reclaimAfterNextDispatchStateRead = true;

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("t5-reconcile-reclaim-race", { ownerEmail: OWNER }),
    );
    const dispatch = await queue.getAgentTeamRunDispatchState(
      "t5-reconcile-reclaim-race",
    );

    expect(task?.status).toBe("running");
    expect(dispatch).toMatchObject({ status: "running", attempts: 1 });
    nowSpy.mockRestore();
  });

  it("reconciles stale queued work across owners from the durable sweep", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    await seedTask("t5-durable-sweep");
    const row = queueRows.find((x) => x.task_id === "t5-durable-sweep");
    if (!row) throw new Error("missing queued task row");
    row.updated_at = now - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;

    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 1,
      failed: 0,
    });
    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]).toMatchObject({
      taskId: "t5-durable-sweep",
      body: { mode: "start" },
    });
    expect(appState.get("agent-task:t5-durable-sweep").status).toBe("running");
    nowSpy.mockRestore();
  });

  it("does not fail a missing task after its queue row is reclaimed", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    const taskId = "missing-task-reclaimed-during-sweep";
    await queue.enqueueAgentTeamRun({
      taskId,
      threadId: "thread-missing-task",
      runId: `run-task-${taskId}`,
      ownerEmail: OWNER,
      orgId: null,
      payload: { description: "missing task", turnId: `run-task-${taskId}` },
    });
    const row = queueRows.find((candidate) => candidate.task_id === taskId);
    if (!row) throw new Error("missing stale queue row");
    row.updated_at = now - queue.RUN_DISPATCH_STUCK_AFTER_MS - 1;
    reclaimAfterNextReconciliationClaim = true;

    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 1,
      failed: 0,
    });
    await expect(
      queue.getAgentTeamRunDispatchState(taskId),
    ).resolves.toMatchObject({
      status: "running",
      attempts: 1,
    });
    nowSpy.mockRestore();
  });

  it("caps a stale sweep and gives unattempted runs priority over repeat failures", async () => {
    const now = Date.UTC(2026, 5, 2, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    for (let index = 0; index < 6; index += 1) {
      const taskId = `t5-fairness-${index}`;
      await seedTask(taskId);
      const row = queueRows.find((candidate) => candidate.task_id === taskId);
      if (!row) throw new Error(`missing queued task row ${taskId}`);
      row.updated_at = now - 60_000 - index;
    }
    fireInternalDispatchMock.mockRejectedValue(
      new Error("temporary processor failure"),
    );

    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 0,
      failed: 5,
    });
    expect(fireInternalDispatchMock).toHaveBeenCalledTimes(5);

    fireInternalDispatchMock.mockImplementation(async (options: any) => {
      dispatches.push({
        taskId: options.taskId,
        body: options.body,
        event: options.event,
      });
    });
    await expect(reconcileStaleAgentTeamRuns()).resolves.toEqual({
      examined: 1,
      failed: 0,
    });
    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]?.taskId).toBe("t5-fairness-0");
    nowSpy.mockRestore();
  });

  it("lists transcript events from chunked run ids for the base background run", async () => {
    await seedTask("t5");
    const row = queueRows.find((x) => x.task_id === "t5");
    if (!row) throw new Error("missing queued task row");
    row.status = "done";
    row.continuation_count = 1;
    getRunEventsSinceMock.mockImplementation(async (runId: string) => {
      if (runId === "run-task-t5-c0") {
        return [
          {
            seq: 0,
            eventData: JSON.stringify({ type: "text", text: "first chunk" }),
          },
          {
            seq: 1,
            eventData: JSON.stringify({
              type: "text",
              text: "first chunk second event",
            }),
          },
        ];
      }
      if (runId === "run-task-t5-c1") {
        return [
          {
            seq: 0,
            eventData: JSON.stringify({ type: "text", text: "second chunk" }),
          },
          {
            seq: 1,
            eventData: JSON.stringify({
              type: "text",
              text: "second chunk second event",
            }),
          },
        ];
      }
      return [];
    });

    const events = await runWithRequestContext({ userEmail: OWNER }, () =>
      listAgentTeamBackgroundTranscriptEvents("run-task-t5"),
    );

    expect(events.map((event) => event.id)).toEqual([
      "run-task-t5-c0:0",
      "run-task-t5-c0:1",
      "run-task-t5-c1:0",
      "run-task-t5-c1:1",
    ]);
    expect(events.map((event) => event.runId)).toEqual([
      "run-task-t5",
      "run-task-t5",
      "run-task-t5",
      "run-task-t5",
    ]);
    expect(events.map((event) => event.message)).toEqual([
      "first chunk",
      "first chunk second event",
      "second chunk",
      "second chunk second event",
    ]);
    expect(events.map((event) => event.metadata?.sourceRunId)).toEqual([
      "run-task-t5-c0",
      "run-task-t5-c0",
      "run-task-t5-c1",
      "run-task-t5-c1",
    ]);
    expect(events.map((event) => event.metadata?.seq)).toEqual([0, 1, 2, 3]);
    expect(events.map((event) => event.metadata?.sourceSeq)).toEqual([
      0, 1, 0, 1,
    ]);
  });

  it("preserves legacy transcript chunks when recording the first attempt ID", async () => {
    const taskId = "legacy-transcript-migration";
    await seedTask(taskId);
    getRunEventsSinceMock.mockImplementation(async (runId: string) => {
      const message =
        runId === `run-task-${taskId}`
          ? "legacy base transcript"
          : runId === `run-task-${taskId}-c0`
            ? "legacy chunk transcript"
            : runId === `run-task-${taskId}-a1-c0`
              ? "current attempt transcript"
              : null;
      return message
        ? [
            {
              seq: 0,
              eventData: JSON.stringify({ type: "text", text: message }),
            },
          ]
        : [];
    });
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      opts.send({ type: "text", text: "current attempt transcript" });
    });

    await processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    const task = appState.get(`agent-task:${taskId}`);
    expect(task.transcriptRunIds).toEqual(
      expect.arrayContaining([
        `run-task-${taskId}`,
        `run-task-${taskId}-c0`,
        `run-task-${taskId}-a1-c0`,
      ]),
    );
    const events = await runWithRequestContext({ userEmail: OWNER }, () =>
      listAgentTeamBackgroundTranscriptEvents(`run-task-${taskId}`),
    );
    expect(events.map((event) => event.message)).toEqual([
      "legacy base transcript",
      "legacy chunk transcript",
      "current attempt transcript",
    ]);
  });

  it("includes the claimed attempt when reading a live task transcript", async () => {
    await seedTask("active-transcript");
    const task = appState.get("agent-task:active-transcript");
    task.transcriptRunIds = ["run-task-active-transcript-a2-c1"];
    appState.set("agent-task:active-transcript", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "active-transcript",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.attempts = 3;
    row.continuation_count = 2;
    row.updated_at = Date.now();
    getRunEventsSinceMock.mockImplementation(async (runId: string) =>
      runId === "run-task-active-transcript-a3-c2"
        ? [
            {
              seq: 0,
              eventData: JSON.stringify({
                type: "text",
                text: "current attempt output",
              }),
            },
          ]
        : [],
    );

    const events = await runWithRequestContext({ userEmail: OWNER }, () =>
      listAgentTeamBackgroundTranscriptEvents("run-task-active-transcript"),
    );

    expect(events.map((event) => event.message)).toEqual([
      "current attempt output",
    ]);
    expect(events[0]?.metadata?.sourceRunId).toBe(
      "run-task-active-transcript-a3-c2",
    );
  });

  it("includes the claimed attempt when reading a stopped task transcript", async () => {
    const taskId = "stopped-transcript";
    await seedTask(taskId);
    const task = appState.get(`agent-task:${taskId}`);
    task.transcriptRunIds = [`run-task-${taskId}-a2-c1`];
    appState.set(`agent-task:${taskId}`, task);
    const row = queueRows.find((candidate) => candidate.task_id === taskId);
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.attempts = 3;
    row.continuation_count = 2;
    row.updated_at = Date.now();
    getRunEventsSinceMock.mockImplementation(async (runId: string) => {
      const message =
        runId === `run-task-${taskId}-a2-c1`
          ? "earlier attempt output"
          : runId === `run-task-${taskId}-a3-c2`
            ? "output from the stopped attempt"
            : null;
      return message
        ? [
            {
              seq: 0,
              eventData: JSON.stringify({ type: "text", text: message }),
            },
          ]
        : [];
    });

    await runWithRequestContext({ userEmail: OWNER }, () =>
      stopAgentTeamBackgroundRun(`run-task-${taskId}`),
    );
    expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
      "failed",
    );

    const events = await runWithRequestContext({ userEmail: OWNER }, () =>
      listAgentTeamBackgroundTranscriptEvents(`run-task-${taskId}`),
    );
    expect(events.map((event) => event.message)).toEqual([
      "earlier attempt output",
      "output from the stopped attempt",
    ]);
    expect(events.map((event) => event.metadata?.sourceRunId)).toEqual([
      `run-task-${taskId}-a2-c1`,
      `run-task-${taskId}-a3-c2`,
    ]);
  });

  it("includes the claimed attempt when reading a failed task transcript", async () => {
    const taskId = "failed-transcript";
    await seedTask(taskId);
    const task = appState.get(`agent-task:${taskId}`);
    Object.assign(task, {
      status: "errored",
      terminalProgressStatus: "failed",
      transcriptRunIds: [`run-task-${taskId}-a2-c1`],
    });
    appState.set(`agent-task:${taskId}`, task);
    const row = queueRows.find((candidate) => candidate.task_id === taskId);
    if (!row) throw new Error("missing queued task row");
    row.status = "failed";
    row.attempts = 3;
    row.continuation_count = 2;
    getRunEventsSinceMock.mockImplementation(async (runId: string) =>
      runId === `run-task-${taskId}-a3-c2`
        ? [
            {
              seq: 0,
              eventData: JSON.stringify({
                type: "text",
                text: "output from failed attempt",
              }),
            },
          ]
        : runId === `run-task-${taskId}-a2-c1`
          ? [
              {
                seq: 0,
                eventData: JSON.stringify({
                  type: "text",
                  text: "output from earlier attempt",
                }),
              },
            ]
          : [],
    );

    const events = await runWithRequestContext({ userEmail: OWNER }, () =>
      listAgentTeamBackgroundTranscriptEvents(`run-task-${taskId}`),
    );

    expect(events.map((event) => event.message)).toEqual([
      "output from earlier attempt",
      "output from failed attempt",
    ]);
    expect(events.map((event) => event.metadata?.sourceRunId)).toEqual([
      `run-task-${taskId}-a2-c1`,
      `run-task-${taskId}-a3-c2`,
    ]);
  });

  it("fails a live transcript read when active queue state is unreadable", async () => {
    await seedTask("active-transcript-read-failure");
    const task = appState.get("agent-task:active-transcript-read-failure");
    task.transcriptRunIds = ["run-task-active-transcript-read-failure-a2-c1"];
    appState.set("agent-task:active-transcript-read-failure", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "active-transcript-read-failure",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.attempts = 3;
    row.continuation_count = 2;
    row.updated_at = Date.now();
    failDispatchStateReadAt = 2;

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        listAgentTeamBackgroundTranscriptEvents(
          "run-task-active-transcript-read-failure",
        ),
      ),
    ).rejects.toThrow("dispatch state read unavailable");
  });

  it("repairs a terminal queue row whose task projection missed completion", async () => {
    await seedTask("reconcile-completion");
    const task = appState.get("agent-task:reconcile-completion");
    task.parentThreadId = "parent-thread";
    appState.set("agent-task:reconcile-completion", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "reconcile-completion",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "done";

    const reconciled = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("reconcile-completion"),
    );

    expect(reconciled?.status).toBe("completed");
    expect(reconciled?.terminalEffectsVersion).toBe(1);
    expect(reconciled?.terminalEffectsReconciled).toBe(true);
    expect(reconciled?.parentCompletionEnqueued).toBe(true);
    expect(
      appState.get("parent-completion:parent-thread:inj-reconcile-completion"),
    ).toMatchObject({
      taskId: "reconcile-completion",
      status: "completed",
    });
  });

  it("does not duplicate a legacy task completion notification", async () => {
    await seedTask("legacy-completion-notification");
    const task = appState.get("agent-task:legacy-completion-notification");
    Object.assign(task, {
      status: "completed",
      summary: "finished before notification idempotency was added",
      terminalEffectsReconciled: false,
      parentCompletionEnqueued: true,
    });
    appState.set("agent-task:legacy-completion-notification", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "legacy-completion-notification",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "done";
    hasNotificationWithMetadataMock.mockResolvedValue(true);

    const reconciled = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("legacy-completion-notification"),
    );

    expect(reconciled?.terminalEffectsReconciled).toBe(true);
    expect(hasNotificationWithMetadataMock).toHaveBeenCalledWith(OWNER, {
      kind: "agent-team-complete",
      taskId: "legacy-completion-notification",
    });
    expect(insertNotificationMock).not.toHaveBeenCalled();
  });

  it("skips terminal-effect writes after reconciliation succeeds", async () => {
    await seedTask("terminal-effects-once");
    const task = appState.get("agent-task:terminal-effects-once");
    Object.assign(task, {
      status: "completed",
      summary: "finished",
      terminalEffectsVersion: 1,
      terminalEffectsReconciled: false,
      parentCompletionEnqueued: true,
    });
    appState.set("agent-task:terminal-effects-once", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "terminal-effects-once",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "done";

    const firstRead = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("terminal-effects-once"),
    );
    const transactionCount = queueDb.transaction.mock.calls.length;
    const progressReadCount = getProgressRunMock.mock.calls.length;
    const notificationCount = insertNotificationMock.mock.calls.length;

    expect(firstRead?.terminalEffectsReconciled).toBe(true);
    expect(
      appState.get("agent-task:terminal-effects-once")
        .terminalEffectsReconciled,
    ).toBe(true);

    await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("terminal-effects-once"),
    );

    expect(queueDb.transaction).toHaveBeenCalledTimes(transactionCount);
    expect(getProgressRunMock).toHaveBeenCalledTimes(progressReadCount);
    expect(insertNotificationMock).toHaveBeenCalledTimes(notificationCount);
  });

  it("retries terminal effects after notification persistence fails", async () => {
    await seedTask("terminal-effects-retry");
    const task = appState.get("agent-task:terminal-effects-retry");
    Object.assign(task, {
      status: "completed",
      summary: "finished",
      terminalEffectsVersion: 1,
      terminalEffectsReconciled: false,
      parentCompletionEnqueued: true,
    });
    appState.set("agent-task:terminal-effects-retry", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "terminal-effects-retry",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "done";
    insertNotificationMock.mockRejectedValueOnce(
      new Error("notification store unavailable"),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const firstRead = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("terminal-effects-retry"),
    );
    expect(firstRead?.terminalEffectsReconciled).toBe(false);

    const secondRead = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("terminal-effects-retry"),
    );
    expect(secondRead?.terminalEffectsReconciled).toBe(true);
    expect(insertNotificationMock).toHaveBeenCalledTimes(2);

    warn.mockRestore();
  });

  it("keeps stopped tasks cancelled during reconciliation and retries progress completion", async () => {
    await seedTask("stop-cancel-reconcile");
    const task = appState.get("agent-task:stop-cancel-reconcile");
    task.parentThreadId = "parent-stop-cancel";
    appState.set("agent-task:stop-cancel-reconcile", task);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "stop-cancel-reconcile",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    completeProgressRunMock.mockRejectedValueOnce(
      new Error("progress store unavailable"),
    );
    getProgressRunMock.mockResolvedValue({ status: "running" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-stop-cancel-reconcile"),
      );

      const stopped = appState.get("agent-task:stop-cancel-reconcile");
      expect(stopped).toMatchObject({
        status: "errored",
        summary: "Task stopped.",
        terminalProgressStatus: "cancelled",
        terminalEffectsReconciled: false,
      });
      expect(completeProgressRunMock).toHaveBeenNthCalledWith(
        1,
        "run-task-stop-cancel-reconcile",
        OWNER,
        "cancelled",
        expect.objectContaining({ step: "Task stopped." }),
      );

      const reconciled = await runWithRequestContext({ userEmail: OWNER }, () =>
        getTask("stop-cancel-reconcile"),
      );

      expect(reconciled).toMatchObject({
        status: "errored",
        summary: "Task stopped.",
        terminalProgressStatus: "cancelled",
        terminalEffectsReconciled: true,
        parentCompletionEnqueued: true,
      });
      expect(completeProgressRunMock).toHaveBeenCalledTimes(2);
      expect(completeProgressRunMock.mock.calls[1]).toMatchObject([
        "run-task-stop-cancel-reconcile",
        OWNER,
        "cancelled",
        expect.objectContaining({ step: "Task stopped." }),
      ]);
      expect(
        appState.get(
          "parent-completion:parent-stop-cancel:inj-stop-cancel-reconcile",
        ),
      ).toBeUndefined();
      expect(hasNotificationWithMetadataMock).not.toHaveBeenCalled();
      expect(insertNotificationMock).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("returns the stored task when direct-read reconciliation fails", async () => {
    await seedTask("reconcile-read-failure");
    const storedTask = appState.get("agent-task:reconcile-read-failure");
    storedTask.parentThreadId = "parent-read-failure";
    appState.set("agent-task:reconcile-read-failure", storedTask);
    const row = queueRows.find(
      (candidate) => candidate.task_id === "reconcile-read-failure",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "done";
    failParentCompletionReadFor = "parent-completion:parent-read-failure:";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("reconcile-read-failure", { ownerEmail: OWNER }),
    );

    expect(task).toMatchObject({
      taskId: "reconcile-read-failure",
      status: "running",
      parentThreadId: "parent-read-failure",
    });
    expect(appState.get("agent-task:reconcile-read-failure").status).toBe(
      "running",
    );
    warn.mockRestore();
  });

  it("keeps one failed reconciliation from rejecting the task list", async () => {
    await seedTask("list-reconcile-failure");
    await seedTask("list-reconcile-success");
    const failedTask = appState.get("agent-task:list-reconcile-failure");
    failedTask.parentThreadId = "parent-list-failure";
    appState.set("agent-task:list-reconcile-failure", failedTask);
    for (const taskId of ["list-reconcile-failure", "list-reconcile-success"]) {
      const row = queueRows.find((candidate) => candidate.task_id === taskId);
      if (!row) throw new Error(`missing queued task row ${taskId}`);
      row.status = "done";
    }
    failParentCompletionReadFor = "parent-completion:parent-list-failure:";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const tasks = await runWithRequestContext({ userEmail: OWNER }, () =>
      listTasks({ ownerEmail: OWNER }),
    );
    expect(tasks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          taskId: "list-reconcile-failure",
          status: "running",
        }),
        expect.objectContaining({
          taskId: "list-reconcile-success",
          status: "completed",
        }),
      ]),
    );
    warn.mockRestore();
  });

  it("stops the currently active chunk run for a background task", async () => {
    await seedTask("t6");
    getRunMock.mockImplementation((runId: string) =>
      runId === "run-task-t6-a0-c0"
        ? { runId, events: [], status: "running" }
        : null,
    );

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-t6"),
      ),
    ).resolves.toEqual({
      ok: true,
    });

    expect(abortRunMock).toHaveBeenCalledWith("run-task-t6-a0-c0", "user", {
      allowNotStarted: true,
    });
    expect((await queue.getAgentTeamRunDispatchState("t6"))?.status).toBe(
      "failed",
    );
  });

  it("does not start from a stale task snapshot when Stop lands during config", async () => {
    const taskId = "stop-during-config";
    await seedTask(taskId);

    let markConfigStarted!: () => void;
    let releaseConfig!: () => void;
    let markAbortStarted!: () => void;
    let releaseAbort!: () => void;
    const configStarted = new Promise<void>((resolve) => {
      markConfigStarted = resolve;
    });
    const configGate = new Promise<void>((resolve) => {
      releaseConfig = resolve;
    });
    const abortStarted = new Promise<void>((resolve) => {
      markAbortStarted = resolve;
    });
    const abortGate = new Promise<void>((resolve) => {
      releaseAbort = resolve;
    });

    abortRunDurablyMock.mockImplementationOnce(
      async (runId, reason, options) => {
        expect(options).toEqual({ allowNotStarted: true });
        expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
          status: "running",
          stopRequestedAt: expect.any(Number),
          stopRequestedRunId: runId,
          stopRequestedReason: reason,
        });
        markAbortStarted();
        await abortGate;
        return false;
      },
    );

    const processing = processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => {
        markConfigStarted();
        await configGate;
        return resolveConfig();
      },
    });
    let stopping: Promise<unknown> | undefined;

    try {
      await configStarted;
      stopping = runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      );
      await abortStarted;

      releaseConfig();
      await expect(processing).resolves.toEqual({
        ok: true,
        skipped: "stop-requested",
      });
      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
        status: "running",
        stopRequestedAt: expect.any(Number),
      });

      releaseAbort();
      await expect(stopping).resolves.toEqual({ ok: true });
    } finally {
      releaseConfig();
      releaseAbort();
      await Promise.allSettled([processing, ...(stopping ? [stopping] : [])]);
    }

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
  });

  it("preserves Stop intent when config fails after Stop lands", async () => {
    const taskId = "stop-during-config-failure";
    await seedTask(taskId);

    let markConfigStarted!: () => void;
    let releaseConfig!: () => void;
    let markAbortStarted!: () => void;
    let releaseAbort!: () => void;
    const configStarted = new Promise<void>((resolve) => {
      markConfigStarted = resolve;
    });
    const configGate = new Promise<void>((resolve) => {
      releaseConfig = resolve;
    });
    const abortStarted = new Promise<void>((resolve) => {
      markAbortStarted = resolve;
    });
    const abortGate = new Promise<void>((resolve) => {
      releaseAbort = resolve;
    });

    abortRunDurablyMock.mockImplementationOnce(
      async (runId, reason, options) => {
        expect(options).toEqual({ allowNotStarted: true });
        expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
          status: "running",
          stopRequestedAt: expect.any(Number),
          stopRequestedRunId: runId,
          stopRequestedReason: reason,
        });
        markAbortStarted();
        await abortGate;
        return false;
      },
    );

    const processing = processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => {
        markConfigStarted();
        await configGate;
        throw new Error("config unavailable");
      },
    });
    let stopping: Promise<unknown> | undefined;

    try {
      await configStarted;
      stopping = runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      );
      await abortStarted;

      releaseConfig();
      await expect(processing).resolves.toEqual({
        ok: true,
        skipped: "stop-requested",
      });
      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
        status: "running",
        stopRequestedAt: expect.any(Number),
      });

      releaseAbort();
      await expect(stopping).resolves.toEqual({ ok: true });
    } finally {
      releaseConfig();
      releaseAbort();
      await Promise.allSettled([processing, ...(stopping ? [stopping] : [])]);
    }

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
  });

  it("rechecks Stop intent after run registration and before model dispatch", async () => {
    const taskId = "stop-before-run-registration";
    await seedTask(taskId);
    abortRunDurablyMock.mockResolvedValueOnce(false);
    afterNextAttemptCommit = async () => {
      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          stopAgentTeamBackgroundRun(`run-task-${taskId}`),
        ),
      ).resolves.toEqual({ ok: true });
    };

    await expect(
      processAgentTeamRun({
        taskId,
        mode: "start",
        resolveConfig: async () => resolveConfig(),
      }),
    ).resolves.toEqual({ ok: true });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(abortRunDurablyMock).toHaveBeenCalledWith(
      `run-task-${taskId}-a1-c0`,
      "user",
      { allowNotStarted: true },
    );
    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
    expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
      "failed",
    );
  });

  it("orders model dispatch before a Stop committed at the dispatch boundary", async () => {
    const taskId = "stop-versus-model-dispatch-boundary";
    await seedTask(taskId);
    const order: string[] = [];
    const engine = {
      ...resolveConfig().engine,
      stream: vi.fn(() => {
        order.push("model-dispatch");
        expect(transactionContext.getStore()).toMatchObject({ aborted: false });
        return {};
      }),
    } as any;

    runAgentLoopMock.mockImplementation(async (loopOpts: any) => {
      afterNextAttemptCommit = async () => {
        order.push("stop-committed");
        await expect(
          runWithRequestContext({ userEmail: OWNER }, () =>
            stopAgentTeamBackgroundRun(`run-task-${taskId}`),
          ),
        ).resolves.toEqual({ ok: true });
      };
      const result = await loopOpts.beforeModelDispatch?.(() =>
        loopOpts.engine.stream({}),
      );
      expect(result?.started).toBe(true);
    });

    await expect(
      processAgentTeamRun({
        taskId,
        mode: "start",
        resolveConfig: async () => ({ ...resolveConfig(), engine }),
      }),
    ).resolves.toEqual({ ok: true });

    expect(order).toEqual(["model-dispatch", "stop-committed"]);
    expect(engine.stream).toHaveBeenCalledOnce();
    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
  });

  it("rechecks Stop after async setup immediately before a model request", async () => {
    const taskId = "stop-during-observability-setup";
    await seedTask(taskId);

    let releaseObservability!: () => void;
    let markObservabilityStarted!: () => void;
    const observabilityStarted = new Promise<void>((resolve) => {
      markObservabilityStarted = resolve;
    });
    const observabilityGate = new Promise<void>((resolve) => {
      releaseObservability = resolve;
    });
    getObservabilityConfigMock.mockImplementationOnce(async () => {
      markObservabilityStarted();
      await observabilityGate;
      return { enabled: true };
    });

    const engine = { ...resolveConfig().engine, stream: vi.fn() } as any;
    runAgentLoopMock.mockImplementation(async (loopOpts: any) => {
      await loopOpts.beforeModelDispatch?.(() => loopOpts.engine.stream({}));
    });
    // The stop is persisted by another worker and cannot abort this process's
    // in-memory signal; the model-boundary check must observe the SQL marker.
    abortRunDurablyMock.mockImplementationOnce(async () => true);

    const processing = processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => ({ ...resolveConfig(), engine }),
    });
    let stopping: Promise<unknown> | undefined;

    try {
      await observabilityStarted;
      expect(runAgentLoopMock).not.toHaveBeenCalled();

      stopping = runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun(`run-task-${taskId}`),
      );
      await expect(stopping).resolves.toEqual({ ok: true });
      expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
        status: "errored",
        summary: "Task stopped.",
        terminalProgressStatus: "cancelled",
      });

      releaseObservability();
      await expect(processing).resolves.toMatchObject({ ok: true });
      expect(runAgentLoopMock).toHaveBeenCalledOnce();
      expect(engine.stream).not.toHaveBeenCalled();
      expect(abortRunMock).toHaveBeenCalledWith(
        `run-task-${taskId}-a1-c0`,
        "user",
      );
    } finally {
      releaseObservability();
      await Promise.allSettled([processing, ...(stopping ? [stopping] : [])]);
    }
  });

  it("keeps Stop authoritative when the run finalizer races its abort", async () => {
    const taskId = "stop-finalizer-race";
    await seedTask(taskId);

    let releaseLoop!: () => void;
    let resolveLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      resolveLoopStarted = resolve;
    });
    const loopGate = new Promise<void>((resolve) => {
      releaseLoop = resolve;
    });
    let sendProgress: ((event: any) => Promise<void>) | undefined;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      sendProgress = opts.send;
      resolveLoopStarted();
      await loopGate;
    });

    const processing = processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    try {
      await loopStarted;
      abortRunDurablyMock.mockImplementationOnce(async (runId, reason) => {
        expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
          status: "running",
          stopRequestedAt: expect.any(Number),
        });
        if (!sendProgress) throw new Error("the agent loop did not start");
        await sendProgress({ type: "text", text: "late progress" });
        await vi.waitFor(() => {
          expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
            preview: "late progress",
            stopRequestedAt: expect.any(Number),
            stopRequestedRunId: runId,
            stopRequestedReason: reason,
          });
        });
        abortRunMock(runId, reason);
        releaseLoop();

        const worker = startRunWork.at(-1);
        if (!worker) throw new Error("the run worker did not start");
        await worker;

        expect(appState.get(`agent-task:${taskId}`).status).toBe("running");
        expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
          "running",
        );
        return true;
      });

      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          stopAgentTeamBackgroundRun(`run-task-${taskId}`),
        ),
      ).resolves.toEqual({ ok: true });
      await processing;
    } finally {
      releaseLoop();
      await Promise.allSettled(startRunWork);
    }

    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      summary: "Task stopped.",
      terminalProgressStatus: "cancelled",
    });
    expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
      "failed",
    );
    expect(abortRunMock).toHaveBeenCalledWith(
      `run-task-${taskId}-a1-c0`,
      "user",
    );
  });

  it("keeps Stop retryable when run abort persistence fails", async () => {
    await seedTask("stop-abort-persistence-failure");
    abortRunDurablyMock.mockRejectedValueOnce(
      new Error("run abort persistence failed"),
    );

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-stop-abort-persistence-failure"),
      ),
    ).rejects.toThrow("run abort persistence failed");

    expect(abortRunDurablyMock).toHaveBeenCalledWith(
      "run-task-stop-abort-persistence-failure-a0-c0",
      "user",
      { allowNotStarted: true },
    );
    expect(
      (
        await queue.getAgentTeamRunDispatchState(
          "stop-abort-persistence-failure",
        )
      )?.status,
    ).toBe("queued");

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-stop-abort-persistence-failure"),
      ),
    ).resolves.toEqual({ ok: true });
    expect(abortRunDurablyMock).toHaveBeenCalledTimes(2);
    expect(
      (
        await queue.getAgentTeamRunDispatchState(
          "stop-abort-persistence-failure",
        )
      )?.status,
    ).toBe("failed");
  });

  it("reconciles persisted Stop intent before a reclaimed attempt starts", async () => {
    const taskId = "stop-intent-reclaimed-attempt";
    await seedTask(taskId);

    let releaseLoop!: () => void;
    let resolveLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      resolveLoopStarted = resolve;
    });
    const loopGate = new Promise<void>((resolve) => {
      releaseLoop = resolve;
    });
    runAgentLoopMock.mockImplementation(async () => {
      resolveLoopStarted();
      await loopGate;
    });

    const firstAttempt = processAgentTeamRun({
      taskId,
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    try {
      await loopStarted;
      abortRunDurablyMock.mockRejectedValueOnce(
        new Error("run abort persistence failed"),
      );
      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          stopAgentTeamBackgroundRun(`run-task-${taskId}`),
        ),
      ).rejects.toThrow("run abort persistence failed");

      expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
        status: "running",
        stopRequestedAt: expect.any(Number),
        stopRequestedRunId: `run-task-${taskId}-a1-c0`,
        stopRequestedReason: "user",
      });

      const dispatch = queueRows.find((row) => row.task_id === taskId);
      if (!dispatch) throw new Error("the agent team run was not enqueued");
      dispatch.updated_at = 0;
      abortRunDurablyMock.mockImplementationOnce(async (runId, reason) => {
        abortRunMock(runId, reason);
        releaseLoop();
        return true;
      });

      await expect(
        processAgentTeamRun({
          taskId,
          mode: "start",
          resolveConfig: async () => resolveConfig(),
        }),
      ).resolves.toEqual({ ok: true, skipped: "stop-reconciled" });
      await firstAttempt;
    } finally {
      releaseLoop();
      await Promise.allSettled(startRunWork);
    }

    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    expect(abortRunDurablyMock).toHaveBeenLastCalledWith(
      `run-task-${taskId}-a1-c0`,
      "user",
      { allowNotStarted: true },
    );
    expect(appState.get(`agent-task:${taskId}`)).toMatchObject({
      status: "errored",
      summary: "Task stopped.",
      terminalProgressStatus: "cancelled",
    });
    expect(appState.get(`agent-task:${taskId}`)).not.toHaveProperty(
      "stopRequestedAt",
    );
    expect((await queue.getAgentTeamRunDispatchState(taskId))?.status).toBe(
      "failed",
    );
  });

  it("stops the durable active chunk when it is running on another instance", async () => {
    await seedTask("t7");
    const row = queueRows.find((x) => x.task_id === "t7");
    expect(row).toBeTruthy();
    row.status = "running";
    row.continuation_count = 3;
    getRunMock.mockReturnValue(null);

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-t7"),
      ),
    ).resolves.toEqual({
      ok: true,
    });

    expect(abortRunMock).toHaveBeenCalledWith("run-task-t7-a0-c3", "user", {
      allowNotStarted: true,
    });
    expect((await queue.getAgentTeamRunDispatchState("t7"))?.status).toBe(
      "failed",
    );
  });

  it("retries Stop when a concurrent worker reclaims the queue attempt", async () => {
    await seedTask("stop-after-reclaim");
    const row = queueRows.find(
      (candidate) => candidate.task_id === "stop-after-reclaim",
    );
    if (!row) throw new Error("missing queued task row");
    row.status = "running";
    row.updated_at = Date.now() - queue.RUN_PROCESSING_STUCK_AFTER_MS - 1;
    reclaimAfterNextDispatchStateRead = true;

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-stop-after-reclaim"),
      ),
    ).resolves.toEqual({ ok: true });

    expect(appState.get("agent-task:stop-after-reclaim")).toMatchObject({
      status: "errored",
      terminalProgressStatus: "cancelled",
    });
    expect(
      await queue.getAgentTeamRunDispatchState("stop-after-reclaim"),
    ).toMatchObject({
      status: "failed",
      attempts: 1,
    });
    expect(abortRunMock).toHaveBeenCalledWith(
      "run-task-stop-after-reclaim-a1-c0",
      "user",
      { allowNotStarted: true },
    );
  });

  it("prefers the durable active chunk over a retained terminal old chunk", async () => {
    await seedTask("t8");
    const row = queueRows.find((x) => x.task_id === "t8");
    expect(row).toBeTruthy();
    row.status = "running";
    row.continuation_count = 1;
    getRunMock.mockImplementation((runId: string) =>
      runId === "run-task-t8-a0-c0"
        ? { runId, events: [], status: "completed" }
        : null,
    );

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-t8"),
      ),
    ).resolves.toEqual({
      ok: true,
    });

    expect(abortRunMock).toHaveBeenCalledWith("run-task-t8-a0-c1", "user", {
      allowNotStarted: true,
    });
    expect((await queue.getAgentTeamRunDispatchState("t8"))?.status).toBe(
      "failed",
    );
  });

  it("does not strip chunk-looking suffixes from stable background run ids", async () => {
    await seedTask("task-ending-c1");
    getRunMock.mockImplementation((runId: string) =>
      runId === "run-task-task-ending-c1-a0-c0"
        ? { runId, events: [], status: "running" }
        : null,
    );

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-task-ending-c1"),
      ),
    ).resolves.toEqual({
      ok: true,
    });

    expect(abortRunMock).toHaveBeenCalledWith(
      "run-task-task-ending-c1-a0-c0",
      "user",
      { allowNotStarted: true },
    );
  });

  it("finalizes with [hit-continuation-limit] marker after consecutive no-progress chunks", async () => {
    let chunkCount = 0;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      chunkCount += 1;
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    await seedTask("tp-no-progress");
    const seededTask = appState.get("agent-task:tp-no-progress");
    seededTask.parentThreadId = "parent-no-progress";
    appState.set("agent-task:tp-no-progress", seededTask);

    await processAgentTeamRun({
      taskId: "tp-no-progress",
      mode: "start",
      noProgressCount: 0,
      resolveConfig: async () => resolveConfig(),
    });
    expect(appState.get("agent-task:tp-no-progress").status).toBe("running");
    expect(dispatches[0]).toMatchObject({
      body: { mode: "continue", noProgressCount: 1 },
    });

    await processAgentTeamRun({
      taskId: "tp-no-progress",
      mode: "continue",
      noProgressCount: 1,
      resolveConfig: async () => resolveConfig(),
    });
    expect(appState.get("agent-task:tp-no-progress").status).toBe("running");
    expect(dispatches[1]).toMatchObject({
      body: { mode: "continue", noProgressCount: 2 },
    });

    failTaskProjectionFor = {
      taskId: "tp-no-progress",
      status: "completed",
    };
    await processAgentTeamRun({
      taskId: "tp-no-progress",
      mode: "continue",
      noProgressCount: 2,
      resolveConfig: async () => resolveConfig(),
    });

    const dispatch = await queue.getAgentTeamRunDispatchState("tp-no-progress");
    expect(dispatch).toMatchObject({
      status: "done",
      payload: { hitContinuationLimit: true },
    });
    expect(appState.get("agent-task:tp-no-progress").status).toBe("running");

    const task = await runWithRequestContext({ userEmail: OWNER }, () =>
      getTask("tp-no-progress"),
    );
    expect(task).toMatchObject({
      status: "completed",
      hitContinuationLimit: true,
    });
    expect(task?.summary).toContain("[hit-continuation-limit]");
    expect(
      (await queue.getAgentTeamRunDispatchState("tp-no-progress"))?.status,
    ).toBe("done");
    expect(dispatches).toHaveLength(2);
    expect(
      appState.get("parent-completion:parent-no-progress:inj-tp-no-progress"),
    ).toMatchObject({
      hitContinuationLimit: true,
      summaryExcerpt: expect.stringContaining("[hit-continuation-limit]"),
    });
    expect(insertNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringContaining("hit limit") }),
    );
  });

  it("resets no-progress counter when a chunk makes progress", async () => {
    let callCount = 0;
    runAgentLoopMock.mockImplementation(async (opts: any) => {
      callCount += 1;
      if (callCount === 2) {
        opts.send({ type: "text", text: "some progress" });
      }
      opts.send({ type: "auto_continue", reason: "run_timeout" });
    });
    await seedTask("tp-reset");

    await processAgentTeamRun({
      taskId: "tp-reset",
      mode: "start",
      noProgressCount: 0,
      resolveConfig: async () => resolveConfig(),
    });
    expect(dispatches[0].body.noProgressCount).toBe(1);

    await processAgentTeamRun({
      taskId: "tp-reset",
      mode: "continue",
      noProgressCount: 1,
      resolveConfig: async () => resolveConfig(),
    });
    expect(dispatches[1].body.noProgressCount).toBe(0);

    expect(appState.get("agent-task:tp-reset").status).toBe("running");
  });

  it("fenced heartbeat write no-ops when the row has been re-claimed (double-claim prevention)", async () => {
    await queue.enqueueAgentTeamRun({
      taskId: "tf-fence",
      threadId: "thread-fence",
      runId: "run-task-tf-fence",
      ownerEmail: OWNER,
      orgId: null,
      payload: { description: "fence test", turnId: "run-task-tf-fence" },
    });

    const firstClaim = await queue.claimAgentTeamRun("tf-fence");
    expect(firstClaim?.attempts).toBe(1);

    const row = queueRows.find((x) => x.task_id === "tf-fence");
    if (!row) throw new Error("missing row");
    row.status = "queued";
    const secondClaim = await queue.claimAgentTeamRun("tf-fence");
    expect(secondClaim?.attempts).toBe(2);

    const supersededTouched = await queue.touchAgentTeamRun("tf-fence", 1);
    expect(supersededTouched).toBe(false);

    const liveTouched = await queue.touchAgentTeamRun("tf-fence", 2);
    expect(liveTouched).toBe(true);

    const supersededCompleted = await queue.completeAgentTeamRun(
      "tf-fence",
      "done",
      1,
    );
    expect(supersededCompleted).toBe(false);
    expect((await queue.getAgentTeamRunDispatchState("tf-fence"))?.status).toBe(
      "running",
    );

    const liveCompleted = await queue.completeAgentTeamRun(
      "tf-fence",
      "done",
      2,
    );
    expect(liveCompleted).toBe(true);
    expect((await queue.getAgentTeamRunDispatchState("tf-fence"))?.status).toBe(
      "done",
    );
  });

  it("does not treat its own queue transition as lease loss, but detects a later claim", async () => {
    let heartbeatTick: (() => void) | undefined;
    const timer = vi.spyOn(globalThis, "setInterval").mockImplementation(((
      callback: () => void,
    ) => {
      heartbeatTick = callback;
      return { unref: vi.fn() } as unknown as ReturnType<typeof setInterval>;
    }) as typeof setInterval);
    let markLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      markLoopStarted = resolve;
    });
    let finishLoop!: () => void;
    const loopFinished = new Promise<void>((resolve) => {
      finishLoop = resolve;
    });
    runAgentLoopMock.mockImplementation(async () => {
      markLoopStarted();
      await loopFinished;
    });
    await seedTask("heartbeat-transition");

    const processing = processAgentTeamRun({
      taskId: "heartbeat-transition",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    const dispatchStateReadCount = () =>
      queueDb.execute.mock.calls.filter(
        ([query]) =>
          typeof query !== "string" &&
          query.sql.includes(
            "SELECT * FROM agent_team_run_queue WHERE task_id = ?",
          ),
      ).length;

    try {
      await loopStarted;
      const row = queueRows.find(
        (candidate) => candidate.task_id === "heartbeat-transition",
      );
      if (!row) throw new Error("missing row");

      row.status = "queued";
      const queuedReadCount = dispatchStateReadCount();
      heartbeatTick?.();
      await vi.waitFor(() =>
        expect(dispatchStateReadCount()).toBeGreaterThan(queuedReadCount),
      );
      expect(abortRunMock).not.toHaveBeenCalled();

      expect(
        (await queue.claimAgentTeamRun("heartbeat-transition"))?.attempts,
      ).toBe(2);
      const reclaimedReadCount = dispatchStateReadCount();
      heartbeatTick?.();
      await vi.waitFor(() =>
        expect(dispatchStateReadCount()).toBeGreaterThan(reclaimedReadCount),
      );
      expect(abortRunMock).toHaveBeenCalledTimes(1);
    } finally {
      finishLoop();
      await processing;
      timer.mockRestore();
    }
  });

  it("revokes a same-attempt failed queue lease while its local run is active", async () => {
    let heartbeatTick: (() => void) | undefined;
    const timer = vi.spyOn(globalThis, "setInterval").mockImplementation(((
      callback: () => void,
    ) => {
      heartbeatTick = callback;
      return { unref: vi.fn() } as unknown as ReturnType<typeof setInterval>;
    }) as typeof setInterval);
    let markLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      markLoopStarted = resolve;
    });
    let finishLoop!: () => void;
    const loopFinished = new Promise<void>((resolve) => {
      finishLoop = resolve;
    });
    runAgentLoopMock.mockImplementation(async () => {
      markLoopStarted();
      await loopFinished;
    });
    await seedTask("failed-heartbeat-lease");
    const runId = "run-task-failed-heartbeat-lease-a1-c0";
    getRunMock.mockImplementation((candidate: string) =>
      candidate === runId ? { runId, status: "running" } : null,
    );

    const processing = processAgentTeamRun({
      taskId: "failed-heartbeat-lease",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    try {
      await loopStarted;
      const row = queueRows.find(
        (candidate) => candidate.task_id === "failed-heartbeat-lease",
      );
      if (!row) throw new Error("missing claimed task row");
      expect(row.attempts).toBe(1);
      row.status = "failed";

      heartbeatTick?.();
      await vi.waitFor(() =>
        expect(abortRunMock).toHaveBeenCalledWith(runId, "superseded"),
      );
    } finally {
      finishLoop();
      await processing;
      timer.mockRestore();
    }
  });

  it("propagates a remote Stop through the failed queue projection", async () => {
    let heartbeatTick: (() => void) | undefined;
    const timer = vi.spyOn(globalThis, "setInterval").mockImplementation(((
      callback: () => void,
    ) => {
      heartbeatTick = callback;
      return { unref: vi.fn() } as unknown as ReturnType<typeof setInterval>;
    }) as typeof setInterval);
    let markLoopStarted!: () => void;
    const loopStarted = new Promise<void>((resolve) => {
      markLoopStarted = resolve;
    });
    let finishLoop!: () => void;
    const loopFinished = new Promise<void>((resolve) => {
      finishLoop = resolve;
    });
    runAgentLoopMock.mockImplementation(async () => {
      markLoopStarted();
      await loopFinished;
    });
    await seedTask("remote-stop-heartbeat");
    const runId = "run-task-remote-stop-heartbeat-a1-c0";
    getRunMock.mockImplementation((candidate: string) =>
      candidate === runId ? { runId, status: "running" } : null,
    );

    const processing = processAgentTeamRun({
      taskId: "remote-stop-heartbeat",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });

    try {
      await loopStarted;
      await runWithRequestContext({ userEmail: OWNER }, () =>
        stopAgentTeamBackgroundRun("run-task-remote-stop-heartbeat"),
      );
      expect(abortRunMock).toHaveBeenCalledWith(runId, "user", {
        allowNotStarted: true,
      });
      expect(appState.get("agent-task:remote-stop-heartbeat")).toMatchObject({
        summary: "Task stopped.",
        terminalProgressStatus: "cancelled",
      });
      expect(
        (await queue.getAgentTeamRunDispatchState("remote-stop-heartbeat"))
          ?.status,
      ).toBe("failed");

      abortRunMock.mockClear();
      heartbeatTick?.();
      await vi.waitFor(() =>
        expect(abortRunMock).toHaveBeenCalledWith(runId, "user"),
      );
    } finally {
      finishLoop();
      await processing;
      timer.mockRestore();
    }
  });

  it("does not abort a failed worker run during terminal finalization", async () => {
    let heartbeatTick: (() => void) | undefined;
    const timer = vi.spyOn(globalThis, "setInterval").mockImplementation(((
      callback: () => void,
    ) => {
      heartbeatTick = callback;
      return { unref: vi.fn() } as unknown as ReturnType<typeof setInterval>;
    }) as typeof setInterval);
    let markProgressStarted!: () => void;
    const progressStarted = new Promise<void>((resolve) => {
      markProgressStarted = resolve;
    });
    let finishProgress!: () => void;
    const progressFinished = new Promise<void>((resolve) => {
      finishProgress = resolve;
    });
    completeProgressRunMock.mockImplementation(async () => {
      markProgressStarted();
      await progressFinished;
      return { status: "succeeded" };
    });
    getProgressRunMock.mockResolvedValue({ status: "running" });
    runAgentLoopMock.mockRejectedValue(new Error("agent loop failed"));
    await seedTask("terminal-heartbeat-lease");
    const runId = "run-task-terminal-heartbeat-lease-a1-c0";

    const processing = processAgentTeamRun({
      taskId: "terminal-heartbeat-lease",
      mode: "start",
      resolveConfig: async () => resolveConfig(),
    });
    const dispatchReadsBeforeHeartbeat = dispatchStateReadCount;

    try {
      await progressStarted;
      const row = queueRows.find(
        (candidate) => candidate.task_id === "terminal-heartbeat-lease",
      );
      if (!row) throw new Error("missing terminal task row");
      expect(row.attempts).toBe(1);
      expect(row.status).toBe("failed");
      expect(getRunMock(runId)).toMatchObject({ status: "errored" });

      heartbeatTick?.();
      await vi.waitFor(() =>
        expect(dispatchStateReadCount).toBeGreaterThan(
          dispatchReadsBeforeHeartbeat,
        ),
      );
      expect(abortRunMock).not.toHaveBeenCalled();
    } finally {
      finishProgress();
      await processing;
      timer.mockRestore();
    }
  });
});
