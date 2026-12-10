import {
  execFile,
  spawn,
  type ChildProcessWithoutNullStreams,
} from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";
import { describe, expect, it, vi } from "vitest";

import {
  createThread,
  ensureChatThreadTables,
  getQueuedSubmissionReceipt,
  getThread,
  markQueuedSubmissionSubmitted,
  mutateThreadQueuedMessages,
  updateThreadData,
  type QueuedMessage,
  type QueuedSubmissionActor,
} from "../chat-threads/store.js";
import { toPostgresParams, withDbExec, type DbExec } from "../db/client.js";
import { withMigrationRuntime } from "../db/migration-runtime.js";
import { withExecutionFence, type ExecutionFence } from "./execution-fence.js";
import { listAgentHarnessBackgroundTranscriptEvents } from "./harness/background.js";
import {
  resolveAgentHarnessApproval,
  registerLiveAgentHarnessSession,
  releaseLiveAgentHarnessSession,
  sendAgentHarnessFollowUp,
} from "./harness/lifecycle.js";
import {
  claimAgentHarnessSessionApprovalResolution,
  ensureAgentHarnessSessionTables,
  getAgentHarnessSession,
  listAgentHarnessSessionEvents,
  markAgentHarnessSessionStopped,
  persistAgentHarnessApprovalEvent,
  reconcileExpiredAgentHarnessFollowUp,
  saveAgentHarnessSession,
} from "./harness/store.js";
import type {
  AgentHarnessAdapter,
  AgentHarnessSession,
} from "./harness/types.js";
import { lockThreadRunSlot } from "./run-slot-lock.js";
import {
  beginAgentExecutionStep,
  CHECKPOINT_TERMINAL_EVENT_SEQ,
  claimTaskExecutionLease,
  claimTurnExecutionLease,
  completeAgentExecutionStep,
  ensureRunTables,
  insertRun,
  insertRunEvent,
  markAgentExecutionStepDispatched,
  markTurnAborted,
  persistRunCheckpointEvent,
  reapIfStale,
  recordLateAgentExecutionStepOutcome,
  renewTaskExecutionLease,
  lockTaskExecutionLease,
  tryClaimRunSlot,
  type AgentExecutionStepIntent,
} from "./run-store.js";
import {
  applySubmittedUserMessage,
  buildUserMessage,
  extractThreadMeta,
} from "./thread-data-builder.js";

const databaseUrl = process.env.AGENT_RUN_POSTGRES_TEST_URL; // config-ok: isolated integration-test database selector, not app runtime config
const coreIntegrationJob = process.env.GITHUB_JOB === "core-integration-tests"; // config-ok: selects the PostgreSQL-backed test lane, not a credential
// This PostgreSQL suite belongs to the service-backed Core integration job.
if (process.env.CI && coreIntegrationJob && !databaseUrl) {
  throw new Error("AGENT_RUN_POSTGRES_TEST_URL is required in CI");
}
const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../",
);
const workerPath = fileURLToPath(
  new URL("./run-store.fencing.worker.test.support.ts", import.meta.url),
);
const fireInternalDispatchMock = vi.fn(async () => {});

vi.mock("../server/self-dispatch.js", () => ({
  fireInternalDispatch: (...args: unknown[]) =>
    fireInternalDispatchMock(...args),
}));

function executor(
  sql: postgres.Sql,
  beforeTransaction?: (tx: postgres.Sql) => Promise<void>,
): DbExec {
  return {
    async execute(statement) {
      const query =
        typeof statement === "string" ? { sql: statement } : statement;
      const rows = await sql.unsafe(
        toPostgresParams(query.sql),
        query.args as never[],
      );
      return { rows, rowsAffected: rows.count };
    },
    async transaction<T>(run: (tx: DbExec) => Promise<T>): Promise<T> {
      return (await sql.begin((tx) =>
        (async () => {
          const transaction = tx as unknown as postgres.Sql;
          await beforeTransaction?.(transaction);
          return run(executor(transaction, beforeTransaction));
        })(),
      )) as T;
    },
  };
}

interface WorkerResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  error?: string;
}

interface BarrierWorkerResult extends WorkerResult {
  signal: NodeJS.Signals | null;
}

interface BarrierWorker {
  child: ChildProcessWithoutNullStreams;
  ready: Promise<Record<string, unknown>>;
  closed: Promise<BarrierWorkerResult>;
  output: { stdout: string; stderr: string };
}

function runWorkerWithTimeout(
  timeout: number,
  ...args: string[]
): Promise<WorkerResult> {
  return runWorkerWithEnvironment(timeout, {}, ...args);
}

function runWorkerWithEnvironment(
  timeout: number,
  environment: NodeJS.ProcessEnv,
  ...args: string[]
): Promise<WorkerResult> {
  return new Promise((resolveResult) => {
    execFile(
      process.execPath,
      ["--import", "tsx", workerPath, ...args],
      {
        cwd: repositoryRoot,
        env: { ...process.env, ...environment },
        maxBuffer: 1024 * 1024,
        timeout,
      },
      (error, stdout, stderr) => {
        const exitCode =
          typeof error?.code === "number" ? error.code : error ? 1 : 0;
        resolveResult({
          exitCode,
          stdout,
          stderr,
          ...(error
            ? {
                error: [
                  error.message,
                  `code=${String(error.code)}`,
                  `signal=${String(error.signal)}`,
                  `killed=${String(error.killed)}`,
                ].join("; "),
              }
            : {}),
        });
      },
    );
  });
}

function runWorker(...args: string[]): Promise<WorkerResult> {
  return runWorkerWithTimeout(30_000, ...args);
}

function startBarrierWorker(...args: string[]): BarrierWorker {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", workerPath, ...args],
    {
      cwd: repositoryRoot,
      env: process.env,
      stdio: "pipe",
    },
  );
  const output = { stdout: "", stderr: "" };
  let lineBuffer = "";
  let readySettled = false;
  let resolveReady!: (value: Record<string, unknown>) => void;
  let rejectReady!: (error: Error) => void;
  const ready = new Promise<Record<string, unknown>>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  const readyTimeout = setTimeout(() => {
    if (readySettled) return;
    readySettled = true;
    rejectReady(
      new Error(
        `Execution worker did not reach its barrier: ${output.stderr || output.stdout || "no output"}`,
      ),
    );
  }, 30_000);
  const closed = new Promise<BarrierWorkerResult>((resolve) => {
    child.once("close", (exitCode, signal) => {
      resolve({ ...output, exitCode, signal });
    });
  });

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    output.stdout += chunk;
    lineBuffer += chunk;
    const lines = lineBuffer.split("\n");
    lineBuffer = lines.pop() ?? "";
    if (readySettled) return;
    for (const line of lines) {
      try {
        const value = JSON.parse(line) as Record<string, unknown>;
        if (value.ready === true) {
          readySettled = true;
          clearTimeout(readyTimeout);
          resolveReady(value);
          return;
        }
      } catch {
        // Startup output may precede the worker's explicit ready message.
      }
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    output.stderr += chunk;
  });
  child.once("error", (error) => {
    if (readySettled) return;
    readySettled = true;
    clearTimeout(readyTimeout);
    rejectReady(error);
  });
  child.once("close", (exitCode) => {
    if (readySettled) return;
    readySettled = true;
    clearTimeout(readyTimeout);
    rejectReady(
      new Error(
        `Execution worker exited before its barrier (exit ${exitCode}): ${output.stderr || output.stdout}`,
      ),
    );
  });

  return { child, ready, closed, output };
}

async function stopBarrierWorker(worker: BarrierWorker): Promise<void> {
  if (worker.child.exitCode === null && worker.child.signalCode === null) {
    worker.child.kill("SIGKILL");
  }
  await worker.closed;
}

async function killProcessAndWait(pid: number): Promise<void> {
  try {
    process.kill(pid, "SIGKILL");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
  }
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") return;
      throw error;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 25));
  }
  throw new Error(`Native harness process ${pid} did not exit after SIGKILL.`);
}

function workerJson<T>(result: WorkerResult): T {
  try {
    const output = result.stdout.trim();
    return JSON.parse(output.slice(output.lastIndexOf("\n") + 1)) as T;
  } catch {
    throw new Error(
      `Execution worker returned no JSON (exit ${result.exitCode}): ${result.error ?? (result.stderr || result.stdout)}`,
    );
  }
}

function stepIntent(
  fence: ExecutionFence,
  stepId: string,
  replayPolicy: AgentExecutionStepIntent["replayPolicy"],
): AgentExecutionStepIntent {
  return {
    ...fence,
    stepId,
    operationId: "test:external-effect",
    toolName: "external-effect",
    inputJson: JSON.stringify({ stepId }),
    replayPolicy,
  };
}

async function withTestDatabase<T>(
  fn: (sql: postgres.Sql, prefix: string) => Promise<T>,
  maxConnections = 1,
): Promise<T> {
  const sql = postgres(databaseUrl!, { max: maxConnections });
  const prefix = `execution-fence-${randomUUID().replaceAll("-", "")}`;
  try {
    await withDbExec(executor(sql), () =>
      withMigrationRuntime(async () => {
        await ensureRunTables();
        await ensureChatThreadTables();
        await ensureAgentHarnessSessionTables();
      }),
    );
    await sql`
      CREATE TABLE IF NOT EXISTS agent_harness_test_effects (
        effect_id TEXT PRIMARY KEY,
        effect_count INTEGER NOT NULL
      )
    `;
    await sql.unsafe(`
      CREATE OR REPLACE FUNCTION agent_harness_reject_step_receipt()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status = 'completed'
          AND NEW.step_id = current_setting('agent.harness_fail_step', true) THEN
          RAISE EXCEPTION 'test receipt commit rejected';
        END IF;
        RETURN NEW;
      END $$
    `);
    await sql.unsafe(`
      DROP TRIGGER IF EXISTS agent_harness_reject_step_receipt
      ON agent_execution_steps
    `);
    await sql.unsafe(`
      CREATE TRIGGER agent_harness_reject_step_receipt
      BEFORE UPDATE ON agent_execution_steps
      FOR EACH ROW EXECUTE FUNCTION agent_harness_reject_step_receipt()
    `);
    return await withDbExec(executor(sql), () => fn(sql, prefix));
  } finally {
    await sql`SELECT set_config('agent.harness_fail_step', '', false)`;
    await sql`DROP TRIGGER IF EXISTS agent_harness_reject_step_receipt ON agent_execution_steps`;
    await sql`DROP FUNCTION IF EXISTS agent_harness_reject_step_receipt()`;
    await sql`DELETE FROM agent_harness_test_effects WHERE effect_id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM agent_harness_session_events WHERE session_id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM agent_chat_submission_inbox WHERE thread_id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM agent_harness_sessions WHERE id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM chat_threads WHERE id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM agent_execution_steps WHERE thread_id LIKE ${`${prefix}%`}`;
    await sql`DELETE FROM agent_execution_leases WHERE thread_id LIKE ${`${prefix}%`}`;
    await sql`
      DELETE FROM agent_run_events
      WHERE run_id LIKE ${`${prefix}%`}
         OR run_id IN (
           SELECT id FROM agent_runs WHERE thread_id LIKE ${`${prefix}%`}
         )
    `;
    await sql`
      DELETE FROM agent_runs
      WHERE id LIKE ${`${prefix}%`} OR thread_id LIKE ${`${prefix}%`}
    `;
    await sql.end();
  }
}

async function forceLeaseExpiry(
  sql: postgres.Sql,
  threadId: string,
  turnId: string,
): Promise<void> {
  await sql`
    UPDATE agent_execution_leases
    SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
    WHERE thread_id = ${threadId} AND turn_id = ${turnId}
  `;
}

async function keepLeaseLive(
  sql: postgres.Sql,
  threadId: string,
  turnId: string,
): Promise<void> {
  const rows = await sql`
    UPDATE agent_execution_leases
    SET lease_expires_at = clock_timestamp() + INTERVAL '5 minutes'
    WHERE thread_id = ${threadId} AND turn_id = ${turnId}
    RETURNING thread_id
  `;
  expect(rows).toHaveLength(1);
}

async function claimInProcess(
  sql: postgres.Sql,
  threadId: string,
  turnId: string,
  runId: string,
): Promise<ExecutionFence> {
  return withDbExec(executor(sql), async () => {
    await insertRun(runId, threadId, turnId);
    return claimTurnExecutionLease(threadId, turnId, runId);
  });
}

interface HarnessSessionUpdateGate {
  gateKey: number;
  trigger: string;
  functionName: string;
  lockSql: postgres.Sql;
}

async function installHarnessSessionUpdateGate(
  sql: postgres.Sql,
  sessionId: string,
): Promise<HarnessSessionUpdateGate> {
  const suffix = randomUUID().replaceAll("-", "");
  const gateKey = Math.floor(Math.random() * 2_000_000_000) + 1;
  const trigger = `harness_session_gate_${suffix}`;
  const functionName = `harness_session_gate_fn_${suffix}`;
  const escapedSessionId = sessionId.replaceAll("'", "''");
  const lockSql = postgres(databaseUrl!, { max: 1 });

  try {
    await lockSql`SELECT pg_advisory_lock(${gateKey})`;
    await sql.unsafe(`CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.id = '${escapedSessionId}' THEN
          PERFORM pg_advisory_xact_lock(${gateKey});
        END IF;
        RETURN NEW;
      END $$`);
    await sql.unsafe(`CREATE TRIGGER ${trigger}
      BEFORE UPDATE ON agent_harness_sessions
      FOR EACH ROW EXECUTE FUNCTION ${functionName}()`);
  } catch (error) {
    await lockSql.end();
    throw error;
  }

  return { gateKey, trigger, functionName, lockSql };
}

async function releaseHarnessSessionUpdateGate(
  gate: HarnessSessionUpdateGate,
): Promise<void> {
  await gate.lockSql`SELECT pg_advisory_unlock(${gate.gateKey})`;
}

async function removeHarnessSessionUpdateGate(
  sql: postgres.Sql,
  gate: HarnessSessionUpdateGate,
): Promise<void> {
  try {
    await sql.unsafe(
      `DROP TRIGGER IF EXISTS ${gate.trigger} ON agent_harness_sessions`,
    );
    await sql.unsafe(`DROP FUNCTION IF EXISTS ${gate.functionName}()`);
  } finally {
    await gate.lockSql.end();
  }
}

describe.skipIf(!databaseUrl)(
  "execution lease and journal process failures",
  () => {
    it("acquires the thread slot before the fenced lease during admission", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const holderSql = postgres(databaseUrl!, { max: 1 });
        const admissionSql = postgres(databaseUrl!, { max: 1 });
        const threadId = `${prefix}:lock-order-thread`;
        const turnId = `${prefix}:lock-order-turn`;
        const runId = `${prefix}:lock-order-current`;
        const fence = await claimInProcess(sql, threadId, turnId, runId);

        let releaseSlot!: () => void;
        let notifySlotLocked!: () => void;
        const slotGate = new Promise<void>((resolve) => {
          releaseSlot = resolve;
        });
        const slotLocked = new Promise<void>((resolve) => {
          notifySlotLocked = resolve;
        });
        let holderAcquiredLease = false;
        let admissionPid: number | undefined;
        const holderDb = executor(holderSql);
        const admissionDb = executor(admissionSql, async (tx) => {
          const [{ pid }] = await tx`SELECT pg_backend_pid() AS pid`;
          admissionPid = Number(pid);
        });
        if (!holderDb.transaction) {
          throw new Error(
            "Expected the PostgreSQL test client to support transactions",
          );
        }

        const holder = withDbExec(holderDb, () =>
          holderDb.transaction!(async (tx) => {
            await lockThreadRunSlot(tx, threadId);
            notifySlotLocked();
            await slotGate;
            await lockTaskExecutionLease(tx, threadId, turnId);
            holderAcquiredLease = true;
          }),
        );
        let admission:
          | Promise<Awaited<ReturnType<typeof tryClaimRunSlot>>>
          | undefined;
        try {
          await slotLocked;
          admission = withDbExec(admissionDb, () =>
            withExecutionFence(fence, () =>
              tryClaimRunSlot(
                threadId,
                `${prefix}:lock-order-contender`,
                undefined,
                { turnId },
              ),
            ),
          );
          await expect
            .poll(async () => {
              if (admissionPid === undefined) return null;
              const [activity] = await sql`
                SELECT wait_event FROM pg_stat_activity WHERE pid = ${admissionPid}
              `;
              return activity?.wait_event ?? null;
            })
            .toBe("advisory");
          releaseSlot();

          const [holderResult, admissionResult] = await Promise.allSettled([
            holder,
            admission,
          ]);
          expect(holderResult.status).toBe("fulfilled");
          expect(holderAcquiredLease).toBe(true);
          expect(admissionResult).toMatchObject({
            status: "fulfilled",
            value: { claimed: false, activeRunId: runId },
          });
        } finally {
          releaseSlot();
          await Promise.allSettled([holder, admission]);
          await holderSql.end();
          await admissionSql.end();
        }
      }, 4);
    }, 45_000);

    it("recovers a killed dispatched follow-up as unknown without replaying its effect", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-follow-up-crash`;
        const followUpId = `${prefix}:follow-up`;
        const claimId = `${prefix}:claim`;
        const effectId = `${prefix}:effect`;
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const worker = startBarrierWorker(
          "harness-follow-up-crash-after-dispatch",
          sessionId,
          "unused",
          `${prefix}:worker-turn`,
          `${prefix}:worker-run`,
          JSON.stringify({
            expectedGeneration: session.generation,
            claimId,
            followUpId,
            prompt: "Send the requested update",
            effectId,
          }),
        );

        try {
          const ready = await worker.ready;
          expect(Number(ready.databaseBackendPid)).toBeGreaterThan(0);
          const dispatched = await withDbExec(executor(sql), () =>
            getAgentHarnessSession(sessionId),
          );
          expect(dispatched).toMatchObject({
            status: "running",
            followUpClaimId: claimId,
            followUpId,
          });
          expect(dispatched?.followUpDispatchedAt).toBeGreaterThan(0);
          await worker.child.kill("SIGKILL");
          const killed = await worker.closed;
          expect(killed.signal).toBe("SIGKILL");

          const recoveryAt = Date.now();
          await sql`
            UPDATE agent_harness_sessions
            SET follow_up_claim_expires_at = ${recoveryAt - 1}
            WHERE id = ${sessionId} AND follow_up_claim_id = ${claimId}
          `;
          const recovered = await withDbExec(executor(sql), () =>
            reconcileExpiredAgentHarnessFollowUp(
              sessionId,
              claimId,
              dispatched!.generation,
              recoveryAt,
            ),
          );
          expect(recovered).toMatchObject({
            status: "idle",
            followUpClaimId: null,
            followUpOutcome: "unknown",
          });
          const [effect] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${effectId}
          `;
          expect(Number(effect?.effect_count)).toBe(1);
          const transcript = await withDbExec(executor(sql), () =>
            listAgentHarnessSessionEvents(sessionId),
          );
          expect(transcript.map((entry) => entry.event)).toEqual([
            { type: "user_input", text: "Send the requested update" },
            { type: "text", text: "External effect completed" },
            expect.objectContaining({
              type: "error",
              errorCode: "harness_follow_up_outcome_unknown",
            }),
          ]);
        } finally {
          await stopBarrierWorker(worker);
        }
      });
    }, 45_000);

    it("recovers an approval from the real follow-up driver after killing its worker and native subprocess", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:native-follow-up-session`;
        const runId = `${prefix}:native-follow-up-run`;
        const nativeSessionId = `${prefix}:native-session`;
        const approvalId = `${nativeSessionId}:approval`;
        const effectId = `${prefix}:native-effect`;
        await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "subprocess-follow-up-approval-test",
            threadId: `${prefix}:thread`,
            runId,
            status: "idle",
            resumeState: { sessionId: nativeSessionId },
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const worker = startBarrierWorker(
          "harness-follow-up-native-approval-crash",
          sessionId,
          "unused",
          runId,
          "unused",
          JSON.stringify({
            approvalId,
            ownerEmail: "owner@example.com",
            orgId: prefix,
            effectId,
          }),
        );
        let nativePid: number | undefined;
        try {
          const ready = await worker.ready;
          expect(Number(ready.databaseBackendPid)).toBeGreaterThan(0);
          expect(ready.approvalId).toBe(approvalId);
          nativePid = Number(ready.nativePid);
          expect(Number.isSafeInteger(nativePid)).toBe(true);
          expect(nativePid).toBeGreaterThan(0);

          const dispatched = await withDbExec(executor(sql), () =>
            getAgentHarnessSession(sessionId),
          );
          expect(dispatched).toMatchObject({
            status: "running",
            pendingApproval: expect.objectContaining({
              type: "approval-request",
              id: approvalId,
            }),
          });
          expect(dispatched?.followUpDispatchedAt).toBeGreaterThan(0);
          const [effectBeforeCrash] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${effectId}
          `;
          expect(Number(effectBeforeCrash?.effect_count)).toBe(1);

          worker.child.kill("SIGKILL");
          expect((await worker.closed).signal).toBe("SIGKILL");
          await killProcessAndWait(nativePid);
          nativePid = undefined;

          await sql`
            UPDATE agent_harness_sessions
            SET follow_up_claim_expires_at = ${Date.now() - 1}
            WHERE id = ${sessionId} AND follow_up_claim_id IS NOT NULL
          `;
          const recovered = await runWorker(
            "harness-follow-up-native-approval-recover",
            sessionId,
            "unused",
            runId,
            "unused",
            JSON.stringify({
              approvalId,
              ownerEmail: "owner@example.com",
              orgId: prefix,
              effectId,
            }),
          );
          expect(recovered.exitCode).toBe(0);
          const result = workerJson<{
            recovered: number;
            reconciledOutcome: string | null;
            ok: boolean;
            status: string;
            followUpOutcome: string | null;
            resolvedApprovalIds: string[];
            pendingApproval: unknown;
            nativeApprovalAck?: {
              id: string;
              approved: boolean;
            };
            nativeExitCode: number | null;
            effectCount: number;
            transcript: Array<Record<string, unknown>>;
          }>(recovered);
          expect(result).toMatchObject({
            recovered: expect.any(Number),
            reconciledOutcome: "unknown",
            ok: true,
            status: "idle",
            followUpOutcome: "unknown",
            pendingApproval: null,
            nativeApprovalAck: { id: approvalId, approved: true },
            nativeExitCode: 0,
            effectCount: 1,
          });
          expect(result.recovered).toBeGreaterThanOrEqual(1);
          expect(result.resolvedApprovalIds).toContain(approvalId);
          expect(result.transcript).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                type: "error",
                errorCode: "harness_follow_up_outcome_unknown",
              }),
            ]),
          );
        } finally {
          await stopBarrierWorker(worker);
          if (nativePid !== undefined) await killProcessAndWait(nativePid);
        }
      });
    }, 45_000);

    it("orders run and session transcript events by the shared session counter", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:transcript-thread`;
        const turnId = `${prefix}:transcript-turn`;
        const runId = `${prefix}:transcript-run`;
        const sessionId = `${prefix}:transcript-session`;
        const approvalId = `${prefix}:transcript-approval`;
        await withDbExec(executor(sql), () =>
          insertRun(runId, threadId, turnId),
        );
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId,
            runId,
            status: "idle",
            pendingApproval: { type: "approval-request", id: approvalId },
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const approval = await withDbExec(executor(sql), () =>
          claimAgentHarnessSessionApprovalResolution(
            sessionId,
            approvalId,
            "idle",
            session.generation,
            null,
          ),
        );
        expect(approval).not.toBeNull();
        await withDbExec(executor(sql), () =>
          persistAgentHarnessApprovalEvent(
            sessionId,
            approvalId,
            { type: "text", text: "Session journal first" },
            8_000,
          ),
        );
        await withDbExec(executor(sql), () =>
          insertRunEvent(
            runId,
            0,
            JSON.stringify({ type: "text", text: "Run journal second" }),
            { eventAt: 2_000 },
          ),
        );

        const transcript = await withDbExec(executor(sql), () =>
          listAgentHarnessBackgroundTranscriptEvents(runId, {
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        expect(transcript.map((event) => event.message)).toEqual([
          "Session journal first",
          "Run journal second",
        ]);
        const [sessionOrder] = await sql`
          SELECT transcript_order FROM agent_harness_session_events
          WHERE session_id = ${sessionId}
        `;
        const [runOrder] = await sql`
          SELECT transcript_order FROM agent_run_events
          WHERE run_id = ${runId}
        `;
        expect(Number(sessionOrder.transcript_order)).toBeLessThan(
          Number(runOrder.transcript_order),
        );
      });
    });

    it("replays approval continuation events after the harness process dies", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:approval-session`;
        const runId = `${prefix}:approval-run`;
        const approvalId = `${prefix}:approval`;
        const ownerEmail = "owner@example.com";
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId,
            status: "idle",
            pendingApproval: {
              type: "approval-request",
              id: approvalId,
              tool: "read_file",
              message: "Allow this read?",
            },
            ownerEmail,
            orgId: prefix,
          }),
        );
        const resolving = await withDbExec(executor(sql), () =>
          claimAgentHarnessSessionApprovalResolution(
            sessionId,
            approvalId,
            "idle",
            session.generation,
            null,
          ),
        );
        expect(resolving).not.toBeNull();
        expect(resolving?.approvalResolutionId).toBe(approvalId);
        const worker = startBarrierWorker(
          "harness-approval-crash-after-event",
          sessionId,
          "unused",
          runId,
          "unused",
          JSON.stringify({ approvalId }),
        );

        try {
          const ready = await worker.ready;
          expect(Number(ready.databaseBackendPid)).toBeGreaterThan(0);
          const resolving = await withDbExec(executor(sql), () =>
            getAgentHarnessSession(sessionId),
          );
          expect(resolving?.approvalResolutionId).toBe(approvalId);
          await worker.child.kill("SIGKILL");
          const killed = await worker.closed;
          expect(killed.signal).toBe("SIGKILL");

          const transcript = await withDbExec(executor(sql), () =>
            listAgentHarnessBackgroundTranscriptEvents(runId, {
              ownerEmail,
              orgId: prefix,
            }),
          );
          expect(transcript).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                message: "Approval continuation started",
                sourceRecord: expect.objectContaining({
                  type: "agent-harness-session-event",
                  operationId: `approval:${approvalId}`,
                }),
              }),
              expect.objectContaining({
                message: "Running read_file",
                sourceRecord: expect.objectContaining({
                  type: "agent-harness-session-event",
                  operationId: `approval:${approvalId}`,
                }),
              }),
            ]),
          );
        } finally {
          await stopBarrierWorker(worker);
        }
      });
    }, 45_000);

    it("rehydrates a pending approval in a replacement process through a native subprocess", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:approval-rehydrate-session`;
        const runId = `${prefix}:approval-rehydrate-run`;
        const approvalId = `${prefix}:approval-rehydrate`;
        const nativeSessionId = `${prefix}:native-session`;
        const ownerEmail = "owner@example.com";
        await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "subprocess-approval-test",
            threadId: `${prefix}:thread`,
            runId,
            status: "idle",
            pendingApproval: {
              type: "approval-request",
              id: approvalId,
              tool: "read_file",
              message: "Allow this read?",
            },
            resumeState: { sessionId: nativeSessionId },
            ownerEmail,
            orgId: prefix,
          }),
        );

        const worker = await runWorker(
          "harness-approval-rehydrate-subprocess",
          sessionId,
          "unused",
          runId,
          "unused",
          JSON.stringify({ approvalId, ownerEmail, orgId: prefix }),
        );

        expect(worker.exitCode).toBe(0);
        const outcome = workerJson<Record<string, unknown>>(worker);
        expect(outcome, JSON.stringify(outcome)).toMatchObject({
          ok: true,
          resolvedApprovalIds: [approvalId],
          pendingApproval: null,
          nativeApprovalAck: {
            type: "approval-ack",
            sessionId: nativeSessionId,
            id: approvalId,
            approved: true,
          },
          nativeExitCode: 0,
        });
        const persisted = await withDbExec(executor(sql), () =>
          getAgentHarnessSession(sessionId),
        );
        expect(persisted).toMatchObject({
          status: "idle",
          resolvedApprovalIds: [approvalId],
        });
        expect(persisted?.pendingApproval ?? null).toBeNull();
      });
    }, 45_000);

    it("admits a harness follow-up in only one independent worker", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-session`;
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const claimIds = [`${prefix}:claim-a`, `${prefix}:claim-b`];
        const results = await Promise.all([
          runWorker(
            "harness-follow-up-claim",
            sessionId,
            "unused",
            "unused-a",
            "unused",
            JSON.stringify({
              expectedGeneration: session.generation,
              claimId: claimIds[0],
            }),
          ),
          runWorker(
            "harness-follow-up-claim",
            sessionId,
            "unused",
            "unused-b",
            "unused",
            JSON.stringify({
              expectedGeneration: session.generation,
              claimId: claimIds[1],
            }),
          ),
        ]);
        const outcomes = results.map((result) =>
          workerJson<{ claimed: boolean }>(result),
        );

        expect(results.map((result) => result.exitCode)).toEqual([0, 0]);
        expect(outcomes.filter((result) => result.claimed)).toHaveLength(1);
        expect(outcomes.filter((result) => !result.claimed)).toHaveLength(1);
        const persisted = await withDbExec(executor(sql), () =>
          getAgentHarnessSession(sessionId),
        );
        expect(persisted).toMatchObject({ status: "running" });
        expect(claimIds).toContain(persisted?.followUpClaimId);
      });
    }, 45_000);

    it("serializes expiry cleanup against a follow-up claim from another worker", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-expiry-race`;
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const gate = await installHarnessSessionUpdateGate(sql, sessionId);
        let cleanupWorker: BarrierWorker | undefined;
        let claimWorker: BarrierWorker | undefined;

        try {
          cleanupWorker = startBarrierWorker(
            "harness-expiry-cleanup",
            sessionId,
            "unused",
            `${prefix}:cleanup-worker`,
            "unused",
            JSON.stringify({
              expectedStatus: "idle",
              expectedGeneration: session.generation,
            }),
          );
          const cleanupReady = await cleanupWorker.ready;
          const cleanupPid = Number(cleanupReady.databaseBackendPid);
          await expect
            .poll(async () => {
              const [activity] = await sql`
                SELECT wait_event FROM pg_stat_activity WHERE pid = ${cleanupPid}
              `;
              return activity?.wait_event;
            })
            .toBe("advisory");

          claimWorker = startBarrierWorker(
            "harness-follow-up-claim",
            sessionId,
            "unused",
            `${prefix}:claim-worker`,
            "unused",
            JSON.stringify({
              expectedGeneration: session.generation,
              claimId: `${prefix}:competing-claim`,
            }),
          );
          const claimReady = await claimWorker.ready;
          const claimPid = Number(claimReady.databaseBackendPid);
          await expect
            .poll(async () => {
              const [activity] = await sql`
                SELECT ${cleanupPid} = ANY(pg_blocking_pids(${claimPid})) AS blocked
              `;
              return activity?.blocked;
            })
            .toBe(true);

          await releaseHarnessSessionUpdateGate(gate);
          const [cleanupResult, claimResult] = await Promise.all([
            cleanupWorker.closed,
            claimWorker.closed,
          ]);
          expect([cleanupResult.exitCode, claimResult.exitCode]).toEqual([
            0, 0,
          ]);
          expect(
            workerJson<{ cleanupStarted: boolean }>(cleanupResult),
          ).toMatchObject({
            cleanupStarted: true,
          });
          expect(workerJson<{ claimed: boolean }>(claimResult)).toMatchObject({
            claimed: false,
          });
        } finally {
          await releaseHarnessSessionUpdateGate(gate);
          await Promise.all(
            [cleanupWorker, claimWorker]
              .filter((worker): worker is BarrierWorker => worker !== undefined)
              .map(stopBarrierWorker),
          );
          await removeHarnessSessionUpdateGate(sql, gate);
        }
      });
    }, 45_000);

    it("starts approval dispatch before a concurrent stop from another worker", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-approval-race`;
        const approvalId = `${prefix}:approval`;
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            pendingApproval: { type: "approval-request", id: approvalId },
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const reserved = await withDbExec(executor(sql), () =>
          claimAgentHarnessSessionApprovalResolution(
            sessionId,
            approvalId,
            "idle",
            session.generation,
            null,
          ),
        );
        expect(reserved).not.toBeNull();
        const gate = await installHarnessSessionUpdateGate(sql, sessionId);
        let approvalWorker: BarrierWorker | undefined;
        let stopWorker: BarrierWorker | undefined;

        try {
          approvalWorker = startBarrierWorker(
            "harness-approval-dispatch",
            sessionId,
            "unused",
            `${prefix}:approval-worker`,
            "unused",
            JSON.stringify({
              expectedStatus: "idle",
              expectedGeneration: reserved!.generation,
              approvalId,
            }),
          );
          const approvalReady = await approvalWorker.ready;
          const approvalPid = Number(approvalReady.databaseBackendPid);
          await expect
            .poll(async () => {
              const [activity] = await sql`
                SELECT wait_event FROM pg_stat_activity WHERE pid = ${approvalPid}
              `;
              return activity?.wait_event;
            })
            .toBe("advisory");

          stopWorker = startBarrierWorker(
            "harness-follow-up-stop",
            sessionId,
            "unused",
            `${prefix}:stop-worker`,
            "unused",
            "unused",
          );
          const stopReady = await stopWorker.ready;
          const stopPid = Number(stopReady.databaseBackendPid);
          await expect
            .poll(async () => {
              const [activity] = await sql`
                SELECT ${approvalPid} = ANY(pg_blocking_pids(${stopPid})) AS blocked
              `;
              return activity?.blocked;
            })
            .toBe(true);

          await releaseHarnessSessionUpdateGate(gate);
          const [approvalResult, stopResult] = await Promise.all([
            approvalWorker.closed,
            stopWorker.closed,
          ]);
          expect([approvalResult.exitCode, stopResult.exitCode]).toEqual([
            0, 0,
          ]);
          expect(
            workerJson<{ providerStarted: boolean }>(approvalResult),
          ).toMatchObject({ providerStarted: true });
          expect(workerJson<{ status: string }>(stopResult)).toMatchObject({
            status: "stopped",
          });
        } finally {
          await releaseHarnessSessionUpdateGate(gate);
          await Promise.all(
            [approvalWorker, stopWorker]
              .filter((worker): worker is BarrierWorker => worker !== undefined)
              .map(stopBarrierWorker),
          );
          await removeHarnessSessionUpdateGate(sql, gate);
        }
      });
    }, 45_000);

    it("does not dispatch approval after an independent worker stops its session", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-stopped-approval`;
        const approvalId = `${prefix}:approval`;
        const session = await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            pendingApproval: { type: "approval-request", id: approvalId },
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        const reserved = await withDbExec(executor(sql), () =>
          claimAgentHarnessSessionApprovalResolution(
            sessionId,
            approvalId,
            "idle",
            session.generation,
            null,
          ),
        );
        expect(reserved).not.toBeNull();

        const stop = await runWorker(
          "harness-follow-up-stop",
          sessionId,
          "unused",
          `${prefix}:stop-worker`,
          "unused",
          "unused",
        );
        const dispatch = await runWorker(
          "harness-approval-dispatch",
          sessionId,
          "unused",
          `${prefix}:approval-worker`,
          "unused",
          JSON.stringify({
            expectedStatus: "idle",
            expectedGeneration: reserved!.generation,
            approvalId,
          }),
        );

        expect([stop.exitCode, dispatch.exitCode]).toEqual([0, 0]);
        expect(workerJson<{ status: string }>(stop)).toMatchObject({
          status: "stopped",
        });
        expect(
          workerJson<{ providerStarted: boolean }>(dispatch),
        ).toMatchObject({ providerStarted: false });
      });
    }, 45_000);

    it("aborts a claimed follow-up when an independent worker stops its session", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const sessionId = `${prefix}:harness-session-stop`;
        await withDbExec(executor(sql), () =>
          saveAgentHarnessSession({
            id: sessionId,
            harnessName: "test",
            threadId: `${prefix}:thread`,
            runId: `${prefix}:run`,
            status: "idle",
            ownerEmail: "owner@example.com",
            orgId: prefix,
          }),
        );
        let observedSignal: AbortSignal | undefined;
        let resolveSignalReady!: () => void;
        const signalReady = new Promise<void>((resolve) => {
          resolveSignalReady = resolve;
        });
        const stop = vi.fn(async () => undefined);
        const nativeSession: AgentHarnessSession = {
          id: `${prefix}:native-session`,
          streamTurn(input) {
            observedSignal = input.abortSignal;
            resolveSignalReady();
            return (async function* () {
              await new Promise<void>((resolve, reject) => {
                if (input.abortSignal?.aborted) {
                  reject(input.abortSignal.reason);
                  return;
                }
                input.abortSignal?.addEventListener("abort", resolve, {
                  once: true,
                });
              });
              yield { type: "done" };
            })();
          },
          stop,
        };
        const adapter: AgentHarnessAdapter = {
          name: "test",
          label: "Test",
          description: "Integration test harness",
          capabilities: {
            sandbox: false,
            resumable: true,
            approvals: true,
            hostTools: false,
            fileEvents: false,
          },
          createSession: async () => nativeSession,
        };
        registerLiveAgentHarnessSession({
          sessionId,
          adapter,
          session: nativeSession,
          ownerEmail: "owner@example.com",
          orgId: prefix,
        });

        const followUp = sendAgentHarnessFollowUp({
          runId: `${prefix}:run`,
          prompt: "wait for a stop from another worker",
          scope: { ownerEmail: "owner@example.com", orgId: prefix },
        });
        try {
          await signalReady;
          const stopped = await runWorker(
            "harness-follow-up-stop",
            sessionId,
            "unused",
            `${prefix}:stop-worker`,
            "unused",
            "unused",
          );
          expect(stopped.exitCode).toBe(0);
          expect(
            workerJson<{ status: string; claimId: string | null }>(stopped),
          ).toEqual({
            status: "stopped",
            claimId: null,
          });
          await expect(followUp).resolves.toMatchObject({
            ok: false,
            errorCode: "unavailable",
            session: { status: "stopped" },
          });
          expect(observedSignal?.aborted).toBe(true);
          expect(stop).toHaveBeenCalledOnce();
        } finally {
          try {
            const latest = await withDbExec(executor(sql), () =>
              getAgentHarnessSession(sessionId),
            );
            if (latest?.status === "running") {
              await withDbExec(executor(sql), () =>
                markAgentHarnessSessionStopped(sessionId, "stopped"),
              );
            }
            await followUp.catch(() => undefined);
          } finally {
            releaseLiveAgentHarnessSession(sessionId, nativeSession);
          }
        }
      }, 4);
    }, 45_000);

    it("serializes independent workers and rejects the old generation after takeover", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:thread`;
        const turnId = `${prefix}:turn`;
        const candidates = await Promise.all([
          runWorker("claim", threadId, turnId, `${prefix}:run-a`),
          runWorker("claim", threadId, turnId, `${prefix}:run-b`),
        ]);
        const decoded = candidates.map((candidate) => ({
          candidate,
          payload: workerJson<{
            fence?: ExecutionFence;
            code?: string;
          }>(candidate),
        }));
        const winner = decoded.find(({ payload }) => payload.fence);
        const loser = decoded.find(({ payload }) => payload.code);
        expect(winner?.candidate.exitCode).toBe(0);
        expect(loser?.candidate.exitCode).toBe(3);
        expect(loser?.payload.code).toBe("turn_execution_lease_busy");
        const firstFence = winner!.payload.fence!;
        await keepLeaseLive(sql, threadId, turnId);

        const stillBusy = await runWorker(
          "claim",
          threadId,
          turnId,
          `${prefix}:run-c`,
        );
        expect(stillBusy.exitCode).toBe(3);
        expect(workerJson<{ code: string }>(stillBusy).code).toBe(
          "turn_execution_lease_busy",
        );

        await forceLeaseExpiry(sql, threadId, turnId);
        const recovery = await runWorker(
          "claim",
          threadId,
          turnId,
          `${prefix}:run-d`,
        );
        expect(recovery.exitCode).toBe(0);
        const secondFence = workerJson<{ fence: ExecutionFence }>(
          recovery,
        ).fence;
        expect(BigInt(secondFence.generation)).toBe(
          BigInt(firstFence.generation) + 1n,
        );

        const staleWrite = await runWorker(
          "stale-write",
          threadId,
          turnId,
          "unused",
          "unused",
          JSON.stringify(firstFence),
        );
        expect(staleWrite.exitCode).toBe(1);
        expect(workerJson<{ code: string }>(staleWrite).code).toBe(
          "stale_execution_fence",
        );
        const staleEvents = await sql`
        SELECT seq FROM agent_run_events WHERE run_id = ${firstFence.runId} AND seq = 77
      `;
        expect(staleEvents).toHaveLength(0);
      });
    }, 45_000);

    it("rejects a live worker's first write after its lease is taken over", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:live-worker-thread`;
        const turnId = `${prefix}:live-worker-turn`;
        const runId = `${prefix}:live-worker-run`;
        const worker = startBarrierWorker(
          "wait-stale-write",
          threadId,
          turnId,
          runId,
        );
        try {
          const ready = await worker.ready;
          const oldFence = ready.fence as ExecutionFence;
          expect(oldFence.runId).toBe(runId);

          await forceLeaseExpiry(sql, threadId, turnId);
          const successorFence = await claimInProcess(
            sql,
            threadId,
            turnId,
            `${prefix}:live-worker-successor`,
          );
          expect(BigInt(successorFence.generation)).toBe(
            BigInt(oldFence.generation) + 1n,
          );

          worker.child.stdin.write("continue\n");
          const stopped = await worker.closed;
          expect(stopped.exitCode).toBe(1);
          expect(workerJson(stopped)).toMatchObject({
            code: "stale_execution_fence",
          });
          const staleEvents = await sql`
            SELECT seq FROM agent_run_events
            WHERE run_id = ${runId} AND seq = 77
          `;
          expect(staleEvents).toHaveLength(0);
        } finally {
          await stopBarrierWorker(worker);
        }
      });
    }, 45_000);

    it("rolls back a failed abort and retries terminal persistence across workers", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:abort-thread`;
        const turnId = `${prefix}:abort-turn`;
        const runId = `${prefix}:abort-run`;
        const suffix = randomUUID().replaceAll("-", "");
        const trigger = `abort_event_gate_${suffix}`;
        const sequence = `abort_event_failures_${suffix}`;

        await withDbExec(executor(sql), () =>
          insertRun(runId, threadId, turnId),
        );
        try {
          await sql.unsafe(`CREATE SEQUENCE ${sequence} START WITH 1`);
          await sql.unsafe(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
              IF NEW.run_id = '${runId}'
                AND (NEW.event_data::jsonb ->> 'type') = 'done'
                AND (NEW.event_data::jsonb ->> 'reason') = 'user' THEN
                IF nextval('${sequence}') <= 2 THEN
                  RAISE EXCEPTION 'injected terminal event failure';
                END IF;
              END IF;
              RETURN NEW;
            END $$`);
          await sql.unsafe(`CREATE TRIGGER ${trigger} BEFORE INSERT ON agent_run_events
            FOR EACH ROW EXECUTE FUNCTION ${trigger}()`);

          const failedAttempt = await runWorker(
            "durable-abort",
            threadId,
            turnId,
            runId,
            "user",
          );
          expect(failedAttempt.exitCode).toBe(1);
          const failed = workerJson<{
            error: string;
            aborted?: boolean;
            processId: number;
            databaseBackendPid: number;
          }>(failedAttempt);
          expect(failed.error).toContain("injected terminal event failure");
          expect(failed.aborted).not.toBe(true);

          const [afterFailure] = await sql`
            SELECT status, terminal_reason FROM agent_runs WHERE id = ${runId}
          `;
          expect(afterFailure).toMatchObject({
            status: "running",
            terminal_reason: null,
          });
          const missingTerminal = await sql`
            SELECT seq FROM agent_run_events
            WHERE run_id = ${runId}
              AND (event_data::jsonb ->> 'type') = 'done'
              AND (event_data::jsonb ->> 'reason') = 'user'
          `;
          expect(missingTerminal).toHaveLength(0);

          const retry = await runWorker(
            "durable-abort",
            threadId,
            turnId,
            runId,
            "user",
          );
          expect(retry.exitCode).toBe(0);
          const repaired = workerJson<{
            aborted: boolean;
            processId: number;
            databaseBackendPid: number;
          }>(retry);
          expect(repaired.aborted).toBe(true);
          expect(repaired.processId).not.toBe(failed.processId);
          expect(repaired.databaseBackendPid).not.toBe(
            failed.databaseBackendPid,
          );

          const terminalEvents = await sql`
            SELECT seq, event_data::text AS event_data FROM agent_run_events
            WHERE run_id = ${runId}
              AND (event_data::jsonb ->> 'type') = 'done'
              AND (event_data::jsonb ->> 'reason') = 'user'
          `;
          expect(terminalEvents).toHaveLength(1);
          expect(JSON.parse(terminalEvents[0]!.event_data)).toMatchObject({
            type: "done",
            reason: "user",
          });
        } finally {
          await sql.unsafe(
            `DROP TRIGGER IF EXISTS ${trigger} ON agent_run_events`,
          );
          await sql.unsafe(`DROP FUNCTION IF EXISTS ${trigger}()`);
          await sql.unsafe(`DROP SEQUENCE IF EXISTS ${sequence}`);
        }
      });
    }, 45_000);

    it.each([
      { outcome: "committed", failCheckpoint: false },
      { outcome: "rolled back", failCheckpoint: true },
    ])(
      "keeps durable Stop authoritative when a concurrent checkpoint is $outcome",
      async ({ failCheckpoint }) => {
        await withTestDatabase(async (sql, prefix) => {
          const threadId = `${prefix}:checkpoint-stop-thread`;
          const turnId = `${prefix}:checkpoint-stop-turn`;
          const runId = `${prefix}:checkpoint-stop-run`;
          const checkpointDb = postgres(databaseUrl!, { max: 1 });
          const stopDb = postgres(databaseUrl!, { max: 1 });
          const gateKey = Math.floor(Math.random() * 2_000_000_000) + 1;
          const suffix = randomUUID().replaceAll("-", "");
          const trigger = `checkpoint_stop_gate_${suffix}`;
          let checkpoint: Promise<void> | undefined;
          let stop: Promise<"aborted" | "already_terminal"> | undefined;

          try {
            await createThread("checkpoint-stop@example.com", {
              id: threadId,
            });
            await insertRun(runId, threadId, turnId);
            await sql.unsafe(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
              BEGIN
                IF NEW.id = '${runId}' AND NEW.terminal_reason = 'auto_continue' THEN
                  PERFORM pg_advisory_xact_lock(${gateKey});
                  IF current_setting('agent.harness_fail_checkpoint', true) = 'true' THEN
                    RAISE EXCEPTION 'injected checkpoint transaction failure';
                  END IF;
                END IF;
                RETURN NEW;
              END $$`);
            await sql.unsafe(`CREATE TRIGGER ${trigger} BEFORE UPDATE OF terminal_reason ON agent_runs
              FOR EACH ROW EXECUTE FUNCTION ${trigger}()`);

            if (failCheckpoint) {
              await checkpointDb.unsafe(
                "SET agent.harness_fail_checkpoint = 'true'",
              );
            }
            await sql`SELECT pg_advisory_lock(${gateKey})`;
            const [{ pid: checkpointPid }] =
              await checkpointDb`SELECT pg_backend_pid() AS pid`;
            const [{ pid: stopPid }] =
              await stopDb`SELECT pg_backend_pid() AS pid`;

            checkpoint = withDbExec(executor(checkpointDb), () =>
              persistRunCheckpointEvent(
                runId,
                { type: "auto_continue", reason: "no_progress" },
                "auto_continue",
              ),
            );
            await expect
              .poll(async () => {
                const [activity] = await sql`
                  SELECT wait_event FROM pg_stat_activity WHERE pid = ${checkpointPid}
                `;
                return activity?.wait_event;
              })
              .toBe("advisory");

            stop = withDbExec(executor(stopDb), () =>
              markTurnAborted(threadId, turnId),
            );
            await expect
              .poll(async () => {
                const [activity] = await sql`
                  SELECT ${checkpointPid} = ANY(pg_blocking_pids(${stopPid})) AS blocked
                `;
                return activity?.blocked;
              })
              .toBe(true);

            await sql`SELECT pg_advisory_unlock(${gateKey})`;
            if (failCheckpoint) {
              await expect(checkpoint).rejects.toThrow(
                "injected checkpoint transaction failure",
              );
            } else {
              await expect(checkpoint).resolves.toBeUndefined();
            }
            await expect(stop).resolves.toBe("aborted");

            const [run] = await sql`
              SELECT status, abort_reason, terminal_reason, thread_projection_pending
              FROM agent_runs WHERE id = ${runId}
            `;
            expect(run).toMatchObject({
              status: "aborted",
              abort_reason: "user",
              terminal_reason: "aborted:user",
              thread_projection_pending: false,
            });

            const events = await sql`
              SELECT seq, event_data::jsonb AS event_data
              FROM agent_run_events WHERE run_id = ${runId} ORDER BY seq
            `;
            expect(
              events.some((event) => event.event_data.type === "auto_continue"),
            ).toBe(false);
            expect(
              events.some(
                (event) =>
                  event.event_data.type === "done" &&
                  event.event_data.reason === "done",
              ),
            ).toBe(false);
            expect(events).toHaveLength(1);
            expect(events[0]?.event_data).toMatchObject({
              type: "done",
              reason: "user",
            });
            expect(Number(events[0]?.seq)).not.toBe(
              CHECKPOINT_TERMINAL_EVENT_SEQ,
            );

            const projectedThread = await getThread(threadId);
            expect(projectedThread).toMatchObject({
              threadData: "{}",
              preview: "",
              messageCount: 0,
            });
          } finally {
            await sql`SELECT pg_advisory_unlock(${gateKey})`;
            await Promise.allSettled([checkpoint, stop]);
            await sql.unsafe(`DROP TRIGGER IF EXISTS ${trigger} ON agent_runs`);
            await sql.unsafe(`DROP FUNCTION IF EXISTS ${trigger}()`);
            await Promise.all([checkpointDb.end(), stopDb.end()]);
          }
        });
      },
      45_000,
    );

    it("serializes stale reapers across two PostgreSQL sessions", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:reaper-thread`;
        const turnId = `${prefix}:reaper-turn`;
        const runId = `${prefix}:reaper-run`;
        const staleAt = Date.now() - 60 * 60_000;
        await withDbExec(executor(sql), async () => {
          await insertRun(runId, threadId, turnId, {
            dispatchMode: "background",
            dispatchPayload: JSON.stringify({ prompt: "resume" }),
          });
        });
        await sql`
            UPDATE agent_runs
            SET started_at = ${staleAt}, heartbeat_at = ${staleAt},
                last_progress_at = ${staleAt}
            WHERE id = ${runId}
          `;

        const backendPids: number[] = [];
        let release!: () => void;
        const bothTransactions = new Promise<void>((resolve) => {
          release = resolve;
        });
        const barrierTimeout = setTimeout(release, 10_000);
        const beforeTransaction = async (tx: postgres.Sql) => {
          const rows = await tx`SELECT pg_backend_pid() AS pid`;
          backendPids.push(Number(rows[0]!.pid));
          if (backendPids.length === 2) {
            clearTimeout(barrierTimeout);
            release();
          }
          await bothTransactions;
        };

        fireInternalDispatchMock.mockClear();
        try {
          const results = await withDbExec(
            executor(sql, beforeTransaction),
            () => Promise.all([reapIfStale(runId), reapIfStale(runId)]),
          );

          expect(new Set(backendPids).size).toBe(2);
          expect(results.filter(Boolean)).toHaveLength(1);
          const successors = await sql`
              SELECT id FROM agent_runs
              WHERE thread_id = ${threadId}
                AND COALESCE(turn_id, id) = ${turnId}
                AND id <> ${runId}
                AND status = 'running'
                AND dispatch_mode = 'background'
            `;
          expect(successors).toHaveLength(1);
          await vi.waitFor(() =>
            expect(fireInternalDispatchMock).toHaveBeenCalledTimes(1),
          );
        } finally {
          clearTimeout(barrierTimeout);
          release();
        }
      }, 2);
    }, 45_000);

    it("recovers and projects a checkpointed continuation after its worker dies", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:checkpoint-thread`;
        const turnId = `${prefix}:checkpoint-turn`;
        const runId = `${prefix}:checkpoint-run`;
        const submitted = applySubmittedUserMessage(
          {},
          buildUserMessage({
            text: "Resume the checkpointed turn",
            runId,
            turnId,
          }),
        );
        if (!("repo" in submitted)) {
          throw new Error("Checkpoint test prompt was not submitted");
        }
        const threadMeta = extractThreadMeta(submitted.repo);
        await createThread("checkpoint-recovery@example.com", {
          id: threadId,
          initialData: {
            threadData: JSON.stringify(submitted.repo),
            preview: threadMeta.preview,
            messageCount: submitted.repo.messages.length,
          },
        });

        const crashedWorker = await runWorkerWithTimeout(
          90_000,
          "checkpoint-crash",
          threadId,
          turnId,
          runId,
          "unused-step",
          JSON.stringify({ prompt: "Resume the checkpointed turn" }),
        );
        expect(crashedWorker.exitCode).toBe(83);
        expect(workerJson<{ status: string }>(crashedWorker).status).toBe(
          "checkpointed",
        );

        const checkpointEvents = await sql`
          SELECT seq, event_data::jsonb AS event_data
          FROM agent_run_events WHERE run_id = ${runId} ORDER BY seq
        `;
        expect(checkpointEvents.at(-1)?.event_data).toMatchObject({
          type: "auto_continue",
          reason: "run_timeout",
        });

        const staleAt = Date.now() - 60 * 60_000;
        await sql`
          UPDATE agent_runs
          SET started_at = ${staleAt}, heartbeat_at = ${staleAt},
              last_progress_at = ${staleAt}
          WHERE id = ${runId}
        `;
        await forceLeaseExpiry(sql, threadId, turnId);

        const recoveryWorker = await runWorkerWithEnvironment(
          90_000,
          { AGENT_NATIVE_SELF_DISPATCH_URL: "http://127.0.0.1:1" },
          "stale-reap",
          threadId,
          turnId,
          runId,
        );
        expect(recoveryWorker.exitCode).toBe(0);
        expect(workerJson<{ reaped: boolean }>(recoveryWorker).reaped).toBe(
          false,
        );

        const [repairedRun] = await sql`
          SELECT status, terminal_reason, thread_projection_pending
          FROM agent_runs WHERE id = ${runId}
        `;
        expect(repairedRun).toMatchObject({
          status: "truncated",
          terminal_reason: "run_timeout",
          thread_projection_pending: false,
        });
        const successors = await sql`
          SELECT id, dispatch_payload
          FROM agent_runs
          WHERE thread_id = ${threadId}
            AND COALESCE(turn_id, id) = ${turnId}
            AND id <> ${runId}
            AND status = 'running'
            AND dispatch_mode = 'background'
        `;
        expect(successors).toHaveLength(1);
        expect(
          JSON.parse(String(successors[0]!.dispatch_payload)),
        ).toMatchObject({
          prompt: "Resume the checkpointed turn",
          internalContinuation: true,
          __agentChatRecoveryOfRunId: runId,
        });

        const projectedThread = await getThread(threadId);
        expect(projectedThread).not.toBeNull();
        const projectedMessages = JSON.parse(
          projectedThread!.threadData,
        ).messages;
        expect(
          projectedMessages.filter(
            (entry: any) => (entry.message ?? entry).role === "user",
          ),
        ).toHaveLength(1);
        expect(
          projectedMessages.filter(
            (entry: any) => (entry.message ?? entry).role === "assistant",
          ),
        ).toHaveLength(1);

        await expect(
          withDbExec(executor(sql), () => reapIfStale(runId)),
        ).resolves.toBe(false);
        const successorsAfterRetry = await sql`
          SELECT id FROM agent_runs
          WHERE thread_id = ${threadId}
            AND COALESCE(turn_id, id) = ${turnId}
            AND id <> ${runId}
            AND dispatch_mode = 'background'
        `;
        expect(successorsAfterRetry).toHaveLength(1);
        const finalThread = await getThread(threadId);
        const finalMessages = JSON.parse(finalThread!.threadData).messages;
        expect(
          finalMessages.filter(
            (entry: any) => (entry.message ?? entry).role === "assistant",
          ),
        ).toHaveLength(1);

        const successorId = String(successors[0]!.id);
        const effectId = `${prefix}:checkpoint-recovery-effect`;
        const resumedWorker = await runWorkerWithTimeout(
          60_000,
          "production-loop-resume",
          threadId,
          turnId,
          successorId,
          effectId,
          JSON.stringify({
            replayPolicy: "never",
            providerCallId: `${prefix}:checkpoint-recovery-call`,
          }),
        );
        expect(resumedWorker.exitCode).toBe(0);
        expect(workerJson<{ status: string }>(resumedWorker).status).toBe(
          "completed",
        );

        const [effect] = await sql`
          SELECT effect_count FROM agent_harness_test_effects
          WHERE effect_id = ${effectId}
        `;
        expect(Number(effect?.effect_count)).toBe(1);
        const executionSteps = await sql`
          SELECT status, run_id FROM agent_execution_steps
          WHERE thread_id = ${threadId} AND turn_id = ${turnId}
            AND tool_name = 'test-external-effect'
        `;
        expect(executionSteps).toHaveLength(1);
        const executionStep = executionSteps[0];
        expect(executionStep).toMatchObject({
          status: "completed",
          run_id: successorId,
        });
        const resumedEvents = await sql`
          SELECT event_data::jsonb AS event_data
          FROM agent_run_events
          WHERE run_id = ${successorId}
          ORDER BY seq
        `;
        const toolDoneEvents = resumedEvents.filter(
          (row) => row.event_data.type === "tool_done",
        );
        expect(toolDoneEvents).toHaveLength(1);
        expect(toolDoneEvents[0]?.event_data).toMatchObject({
          result: `Recorded effect ${effectId}`,
        });
      }, 2);
    }, 180_000);

    it("records a late outcome only while its captured lease generation is current", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:late-outcome-thread`;
        const turnId = `${prefix}:late-outcome-turn`;
        const runId = `${prefix}:late-outcome-run`;
        const currentStep = `${prefix}:late-outcome-current-step`;
        const staleStep = `${prefix}:late-outcome-stale-step`;
        const firstFence = await claimInProcess(sql, threadId, turnId, runId);
        const currentIntent = stepIntent(firstFence, currentStep, "never");
        const staleIntent = stepIntent(firstFence, staleStep, "never");
        await withExecutionFence(firstFence, async () => {
          await beginAgentExecutionStep(currentIntent);
          await markAgentExecutionStepDispatched(currentIntent);
          await beginAgentExecutionStep(staleIntent);
          await markAgentExecutionStepDispatched(staleIntent);
        });

        await recordLateAgentExecutionStepOutcome(
          currentIntent,
          JSON.stringify({ result: "saved while still owner" }),
        );
        const [currentReceipt] = await sql`
          SELECT status, result_json FROM agent_execution_steps
          WHERE thread_id = ${threadId} AND turn_id = ${turnId}
            AND step_id = ${currentStep}
        `;
        expect(currentReceipt.status).toBe("completed");
        expect(JSON.parse(currentReceipt.result_json)).toEqual({
          result: "saved while still owner",
        });

        await forceLeaseExpiry(sql, threadId, turnId);
        const recoveryFence = await claimInProcess(
          sql,
          threadId,
          turnId,
          `${prefix}:late-outcome-recovery`,
        );
        expect(BigInt(recoveryFence.generation)).toBe(
          BigInt(firstFence.generation) + 1n,
        );
        await expect(
          recordLateAgentExecutionStepOutcome(
            staleIntent,
            JSON.stringify({ result: "must not commit" }),
          ),
        ).rejects.toMatchObject({ code: "stale_execution_fence" });
        await expect(
          withExecutionFence(recoveryFence, () =>
            recordLateAgentExecutionStepOutcome(
              staleIntent,
              JSON.stringify({ result: "must not commit" }),
            ),
          ),
        ).rejects.toMatchObject({ code: "stale_execution_fence" });
        const [staleReceipt] = await sql`
          SELECT status, result_json FROM agent_execution_steps
          WHERE thread_id = ${threadId} AND turn_id = ${turnId}
            AND step_id = ${staleStep}
        `;
        expect(staleReceipt.status).toBe("dispatched");
        expect(staleReceipt.result_json).toBeNull();
      });
    }, 45_000);

    it("revokes a lease committed while turn cancellation waits for its lock", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const claimDb = postgres(databaseUrl!, { max: 1 });
        const cancelDb = postgres(databaseUrl!, { max: 1 });
        const threadId = `${prefix}:cancel-race-thread`;
        const turnId = `${prefix}:cancel-race-turn`;
        const runId = `${prefix}:cancel-race-run`;
        const gateKey = Math.floor(Math.random() * 2_000_000_000);
        const suffix = randomUUID().replaceAll("-", "");
        const trigger = `cancel_race_gate_${suffix}`;
        let claim: Promise<ExecutionFence> | undefined;
        let cancel: Promise<"aborted" | "already_terminal"> | undefined;
        try {
          await insertRun(runId, threadId, turnId);
          await sql.unsafe(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
              IF NEW.thread_id = '${threadId}' THEN
                PERFORM pg_advisory_xact_lock(${gateKey});
              END IF;
              RETURN NEW;
            END $$`);
          await sql.unsafe(`CREATE TRIGGER ${trigger} BEFORE INSERT OR UPDATE ON agent_execution_leases
            FOR EACH ROW EXECUTE FUNCTION ${trigger}()`);
          await sql`SELECT pg_advisory_lock(${gateKey})`;
          const [{ pid: claimPid }] =
            await claimDb`SELECT pg_backend_pid() AS pid`;
          const [{ pid: cancelPid }] =
            await cancelDb`SELECT pg_backend_pid() AS pid`;

          claim = withDbExec(executor(claimDb), () =>
            claimTurnExecutionLease(threadId, turnId, runId),
          );
          await expect
            .poll(async () => {
              const [row] =
                await sql`SELECT wait_event FROM pg_stat_activity WHERE pid = ${claimPid}`;
              return row.wait_event;
            })
            .toBe("advisory");

          cancel = withDbExec(executor(cancelDb), () =>
            markTurnAborted(threadId, turnId),
          );
          await expect
            .poll(async () => {
              const [row] =
                await sql`SELECT ${claimPid} = ANY(pg_blocking_pids(${cancelPid})) AS blocked`;
              return row.blocked;
            })
            .toBe(true);

          await sql`SELECT pg_advisory_unlock(${gateKey})`;
          const fence = await claim;
          expect(await cancel).toBe("aborted");
          const [run] =
            await sql`SELECT status FROM agent_runs WHERE id = ${runId}`;
          const [lease] =
            await sql`SELECT lease_expires_at <= clock_timestamp() AS expired
            FROM agent_execution_leases WHERE thread_id = ${threadId} AND turn_id = ${turnId}`;
          expect(run.status).toBe("aborted");
          expect(lease.expired).toBe(true);
          await expect(
            withExecutionFence(fence, () =>
              insertRunEvent(
                runId,
                77,
                JSON.stringify({ type: "text", text: "late write" }),
                { requireInserted: true },
              ),
            ),
          ).rejects.toMatchObject({
            name: "AgentRunEventNotPersistedError",
            terminalRun: true,
            cause: { code: "stale_execution_fence" },
          });
        } finally {
          await sql`SELECT pg_advisory_unlock(${gateKey})`;
          await Promise.allSettled([claim, cancel]);
          await sql.unsafe(
            `DROP TRIGGER IF EXISTS ${trigger} ON agent_execution_leases`,
          );
          await sql.unsafe(`DROP FUNCTION IF EXISTS ${trigger}()`);
          await claimDb.end();
          await cancelDb.end();
        }
      });
    }, 45_000);

    it("fences task workers without requiring an agent_runs owner row", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:a2a-task`;
        const turnId = `${prefix}:turn`;
        const firstFence = await claimTaskExecutionLease(
          threadId,
          turnId,
          `${prefix}:worker-a`,
        );

        const [owner] = await sql`
          SELECT id FROM agent_runs WHERE id = ${firstFence.runId}
        `;
        expect(owner).toBeUndefined();
        await renewTaskExecutionLease(firstFence);
        await expect(
          claimTaskExecutionLease(threadId, turnId, `${prefix}:worker-b`),
        ).rejects.toMatchObject({ code: "turn_execution_lease_busy" });

        await forceLeaseExpiry(sql, threadId, turnId);
        const secondFence = await claimTaskExecutionLease(
          threadId,
          turnId,
          `${prefix}:worker-b`,
        );
        expect(BigInt(secondFence.generation)).toBe(
          BigInt(firstFence.generation) + 1n,
        );

        await expect(
          withExecutionFence(firstFence, () =>
            beginAgentExecutionStep(
              stepIntent(firstFence, `${prefix}:stale-step`, "never"),
            ),
          ),
        ).rejects.toMatchObject({ code: "stale_execution_fence" });
        await expect(
          withExecutionFence(secondFence, () =>
            beginAgentExecutionStep(
              stepIntent(secondFence, `${prefix}:current-step`, "never"),
            ),
          ),
        ).resolves.toEqual({ status: "execute", wasDispatched: false });
      });
    }, 45_000);

    it("reclaims intent-only crashes and stops unsafe replay after an effect", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const intentThread = `${prefix}:intent-thread`;
        const intentTurn = `${prefix}:intent-turn`;
        const intentStep = `${prefix}:intent-step`;
        const beforeDispatch = await runWorker(
          "crash-before-dispatch",
          intentThread,
          intentTurn,
          `${prefix}:intent-run`,
          intentStep,
        );
        expect(beforeDispatch.exitCode).toBe(81);
        expect(workerJson(beforeDispatch)).toMatchObject({
          admission: { status: "execute", wasDispatched: false },
        });
        await forceLeaseExpiry(sql, intentThread, intentTurn);
        const intentRecoveryFence = await claimInProcess(
          sql,
          intentThread,
          intentTurn,
          `${prefix}:intent-recovery`,
        );
        const intentRecovery = await withExecutionFence(
          intentRecoveryFence,
          async () => {
            const intent = stepIntent(intentRecoveryFence, intentStep, "never");
            const admission = await beginAgentExecutionStep(intent);
            expect(admission).toEqual({
              status: "execute",
              wasDispatched: false,
            });
            await markAgentExecutionStepDispatched(intent);
            await completeAgentExecutionStep(
              intent,
              JSON.stringify({ result: "saved", completedSideEffect: true }),
            );
            return admission;
          },
        );
        expect(intentRecovery.status).toBe("execute");

        const effectThread = `${prefix}:effect-thread`;
        const effectTurn = `${prefix}:effect-turn`;
        const effectStep = `${prefix}:effect-id`;
        const afterEffect = await runWorker(
          "crash-after-effect",
          effectThread,
          effectTurn,
          `${prefix}:effect-run`,
          effectStep,
        );
        expect(afterEffect.exitCode).toBe(82);
        await forceLeaseExpiry(sql, effectThread, effectTurn);
        const effectRecoveryFence = await claimInProcess(
          sql,
          effectThread,
          effectTurn,
          `${prefix}:effect-recovery`,
        );
        const effectRecovery = await withExecutionFence(
          effectRecoveryFence,
          () =>
            beginAgentExecutionStep(
              stepIntent(effectRecoveryFence, effectStep, "never"),
            ),
        );
        expect(effectRecovery).toEqual({ status: "unknown" });
        const effects = await sql`
        SELECT effect_count FROM agent_harness_test_effects WHERE effect_id = ${effectStep}
      `;
        expect(effects[0]?.effect_count).toBe(1);
      });
    }, 45_000);

    it.each(["never", "retry-safe"] as const)(
      "applies %s replay policy after SIGKILL following the durable dispatch marker",
      async (replayPolicy) => {
        await withTestDatabase(async (sql, prefix) => {
          const threadId = `${prefix}:dispatch-crash-thread`;
          const turnId = `${prefix}:dispatch-crash-turn`;
          const stepId = `${prefix}:dispatch-crash-step`;
          const worker = startBarrierWorker(
            "dispatch-barrier",
            threadId,
            turnId,
            `${prefix}:dispatch-crash-run`,
            stepId,
            replayPolicy,
          );
          try {
            const ready = await worker.ready;
            expect(ready.admission).toMatchObject({
              status: "execute",
              wasDispatched: false,
            });
            const [dispatched] = await sql`
              SELECT status FROM agent_execution_steps
              WHERE thread_id = ${threadId} AND turn_id = ${turnId}
                AND step_id = ${stepId}
            `;
            expect(dispatched.status).toBe("dispatched");

            worker.child.kill("SIGKILL");
            const stopped = await worker.closed;
            expect(stopped.signal).toBe("SIGKILL");
          } finally {
            await stopBarrierWorker(worker);
          }

          const [beforeRecovery] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${stepId}
          `;
          expect(beforeRecovery).toBeUndefined();

          await forceLeaseExpiry(sql, threadId, turnId);
          const recoveryFence = await claimInProcess(
            sql,
            threadId,
            turnId,
            `${prefix}:dispatch-crash-recovery`,
          );
          const intent = stepIntent(recoveryFence, stepId, replayPolicy);
          const admission = await withExecutionFence(recoveryFence, () =>
            beginAgentExecutionStep(intent),
          );

          if (replayPolicy === "never") {
            expect(admission).toEqual({ status: "unknown" });
            return;
          }

          expect(admission).toEqual({
            status: "execute",
            wasDispatched: true,
          });
          await withExecutionFence(recoveryFence, async () => {
            await markAgentExecutionStepDispatched(intent);
            await sql`
              INSERT INTO agent_harness_test_effects (effect_id, effect_count)
              VALUES (${stepId}, 1)
              ON CONFLICT (effect_id) DO UPDATE SET
                effect_count = agent_harness_test_effects.effect_count + 1
            `;
            await completeAgentExecutionStep(
              intent,
              JSON.stringify({ result: "replayed", completedSideEffect: true }),
            );
          });
          const [afterRecovery] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${stepId}
          `;
          expect(afterRecovery.effect_count).toBe(1);
        });
      },
    );

    it.each([
      {
        name: "keeps an unsafe effect unknown after it may have run",
        replayPolicy: "never" as const,
        phase: "after-effect" as const,
        expectedStepStatus: "unknown",
        expectedOutcomeUnknown: true,
        expectedReplayed: false,
        expectedStepOwner: "successor" as const,
      },
      {
        name: "retries a retry-safe action after dispatch but before its effect",
        replayPolicy: "retry-safe" as const,
        phase: "before-effect" as const,
        expectedStepStatus: "completed",
        expectedOutcomeUnknown: false,
        expectedReplayed: false,
        expectedStepOwner: "successor" as const,
      },
      {
        name: "replays a completed receipt when tool_done was not persisted",
        replayPolicy: "never" as const,
        phase: "after-receipt" as const,
        expectedStepStatus: "completed",
        expectedOutcomeUnknown: false,
        expectedReplayed: true,
        expectedStepOwner: "original" as const,
      },
    ])(
      "replays the production run loop across a PostgreSQL process crash: $name",
      async ({
        replayPolicy,
        phase,
        expectedStepStatus,
        expectedOutcomeUnknown,
        expectedReplayed,
        expectedStepOwner,
      }) => {
        await withTestDatabase(async (sql, prefix) => {
          const threadId = `${prefix}:production-loop-thread`;
          const turnId = `${prefix}:production-loop-turn`;
          const originalRunId = `${prefix}:production-loop-run`;
          const stepId = `${prefix}:production-loop-effect`;
          const worker = startBarrierWorker(
            "production-loop-crash",
            threadId,
            turnId,
            originalRunId,
            stepId,
            JSON.stringify({
              replayPolicy,
              providerCallId: `${prefix}:provider-call-before-restart`,
              phase,
            }),
          );
          let originalFence: ExecutionFence | undefined;
          let originalExecutionStepId: string | undefined;
          try {
            const ready = await worker.ready;
            originalFence = ready.fence as ExecutionFence;
            expect(ready.stage).toBe(phase);
            const [dispatched] = await sql`
              SELECT status, run_id, generation FROM agent_execution_steps
              WHERE thread_id = ${threadId} AND turn_id = ${turnId}
                AND tool_name = 'test-external-effect'
            `;
            expect(dispatched).toMatchObject({
              status: phase === "after-receipt" ? "completed" : "dispatched",
              run_id: originalRunId,
              generation: originalFence.generation,
            });
            expect(originalFence).toMatchObject({
              threadId,
              turnId,
              runId: originalRunId,
            });
            const originalEvents = await sql`
              SELECT event_data::jsonb ->> 'type' AS type,
                     event_data::jsonb ->> 'id' AS id,
                     event_data::jsonb ->> 'executionStepId' AS execution_step_id
              FROM agent_run_events
              WHERE run_id = ${originalRunId}
              ORDER BY seq
            `;
            const originalToolStart = originalEvents.find(
              (event) => event.type === "tool_start",
            );
            expect(originalToolStart).toMatchObject({
              id: `${prefix}:provider-call-before-restart`,
            });
            expect(originalToolStart?.execution_step_id).toEqual(
              expect.any(String),
            );
            originalExecutionStepId = String(
              originalToolStart!.execution_step_id,
            );
            expect(
              originalEvents.some((event) => event.type === "tool_done"),
            ).toBe(false);
            if (phase === "after-receipt") {
              expect(dispatched.status).toBe("completed");
            }
            worker.child.kill("SIGKILL");
            const stopped = await worker.closed;
            expect(stopped.signal).toBe("SIGKILL");
          } finally {
            await stopBarrierWorker(worker);
          }

          const [effectBeforeRecovery] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${stepId}
          `;
          expect(effectBeforeRecovery?.effect_count ?? 0).toBe(
            phase === "before-effect" ? 0 : 1,
          );

          const staleAt = Date.now() - 60 * 60_000;
          await sql`
            UPDATE agent_runs
            SET started_at = ${staleAt}, heartbeat_at = ${staleAt},
                last_progress_at = ${staleAt}, in_flight_since = ${staleAt}
            WHERE id = ${originalRunId}
          `;
          await forceLeaseExpiry(sql, threadId, turnId);
          fireInternalDispatchMock.mockClear();
          await expect(reapIfStale(originalRunId, 1)).resolves.toBe(true);
          const successors = await sql`
            SELECT id, status FROM agent_runs
            WHERE thread_id = ${threadId}
              AND COALESCE(turn_id, id) = ${turnId}
              AND id <> ${originalRunId}
              AND dispatch_mode = 'background'
          `;
          expect(successors).toHaveLength(1);
          expect(successors[0]?.status).toBe("running");
          const successorRunId = String(successors[0]!.id);
          expect(successorRunId).not.toBe(originalRunId);
          await vi.waitFor(() =>
            expect(fireInternalDispatchMock).toHaveBeenCalledTimes(1),
          );

          const recovered = await runWorkerWithTimeout(
            60_000,
            "production-loop-resume",
            threadId,
            turnId,
            successorRunId,
            stepId,
            JSON.stringify({
              replayPolicy,
              providerCallId: `${prefix}:provider-call-after-restart`,
            }),
          );
          if (recovered.exitCode !== 0) {
            throw new Error(
              [
                `Production-loop resume worker failed (${recovered.exitCode}): ${recovered.error ?? "unknown error"}`,
                recovered.stderr,
                recovered.stdout,
              ]
                .filter(Boolean)
                .join("\n"),
            );
          }
          const result = workerJson<{
            fence: ExecutionFence;
            providerCallId: string;
            toolDone?: Record<string, unknown>;
            status: string;
          }>(recovered);
          expect(result.status).toBe("completed");
          expect(result.providerCallId).toBe(
            `${prefix}:provider-call-after-restart`,
          );
          expect(result.fence.runId).toBe(successorRunId);
          expect(BigInt(result.fence.generation)).toBeGreaterThan(
            BigInt(originalFence!.generation),
          );

          const [executionStep] = await sql`
            SELECT status, run_id, generation FROM agent_execution_steps
            WHERE thread_id = ${threadId} AND turn_id = ${turnId}
              AND tool_name = 'test-external-effect'
          `;
          expect(executionStep).toMatchObject({
            status: expectedStepStatus,
          });
          if (expectedStepStatus === "completed") {
            if (expectedStepOwner === "successor") {
              expect(executionStep.run_id).toBe(successorRunId);
              expect(String(executionStep.generation)).toBe(
                result.fence.generation,
              );
            } else {
              expect(executionStep.run_id).toBe(originalRunId);
              expect(String(executionStep.generation)).toBe(
                originalFence!.generation,
              );
            }
          }
          expect(result.toolDone?.outcomeUnknown === true).toBe(
            expectedOutcomeUnknown,
          );
          expect(result.toolDone).toMatchObject({
            id: `${prefix}:provider-call-after-restart`,
            executionStepId: originalExecutionStepId,
          });
          expect(result.toolDone?.replayed === true).toBe(expectedReplayed);

          const [effectAfterRecovery] = await sql`
            SELECT effect_count FROM agent_harness_test_effects
            WHERE effect_id = ${stepId}
          `;
          expect(effectAfterRecovery?.effect_count ?? 0).toBe(1);
        });
      },
      75_000,
    );

    it("permits retry-safe replay but keeps a failed receipt commit ambiguous", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const retryThread = `${prefix}:retry-thread`;
        const retryTurn = `${prefix}:retry-turn`;
        const retryStep = `${prefix}:retry-effect`;
        const crashedRetry = await runWorker(
          "crash-after-effect",
          retryThread,
          retryTurn,
          `${prefix}:retry-run`,
          retryStep,
          "retry-safe",
        );
        expect(
          crashedRetry.exitCode,
          crashedRetry.error ?? crashedRetry.stderr,
        ).toBe(82);
        await forceLeaseExpiry(sql, retryThread, retryTurn);
        const retryFence = await claimInProcess(
          sql,
          retryThread,
          retryTurn,
          `${prefix}:retry-recovery`,
        );
        const retryAdmission = await withExecutionFence(
          retryFence,
          async () => {
            const intent = stepIntent(retryFence, retryStep, "retry-safe");
            const admission = await beginAgentExecutionStep(intent);
            expect(admission).toEqual({
              status: "execute",
              wasDispatched: true,
            });
            await markAgentExecutionStepDispatched(intent);
            await sql`
          INSERT INTO agent_harness_test_effects (effect_id, effect_count)
          VALUES (${retryStep}, 1)
          ON CONFLICT (effect_id) DO UPDATE SET
            effect_count = agent_harness_test_effects.effect_count + 1
        `;
            await completeAgentExecutionStep(
              intent,
              JSON.stringify({ result: "retried", completedSideEffect: true }),
            );
            return admission;
          },
        );
        expect(retryAdmission.status).toBe("execute");
        const retryEffects = await sql`
        SELECT effect_count FROM agent_harness_test_effects WHERE effect_id = ${retryStep}
      `;
        expect(retryEffects[0]?.effect_count).toBe(2);

        const failedThread = `${prefix}:failed-thread`;
        const failedTurn = `${prefix}:failed-turn`;
        const failedStep = `${prefix}:failed-step`;
        const failedFence = await claimInProcess(
          sql,
          failedThread,
          failedTurn,
          `${prefix}:failed-run`,
        );
        const failedIntent = stepIntent(failedFence, failedStep, "never");
        await withExecutionFence(failedFence, async () => {
          await beginAgentExecutionStep(failedIntent);
          await markAgentExecutionStepDispatched(failedIntent);
        });
        await sql`SELECT set_config('agent.harness_fail_step', ${failedStep}, false)`;
        await expect(
          withExecutionFence(failedFence, () =>
            completeAgentExecutionStep(
              failedIntent,
              JSON.stringify({ result: "must not commit" }),
            ),
          ),
        ).rejects.toThrow("test receipt commit rejected");
        await sql`SELECT set_config('agent.harness_fail_step', '', false)`;
        const [uncommitted] = await sql`
        SELECT status FROM agent_execution_steps
        WHERE thread_id = ${failedThread} AND turn_id = ${failedTurn} AND step_id = ${failedStep}
      `;
        expect(uncommitted.status).toBe("dispatched");

        await forceLeaseExpiry(sql, failedThread, failedTurn);
        const failedRecoveryFence = await claimInProcess(
          sql,
          failedThread,
          failedTurn,
          `${prefix}:failed-recovery`,
        );
        const failedAdmission = await withExecutionFence(
          failedRecoveryFence,
          () =>
            beginAgentExecutionStep(
              stepIntent(failedRecoveryFence, failedStep, "never"),
            ),
        );
        expect(failedAdmission).toEqual({ status: "unknown" });
      });
    }, 45_000);

    it("returns the committed run receipt after the admitting process dies before acknowledgement", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:lost-ack-thread`;
        const messageId = `${prefix}:lost-ack-message`;
        const actor: QueuedSubmissionActor = {
          email: "lost-ack-owner@example.com",
          anonymous: false,
        };
        const message: QueuedMessage = {
          id: messageId,
          threadId,
          text: "Persist this request once",
        };
        await createThread(actor.email, { id: threadId });
        await mutateThreadQueuedMessages(
          threadId,
          { type: "append", message },
          { actor },
        );
        const queuedReceipt = await getQueuedSubmissionReceipt(
          threadId,
          messageId,
        );
        if (!queuedReceipt)
          throw new Error("Queued receipt disappeared before claim");
        await mutateThreadQueuedMessages(threadId, {
          type: "claimFromInbox",
          receipt: queuedReceipt,
          claimId: "lost-ack-promoter",
        });

        const submittedRunId = `${prefix}:lost-ack-run`;
        const worker = startBarrierWorker(
          "queue-submit-ack-barrier",
          threadId,
          `${prefix}:lost-ack-turn`,
          submittedRunId,
          messageId,
          JSON.stringify({
            message,
            claimId: "lost-ack-promoter",
            actor,
          }),
        );
        try {
          await expect(worker.ready).resolves.toMatchObject({
            committed: true,
          });
          await expect(
            getQueuedSubmissionReceipt(threadId, messageId),
          ).resolves.toMatchObject({
            state: "submitted",
            submittedRunId,
          });

          worker.child.kill("SIGKILL");
          const lostAcknowledgement = await worker.closed;
          expect(lostAcknowledgement.signal).toBe("SIGKILL");
        } finally {
          await stopBarrierWorker(worker);
        }

        const retryRunId = `${prefix}:lost-ack-retry`;
        expect(retryRunId).not.toBe(submittedRunId);
        const committedThread = await getThread(threadId);
        expect(committedThread).not.toBeNull();
        const retryAdmission = applySubmittedUserMessage(
          JSON.parse(committedThread!.threadData),
          buildUserMessage({
            text: message.text,
            runId: retryRunId,
            queuedMessageId: messageId,
          }),
          { id: messageId, claimId: "lost-ack-promoter" },
        );
        expect(retryAdmission).toMatchObject({ status: "already_claimed" });

        const retryReceipt = await getQueuedSubmissionReceipt(
          threadId,
          messageId,
        );
        expect(retryReceipt).toMatchObject({
          state: "submitted",
          submittedRunId,
        });
        const finalThread = await getThread(threadId);
        expect(finalThread).not.toBeNull();
        const finalRepo = JSON.parse(finalThread!.threadData);
        expect(
          finalRepo.messages.filter((entry: any) => {
            const stored = entry?.message ?? entry;
            return (
              stored?.role === "user" &&
              stored.metadata?.custom?.agentNativeQueuedMessageId === messageId
            );
          }),
        ).toHaveLength(1);
      });
    }, 45_000);

    it("rejects a stale queued-message promoter after cross-process claim takeover", async () => {
      await withTestDatabase(async (sql, prefix) => {
        const threadId = `${prefix}:queue-thread`;
        const messageId = `${prefix}:queue-message`;
        const actor: QueuedSubmissionActor = {
          email: "queue-owner@example.com",
          anonymous: false,
        };
        const message: QueuedMessage = {
          id: messageId,
          threadId,
          text: "Deliver this queued prompt once",
        };
        await createThread(actor.email, { id: threadId });
        await mutateThreadQueuedMessages(
          threadId,
          { type: "append", message },
          { actor },
        );
        const initialReceipt = await getQueuedSubmissionReceipt(
          threadId,
          messageId,
        );
        if (!initialReceipt)
          throw new Error("Queued receipt disappeared before claim");
        await mutateThreadQueuedMessages(threadId, {
          type: "claimFromInbox",
          receipt: initialReceipt,
          claimId: "stalled-promoter",
        });

        const stalled = startBarrierWorker(
          "queue-submit",
          threadId,
          `${prefix}:turn`,
          `${prefix}:stalled-run`,
          messageId,
          JSON.stringify({
            message,
            claimId: "stalled-promoter",
            actor,
          }),
        );
        try {
          await stalled.ready;

          const beforeTakeover = await getThread(threadId);
          expect(beforeTakeover).not.toBeNull();
          const expiredRepo = JSON.parse(beforeTakeover!.threadData);
          const queued = expiredRepo.queuedMessages.find(
            (candidate: QueuedMessage) => candidate.id === messageId,
          );
          expect(queued?.promotionClaim?.id).toBe("stalled-promoter");
          queued.promotionClaim.expiresAt = Date.now() - 1;
          const expired = await sql`
            UPDATE chat_threads
            SET thread_data = ${JSON.stringify(expiredRepo)},
                updated_at = ${beforeTakeover!.updatedAt + 1}
            WHERE id = ${threadId} AND updated_at = ${beforeTakeover!.updatedAt}
          `;
          expect(expired.count).toBe(1);

          const replacementReceipt = await getQueuedSubmissionReceipt(
            threadId,
            messageId,
          );
          if (!replacementReceipt)
            throw new Error("Queued receipt disappeared before replacement");
          const replacementClaim = await mutateThreadQueuedMessages(threadId, {
            type: "claimFromInbox",
            receipt: replacementReceipt,
            claimId: "replacement-promoter",
          });
          expect(replacementClaim?.claimedMessage?.promotionClaim?.id).toBe(
            "replacement-promoter",
          );

          const replacementRunId = `${prefix}:replacement-run`;
          const currentThread = await getThread(threadId);
          expect(currentThread).not.toBeNull();
          const userMessage = buildUserMessage({
            text: message.text,
            runId: replacementRunId,
            queuedMessageId: messageId,
          });
          let submissionFailure: string | undefined;
          const winnerSaved = await updateThreadData(
            threadId,
            "{}",
            currentThread!.title,
            currentThread!.preview,
            currentThread!.messageCount,
            {
              transformThreadData: (threadData) => {
                const result = applySubmittedUserMessage(
                  JSON.parse(threadData || "{}"),
                  userMessage,
                  {
                    id: messageId,
                    claimId: "replacement-promoter",
                    now: Date.now(),
                  },
                );
                if (!("repo" in result)) {
                  submissionFailure = result.status;
                  return threadData;
                }
                const meta = extractThreadMeta(result.repo);
                return {
                  threadData: JSON.stringify(result.repo),
                  preview: meta.preview || currentThread!.preview,
                };
              },
              afterUpdate: async (tx) => {
                if (submissionFailure) return;
                await markQueuedSubmissionSubmitted(tx, {
                  threadId,
                  messageId,
                  runId: replacementRunId,
                  actor,
                  message,
                });
              },
            },
          );
          expect(winnerSaved).toBe(true);
          expect(submissionFailure).toBeUndefined();

          stalled.child.stdin.write("continue\n");
          const stalledResult = await stalled.closed;
          expect(stalledResult.exitCode).toBe(0);
          expect(
            workerJson<{ status: string; updated: boolean }>(stalledResult),
          ).toMatchObject({ status: "already_claimed", updated: false });

          await expect(
            getQueuedSubmissionReceipt(threadId, messageId),
          ).resolves.toMatchObject({
            state: "submitted",
            submittedRunId: replacementRunId,
          });
          const finalThread = await getThread(threadId);
          expect(finalThread).not.toBeNull();
          expect(finalThread?.preview).toBe(message.text);
          expect(finalThread?.title).toBe(message.text);
          const finalRepo = JSON.parse(finalThread!.threadData);
          expect(
            finalRepo.messages.filter((entry: any) => {
              const stored = entry?.message ?? entry;
              return (
                stored?.role === "user" &&
                stored.metadata?.custom?.agentNativeQueuedMessageId ===
                  messageId
              );
            }),
          ).toHaveLength(1);
        } finally {
          await stopBarrierWorker(stalled);
        }
      });
    }, 45_000);
  },
);
