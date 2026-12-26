import { createHmac } from "node:crypto";

import { getAppConfig } from "../app-config/index.js";
import {
  MAX_BACKGROUND_RUN_CONTINUATIONS,
  TURN_RUN_LEDGER_SLACK,
} from "../app-config/run-lifecycle-invariants.js";
import {
  isArtifactReceipt,
  type ArtifactReceipt,
} from "../artifacts/detect.js";
import type { DbExec } from "../db/client.js";
import {
  getDbExec,
  getScopedDbExec,
  getScopedTransactionDbExec,
} from "../db/client.js";
import {
  ensureColumnExists,
  ensureIndexExists,
  ensureTableExists,
} from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import { fromMigrationEntries } from "../db/versioned-store-migrations.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import { automationRecoveryMessagesForLocale } from "../localization/automation-recovery-messages.js";
import {
  lockAndAssertServicePrincipalMayStartRun,
  prepareServicePrincipalRunStart,
  recordServicePrincipalDenial,
} from "../org/service-principal-guard.js";
import { getSecretEncryptionKey } from "../secrets/crypto.js";
import { platformWaitUntil } from "../server/background-work.js";
import { captureError } from "../server/capture-error.js";
import { runWithRequestContext } from "../server/request-context.js";
import {
  assertNoInlineImageBytes,
  stripInlineBytes,
  stripInlineBytesFromJson,
} from "../shared/inline-bytes.js";
import {
  EXECUTION_LEASE_LOST_ABORT_REASON,
  EXECUTION_LEASE_LOST_ERROR,
  isRequestedStopAbortReason,
} from "./abort-reasons.js";
import {
  approvalKeyForHistory,
  approvalKeyForPrivateHistory,
  PRIVATE_APPROVAL_UNAVAILABLE,
} from "./approval-key.js";
import {
  admitAutoContinue,
  admitManualContinue,
  type ContinueRefusalCode,
  type ContinueTrigger,
} from "./auto-continue.js";
import { AGENT_CHAT_RECOVERY_OF_RUN_FIELD } from "./durable-background.js";
import {
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "./engine/credential-errors.js";
import {
  currentExecutionFence,
  currentExecutionFenceForScope,
  ExecutionFenceError,
  MissingExecutionFenceError,
  lockAndAssertCurrentExecutionFences,
  ownsLapsedTurnLease,
  StaleExecutionFenceError,
  type ExecutionFence,
  withFencedExecutionWrite,
} from "./execution-fence.js";
import { resolvePrivateSafeError } from "./run-errors.js";
import {
  AGENT_RUN_MIGRATIONS,
  AGENT_RUN_MIGRATIONS_TABLE,
} from "./run-migrations.js";
import { lockThreadRunSlot } from "./run-slot-lock.js";
import {
  trackRunTerminal,
  type RunTerminalTrackingFields,
} from "./run-terminal-tracking.js";
import {
  ensureAgentToolApprovalTable,
  getPendingCurrentTurnApprovals,
  hasPendingCurrentTurnApproval,
} from "./tool-approval-store.js";
import {
  isConsistentToolCallInputFingerprint,
  isUnavailableToolCallInput,
  toolCallInputFingerprint,
} from "./tool-call-journal.js";
import { CONTINUATION_REASONS, isContinuationTerminalReason } from "./types.js";
import type {
  A2APeerApproval,
  AgentChatEvent,
  ContinuationReason,
  RunEvent,
} from "./types.js";
import { readWriteReceipt } from "./write-receipts.js";

export const RUN_STALE_MS = 15_000;

export const BACKGROUND_RUN_STALE_MS = 90_000;

export const BACKGROUND_PROCESSING_RUN_STALE_MS = 45_000;

export const STALE_RUN_ERROR_EVENT = {
  type: "error",
  error:
    "The agent stopped before it could finish. It may have hit a server timeout or the worker may have been interrupted.",
  errorCode: "stale_run",
  recoverable: true,
  details:
    "The run heartbeat stopped while the run was still marked running. Partial output and tool calls were preserved when available.",
} as const;

export const STALE_RUN_TERMINAL_REASON = `error:${STALE_RUN_ERROR_EVENT.errorCode}`;

const CONTINUATION_TERMINAL_EVENT_REASONS = [
  "auto_continue",
  ...CONTINUATION_REASONS,
] as const;

export const UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT = {
  type: "error",
  error:
    "The agent run was handed off to a background worker that never started. It was recovered so you can try again.",
  errorCode: "background_worker_never_started",
  recoverable: true,
  details:
    "A background-dispatched run was acknowledged (HTTP 202) but its worker never claimed the run, so no progress was produced. The run was reaped early (it had no live worker to protect) so the turn can be retried.",
} as const;

export const CLAIMED_BACKGROUND_WORKER_FAILED_ERROR_EVENT = {
  type: "error",
  error:
    "The background agent worker stopped before it could start the turn. You can retry from the preserved chat context.",
  errorCode: "background_worker_failed",
  recoverable: true,
  details:
    "The durable background worker claimed the run but threw during setup before it could emit agent events.",
} as const;

export const RUN_RECORD_MISSING_ERROR_EVENT = {
  type: "error",
  error:
    "The agent run record is no longer available, so this turn could not be confirmed as finished. Retry if the result is missing.",
  errorCode: "run_record_missing",
  recoverable: true,
  details:
    "No agent_runs row existed for this run when the live connection last checked, and no terminal event was persisted for it. The run may have completed before its record was pruned.",
} as const;

export const UNKNOWN_RUN_STATUS_ERROR_EVENT = {
  type: "error",
  error:
    "The agent run ended in a state this app does not recognize, so the result could not be confirmed. Retry if the result is missing.",
  errorCode: "unknown_run_status",
  recoverable: true,
  details:
    "The run row left 'running' with a status the live connection has no terminal event for. Partial output and tool calls were preserved when available.",
} as const;

export const RUN_TERMINAL_LOOKUP_FAILED_ERROR_EVENT = {
  type: "error",
  error:
    "The agent run's final state could not be read, so this turn could not be confirmed as finished. Retry if the result is missing.",
  errorCode: "run_terminal_lookup_failed",
  recoverable: true,
  details:
    "Reading the run's last persisted terminal event failed. The run may have completed; its outcome is unknown to this connection rather than known to be absent.",
} as const;

export const TERMINAL_EVENT_UNREADABLE_ERROR_EVENT = {
  type: "error",
  error:
    "The agent run finished, but its final event could not be read, so the result could not be confirmed. Retry if the result is missing.",
  errorCode: "terminal_event_unreadable",
  recoverable: true,
  details:
    "Every persisted terminal event for this run failed to parse. Without this, the run stayed 'running' while the terminal-event exclusion kept the stale reaper away from it.",
} as const;

export const RUN_RECORD_MISSING_GRACE_MS = 15_000;

export const UNCLAIMED_BACKGROUND_RUN_GRACE_MS = 25_000;

export const UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS = 5 * 60_000;

/**
 * Tick interval for the DEDICATED fast redispatch sweep in
 * agent-chat-plugin.ts (distinct from that file's general-purpose 2-minute
 * orphan/reap sweep). Only attempts redispatch for rows still inside
 * `UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS` — it never reaps, so it
 * cannot race the loud-failure fallback onto an earlier trigger.
 *
 * This constant exists because the general sweep's 2-minute cadence puts the
 * FIRST redispatch attempt uncomfortably close to (and on a slow tick, past)
 * `BACKGROUND_FOLLOW_IDLE_TIMEOUT_MS` (150s, agent-chat-adapter.ts) — the
 * client following a deferred successor would give up and report a fatal
 * error for a turn the server was silently about to recover. The whole
 * budget is a derived chain, each bound following from the one before it:
 *
 *   UNCLAIMED_BACKGROUND_RUN_GRACE_MS        (25s)  row must look abandoned
 * + UNCLAIMED_BACKGROUND_RUN_FAST_SWEEP_MS   (20s)  worst-case tick latency
 * = ~45s worst-case time-to-first-redispatch-attempt, ~65s to a second
 *   attempt if the first fails — both comfortably under the client's 150s
 *   idle timeout, which additionally no longer counts a known-deferred row
 *   against its idle window at all (see `awaitingRedispatch` surfaced by
 *   `/runs/active` and consumed by the client follow loop).
 * < BACKGROUND_FOLLOW_IDLE_TIMEOUT_MS       (150s) client's own backstop
 * < UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS (300s) hard, unresettable
 *   ceiling — untouched by this constant — past which the slow sweep's
 *   existing loud reap (`background_worker_never_started`) still fires.
 */
export const UNCLAIMED_BACKGROUND_RUN_FAST_SWEEP_MS = 20_000;

const NO_RUNNING_RUNS_CACHE_MS = 5_000;

let _noRunningRunsUntil = 0;

export function __resetNoRunningRunsProbeForTests(): void {
  _noRunningRunsUntil = 0;
}

/**
 * Whether any agent run is still running. A "no" is cached for a few seconds
 * because hot paths probe on every request; `fresh` skips that cache for a
 * caller about to act on the answer.
 */
export async function hasRunningRuns(
  options: { fresh?: boolean } = {},
): Promise<boolean> {
  if (!options.fresh && Date.now() < _noRunningRunsUntil) return false;
  const { rows } = await getDbExec().execute({
    sql: `SELECT id FROM agent_runs WHERE status = 'running' LIMIT 1`,
    args: [],
  });
  if ((rows?.length ?? 0) > 0) {
    _noRunningRunsUntil = 0;
    return true;
  }
  _noRunningRunsUntil = Date.now() + NO_RUNNING_RUNS_CACHE_MS;
  return false;
}

export function resolveTurnRunLedgerBudget(): number {
  return MAX_BACKGROUND_RUN_CONTINUATIONS + TURN_RUN_LEDGER_SLACK;
}

export function turnRunLedgerExhausted(turnRunCount: number): boolean {
  return turnRunCount >= resolveTurnRunLedgerBudget();
}

/**
 * Circuit breaker for a DETERMINISTIC dead-on-arrival loop: some request
 * shapes make the worker hang almost immediately every single time (e.g. an
 * un-timed-out provider fetch that blocks the event loop) rather than merely
 * hitting a transient blip. Because `attemptStaleRunRecovery` replays the
 * SAME captured `dispatch_payload` on every successor (never a fresh
 * request), such a turn was retrying an unwinnable request up to
 * `resolveTurnRunLedgerBudget()` (25) times — ~25 * 53s ≈ 22 minutes,
 * each cycle re-billing the full input context — before finally giving up.
 * Confirmed live in prod (assets: one turn cycled 24x, each attempt an
 * identical ~32K-token request that made a token of real progress around
 * ~8s in then went completely silent for the rest of its life until the 45s
 * reap). Stop recovering after this many CONSECUTIVE stale_run reaps that
 * each made near-zero real progress — a single blip never trips it (needs
 * 3 in a row), and a run that's genuinely grinding through long work right
 * up to its heartbeat window is untouched (see `hasNoForwardProgress`).
 */
const STALE_RUN_RECOVERY_CONSECUTIVE_NO_PROGRESS_LIMIT = 3;

const STALE_RUN_RECOVERY_NO_PROGRESS_WINDOW_MS = 20_000;

export const STALE_RUN_RECOVERY_MAX_SUCCESSORS_PER_TURN = 3;

export type AgentTurnInitiator = {
  email: string;
  authUserId?: string | null;
  orgId?: string | null;
  orgScope?: "personal" | null;
  anonymous: boolean;
};

export class AgentTurnInitiatorMismatchError extends Error {
  constructor(threadId: string, turnId: string) {
    super(
      `Agent turn ${turnId} in thread ${threadId} belongs to another initiator`,
    );
    this.name = "AgentTurnInitiatorMismatchError";
  }
}

export class AgentTurnInitiatorUnavailableError extends Error {
  constructor(threadId: string, turnId: string) {
    super(
      `Agent turn ${turnId} in thread ${threadId} has no persisted initiator`,
    );
    this.name = "AgentTurnInitiatorUnavailableError";
  }
}

export const agentRunsStore = defineStore({
  id: "agent_runs",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const agentRunsCreateSql = `
        CREATE TABLE IF NOT EXISTS agent_runs (
          id TEXT PRIMARY KEY,
          thread_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'running',
          abort_reason TEXT,
          started_at BIGINT NOT NULL,
          completed_at BIGINT,
          heartbeat_at BIGINT,
          last_progress_at BIGINT,
          turn_id TEXT,
          error_code TEXT,
          error_detail TEXT,
          terminal_reason TEXT,
          dispatch_mode TEXT,
          diag_stage TEXT,
          dispatch_payload TEXT,
          peak_rss_mb BIGINT,
          continuation_order BIGINT,
          thread_projection_pending BOOLEAN NOT NULL DEFAULT FALSE,
          thread_projection_retry_order BIGINT,
          thread_projection_error_code TEXT
        )
      `;
        const agentRunEventsCreateSql = `
        CREATE TABLE IF NOT EXISTS agent_run_events (
          run_id TEXT NOT NULL,
          seq BIGINT NOT NULL,
          event_at BIGINT,
          event_data TEXT NOT NULL,
          PRIMARY KEY (run_id, seq)
        )
      `;
        const agentRunOutcomeDailyCreateSql = `
        CREATE TABLE IF NOT EXISTS agent_run_outcome_daily (
          day TEXT NOT NULL,
          status TEXT NOT NULL,
          terminal_reason TEXT NOT NULL DEFAULT '',
          run_count BIGINT NOT NULL DEFAULT 0,
          PRIMARY KEY (day, status, terminal_reason)
        )
      `;
        const agentToolLedgerCreateSql = `
        CREATE TABLE IF NOT EXISTS agent_tool_ledger (
          thread_id TEXT NOT NULL,
          tool_key TEXT NOT NULL,
          result_summary TEXT NOT NULL,
          result_is_string BOOLEAN,
          artifacts_json TEXT,
          chat_ui_result_json TEXT,
          completed_at BIGINT NOT NULL,
          PRIMARY KEY (thread_id, tool_key)
        )
      `;
        const agentTurnInitiatorsCreateSql = `
        CREATE TABLE IF NOT EXISTS agent_turn_initiators (
          thread_id TEXT NOT NULL,
          turn_id TEXT NOT NULL,
          principal_email TEXT NOT NULL,
          auth_user_id TEXT,
          org_id TEXT,
          org_scope TEXT,
          is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
          first_run_id TEXT NOT NULL,
          created_at BIGINT NOT NULL,
          PRIMARY KEY (thread_id, turn_id)
        )
      `;

        await ensureTableExists("agent_runs", agentRunsCreateSql);
        for (const [col, colType] of [
          ["heartbeat_at", "BIGINT"],
          ["abort_reason", "TEXT"],
          ["last_progress_at", "BIGINT"],
          ["turn_id", "TEXT"],
          ["error_code", "TEXT"],
          ["error_detail", "TEXT"],
          ["terminal_reason", "TEXT"],
          ["dispatch_mode", "TEXT"],
          ["diag_stage", "TEXT"],
          ["worker_stage", "TEXT"],
          ["peak_rss_mb", "BIGINT"],
          ["dispatch_payload", "TEXT"],
          ["in_flight_since", "BIGINT"],
          ["continuation_order", "BIGINT"],
          ["auto_continue_of", "TEXT"],
          ["thread_projection_pending", "BOOLEAN NOT NULL DEFAULT FALSE"],
          ["thread_projection_retry_order", "BIGINT"],
          ["thread_projection_error_code", "TEXT"],
        ] as const) {
          await ensureColumnExists(
            "agent_runs",
            col,
            `ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS ${col} ${colType}`,
          );
        }
        await ensureTableExists("agent_run_events", agentRunEventsCreateSql);
        await ensureTableExists(
          "agent_turn_initiators",
          agentTurnInitiatorsCreateSql,
        );
        await ensureColumnExists(
          "agent_run_events",
          "event_at",
          `ALTER TABLE agent_run_events ADD COLUMN IF NOT EXISTS event_at BIGINT`,
        );
        await ensureTableExists("agent_tool_ledger", agentToolLedgerCreateSql);
        await ensureColumnExists(
          "agent_tool_ledger",
          "artifacts_json",
          `ALTER TABLE agent_tool_ledger ADD COLUMN IF NOT EXISTS artifacts_json TEXT`,
        );
        await ensureColumnExists(
          "agent_tool_ledger",
          "chat_ui_result_json",
          `ALTER TABLE agent_tool_ledger ADD COLUMN IF NOT EXISTS chat_ui_result_json TEXT`,
        );
        await ensureColumnExists(
          "agent_tool_ledger",
          "result_is_string",
          `ALTER TABLE agent_tool_ledger ADD COLUMN IF NOT EXISTS result_is_string BOOLEAN`,
        );
        await ensureTableExists(
          "agent_run_outcome_daily",
          agentRunOutcomeDailyCreateSql,
        );
      },
    },
    {
      name: "widen-bigint",
      run: async () => {
        await widenIntColumnsToBigInt("agent_runs", [
          "started_at",
          "completed_at",
          "heartbeat_at",
          "last_progress_at",
          "in_flight_since",
          "continuation_order",
        ]);
        await widenIntColumnsToBigInt("agent_run_events", ["event_at"]);
        await widenIntColumnsToBigInt("agent_tool_ledger", ["completed_at"]);
      },
    },
    ...fromMigrationEntries(AGENT_RUN_MIGRATIONS_TABLE, AGENT_RUN_MIGRATIONS),
    {
      name: "thread-projection-retry-quarantine-runtime-schema",
      // Stands in for legacy v9–v11, which a local boot skips: a database
      // whose baseline was already recorded never re-runs the baseline's
      // column ensures either, so this entry must create every column it
      // touches before the index that reads them. The retry_order backfill
      // does not belong here: a database that already recorded this entry
      // never runs an edited body again, so the backfill lives in the
      // append-only repair entry at the end of this list.
      run: async (exec) => {
        await ensureColumnExists(
          "agent_runs",
          "thread_projection_pending",
          "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS thread_projection_pending BOOLEAN NOT NULL DEFAULT FALSE",
        );
        await ensureColumnExists(
          "agent_runs",
          "thread_projection_retry_order",
          "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS thread_projection_retry_order BIGINT",
        );
        await exec.execute({
          sql: "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS thread_projection_error_code TEXT",
        });
        await exec.execute({
          sql: "CREATE SEQUENCE IF NOT EXISTS agent_run_projection_retry_order_seq",
        });
        await exec.execute({
          sql: `CREATE INDEX IF NOT EXISTS agent_runs_thread_projection_retry_order_idx
                ON agent_runs (thread_projection_retry_order ASC NULLS FIRST, completed_at ASC, id ASC)
                WHERE thread_projection_pending IS TRUE`,
        });
      },
    },
    {
      name: "agent-run-harness-transcript-order-runtime-schema",
      run: async (exec) => {
        await ensureColumnExists(
          "agent_run_events",
          "transcript_order",
          "ALTER TABLE agent_run_events ADD COLUMN IF NOT EXISTS transcript_order BIGINT",
        );
        await exec.execute({
          sql: `CREATE OR REPLACE FUNCTION agent_run_events_assign_harness_transcript_order()
                RETURNS trigger LANGUAGE plpgsql AS $$
                DECLARE
                  session_record_id TEXT;
                  next_transcript_order BIGINT;
                BEGIN
                  IF to_regclass('agent_harness_sessions') IS NULL OR NOT EXISTS (
                    SELECT 1 FROM pg_attribute
                    WHERE attrelid = to_regclass('agent_harness_sessions')
                      AND attname = 'transcript_order' AND NOT attisdropped
                  ) THEN
                    RETURN NEW;
                  END IF;
                  EXECUTE 'SELECT id FROM agent_harness_sessions
                           WHERE run_id = $1 ORDER BY id LIMIT 1'
                    INTO session_record_id USING NEW.run_id;
                  IF session_record_id IS NULL THEN
                    RETURN NEW;
                  END IF;
                  EXECUTE 'UPDATE agent_harness_sessions
                           SET transcript_order = transcript_order + 1
                           WHERE id = $1 RETURNING transcript_order'
                    INTO next_transcript_order USING session_record_id;
                  NEW.transcript_order := next_transcript_order;
                  RETURN NEW;
                END $$`,
        });
        await exec.execute({
          sql: `CREATE OR REPLACE TRIGGER agent_run_events_harness_transcript_order
                BEFORE INSERT ON agent_run_events
                FOR EACH ROW EXECUTE FUNCTION agent_run_events_assign_harness_transcript_order()`,
        });
      },
    },
    {
      name: "agent-run-admission-order",
      // Set the volatile default separately so existing run history is not rewritten.
      sql: [
        "CREATE SEQUENCE IF NOT EXISTS agent_run_admission_order_seq",
        "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS admission_order BIGINT",
        `ALTER TABLE agent_runs ALTER COLUMN admission_order
           SET DEFAULT nextval('agent_run_admission_order_seq')`,
      ],
    },
    {
      name: "execution-leases-and-steps",
      run: async (exec) => {
        await ensureTableExists(
          "agent_execution_leases",
          `CREATE TABLE IF NOT EXISTS agent_execution_leases (
          thread_id TEXT NOT NULL,
          turn_id TEXT NOT NULL,
          generation BIGINT NOT NULL,
          owner_run_id TEXT NOT NULL,
          lease_expires_at TIMESTAMPTZ NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
          PRIMARY KEY (thread_id, turn_id)
        )`,
          { injectedClient: exec },
        );
        await ensureColumnExists(
          "agent_runs",
          "worker_generation",
          `ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS worker_generation BIGINT`,
          { injectedClient: exec },
        );
        await ensureTableExists(
          "agent_execution_steps",
          `CREATE TABLE IF NOT EXISTS agent_execution_steps (
          thread_id TEXT NOT NULL,
          turn_id TEXT NOT NULL,
          step_id TEXT NOT NULL,
          operation_id TEXT NOT NULL,
          tool_name TEXT NOT NULL,
          input_json TEXT NOT NULL,
          replay_policy TEXT NOT NULL,
          status TEXT NOT NULL,
          run_id TEXT NOT NULL,
          generation BIGINT NOT NULL,
          result_json TEXT,
          receipt_json TEXT,
          error_json TEXT,
          dispatched_at TIMESTAMPTZ,
          completed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
          PRIMARY KEY (thread_id, turn_id, step_id)
        )`,
          { injectedClient: exec },
        );
        await ensureIndexExists(
          "agent_execution_steps_pending_idx",
          `CREATE INDEX IF NOT EXISTS agent_execution_steps_pending_idx
          ON agent_execution_steps (thread_id, turn_id, status, created_at)`,
          { injectedClient: exec },
        );
      },
    },
    {
      name: "retained-private-thread-runs",
      sql: [
        `CREATE TABLE IF NOT EXISTS agent_thread_private_runs (
        thread_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (thread_id, run_id)
      )`,
      ],
    },
    {
      name: "thread-projection-retry-order-backfill-repair",
      kind: "data",
      // Append-only repair for databases that recorded
      // thread-projection-retry-quarantine-runtime-schema before its
      // column ensures existed: the ledger skips that entry forever, so
      // the retry_order backfill legacy v10 performed for pending rows
      // has to land here instead of in an edited body. Marked data so
      // hosted replays skip it entirely. The self-check makes the body
      // once-only even for a runtime whose ledger view is unavailable:
      // re-running the backfill against live rows would re-impose queue
      // order on projections that are still being written.
      run: async (exec) => {
        const alreadyApplied = await exec.execute({
          // Literal name of STORE_MIGRATIONS_TABLE, kept interpolation-free.
          sql: "SELECT 1 FROM _an_store_migrations WHERE store_id = 'agent_runs' AND name = ? LIMIT 1",
          args: ["thread-projection-retry-order-backfill-repair"],
        });
        if (alreadyApplied.rows.length > 0) return;
        await ensureColumnExists(
          "agent_runs",
          "thread_projection_pending",
          "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS thread_projection_pending BOOLEAN NOT NULL DEFAULT FALSE",
        );
        await ensureColumnExists(
          "agent_runs",
          "thread_projection_retry_order",
          "ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS thread_projection_retry_order BIGINT",
        );
        await exec.execute({
          sql: "CREATE SEQUENCE IF NOT EXISTS agent_run_projection_retry_order_seq",
        });
        await exec.execute({
          sql: `CREATE INDEX IF NOT EXISTS agent_runs_thread_projection_retry_order_idx
                ON agent_runs (thread_projection_retry_order ASC NULLS FIRST, completed_at ASC, id ASC)
                WHERE thread_projection_pending IS TRUE`,
        });
        const unassigned = await exec.execute({
          sql: `SELECT 1 FROM agent_runs
                WHERE thread_projection_pending IS TRUE
                  AND thread_projection_retry_order IS NULL
                LIMIT 1`,
          args: [],
        });
        if (unassigned.rows.length === 0) return;
        await exec.execute({
          sql: `UPDATE agent_runs
                SET thread_projection_retry_order = nextval('agent_run_projection_retry_order_seq')
                WHERE thread_projection_pending IS TRUE
                  AND thread_projection_retry_order IS NULL`,
        });
      },
    },
    {
      name: "effective-model",
      sql: `ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS model TEXT`,
    },
  ],
});

export function ensureRunTables(): Promise<void> {
  return agentRunsStore.ready();
}

export const TURN_EXECUTION_LEASE_MS = 15_000;

// A hung renewal holds the worker's only heartbeat slot, so the database gives
// up on each of its statements well inside the lease and the next tick tries
// again. Set once for the renewal's own short transaction: it runs every
// 1.5 s per active run, so a per-statement setting would triple its queries.
const LEASE_RENEWAL_STATEMENT_TIMEOUT_MS = 4_000;

function truthySqlValue(value: unknown): boolean {
  return value === true || value === "t" || value === 1 || value === "1";
}

/** Claim a new physical worker attempt without changing its logical turn. */
export async function claimTurnExecutionLease(
  threadId: string,
  turnId: string,
  runId: string,
): Promise<ExecutionFence> {
  return claimExecutionLease(threadId, turnId, runId, true);
}

/** Claim a lease for a durable task whose lifecycle is not stored in agent_runs. */
export async function claimTaskExecutionLease(
  threadId: string,
  turnId: string,
  taskAttemptId: string,
): Promise<ExecutionFence> {
  return claimExecutionLease(threadId, turnId, taskAttemptId, false);
}

async function claimExecutionLease(
  threadId: string,
  turnId: string,
  ownerId: string,
  requireRunningRun: boolean,
): Promise<ExecutionFence> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Turn execution leases require transaction support");
  }
  return client.transaction(async (tx) => {
    await tx.execute({
      sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
      args: [`agent-native:turn-execution-lease:${threadId}:${turnId}`],
    });
    const current = await tx.execute({
      sql: `SELECT generation, owner_run_id,
                   lease_expires_at > clock_timestamp() AS lease_is_live
            FROM agent_execution_leases
            WHERE thread_id = ? AND turn_id = ?
            FOR UPDATE`,
      args: [threadId, turnId],
    });
    if (requireRunningRun) {
      const run = await tx.execute({
        sql: "SELECT status FROM agent_runs WHERE id = ? FOR UPDATE",
        args: [ownerId],
      });
      if (
        (run.rows[0] as { status?: string } | undefined)?.status !== "running"
      ) {
        throw new TurnExecutionRunNotActiveError(ownerId);
      }
    }
    const previous = current.rows[0] as
      | {
          generation?: number | string;
          owner_run_id?: string;
          lease_is_live?: boolean | string | number;
        }
      | undefined;
    if (previous) {
      const priorRun = await tx.execute({
        sql: "SELECT status FROM agent_runs WHERE id = ?",
        args: [previous.owner_run_id],
      });
      const priorStatus = (priorRun.rows[0] as { status?: string } | undefined)
        ?.status;
      const priorRunIsTerminal =
        priorStatus === "completed" ||
        priorStatus === "truncated" ||
        priorStatus === "errored" ||
        priorStatus === "aborted";
      if (truthySqlValue(previous.lease_is_live) && !priorRunIsTerminal) {
        throw new TurnExecutionLeaseBusyError(threadId, turnId);
      }
    }
    const inserted = await tx.execute({
      sql: `INSERT INTO agent_execution_leases (
              thread_id, turn_id, generation, owner_run_id,
              lease_expires_at, updated_at
            ) VALUES (?, ?, 1, ?,
              clock_timestamp() + (CAST(? AS BIGINT) * INTERVAL '1 millisecond'),
              clock_timestamp())
            ON CONFLICT (thread_id, turn_id) DO UPDATE SET
              generation = agent_execution_leases.generation + 1,
              owner_run_id = EXCLUDED.owner_run_id,
              lease_expires_at = EXCLUDED.lease_expires_at,
              updated_at = clock_timestamp()
            RETURNING generation`,
      args: [threadId, turnId, ownerId, TURN_EXECUTION_LEASE_MS],
    });
    const generation = (inserted.rows[0] as { generation?: number | string })
      ?.generation;
    if (generation === undefined) {
      throw new Error("Turn execution lease claim did not return a generation");
    }
    if (requireRunningRun) {
      await tx.execute({
        sql: "UPDATE agent_runs SET worker_generation = ? WHERE id = ?",
        args: [generation, ownerId],
      });
    }
    return { threadId, turnId, runId: ownerId, generation: String(generation) };
  });
}

export class TurnExecutionLeaseBusyError extends Error {
  readonly code = "turn_execution_lease_busy";

  constructor(threadId: string, turnId: string) {
    super(`Another worker still owns turn ${turnId} in thread ${threadId}`);
    this.name = "TurnExecutionLeaseBusyError";
  }
}

export class TurnExecutionRunNotActiveError extends Error {
  readonly code = "turn_execution_run_not_active";

  constructor(runId: string) {
    super(`Cannot claim an execution lease for non-running run ${runId}`);
    this.name = "TurnExecutionRunNotActiveError";
  }
}

/** Renew the lease and its run liveness marker as one fenced transaction. */
export async function renewTurnExecutionLease(
  fence: ExecutionFence,
): Promise<void> {
  return renewExecutionLease(fence, true);
}

/** Renew a task-owned lease without expecting a corresponding agent_runs row. */
export async function renewTaskExecutionLease(
  fence: ExecutionFence,
): Promise<void> {
  return renewExecutionLease(fence, false);
}

async function renewExecutionLease(
  fence: ExecutionFence,
  renewRunLiveness: boolean,
): Promise<void> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Turn execution leases require transaction support");
  }
  await client.transaction(async (tx) => {
    await tx.execute({
      sql: "SELECT set_config('statement_timeout', ?, true)",
      args: [`${LEASE_RENEWAL_STATEMENT_TIMEOUT_MS}ms`],
    });
    const renew = (requireLive: boolean) =>
      tx.execute({
        sql: `UPDATE agent_execution_leases
              SET lease_expires_at = clock_timestamp() +
                    (CAST(? AS BIGINT) * INTERVAL '1 millisecond'),
                  updated_at = clock_timestamp()
              WHERE thread_id = ? AND turn_id = ? AND owner_run_id = ?
                AND generation = CAST(? AS BIGINT)
                AND (lease_expires_at > clock_timestamp() OR NOT CAST(? AS BOOLEAN))`,
        args: [
          TURN_EXECUTION_LEASE_MS,
          fence.threadId,
          fence.turnId,
          fence.runId,
          fence.generation,
          requireLive,
        ],
      });
    if ((await renew(true)).rowsAffected !== 1) {
      if (
        !renewRunLiveness ||
        !(await ownsLapsedTurnLease(tx, fence)) ||
        (await renew(false)).rowsAffected !== 1
      ) {
        throw new StaleExecutionFenceError(fence);
      }
    }
    if (renewRunLiveness) {
      await tx.execute({
        sql: `UPDATE agent_runs
              SET heartbeat_at = (extract(epoch FROM clock_timestamp()) * 1000)::BIGINT,
                  peak_rss_mb = CASE
                    WHEN peak_rss_mb IS NULL OR peak_rss_mb < ? THEN ?
                    ELSE peak_rss_mb
                  END
              WHERE id = ? AND status = 'running'`,
        args: [currentRssMb(), currentRssMb(), fence.runId],
      });
    }
  });
}

/** Release an owned lease after its worker has committed its final writes. */
export async function releaseTurnExecutionLease(
  fence: ExecutionFence,
): Promise<void> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Turn execution leases require transaction support");
  }
  await client.transaction(async (tx) => {
    const released = await tx.execute({
      sql: `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp(),
                updated_at = clock_timestamp()
            WHERE thread_id = ? AND turn_id = ? AND owner_run_id = ?
              AND generation = CAST(? AS BIGINT)
              AND lease_expires_at > clock_timestamp()`,
      args: [fence.threadId, fence.turnId, fence.runId, fence.generation],
    });
    if (released.rowsAffected !== 1) throw new StaleExecutionFenceError(fence);
  });
}

export type AgentExecutionStepReplayPolicy =
  | "read-only"
  | "retry-safe"
  | "never";

export interface AgentExecutionStepIntent {
  threadId: string;
  turnId: string;
  runId: string;
  stepId: string;
  operationId: string;
  toolName: string;
  inputJson: string;
  replayPolicy: AgentExecutionStepReplayPolicy;
  generation: string;
}

async function withAgentExecutionStepIntentFence<T>(
  intent: AgentExecutionStepIntent,
  write: (tx: DbExec) => Promise<T>,
): Promise<T> {
  const expectedFence: ExecutionFence = {
    threadId: intent.threadId,
    turnId: intent.turnId,
    runId: intent.runId,
    generation: intent.generation,
  };
  const currentFence = currentExecutionFence();
  if (
    currentFence &&
    (currentFence.threadId !== expectedFence.threadId ||
      currentFence.turnId !== expectedFence.turnId ||
      currentFence.runId !== expectedFence.runId ||
      currentFence.generation !== expectedFence.generation)
  ) {
    throw new StaleExecutionFenceError(currentFence);
  }

  const writeInTransaction = (tx: DbExec) => write(tx);
  if (currentFence) {
    return withFencedExecutionWrite(writeInTransaction, {
      threadId: expectedFence.threadId,
      turnId: expectedFence.turnId,
      runId: expectedFence.runId,
    });
  }

  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Fenced execution writes require transaction support");
  }
  return client.transaction(async (tx) => {
    const { rows } = await tx.execute({
      sql: `SELECT generation
            FROM agent_execution_leases
            WHERE thread_id = ?
              AND turn_id = ?
              AND owner_run_id = ?
              AND generation = CAST(? AS BIGINT)
              AND lease_expires_at > clock_timestamp()
            FOR UPDATE`,
      args: [
        expectedFence.threadId,
        expectedFence.turnId,
        expectedFence.runId,
        expectedFence.generation,
      ],
    });
    if (rows.length !== 1) {
      throw new StaleExecutionFenceError(expectedFence);
    }
    return write(tx);
  });
}

export type AgentExecutionStepAdmission =
  | { status: "execute"; wasDispatched: boolean }
  | { status: "completed"; resultJson: string | null; errorJson: string | null }
  | { status: "unknown" };

export const PRIVATE_REPLAY_IDENTITY_PATTERN = /^hmac-v1:[a-f0-9]{64}$/;

export function privateExecutionStepIdentity(input: {
  threadId: string;
  turnId: string;
  toolName: string;
  argumentsHash: string;
}): string {
  const identity = createHmac("sha256", getSecretEncryptionKey())
    .update("agent-private-execution-step-v1\0")
    .update(
      JSON.stringify([
        input.threadId,
        input.turnId,
        input.toolName,
        input.argumentsHash,
      ]),
    )
    .digest("hex");
  return `hmac-v1:${identity}`;
}

export function privateExecutionStepInputJson(input: {
  threadId: string;
  turnId: string;
  toolName: string;
  argumentsHash: string;
}): string {
  return JSON.stringify({
    omitFromPersistedHistory: true,
    identity: privateExecutionStepIdentity(input),
  });
}

const ARGUMENTS_HASH_INPUT_PREFIX = '{"argumentsHash":';

/**
 * A model step's input snapshot keeps the arguments' key order, which a
 * re-emitted call need not repeat; its exact arguments hash does not.
 */
function executionStepInputIdentity(
  inputJson: string | undefined,
): string | undefined {
  if (!inputJson?.startsWith(ARGUMENTS_HASH_INPUT_PREFIX)) {
    if (!inputJson) return inputJson;
    let parsed: unknown;
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      return inputJson;
    }
    if (
      parsed &&
      typeof parsed === "object" &&
      "omitFromPersistedHistory" in parsed &&
      parsed.omitFromPersistedHistory === true
    ) {
      if (
        !("identity" in parsed) ||
        typeof parsed.identity !== "string" ||
        !/^hmac-v1:[a-f0-9]{64}$/.test(parsed.identity)
      ) {
        throw new Error("Private execution step identity is unavailable");
      }
      return `private:${parsed.identity}`;
    }
    return inputJson;
  }
  const { argumentsHash } = JSON.parse(inputJson) as {
    argumentsHash?: unknown;
  };
  if (typeof argumentsHash !== "string") {
    throw new Error("Execution step input has an unreadable arguments hash");
  }
  return `arguments:${argumentsHash}`;
}

/** Persist intent before dispatch and decide whether an interrupted call may run again. */
export async function beginAgentExecutionStep(
  intent: AgentExecutionStepIntent,
): Promise<AgentExecutionStepAdmission> {
  await ensureRunTables();
  return withFencedExecutionWrite(
    async (tx) => {
      await tx.execute({
        sql: `INSERT INTO agent_execution_steps (
              thread_id, turn_id, step_id, operation_id, tool_name,
              input_json, replay_policy, status, run_id, generation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'prepared', ?, CAST(? AS BIGINT))
            ON CONFLICT (thread_id, turn_id, step_id) DO NOTHING`,
        args: [
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.operationId,
          intent.toolName,
          intent.inputJson,
          intent.replayPolicy,
          intent.runId,
          intent.generation,
        ],
      });
      const selected = await tx.execute({
        sql: `SELECT operation_id, tool_name, input_json, replay_policy,
                   status, run_id, generation, result_json, error_json,
                   dispatched_at
            FROM agent_execution_steps
            WHERE thread_id = ? AND turn_id = ? AND step_id = ?
            FOR UPDATE`,
        args: [intent.threadId, intent.turnId, intent.stepId],
      });
      const row = selected.rows[0] as
        | {
            operation_id?: string;
            tool_name?: string;
            input_json?: string;
            replay_policy?: AgentExecutionStepReplayPolicy;
            status?: string;
            run_id?: string;
            generation?: number | string;
            result_json?: string | null;
            error_json?: string | null;
            dispatched_at?: number | string | null;
          }
        | undefined;
      if (!row) throw new Error("Execution step intent was not persisted");
      if (
        row.operation_id !== intent.operationId ||
        row.tool_name !== intent.toolName ||
        executionStepInputIdentity(row.input_json) !==
          executionStepInputIdentity(intent.inputJson)
      ) {
        throw new Error(
          `Execution step ${intent.stepId} was retried with a different intent`,
        );
      }
      if (row.status === "completed") {
        return {
          status: "completed",
          resultJson: row.result_json ?? null,
          errorJson: row.error_json ?? null,
        };
      }
      const hadDispatch =
        row.status === "dispatched" || row.dispatched_at != null;
      const wasDispatched = hadDispatch || row.status === "unknown";
      if (row.status === "unknown") {
        const canReplay =
          row.replay_policy === intent.replayPolicy &&
          (intent.replayPolicy === "read-only" ||
            intent.replayPolicy === "retry-safe");
        if (!canReplay) return { status: "unknown" };
      }
      if (hadDispatch) {
        const canReplay =
          row.replay_policy === intent.replayPolicy &&
          (intent.replayPolicy === "read-only" ||
            intent.replayPolicy === "retry-safe");
        if (!canReplay) {
          await tx.execute({
            sql: `UPDATE agent_execution_steps
                SET status = 'unknown', updated_at = clock_timestamp()
                WHERE thread_id = ? AND turn_id = ? AND step_id = ?`,
            args: [intent.threadId, intent.turnId, intent.stepId],
          });
          return { status: "unknown" };
        }
      }
      await tx.execute({
        sql: `UPDATE agent_execution_steps
            SET status = 'prepared', run_id = ?, generation = CAST(? AS BIGINT),
                replay_policy = ?, updated_at = clock_timestamp()
            WHERE thread_id = ? AND turn_id = ? AND step_id = ?`,
        args: [
          intent.runId,
          intent.generation,
          intent.replayPolicy,
          intent.threadId,
          intent.turnId,
          intent.stepId,
        ],
      });
      return { status: "execute", wasDispatched };
    },
    { threadId: intent.threadId, turnId: intent.turnId, runId: intent.runId },
  );
}

export async function markAgentExecutionStepDispatched(
  intent: AgentExecutionStepIntent,
): Promise<void> {
  await ensureRunTables();
  const result = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_execution_steps
              SET status = 'dispatched', dispatched_at = clock_timestamp(),
                  updated_at = clock_timestamp()
              WHERE thread_id = ? AND turn_id = ? AND step_id = ?
                AND run_id = ? AND generation = CAST(? AS BIGINT)
                AND status = 'prepared'`,
        args: [
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.runId,
          intent.generation,
        ],
      }),
    { threadId: intent.threadId, turnId: intent.turnId, runId: intent.runId },
  );
  if (result.rowsAffected !== 1) {
    throw new Error(`Execution step ${intent.stepId} was not prepared`);
  }
}

export async function resetAgentExecutionStepBeforeInvocation(
  intent: AgentExecutionStepIntent,
  options: { preserveDispatchHistory?: boolean } = {},
): Promise<void> {
  await ensureRunTables();
  const expectedFence: ExecutionFence = {
    threadId: intent.threadId,
    turnId: intent.turnId,
    runId: intent.runId,
    generation: intent.generation,
  };
  try {
    const result = await withAgentExecutionStepIntentFence(intent, (tx) =>
      tx.execute({
        sql: `UPDATE agent_execution_steps
              SET status = 'prepared',
                  dispatched_at = CASE WHEN ? THEN
                    COALESCE(dispatched_at, clock_timestamp()) ELSE NULL END,
                  updated_at = clock_timestamp()
              WHERE thread_id = ? AND turn_id = ? AND step_id = ?
                AND run_id = ? AND generation = CAST(? AS BIGINT)
                AND status IN ('prepared', 'dispatched')`,
        args: [
          options.preserveDispatchHistory === true,
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.runId,
          intent.generation,
        ],
      }),
    );
    if (result.rowsAffected !== 1) {
      throw new Error(
        `Execution step ${intent.stepId} was not reset before invocation`,
      );
    }
    return;
  } catch (error) {
    if (!(error instanceof StaleExecutionFenceError)) throw error;
    const activeFence = currentExecutionFence();
    if (
      !activeFence ||
      activeFence.threadId !== expectedFence.threadId ||
      activeFence.turnId !== expectedFence.turnId ||
      activeFence.runId !== expectedFence.runId ||
      activeFence.generation !== expectedFence.generation
    ) {
      throw error;
    }
  }

  const reconcileWithCurrentLease = async (tx: DbExec) => {
    await lockAndAssertCurrentExecutionFences(tx, expectedFence);
    const currentLease = await lockTurnExecutionLease(
      tx,
      intent.threadId,
      intent.turnId,
    );
    if (!currentLease?.isLive) {
      throw new StaleExecutionFenceError(expectedFence);
    }
    const currentOwner = await tx.execute({
      sql: `SELECT status, worker_generation FROM agent_runs
            WHERE id = ? FOR UPDATE`,
      args: [currentLease.ownerRunId],
    });
    const owner = currentOwner.rows[0] as
      | { status?: string; worker_generation?: number | string | null }
      | undefined;
    const currentFence = {
      threadId: intent.threadId,
      turnId: intent.turnId,
      runId: currentLease.ownerRunId,
      generation: currentLease.generation,
    };
    if (
      owner?.status !== "running" ||
      String(owner.worker_generation) !== currentLease.generation
    ) {
      throw new StaleExecutionFenceError(currentFence);
    }
    const reconciled = await tx.execute({
      sql: `UPDATE agent_execution_steps
            SET status = 'prepared', run_id = ?,
                generation = CAST(? AS BIGINT),
                dispatched_at = CASE WHEN ? THEN
                  COALESCE(dispatched_at, clock_timestamp()) ELSE NULL END,
                updated_at = clock_timestamp()
            WHERE thread_id = ? AND turn_id = ? AND step_id = ?
              AND run_id = ? AND generation = CAST(? AS BIGINT)
              AND status IN ('prepared', 'dispatched', 'unknown')`,
      args: [
        currentLease.ownerRunId,
        currentLease.generation,
        options.preserveDispatchHistory === true,
        intent.threadId,
        intent.turnId,
        intent.stepId,
        intent.runId,
        intent.generation,
      ],
    });
    if (reconciled.rowsAffected !== 1) {
      throw new Error(
        `Execution step ${intent.stepId} was not reconciled under the current lease`,
      );
    }
  };

  const client = getDbExec();
  if (getScopedTransactionDbExec() === client) {
    await reconcileWithCurrentLease(client);
    return;
  }
  if (!client.transaction) {
    throw new Error(
      "Execution step reconciliation requires transaction support",
    );
  }
  await client.transaction(reconcileWithCurrentLease);
}

export async function completeAgentExecutionStep(
  intent: AgentExecutionStepIntent,
  resultJson: string,
  errorJson?: string,
): Promise<void> {
  await ensureRunTables();
  const result = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_execution_steps
              SET status = 'completed', result_json = ?, error_json = ?,
                  completed_at = clock_timestamp(), updated_at = clock_timestamp()
              WHERE thread_id = ? AND turn_id = ? AND step_id = ?
                AND run_id = ? AND generation = CAST(? AS BIGINT)
                AND status = 'dispatched'`,
        args: [
          resultJson,
          errorJson ?? null,
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.runId,
          intent.generation,
        ],
      }),
    { threadId: intent.threadId, turnId: intent.turnId, runId: intent.runId },
  );
  if (result.rowsAffected !== 1) {
    throw new Error(`Execution step ${intent.stepId} lost its dispatch claim`);
  }
}

export async function markAgentExecutionStepUnknown(
  intent: AgentExecutionStepIntent,
): Promise<void> {
  await ensureRunTables();
  const status = await withFencedExecutionWrite(
    async (tx) => {
      const result = await tx.execute({
        sql: `UPDATE agent_execution_steps
              SET status = 'unknown', updated_at = clock_timestamp()
              WHERE thread_id = ? AND turn_id = ? AND step_id = ?
                AND run_id = ? AND generation = CAST(? AS BIGINT)
                AND status = 'dispatched'`,
        args: [
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.runId,
          intent.generation,
        ],
      });
      if (result.rowsAffected === 1) return "unknown";
      const current = await tx.execute({
        sql: `SELECT status FROM agent_execution_steps
              WHERE thread_id = ? AND turn_id = ? AND step_id = ?
              AND run_id = ? AND generation = CAST(? AS BIGINT)`,
        args: [
          intent.threadId,
          intent.turnId,
          intent.stepId,
          intent.runId,
          intent.generation,
        ],
      });
      return (current.rows[0] as { status?: string } | undefined)?.status;
    },
    { threadId: intent.threadId, turnId: intent.turnId, runId: intent.runId },
  );
  if (status !== "unknown" && status !== "completed") {
    throw new Error(`Execution step ${intent.stepId} lost its dispatch claim`);
  }
}

/** A detached action may attach late evidence only while its lease is current. */
export async function recordLateAgentExecutionStepOutcome(
  intent: AgentExecutionStepIntent,
  resultJson: string,
  errorJson?: string,
): Promise<void> {
  await ensureRunTables();
  const result = await withAgentExecutionStepIntentFence(intent, (tx) =>
    tx.execute({
      sql: `UPDATE agent_execution_steps
            SET status = 'completed', result_json = ?, error_json = ?,
                completed_at = clock_timestamp(), updated_at = clock_timestamp()
            WHERE thread_id = ? AND turn_id = ? AND step_id = ?
              AND run_id = ? AND generation = CAST(? AS BIGINT)
              AND status IN ('dispatched', 'unknown')`,
      args: [
        resultJson,
        errorJson ?? null,
        intent.threadId,
        intent.turnId,
        intent.stepId,
        intent.runId,
        intent.generation,
      ],
    }),
  );
  if (result.rowsAffected !== 1) {
    throw new Error(`Late execution step ${intent.stepId} was not recorded`);
  }
}

export interface CompletedAgentExecutionStep {
  stepId: string;
  operationId: string;
  toolName: string;
  inputJson: string;
  resultJson: string;
}

/** Read completed outcomes only for the unfinished calls named by the ledger. */
export async function getCompletedAgentExecutionSteps(
  threadId: string,
  turnId: string,
  stepIds: readonly string[],
): Promise<CompletedAgentExecutionStep[]> {
  const ids = [...new Set(stepIds.filter((id) => id.trim().length > 0))];
  if (ids.length === 0) return [];

  await ensureRunTables();
  const completed: CompletedAgentExecutionStep[] = [];
  const batchSize = 200;
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    const batch = ids.slice(offset, offset + batchSize);
    const rows = await getDbExec().execute({
      sql: `SELECT step_id, operation_id, tool_name, input_json, result_json
            FROM agent_execution_steps
            WHERE thread_id = ? AND turn_id = ? AND status = 'completed'
              AND step_id IN (${batch.map(() => "?").join(", ")})`,
      args: [threadId, turnId, ...batch],
    });
    for (const [batchRowIndex, raw] of rows.rows.entries()) {
      const rowIndex = offset + batchRowIndex;
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        throw new AgentRunJournalUnreadableError(
          threadId,
          turnId,
          rowIndex,
          "invalid_execution_step",
          {
            cause: new Error(
              "Completed execution-step lookup returned an invalid row",
            ),
          },
        );
      }
      const row = raw as {
        step_id?: unknown;
        operation_id?: unknown;
        tool_name?: unknown;
        input_json?: unknown;
        result_json?: unknown;
      };
      if (typeof row.step_id !== "string" || !batch.includes(row.step_id)) {
        throw new AgentRunJournalUnreadableError(
          threadId,
          turnId,
          rowIndex,
          "invalid_execution_step",
          {
            cause: new Error(
              "Completed execution-step lookup returned an invalid step id",
            ),
          },
        );
      }
      if (
        typeof row.operation_id !== "string" ||
        row.operation_id.trim().length === 0 ||
        typeof row.tool_name !== "string" ||
        row.tool_name.trim().length === 0 ||
        typeof row.input_json !== "string" ||
        typeof row.result_json !== "string"
      ) {
        throw new AgentRunJournalUnreadableError(
          threadId,
          turnId,
          rowIndex,
          "invalid_execution_step",
          {
            cause: new Error(
              `Completed execution step ${row.step_id} has an incomplete stored intent or result`,
            ),
          },
        );
      }
      completed.push({
        stepId: row.step_id,
        operationId: row.operation_id,
        toolName: row.tool_name,
        inputJson: row.input_json,
        resultJson: row.result_json,
      });
    }
  }
  return completed;
}

const LEDGER_RESULT_MAX_CHARS = 8_000;
const LEDGER_CHAT_UI_RESULT_MAX_BYTES = 64 * 1024;

/**
 * Persist a zombie tool-call completion to the ledger. Called by the detached
 * promise continuation after `Promise.race` abandons it. Best-effort — never
 * throws so a ledger write failure doesn't break any caller. `argumentsHash`
 * is the exact identity of the arguments the call ran with; only a call
 * prepared to the same identity may recover the result.
 */
export async function writeLedgerEntry(
  threadId: string,
  toolKey: string,
  resultSummary: string,
  artifacts: ArtifactReceipt[] = [],
  resultIsString?: boolean,
  chatUIResultJson?: string,
  argumentsHash?: string,
): Promise<void> {
  try {
    await ensureRunTables();
    let boundedChatUIResultJson = chatUIResultJson
      ? stripInlineBytesFromJson(chatUIResultJson, "placeholder")
      : null;
    const chatUIResultBytes = boundedChatUIResultJson
      ? new TextEncoder().encode(boundedChatUIResultJson).byteLength
      : 0;
    if (chatUIResultBytes > LEDGER_CHAT_UI_RESULT_MAX_BYTES) {
      captureError(new Error("Oversized action widget result omitted"), {
        tags: {
          component: "agent-run-store",
          operation: "write-tool-ledger-chat-ui-result",
        },
        extra: {
          threadId,
          toolKey,
          bytes: chatUIResultBytes,
          maxBytes: LEDGER_CHAT_UI_RESULT_MAX_BYTES,
        },
      });
      boundedChatUIResultJson = null;
    }
    const safeResultSummary = stripInlineBytes(resultSummary, "placeholder");
    const capped =
      safeResultSummary.length > LEDGER_RESULT_MAX_CHARS
        ? safeResultSummary.slice(0, LEDGER_RESULT_MAX_CHARS) +
          `\n...[ledger truncated at ${LEDGER_RESULT_MAX_CHARS} chars]`
        : safeResultSummary;
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql: `INSERT INTO agent_tool_ledger (thread_id, tool_key, result_summary, artifacts_json, result_is_string, chat_ui_result_json, completed_at, arguments_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (thread_id, tool_key) DO UPDATE SET
              result_summary = excluded.result_summary,
              artifacts_json = excluded.artifacts_json,
              result_is_string = excluded.result_is_string,
              chat_ui_result_json = excluded.chat_ui_result_json,
              completed_at = excluded.completed_at,
              arguments_hash = excluded.arguments_hash`,
          args: [
            threadId,
            toolKey,
            capped,
            JSON.stringify(stripInlineBytes(artifacts, "placeholder")),
            resultIsString ?? null,
            boundedChatUIResultJson,
            Date.now(),
            argumentsHash ?? null,
          ],
        }),
      { threadId },
    );
  } catch (error) {
    if (error instanceof ExecutionFenceError) throw error;
    // Ledger is best-effort; never surface failures to the caller.
  }
}

export async function readLedgerEntry(
  threadId: string,
  toolKey: string,
): Promise<{
  result: string;
  artifacts: ArtifactReceipt[];
  resultIsString?: boolean;
  chatUIResult?: unknown;
  /** Absent for a result recorded before calls bound their arguments. */
  argumentsHash?: string;
} | null> {
  try {
    await ensureRunTables();
    const client = getDbExec();
    const { rows } = await client.execute({
      sql: `SELECT result_summary, artifacts_json, result_is_string, chat_ui_result_json, arguments_hash FROM agent_tool_ledger WHERE thread_id = ? AND tool_key = ?`,
      args: [threadId, toolKey],
    });
    if (rows.length === 0) return null;
    const row = rows[0] as {
      result_summary: string;
      artifacts_json?: string | null;
      result_is_string?: boolean | null;
      chat_ui_result_json?: string | null;
      arguments_hash?: string | null;
    };
    let chatUIResult: unknown;
    let hasChatUIResult = false;
    if (row.chat_ui_result_json != null) {
      try {
        chatUIResult = JSON.parse(row.chat_ui_result_json);
        hasChatUIResult = true;
      } catch (error) {
        captureError(error, {
          tags: {
            component: "agent-run-store",
            operation: "parse-tool-ledger-chat-ui-result",
          },
          extra: { threadId, toolKey },
        });
      }
    }
    return {
      result: row.result_summary,
      artifacts: parseLedgerArtifacts(row.artifacts_json, threadId, toolKey),
      ...(typeof row.result_is_string === "boolean"
        ? { resultIsString: row.result_is_string }
        : {}),
      ...(hasChatUIResult ? { chatUIResult } : {}),
      ...(row.arguments_hash ? { argumentsHash: row.arguments_hash } : {}),
    };
  } catch {
    return null;
  }
}

function parseLedgerArtifacts(
  artifactsJson: string | null | undefined,
  threadId: string,
  toolKey: string,
): ArtifactReceipt[] {
  if (artifactsJson === null || artifactsJson === undefined) return [];
  try {
    const parsed: unknown = JSON.parse(artifactsJson);
    if (!Array.isArray(parsed)) {
      throw new Error("agent_tool_ledger.artifacts_json is not an array");
    }
    const artifacts = parsed.filter(isArtifactReceipt);
    if (artifacts.length !== parsed.length) {
      captureError(
        new Error("agent_tool_ledger.artifacts_json contains invalid receipts"),
        {
          tags: {
            component: "agent-run-store",
            operation: "parse-tool-ledger-artifacts",
          },
          extra: { threadId, toolKey },
        },
      );
    }
    return artifacts;
  } catch (error) {
    captureError(error, {
      tags: {
        component: "agent-run-store",
        operation: "parse-tool-ledger-artifacts",
      },
      extra: { threadId, toolKey },
    });
    return [];
  }
}

export async function clearLedgerForThread(threadId: string): Promise<void> {
  try {
    await ensureRunTables();
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql: `DELETE FROM agent_tool_ledger WHERE thread_id = ?`,
          args: [threadId],
        }),
      { threadId },
    );
  } catch (error) {
    if (error instanceof MissingExecutionFenceError) throw error;
    // Best-effort.
  }
}

export async function insertRun(
  id: string,
  threadId: string,
  turnId?: string,
  options?: {
    dispatchMode?: "foreground" | "foreground-self-chain" | "background";
    dispatchPayload?: string;
    continuationOrder?: number;
    turnInitiator?: AgentTurnInitiator;
    afterInsert?: (tx: DbExec) => Promise<void>;
  },
): Promise<void> {
  const executionFence = currentExecutionFence();
  if (options?.dispatchPayload) {
    assertNoInlineImageBytes(options.dispatchPayload, "dispatch_payload");
  }
  await ensureRunTables();
  const client = getDbExec();
  const now = Date.now();
  const logicalTurnId = turnId ?? id;
  const explicitContinuationOrder = normalizeContinuationOrder(
    options?.continuationOrder,
  );
  const insert = async (db: DbExec, continuationOrder: number) => {
    if (options?.turnInitiator) {
      await bindTurnInitiator(
        db,
        threadId,
        logicalTurnId,
        id,
        options.turnInitiator,
      );
    }
    const inserted = await db.execute({
      sql: `INSERT INTO agent_runs (id, thread_id, status, started_at, heartbeat_at, last_progress_at, turn_id, dispatch_mode, dispatch_payload, continuation_order) VALUES (?, ?, 'running', ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      args: [
        id,
        threadId,
        now,
        now,
        now,
        logicalTurnId,
        options?.dispatchMode ?? null,
        options?.dispatchPayload ?? null,
        continuationOrder,
      ],
    });
    if (options?.afterInsert) {
      if (Number(inserted.rowsAffected ?? 0) !== 1)
        throw new Error(`Failed to insert run ${id}`);
      await options.afterInsert(db);
    }
  };
  if (!client.transaction) {
    if (executionFence) {
      throw new Error("Fenced run insertion requires transaction support");
    }
    if (options?.afterInsert)
      throw new Error("Atomic run insertion requires transaction support");
    if (options?.turnInitiator) {
      throw new Error(
        "Atomic turn initiator binding requires transaction support",
      );
    }
    const orderLock = await lockContinuationOrder(
      client,
      threadId,
      logicalTurnId,
    );
    await insert(
      client,
      explicitContinuationOrder ?? (await nextContinuationOrder(orderLock)),
    );
    return;
  }
  if (options?.turnInitiator) {
    await prepareServicePrincipalRunStart(options.turnInitiator);
  }
  const refusal = await client.transaction(async (tx) => {
    await lockAndAssertCurrentExecutionFences(tx);
    if (options?.turnInitiator) {
      const denied = await lockAndAssertServicePrincipalMayStartRun(tx, {
        email: options.turnInitiator.email,
        orgId: options.turnInitiator.orgId,
      });
      if (denied) return denied;
    }
    const orderLock = await lockContinuationOrder(tx, threadId, logicalTurnId);
    await insert(
      tx,
      explicitContinuationOrder ?? (await nextContinuationOrder(orderLock)),
    );
    return undefined;
  });
  if (refusal) {
    if (options?.turnInitiator) {
      await recordServicePrincipalDenial({
        ...options.turnInitiator,
        actionName: "agent-run:start",
        caller: "agent-run",
        error: refusal,
      });
    }
    throw refusal;
  }
}

function normalizeContinuationOrder(
  value: number | undefined,
): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid continuation order: ${String(value)}`);
  }
  return value;
}

function continuationOrderLockKey(threadId: string, turnId: string): string {
  return `agent-native:run-order:${threadId}:${turnId}`;
}

interface ContinuationOrderLock {
  db: DbExec;
  threadId: string;
  turnId: string;
}

async function lockContinuationOrder(
  db: DbExec,
  threadId: string,
  turnId: string,
): Promise<ContinuationOrderLock> {
  await db.execute({
    sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
    args: [continuationOrderLockKey(threadId, turnId)],
  });
  return { db, threadId, turnId };
}

async function nextContinuationOrder({
  db,
  threadId,
  turnId,
}: ContinuationOrderLock): Promise<number> {
  const { rows } = await db.execute({
    sql: `SELECT MAX(COALESCE(continuation_order, 0)) AS max_order
          FROM agent_runs
          WHERE thread_id = ? AND COALESCE(turn_id, id) = ?`,
    args: [threadId, turnId],
  });
  const rawMax = (rows?.[0] as { max_order?: unknown } | undefined)?.max_order;
  if (rawMax === null || rawMax === undefined) return 0;
  const maxOrder = Number(rawMax);
  if (!Number.isSafeInteger(maxOrder) || maxOrder < 0) {
    throw new Error(`Invalid stored continuation order: ${String(rawMax)}`);
  }
  if (maxOrder === Number.MAX_SAFE_INTEGER) {
    throw new Error("Continuation order exhausted");
  }
  return maxOrder + 1;
}

function backgroundAwareStaleCutoffSql(): string {
  return `(CAST(? AS BIGINT) - CASE WHEN dispatch_mode = 'background-processing' AND dispatch_payload IS NOT NULL THEN ${BACKGROUND_PROCESSING_RUN_STALE_MS} WHEN dispatch_mode LIKE 'background%' THEN ${BACKGROUND_RUN_STALE_MS} ELSE ${RUN_STALE_MS} END)`;
}

export function staleWindowMsForRow(row: {
  dispatchMode?: string | null;
  hasDispatchPayload?: boolean;
  maxStaleMs?: number;
}): number {
  if (typeof row.maxStaleMs === "number") return row.maxStaleMs;
  const mode = row.dispatchMode ?? "";
  if (mode === "background-processing" && row.hasDispatchPayload)
    return BACKGROUND_PROCESSING_RUN_STALE_MS;
  if (mode.startsWith("background")) return BACKGROUND_RUN_STALE_MS;
  return RUN_STALE_MS;
}

export function describeStaleReap(row: {
  startedAt?: number | null;
  heartbeatAt?: number | null;
  lastProgressAt?: number | null;
  inFlightSince?: number | null;
  dispatchMode?: string | null;
  hasDispatchPayload?: boolean;
  maxStaleMs?: number;
  now: number;
}): string {
  const { now } = row;
  const started = row.startedAt ?? null;
  const heartbeat = row.heartbeatAt ?? null;
  const progress = row.lastProgressAt ?? null;
  const liveness = Math.max(
    progress ?? started ?? 0,
    heartbeat ?? started ?? 0,
  );
  const parts: string[] = [
    `window=${staleWindowMsForRow(row)}`,
    `dispatch=${row.dispatchMode ?? "none"}`,
    `redispatchable=${row.hasDispatchPayload ? "1" : "0"}`,
  ];
  if (heartbeat != null) parts.push(`sinceHeartbeat=${now - heartbeat}`);
  if (progress != null) parts.push(`sinceProgress=${now - progress}`);
  if (heartbeat != null && progress != null)
    parts.push(`hbAheadOfProgress=${heartbeat - progress}`);
  if (started != null && liveness >= started)
    parts.push(`runAge=${liveness - started}`);
  parts.push(`inFlight=${row.inFlightSince != null ? "1" : "0"}`);
  if (row.inFlightSince != null)
    parts.push(`inFlightFor=${now - row.inFlightSince}`);
  return parts.join(" ");
}

function terminalRunEventExclusionSql(runIdColumn = "id"): string {
  return `NOT EXISTS (
    SELECT 1 FROM agent_run_events terminal_events
    WHERE terminal_events.run_id = agent_runs.${runIdColumn}
      AND (
        terminal_events.event_data LIKE '{"type":"done"%'
        OR terminal_events.event_data LIKE '{"type":"error"%'
        OR terminal_events.event_data LIKE '{"type":"missing_api_key"%'
        OR terminal_events.event_data LIKE '{"type":"loop_limit"%'
        OR terminal_events.event_data LIKE '{"type":"auto_continue"%'
      )
  )`;
}

function livenessBasisSql(): string {
  return `(CASE WHEN COALESCE(last_progress_at, started_at) > COALESCE(heartbeat_at, started_at) THEN COALESCE(last_progress_at, started_at) ELSE COALESCE(heartbeat_at, started_at) END)`;
}

function earlierTurnProjectionPendingSql(): string {
  return `NOT EXISTS (
    SELECT 1 FROM agent_runs pending_projection
    WHERE pending_projection.thread_id = agent_runs.thread_id
      AND COALESCE(pending_projection.turn_id, pending_projection.id) =
          COALESCE(agent_runs.turn_id, agent_runs.id)
      AND pending_projection.id <> agent_runs.id
      AND pending_projection.thread_projection_pending IS TRUE
      AND (
        COALESCE(pending_projection.continuation_order, 0) <
            COALESCE(agent_runs.continuation_order, 0)
        OR (
          COALESCE(pending_projection.continuation_order, 0) =
              COALESCE(agent_runs.continuation_order, 0)
          AND (
            pending_projection.started_at < agent_runs.started_at
            OR (
              pending_projection.started_at = agent_runs.started_at
              AND pending_projection.id < agent_runs.id
            )
          )
        )
      )
  )`;
}

/** Publish a reserved run only after the request has accepted its submission. */
export async function publishPreparedBackgroundRun(
  runId: string,
): Promise<boolean> {
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE agent_runs
          SET dispatch_mode = 'background', heartbeat_at = ?
          WHERE id = ? AND status = 'running' AND dispatch_mode = 'background-preparing'`,
    args: [Date.now(), runId],
  });
  return rowsAffected > 0;
}

export async function claimBackgroundRun(runId: string): Promise<boolean> {
  if (getScopedDbExec() === undefined) await ensureRunTables();
  const client = getDbExec();
  const { rowsAffected } = await client.execute({
    sql: `UPDATE agent_runs
          SET dispatch_mode = 'background-processing'
          WHERE id = ?
            AND status = 'running'
            AND dispatch_mode = 'background'
            AND ${earlierTurnProjectionPendingSql()}`,
    args: [runId],
  });
  return (rowsAffected ?? 0) > 0;
}

export async function readBackgroundRunClaim(runId: string): Promise<{
  dispatchMode: string | null;
  status: string | null;
  diagStage: string | null;
  workerStage: string | null;
  lastLivenessAt: number | null;
} | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT dispatch_mode, status, diag_stage, worker_stage, started_at, heartbeat_at FROM agent_runs WHERE id = ? LIMIT 1`,
    args: [runId],
  });
  const row = rows?.[0] as
    | {
        dispatch_mode?: string | null;
        status?: string | null;
        diag_stage?: string | null;
        worker_stage?: string | null;
        started_at?: number | null;
        heartbeat_at?: number | null;
      }
    | undefined;
  if (!row) return null;
  return {
    dispatchMode: row.dispatch_mode ?? null,
    status: row.status ?? null,
    diagStage: row.diag_stage ?? null,
    workerStage: row.worker_stage ?? null,
    lastLivenessAt: row.heartbeat_at ?? row.started_at ?? null,
  };
}

export async function readRunDispatchPayload(
  runId: string,
): Promise<string | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT dispatch_payload FROM agent_runs WHERE id = ? LIMIT 1`,
    args: [runId],
  });
  const row = rows?.[0] as { dispatch_payload?: string | null } | undefined;
  if (!row) return null;
  const payload = row.dispatch_payload;
  return typeof payload === "string" && payload.length > 0 ? payload : null;
}

export async function clearRunDispatchPayload(runId: string): Promise<void> {
  await ensureRunTables();
  await withFencedExecutionWrite(
    async (tx) => {
      await tx.execute({
        sql: `UPDATE agent_runs SET dispatch_payload = NULL WHERE id = ?`,
        args: [runId],
      });
    },
    { runId },
  );
}

export async function listUnclaimedBackgroundRunIds(): Promise<string[]> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT id FROM agent_runs
          WHERE status = 'running'
            AND dispatch_mode = 'background'
            AND ${earlierTurnProjectionPendingSql()}
            AND COALESCE(heartbeat_at, started_at) < (CAST(? AS BIGINT) - ${UNCLAIMED_BACKGROUND_RUN_GRACE_MS})`,
    args: [Date.now()],
  });
  const ids: string[] = [];
  for (const row of rows ?? []) {
    const id = (row as { id?: unknown }).id;
    if (typeof id === "string" && id) ids.push(id);
  }
  return ids;
}

export interface UnclaimedBackgroundRunRow {
  id: string;
  startedAt: number;
  /**
   * Whether the row still carries the `dispatch_payload` a redispatched worker
   * would rehydrate its request body from. Eligibility for this sweep does NOT
   * imply it: a background row can reach the grace window having never had a
   * payload at all. Redispatching one of those asserts `payloadRef: true` to a
   * worker that then cannot rehydrate, so it kills the run as
   * `dispatch_payload_missing` — a reason that reads like data loss for what is
   * really an un-redispatchable handoff.
   */
  hasDispatchPayload: boolean;
}

export const UNCLAIMED_BACKGROUND_RUN_SWEEP_BATCH_LIMIT = 4;

export async function listUnclaimedBackgroundRunRows(options?: {
  limit?: number;
}): Promise<UnclaimedBackgroundRunRow[]> {
  await ensureRunTables();
  if (!(await hasRunningRuns())) return [];
  const client = getDbExec();
  const requestedLimit =
    options?.limit ?? UNCLAIMED_BACKGROUND_RUN_SWEEP_BATCH_LIMIT;
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.floor(requestedLimit))
    : UNCLAIMED_BACKGROUND_RUN_SWEEP_BATCH_LIMIT;
  const { rows } = await client.execute({
    sql: `SELECT id, started_at, (dispatch_payload IS NOT NULL) AS has_dispatch_payload FROM agent_runs
          WHERE status = 'running'
            AND dispatch_mode = 'background'
            AND ${earlierTurnProjectionPendingSql()}
            AND COALESCE(heartbeat_at, started_at) < (CAST(? AS BIGINT) - ${UNCLAIMED_BACKGROUND_RUN_GRACE_MS})
          ORDER BY COALESCE(heartbeat_at, started_at) ASC, started_at ASC
          LIMIT ${limit}`,
    args: [Date.now()],
  });
  const result: UnclaimedBackgroundRunRow[] = [];
  for (const row of rows ?? []) {
    const id = (row as { id?: unknown }).id;
    const startedAt = (row as { started_at?: unknown }).started_at;
    const hasPayload = (row as { has_dispatch_payload?: unknown })
      .has_dispatch_payload;
    if (typeof id === "string" && id) {
      result.push({
        id,
        startedAt:
          typeof startedAt === "number" ? startedAt : Number(startedAt) || 0,
        hasDispatchPayload: hasPayload === true,
      });
    }
  }
  return result;
}

export function shouldRedispatchUnclaimedBackgroundRun(
  row: { startedAt: number },
  now: number = Date.now(),
): boolean {
  return now - row.startedAt < UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS;
}

export async function countRunsForTurn(
  threadId: string,
  turnId: string,
): Promise<number> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT COUNT(*) AS run_count FROM agent_runs WHERE thread_id = ? AND turn_id = ?`,
    args: [threadId, turnId],
  });
  const raw = (rows?.[0] as { run_count?: unknown } | undefined)?.run_count;
  const count = Number(raw);
  return Number.isFinite(count) ? count : 0;
}

/**
 * The newest run of the turn before `turnId` in a thread: how the previous
 * request ended. Null when the thread has no earlier turn.
 */
export async function getPreviousTurnNewestRun(
  threadId: string,
  turnId: string,
): Promise<{
  turnId: string;
  status: string;
  terminalReason: string | null;
} | null> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT COALESCE(turn_id, id) AS turn_id, status, terminal_reason
          FROM agent_runs
          WHERE thread_id = ?
            AND COALESCE(turn_id, id) <> ?
            AND dispatch_mode IS DISTINCT FROM 'turn-abort'
          ORDER BY started_at DESC
          LIMIT 1`,
    args: [threadId, turnId],
  });
  const row = rows[0] as
    | { turn_id: string; status: string; terminal_reason: string | null }
    | undefined;
  return row
    ? {
        turnId: row.turn_id,
        status: row.status,
        terminalReason: row.terminal_reason,
      }
    : null;
}

export async function getTurnInitiatorByRun(
  runId: string,
): Promise<(AgentTurnInitiator & { firstRunId: string }) | null> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT i.principal_email, i.auth_user_id, i.org_id, i.org_scope, i.is_anonymous, i.first_run_id
          FROM agent_runs r
          JOIN agent_turn_initiators i
            ON i.thread_id = r.thread_id
           AND i.turn_id = COALESCE(r.turn_id, r.id)
          WHERE r.id = ?
          LIMIT 1`,
    args: [runId],
  });
  const row = rows?.[0] as
    | {
        principal_email?: unknown;
        auth_user_id?: unknown;
        org_id?: unknown;
        org_scope?: unknown;
        is_anonymous?: unknown;
        first_run_id?: unknown;
      }
    | undefined;
  if (
    typeof row?.principal_email !== "string" ||
    typeof row.first_run_id !== "string"
  ) {
    return null;
  }
  return {
    email: row.principal_email,
    authUserId: typeof row.auth_user_id === "string" ? row.auth_user_id : null,
    orgId: typeof row.org_id === "string" ? row.org_id : null,
    orgScope: row.org_scope === "personal" ? "personal" : null,
    anonymous: row.is_anonymous === true || row.is_anonymous === "t",
    firstRunId: row.first_run_id,
  };
}

async function bindTurnInitiator(
  db: DbExec,
  threadId: string,
  turnId: string,
  runId: string,
  initiator: AgentTurnInitiator,
): Promise<void> {
  const email = initiator.email.trim();
  if (!email) throw new Error("Agent turn initiator email is required");

  const bound = await db.execute({
    sql: `WITH inserted AS (
            INSERT INTO agent_turn_initiators
              (thread_id, turn_id, principal_email, auth_user_id, org_id, org_scope, is_anonymous, first_run_id, created_at)
            SELECT CAST(? AS TEXT), CAST(? AS TEXT), CAST(? AS TEXT), CAST(? AS TEXT), CAST(? AS TEXT), CAST(? AS TEXT), CAST(? AS BOOLEAN), CAST(? AS TEXT), CAST(? AS BIGINT)
            WHERE NOT EXISTS (
              SELECT 1 FROM agent_runs
              WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND id <> ?
            )
            ON CONFLICT (thread_id, turn_id) DO NOTHING
            RETURNING principal_email, auth_user_id, org_id, org_scope, is_anonymous
          )
          SELECT principal_email, auth_user_id, org_id, org_scope, is_anonymous FROM inserted /* guard:allow-unbounded-read — at most the one row this statement inserted */
          UNION ALL
          SELECT principal_email, auth_user_id, org_id, org_scope, is_anonymous
          FROM agent_turn_initiators WHERE thread_id = ? AND turn_id = ?
          LIMIT 1`,
    args: [
      threadId,
      turnId,
      email,
      initiator.authUserId ?? null,
      initiator.orgId ?? null,
      initiator.orgScope ?? null,
      initiator.anonymous,
      runId,
      Date.now(),
      threadId,
      turnId,
      runId,
      threadId,
      turnId,
    ],
  });
  const row = bound.rows[0] as TurnInitiatorRow | undefined;
  if (row) {
    assertTurnInitiatorMatches(row, initiator, threadId, turnId);
    return;
  }

  const concurrent = await db.execute({
    sql: `SELECT principal_email, auth_user_id, org_id, org_scope, is_anonymous
          FROM agent_turn_initiators WHERE thread_id = ? AND turn_id = ? LIMIT 1`,
    args: [threadId, turnId],
  });
  const concurrentRow = concurrent.rows[0] as TurnInitiatorRow | undefined;
  if (concurrentRow) {
    assertTurnInitiatorMatches(concurrentRow, initiator, threadId, turnId);
    return;
  }
  const priorRun = await db.execute({
    sql: `SELECT id FROM agent_runs
          WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND id <> ?
          LIMIT 1`,
    args: [threadId, turnId, runId],
  });
  if (priorRun.rows.length > 0) {
    throw new AgentTurnInitiatorUnavailableError(threadId, turnId);
  }
  throw new Error(`Agent turn ${turnId} initiator was not stored`);
}

interface TurnInitiatorRow {
  principal_email?: unknown;
  auth_user_id?: unknown;
  org_id?: unknown;
  org_scope?: unknown;
  is_anonymous?: unknown;
}

function assertTurnInitiatorMatches(
  row: TurnInitiatorRow,
  initiator: AgentTurnInitiator,
  threadId: string,
  turnId: string,
): void {
  if (
    row.principal_email !== initiator.email.trim() ||
    (row.auth_user_id ?? null) !== (initiator.authUserId ?? null) ||
    (row.org_id ?? null) !== (initiator.orgId ?? null) ||
    (row.org_scope ?? null) !== (initiator.orgScope ?? null) ||
    (row.is_anonymous === true || row.is_anonymous === "t") !==
      initiator.anonymous
  ) {
    throw new AgentTurnInitiatorMismatchError(threadId, turnId);
  }
}

/** The live run that keeps `tryClaimRunSlot` from claiming the thread. */
async function selectSlotHoldingRunId(
  executor: Pick<ReturnType<typeof getDbExec>, "execute">,
  threadId: string,
  now: number,
  maxStaleMs?: number,
): Promise<string | undefined> {
  const explicitCutoff = typeof maxStaleMs === "number";
  const active = await executor.execute({
    sql: `SELECT id FROM agent_runs
          WHERE thread_id = ?
            AND status = 'running'
            AND ${terminalRunEventExclusionSql()}
            AND ${livenessBasisSql()} >= ${explicitCutoff ? "?" : backgroundAwareStaleCutoffSql()}
          ORDER BY started_at DESC LIMIT 1`,
    args: [threadId, explicitCutoff ? now - maxStaleMs : now],
  });
  return (active.rows[0] as { id?: string } | undefined)?.id;
}

/**
 * The run currently holding the thread's run slot, read without claiming it,
 * so a request can refuse before work it would only repeat after a 409.
 */
export async function getSlotHoldingRunId(
  threadId: string,
): Promise<string | undefined> {
  await ensureRunTables();
  return selectSlotHoldingRunId(getDbExec(), threadId, Date.now());
}

export async function tryClaimRunSlot(
  threadId: string,
  runId: string,
  maxStaleMs?: number,
  options?: {
    turnId?: string;
    replayCompletedTurn?: boolean;
    dispatchMode?:
      | "foreground"
      | "foreground-self-chain"
      | "background"
      | "background-preparing";
    dispatchPayload?: string;
    continuationOrder?: number;
    turnInitiator?: AgentTurnInitiator;
    /** The stopped run this run continues in the same turn, and who asked. */
    continueOf?: { runId: string; trigger: ContinueTrigger };
    /** Defer a fresh turn while an earlier accepted inbox submission is queued. */
    hasPendingQueuedSubmission?: (tx: DbExec) => Promise<boolean>;
    /** Keep ordinary turns behind a pending tool approval on this thread. */
    hasPendingApproval?: (tx: DbExec) => Promise<boolean>;
    /** Cancel a completed approval pause before admitting an explicit interruption. */
    interruptApprovalPause?: boolean;
    afterInsert?: (tx: DbExec) => Promise<void>;
  },
): Promise<{
  claimed: boolean;
  activeRunId: string | null;
  queuedSubmissionPending?: boolean;
  approvalPending?: boolean;
  completedRunId?: string;
  turnAborted?: boolean;
  continueRefused?: ContinueRefusalCode;
}> {
  currentExecutionFence();
  if (options?.dispatchPayload) {
    assertNoInlineImageBytes(options.dispatchPayload, "dispatch_payload");
  }
  await ensureRunTables();
  if (options?.interruptApprovalPause) await ensureAgentToolApprovalTable();
  const client = getDbExec();
  const now = Date.now();
  const turnId = options?.turnId ?? runId;
  const continueOf = options?.continueOf;
  // A continuation names a run that already ended, so replaying the turn's
  // last finished run would hand back the stop it asked to move past.
  const replayCompletedTurn =
    options?.replayCompletedTurn === true &&
    Boolean(options.turnId) &&
    !continueOf;
  if (!client.transaction) {
    throw new Error("Atomic run-slot claims require transaction support");
  }
  if (options?.turnInitiator) {
    await prepareServicePrincipalRunStart(options.turnInitiator);
  }
  const transactionResult = await client.transaction(async (tx) => {
    if (options?.turnInitiator) {
      const denied = await lockAndAssertServicePrincipalMayStartRun(tx, {
        email: options.turnInitiator.email,
        orgId: options.turnInitiator.orgId,
      });
      if (denied) return { refused: denied } as const;
    }
    await lockThreadRunSlot(tx, threadId);
    await lockAndAssertCurrentExecutionFences(tx);
    const orderLock = await lockContinuationOrder(tx, threadId, turnId);
    const abortMarker = await tx.execute({
      sql: `SELECT id FROM agent_runs WHERE thread_id = ? AND turn_id = ? AND dispatch_mode = 'turn-abort' AND status = 'aborted' LIMIT 1`,
      args: [threadId, turnId],
    });
    if (abortMarker.rows.length > 0) {
      return {
        result: { claimed: false, activeRunId: null, turnAborted: true },
      } as const;
    }
    if (options?.turnInitiator) {
      await bindTurnInitiator(
        tx,
        threadId,
        turnId,
        runId,
        options.turnInitiator,
      );
    }
    const activeRunId = await selectSlotHoldingRunId(
      tx,
      threadId,
      now,
      maxStaleMs,
    );
    if (activeRunId) {
      return { result: { claimed: false, activeRunId } } as const;
    }
    if (replayCompletedTurn) {
      const latest = await tx.execute({
        sql: `SELECT id,
                     EXISTS (
                       SELECT 1 FROM agent_run_events terminal_events
                       WHERE terminal_events.run_id = agent_runs.id
                         AND (
                           terminal_events.event_data LIKE ?
                           OR terminal_events.event_data LIKE ?
                           OR terminal_events.event_data LIKE ?
                           OR terminal_events.event_data LIKE ?
                         )
                     ) AS has_terminal_event
              FROM agent_runs
              WHERE thread_id = ? AND turn_id = ?
              ORDER BY started_at DESC LIMIT 1`,
        args: [
          '{"type":"done"%',
          '{"type":"error"%',
          '{"type":"missing_api_key"%',
          '{"type":"loop_limit"%',
          threadId,
          turnId,
        ],
      });
      const latestRun = latest.rows[0] as
        | { id?: string; has_terminal_event?: boolean }
        | undefined;
      if (latestRun?.id && latestRun.has_terminal_event === true) {
        return {
          result: {
            claimed: false,
            activeRunId: null,
            completedRunId: latestRun.id,
          },
        } as const;
      }
    }
    if (options?.interruptApprovalPause) {
      const pauses = await getPendingCurrentTurnApprovals(threadId, tx);
      if (pauses.some((pause) => pause.status === "running")) {
        return {
          result: { claimed: false, activeRunId: null, approvalPending: true },
        } as const;
      }
      for (const pause of pauses) {
        await insertTurnAbortMarkers(tx, threadId, pause.turnId, "user", now);
      }
    }
    if (await options?.hasPendingApproval?.(tx)) {
      return {
        result: {
          claimed: false,
          activeRunId: null,
          approvalPending: true,
        },
      } as const;
    }
    // Admitted under the thread's slot lock, so two tabs continuing the same
    // stop start one run and the count of continuations stays exact.
    if (continueOf) {
      const turnRuns = await tx.execute({
        sql: `SELECT id, status, terminal_reason, completed_at,
                     COUNT(auto_continue_of) OVER () AS auto_continues,
                     MIN(started_at) OVER () AS turn_started_at,
                     EXISTS (
                       SELECT 1 FROM agent_runs later
                       WHERE later.thread_id = ?
                         AND COALESCE(later.turn_id, later.id) <> ?
                         AND later.started_at > agent_runs.started_at
                     ) AS later_turn_started
              FROM agent_runs
              WHERE thread_id = ? AND turn_id = ?
                AND dispatch_mode IS DISTINCT FROM 'turn-abort'
              ORDER BY started_at DESC LIMIT 1`,
        args: [threadId, turnId, threadId, turnId],
      });
      const row = turnRuns.rows[0] as
        | {
            id: string;
            status: string;
            terminal_reason: string | null;
            completed_at: number | string | null;
            auto_continues: number | string;
            turn_started_at: number | string;
            later_turn_started: boolean | string;
          }
        | undefined;
      const turn = row
        ? {
            newest: {
              id: row.id,
              status: row.status,
              terminalReason: row.terminal_reason,
              completedAt:
                row.completed_at === null ? null : Number(row.completed_at),
            },
            autoContinues: Number(row.auto_continues),
            startedAt: Number(row.turn_started_at),
          }
        : null;
      const admission =
        continueOf.trigger === "auto"
          ? admitAutoContinue({
              turn,
              stoppedRunId: continueOf.runId,
              nowMs: now,
              maxAutoContinuesPerTurn:
                getAppConfig().agent.maxAutoContinuesPerTurn,
            })
          : admitManualContinue({
              turn,
              stoppedRunId: continueOf.runId,
              laterTurnStarted:
                row?.later_turn_started === true ||
                row?.later_turn_started === "t",
            });
      if (!admission.admit) {
        return {
          result: {
            claimed: false,
            activeRunId: null,
            continueRefused: admission.code,
          },
        } as const;
      }
    }

    if (!continueOf && (await options?.hasPendingQueuedSubmission?.(tx))) {
      return {
        result: {
          claimed: false,
          activeRunId: null,
          queuedSubmissionPending: true,
        },
      } as const;
    }

    const continuationOrder =
      normalizeContinuationOrder(options?.continuationOrder) ??
      (await nextContinuationOrder(orderLock));
    const inserted = await tx.execute({
      sql: `INSERT INTO agent_runs (id, thread_id, status, started_at, heartbeat_at, last_progress_at, turn_id, dispatch_mode, dispatch_payload, continuation_order, auto_continue_of) VALUES (?, ?, 'running', ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      args: [
        runId,
        threadId,
        now,
        now,
        now,
        turnId,
        options?.dispatchMode ?? null,
        options?.dispatchPayload ?? null,
        continuationOrder,
        // Only automatic continuations count toward the turn's cap.
        continueOf?.trigger === "auto" ? continueOf.runId : null,
      ],
    });
    if ((inserted.rowsAffected ?? 0) !== 1) {
      throw new Error(`Failed to insert claimed run ${runId}`);
    }
    await options?.afterInsert?.(tx);
    return { result: { claimed: true, activeRunId: null } } as const;
  });
  if ("refused" in transactionResult && transactionResult.refused) {
    if (options?.turnInitiator) {
      await recordServicePrincipalDenial({
        ...options.turnInitiator,
        actionName: "agent-run:start",
        caller: "agent-run",
        error: transactionResult.refused,
      });
    }
    throw transactionResult.refused;
  }
  return transactionResult.result;
}

/**
 * Records the run's model. A `diagnostic` is written in the same update, so a
 * run start costs one fenced write rather than two.
 */
export async function setRunModel(
  runId: string,
  model: string,
  diagnostic?: { stage: RunDiagStage; detail?: string },
): Promise<void> {
  await ensureRunTables();
  const diagStage = diagnostic
    ? runDiagnosticPayload(diagnostic.stage, diagnostic.detail)
    : null;
  const workerStage =
    diagnostic && isWorkerDiagStage(diagnostic.stage) ? diagStage : null;
  await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs
                 SET model = ?,
                     diag_stage = COALESCE(?, diag_stage),
                     worker_stage = COALESCE(?, worker_stage)
               WHERE id = ? AND status = 'running'`,
        args: [model, diagStage, workerStage, runId],
      }),
    { runId },
  );
}

export async function setRunError(
  runId: string,
  errorCode: string | undefined,
  errorDetail: string | undefined,
): Promise<void> {
  if (!errorCode && !errorDetail) return;
  try {
    await ensureRunTables();
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql: `UPDATE agent_runs SET error_code = ?, error_detail = ? WHERE id = ?`,
          args: [
            errorCode ?? null,
            errorDetail ? errorDetail.slice(0, 2000) : null,
            runId,
          ],
        }),
      { runId },
    );
  } catch (error) {
    if (error instanceof ExecutionFenceError) throw error;
    // Diagnostics are best-effort; never let them break completion.
  }
}

export async function setRunTerminalReason(
  runId: string,
  terminalReason: string | undefined,
): Promise<void> {
  if (!terminalReason) return;
  try {
    await ensureRunTables();
    const reason = terminalReason.slice(0, 200);
    // Write-once for a row that is already terminal. Three writers in three
    // isolates race on this column — the mid-run checkpoint, the run-manager's
    // finalization, and the background worker's failure path — with no ordering
    // between them, and last-writer-wins let a late checkpoint relabel a row
    // another isolate had already finalized. That produced impossible rows
    // (status='errored' carrying a continuation reason, no error_code, no
    // terminal event) and misattributed 130 production runs to a failure mode
    // they never hit. A row still `running` has no honest reason yet, so it
    // stays writable; once one is recorded on a terminal row, it stands.
    const guard = `AND (status = 'running' OR terminal_reason IS NULL OR terminal_reason = '')`;
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql: isContinuationTerminalReason(reason)
            ? `UPDATE agent_runs SET terminal_reason = ?, status = CASE WHEN status = 'completed' THEN 'truncated' ELSE status END WHERE id = ? ${guard}`
            : `UPDATE agent_runs SET terminal_reason = ? WHERE id = ? ${guard}`,
          args: [reason, runId],
        }),
      { runId },
    );
  } catch (error) {
    if (error instanceof ExecutionFenceError) throw error;
    // Diagnostics are best-effort; never let them break completion.
  }
}

export async function setRunTerminalReasonIfStatus(
  runId: string,
  expectedStatus: "completed" | "truncated" | "errored" | "aborted",
  terminalReason: string,
): Promise<boolean> {
  await ensureRunTables();
  const { rowsAffected } = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs SET terminal_reason = ? WHERE id = ? AND status = ? AND (terminal_reason IS NULL OR terminal_reason = '')`,
        args: [terminalReason.slice(0, 200), runId, expectedStatus],
      }),
    { runId },
  );
  return (rowsAffected ?? 0) > 0;
}

/**
 * INVARIANT: a terminal event yields `completed` if and only if its reason is
 * `done`. Everything else either failed (`errored`) or stopped short
 * (`truncated`). Keep this in lockstep with `terminalReasonForEvent` below.
 */
function terminalStatusForEvent(
  event: AgentChatEvent,
): "completed" | "truncated" | "errored" | null {
  if (event.type === "error") return "errored";
  if (event.type === "missing_api_key") return "errored";
  if (event.type === "done") return "completed";
  if (event.type === "loop_limit" || event.type === "auto_continue") {
    return "truncated";
  }
  return null;
}

function terminalReasonForEvent(event: AgentChatEvent): string | null {
  if (event.type === "auto_continue") return event.reason || "auto_continue";
  if (event.type === "loop_limit") return "loop_limit";
  if (event.type === "missing_api_key") return "missing_api_key";
  if (event.type === "error") return `error:${event.errorCode || "unknown"}`;
  if (event.type === "done") return "done";
  return null;
}

function isRealFailureTerminalEvent(event: AgentChatEvent): boolean {
  if (event.type === "missing_api_key") return true;
  if (event.type !== "error") return false;
  return event.errorCode !== STALE_RUN_ERROR_EVENT.errorCode;
}

const RUN_RECONCILIATION_TERMINAL_EVENT_LIMIT = 100;

async function getRunEventForReconciliation(
  runId: string,
  client: DbExec = getDbExec(),
): Promise<{
  event: AgentChatEvent;
  eventAt: number | null;
} | null> {
  const { rows } = await client.execute({
    sql: `SELECT seq, event_data, event_at
          FROM agent_run_events
          WHERE run_id = ?
            AND (
              event_data LIKE '{"type":"done"%'
              OR event_data LIKE '{"type":"error"%'
              OR event_data LIKE '{"type":"missing_api_key"%'
              OR event_data LIKE '{"type":"loop_limit"%'
              OR event_data LIKE '{"type":"auto_continue"%'
            )
          ORDER BY seq DESC
          LIMIT ?`,
    args: [runId, RUN_RECONCILIATION_TERMINAL_EVENT_LIMIT],
  });
  let latestTerminal: {
    event: AgentChatEvent;
    eventAt: number | null;
    sequence: bigint;
  } | null = null;
  let newestUnreadableSequence: bigint | null = null;
  for (const row of rows as Array<{
    seq: number | string;
    event_at?: number | string | null;
    event_data?: string;
  }>) {
    const raw = row.event_data;
    if (!raw) continue;
    const sequence = BigInt(row.seq);
    try {
      const event = JSON.parse(raw) as AgentChatEvent;
      if (!terminalStatusForEvent(event) || !terminalReasonForEvent(event)) {
        continue;
      }
      const rawEventAt = row.event_at == null ? NaN : Number(row.event_at);
      const parsed = {
        event,
        eventAt:
          Number.isFinite(rawEventAt) && rawEventAt > 0 ? rawEventAt : null,
        sequence,
      };
      if (!latestTerminal || sequence > latestTerminal.sequence) {
        latestTerminal = parsed;
      }
      if (isRealFailureTerminalEvent(event)) {
        if (
          newestUnreadableSequence !== null &&
          newestUnreadableSequence > sequence
        ) {
          return {
            event: { ...TERMINAL_EVENT_UNREADABLE_ERROR_EVENT },
            eventAt: null,
          };
        }
        return parsed;
      }
    } catch (err) {
      if (
        newestUnreadableSequence === null ||
        sequence > newestUnreadableSequence
      ) {
        newestUnreadableSequence = sequence;
      }
      console.error(
        `[run-store] unreadable terminal event runId=${runId} seq=${String(row.seq)}: ${raw.slice(0, 120)}`,
        err instanceof Error ? err.message : err,
      );
    }
  }
  if (
    newestUnreadableSequence !== null &&
    (!latestTerminal || newestUnreadableSequence > latestTerminal.sequence)
  ) {
    return {
      event: { ...TERMINAL_EVENT_UNREADABLE_ERROR_EVENT },
      eventAt: null,
    };
  }
  if (!latestTerminal) return null;
  return { event: latestTerminal.event, eventAt: latestTerminal.eventAt };
}

function errorCodeForTerminalEvent(event: AgentChatEvent): string | null {
  if (event.type === "missing_api_key")
    return LLM_MISSING_CREDENTIALS_ERROR_CODE;
  if (event.type === "error") return event.errorCode ?? null;
  return null;
}

function errorDetailForTerminalEvent(event: AgentChatEvent): string | null {
  if (event.type === "missing_api_key") return LLM_MISSING_CREDENTIALS_MESSAGE;
  if (event.type !== "error") return null;
  return (event.details || event.error || "").slice(0, 2000) || null;
}

/**
 * Repair a run whose terminal event was durably appended but whose final
 * `agent_runs.status` write lost a race with reconnect/reaper code.
 *
 * The event ledger is the durable transcript users see. If its latest event is
 * terminal, the run is no longer alive and must not be converted into a stale
 * error later. This keeps `agent_runs` and `agent_run_events` from telling two
 * different stories after delayed DB writes or background function teardown.
 * This public path is for the active worker. The stale reaper uses a separate
 * transaction-side repair after excluding a live matching worker generation.
 */
export async function reconcileTerminalRunFromEvents(
  runId: string,
  options: { threadProjectionPending?: boolean } = {},
): Promise<boolean> {
  if (!currentExecutionFence()) return false;
  await ensureRunTables();
  const latest = await getRunEventForReconciliation(runId);
  if (!latest) return false;
  const status = terminalStatusForEvent(latest.event);
  const terminalReason = terminalReasonForEvent(latest.event);
  if (!status || !terminalReason) return false;

  const client = getDbExec();
  const errorCode = errorCodeForTerminalEvent(latest.event);
  const errorDetail = errorDetailForTerminalEvent(latest.event);
  const { rows: currentRows } = await client.execute({
    sql: `SELECT thread_id, COALESCE(turn_id, id) AS turn_id, status,
                 error_code, terminal_reason, completed_at,
                 thread_projection_pending
          FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  const current = currentRows[0] as
    | {
        thread_id?: string | null;
        turn_id?: string | null;
        status?: string | null;
        error_code?: string | null;
        terminal_reason?: string | null;
        completed_at?: number | string | null;
        thread_projection_pending?: boolean | string | number | null;
      }
    | undefined;
  if (
    typeof current?.thread_id !== "string" ||
    typeof current.turn_id !== "string"
  ) {
    return false;
  }
  const projectionAlreadyPending =
    current?.thread_projection_pending === true ||
    current?.thread_projection_pending === "t" ||
    current?.thread_projection_pending === 1;
  if (
    current &&
    current.status === status &&
    (current.error_code ?? null) === (errorCode ?? null) &&
    (current.terminal_reason ?? null) === terminalReason &&
    current.completed_at != null &&
    (!options.threadProjectionPending || projectionAlreadyPending)
  ) {
    return false;
  }
  const allowMatchingTerminalRepair =
    options.threadProjectionPending === true && current.status === status;
  const { rowsAffected } = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs
          SET status = ?,
              completed_at = COALESCE(completed_at, ?, ${livenessBasisSql()}),
              error_code = ?,
              error_detail = ?,
              terminal_reason = ?,
              thread_projection_retry_order = CASE WHEN ? THEN COALESCE(thread_projection_retry_order, nextval('agent_run_projection_retry_order_seq')) ELSE thread_projection_retry_order END,
              thread_projection_pending = CASE WHEN ? THEN TRUE ELSE thread_projection_pending END
          WHERE id = ?
            AND (
              status = 'running'
              OR (status = 'errored' AND error_code = ?)
              ${allowMatchingTerminalRepair ? "OR (status = ? AND terminal_reason = ?)" : ""}
            )`,
        args: [
          status,
          latest.eventAt,
          errorCode,
          errorDetail,
          terminalReason,
          options.threadProjectionPending === true,
          options.threadProjectionPending === true,
          runId,
          STALE_RUN_ERROR_EVENT.errorCode,
          ...(allowMatchingTerminalRepair ? [status, terminalReason] : []),
        ],
      }),
    {
      runId,
      threadId: current.thread_id,
      turnId: current.turn_id,
    },
  );
  return (rowsAffected ?? 0) > 0;
}

export const RUN_DIAG_STAGE = {
  routeEntered: "route_entered",
  authFailed: "auth_failed",
  authPassed: "auth_passed",
  workerEntered: "worker_entered",
  workerClaimed: "worker_claimed",
  workerClaimLost: "worker_claim_lost",
  workerStarted: "worker_started",
  workerSetupStep: "worker_setup_step",
  setupTimings: "setup_timings",
  workerThrew: "worker_threw",
  routeThrew: "route_threw",
  foregroundInlineRecovery: "foreground_inline_recovery",
  staleRunRecoveryAttempted: "stale_run_recovery_attempted",
  runBoundaryReached: "run_boundary_reached",
  staleRunReaped: "stale_run_reaped",
} as const;

export type RunDiagStage = (typeof RUN_DIAG_STAGE)[keyof typeof RUN_DIAG_STAGE];

export interface RouteFailureDiagnosticEvidence {
  format: "route_failure_v1";
  errorMetadata?: "unreadable";
  errorName?: string;
  errorCode?: string;
  httpStatus?: string;
  causeName?: string;
}

function runDiagnosticPayload(
  stage: RunDiagStage,
  detail?: string,
  evidence?: RouteFailureDiagnosticEvidence,
): string {
  // raw-sql-ok: diagnostic JSON is passed only as a bound SQL value.
  const payloadFields = {
    stage,
    ...(detail ? { detail: detail.slice(0, 1500) } : {}),
    ...(stage === RUN_DIAG_STAGE.routeThrew && evidence ? { evidence } : {}),
    at: Date.now(),
  };
  // raw-sql-ok: diagnostic JSON is passed only as a bound SQL value.
  let payload = JSON.stringify(payloadFields);
  if (payload.length > 2000 && typeof payloadFields.detail === "string") {
    const fullDetail = payloadFields.detail;
    let low = 0;
    let high = fullDetail.length;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      payloadFields.detail = fullDetail.slice(0, middle);
      if (JSON.stringify(payloadFields).length <= 2000) low = middle;
      else high = middle - 1;
    }
    if (low === 0) delete payloadFields.detail;
    else payloadFields.detail = fullDetail.slice(0, low);
    // raw-sql-ok: diagnostic JSON is passed only as a bound SQL value.
    payload = JSON.stringify(payloadFields);
  }
  return payload;
}

function isWorkerDiagStage(stage: RunDiagStage): boolean {
  return (
    stage === RUN_DIAG_STAGE.workerSetupStep ||
    stage === RUN_DIAG_STAGE.workerStarted
  );
}

export async function recordRunDiagnostic(
  runId: string,
  stage: RunDiagStage,
  detail?: string,
  evidence?: RouteFailureDiagnosticEvidence,
): Promise<void> {
  if (!runId) return;
  try {
    await ensureRunTables();
    const payload = runDiagnosticPayload(stage, detail, evidence);
    const isWorkerStage = isWorkerDiagStage(stage);
    if (isWorkerStage) {
      await withFencedExecutionWrite(
        (tx) =>
          tx.execute({
            sql: `UPDATE agent_runs SET diag_stage = ?, worker_stage = ? WHERE id = ?`,
            args: [payload, payload, runId],
          }),
        { runId },
      );
    } else {
      await withFencedExecutionWrite(
        (tx) =>
          tx.execute({
            sql: `UPDATE agent_runs SET diag_stage = ? WHERE id = ?`,
            args: [payload, runId],
          }),
        { runId },
      );
    }
  } catch (error) {
    if (error instanceof ExecutionFenceError) throw error;
    // Diagnostics are best-effort; never let them break the run or the route.
  }
}

const HEARTBEAT_WRITE_TIMEOUT_MS = Math.floor(RUN_STALE_MS / 3);

export async function updateRunHeartbeat(runId: string): Promise<void> {
  await ensureRunTables();
  await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs
          SET heartbeat_at = ?,
              peak_rss_mb = CASE
                WHEN peak_rss_mb IS NULL OR peak_rss_mb < ? THEN ?
                ELSE peak_rss_mb
              END
          WHERE id = ? AND status = 'running'`,
        args: [Date.now(), currentRssMb(), currentRssMb(), runId],
        timeoutMs: HEARTBEAT_WRITE_TIMEOUT_MS,
        maxAttempts: 1,
      }),
    { runId },
  );
}

function currentRssMb(): number {
  try {
    const rss = process.memoryUsage?.().rss;
    return typeof rss === "number" ? Math.round(rss / 1024 / 1024) : 0;
  } catch {
    return 0;
  }
}

export async function bumpRunProgress(runId: string): Promise<boolean> {
  await ensureRunTables();
  const now = Date.now();
  const { rowsAffected } = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs SET last_progress_at = CASE WHEN last_progress_at IS NULL OR last_progress_at < ? THEN ? ELSE last_progress_at END WHERE id = ? AND status = 'running'`,
        args: [now, now, runId],
      }),
    { runId },
  );
  return (rowsAffected ?? 0) > 0;
}

/**
 * Mirror run-manager's in-memory `inFlightWorkCount` 0<->N transitions into
 * SQL so callers can report when a run is holding a tool call or A2A
 * `agent_call` delegation.
 *
 * `inFlight: true` only writes when the row is still `NULL` — a defense-in-
 * depth belt-and-suspenders against a nested 1->2 transition clobbering the
 * ORIGINAL start time with a later one (the caller's own counter already
 * dedupes 0->1 transitions; this WHERE just makes the write itself
 * idempotent/order-independent too). When `markerSince` is supplied for a
 * clear, the UPDATE is conditional on the marker still having that value. The
 * run manager serializes marker writes and supplies this token so a delayed
 * clear from one tool cannot erase a newer tool's marker.
 *
 * Best-effort: callers fire-and-forget so a write failure here never blocks
 * event emission or aborts the run. The run manager logs marker-write failures
 * while preserving transition order. Run liveness remains governed by the
 * execution lease and heartbeat.
 */
export async function setRunInFlightMarker(
  runId: string,
  inFlight: boolean,
  markerSince?: number,
): Promise<void> {
  await ensureRunTables();
  if (inFlight) {
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql: `UPDATE agent_runs SET in_flight_since = ? WHERE id = ? AND status = 'running' AND in_flight_since IS NULL`,
          args: [markerSince ?? Date.now(), runId],
        }),
      { runId },
    );
  } else {
    await withFencedExecutionWrite(
      (tx) =>
        tx.execute({
          sql:
            markerSince == null
              ? `UPDATE agent_runs SET in_flight_since = NULL WHERE id = ?`
              : `UPDATE agent_runs SET in_flight_since = NULL WHERE id = ? AND in_flight_since = ?`,
          args: markerSince == null ? [runId] : [runId, markerSince],
        }),
      { runId },
    );
  }
}

interface StaleRunRecoverySuccessor {
  successorRunId: string;
  threadId: string;
  turnId: string;
}

type StaleRunRecoveryOutcome =
  | ({ outcome: "recovered" } & StaleRunRecoverySuccessor)
  | { outcome: "not_background" }
  | { outcome: "not_redispatchable" }
  | { outcome: "newer_run_exists" }
  | { outcome: "execution_lease_changed" }
  | { outcome: "turn_aborted" }
  | { outcome: "budget_exhausted" }
  | { outcome: "repeated_no_progress" };

function generateRecoveryRunId(): string {
  return `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type StaleRecoveryDispatchPayloadResult =
  | { ok: true; payload: string }
  | {
      ok: false;
      reason: "malformed_json" | "invalid_shape" | "unsafe_payload";
    };

function staleRecoveryDispatchPayload(
  payload: string,
  runId: string,
): StaleRecoveryDispatchPayloadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return { ok: false, reason: "malformed_json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "invalid_shape" };
  }

  try {
    const serialized = JSON.stringify({
      ...stripInlineBytes(parsed as Record<string, unknown>, "placeholder"),
      internalContinuation: true,
      // The worker replaces __backgroundRun when rehydrating a payloadRef.
      [AGENT_CHAT_RECOVERY_OF_RUN_FIELD]: runId,
    });
    assertNoInlineImageBytes(serialized, "stale recovery dispatch_payload");
    return { ok: true, payload: serialized };
  } catch {
    return { ok: false, reason: "unsafe_payload" };
  }
}

async function attemptStaleRunRecovery(
  db: DbExec,
  runId: string,
): Promise<StaleRunRecoveryOutcome> {
  const { rows } = await db.execute({
    sql: `SELECT thread_id, turn_id, dispatch_mode, dispatch_payload, started_at FROM agent_runs WHERE id = ? LIMIT 1`,
    args: [runId],
  });
  const row = rows?.[0] as
    | {
        thread_id?: string | null;
        turn_id?: string | null;
        dispatch_mode?: string | null;
        dispatch_payload?: string | null;
        started_at?: number | string | null;
      }
    | undefined;
  const dispatchMode = row?.dispatch_mode ?? "";
  if (
    !row?.thread_id ||
    !dispatchMode.startsWith("background") ||
    dispatchMode === "background-preparing"
  ) {
    return { outcome: "not_background" };
  }
  const payload = row.dispatch_payload;
  if (typeof payload !== "string" || payload.length === 0) {
    return { outcome: "not_redispatchable" };
  }
  const recoveryPayload = staleRecoveryDispatchPayload(payload, runId);
  if (!recoveryPayload.ok) return { outcome: "not_redispatchable" };
  const threadId = row.thread_id;
  const turnId = row.turn_id ?? runId;
  const startedAt = Number(row.started_at) || 0;

  const abortMarker = await db.execute({
    sql: `SELECT id FROM agent_runs WHERE thread_id = ? AND turn_id = ?
          AND dispatch_mode = 'turn-abort' AND status = 'aborted' LIMIT 1`,
    args: [threadId, turnId],
  });
  if (abortMarker.rows.length > 0) return { outcome: "turn_aborted" };

  const orderLock = await lockContinuationOrder(db, threadId, turnId);

  const { rows: newerRows } = await db.execute({
    sql: `SELECT id FROM agent_runs WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND id != ? AND started_at > ? LIMIT 1`,
    args: [threadId, turnId, runId, startedAt],
  });
  if ((newerRows?.length ?? 0) > 0) {
    return { outcome: "newer_run_exists" };
  }

  const { rows: countRows } = await db.execute({
    sql: `SELECT COUNT(*) AS run_count FROM agent_runs WHERE thread_id = ? AND COALESCE(turn_id, id) = ?`,
    args: [threadId, turnId],
  });
  const turnRunCount = Number(
    (countRows?.[0] as { run_count?: unknown } | undefined)?.run_count,
  );
  if (Number.isFinite(turnRunCount) && turnRunLedgerExhausted(turnRunCount)) {
    return { outcome: "budget_exhausted" };
  }

  const { rows: staleCountRows } = await db.execute({
    sql: `SELECT COUNT(*) AS stale_count FROM agent_runs WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND error_code = ? AND id <> ?`,
    args: [threadId, turnId, STALE_RUN_ERROR_EVENT.errorCode, runId],
  });
  const staleSuccessorCount = Number(
    (staleCountRows?.[0] as { stale_count?: unknown } | undefined)?.stale_count,
  );
  if (
    Number.isFinite(staleSuccessorCount) &&
    staleSuccessorCount >= STALE_RUN_RECOVERY_MAX_SUCCESSORS_PER_TURN
  ) {
    return { outcome: "repeated_no_progress" };
  }

  const { rows: recentRows } = await db.execute({
    sql: `SELECT error_code, started_at, last_progress_at FROM agent_runs WHERE thread_id = ? AND COALESCE(turn_id, id) = ? ORDER BY started_at DESC LIMIT ?`,
    args: [threadId, turnId, STALE_RUN_RECOVERY_CONSECUTIVE_NO_PROGRESS_LIMIT],
  });
  const recent = (recentRows ?? []) as Array<{
    error_code?: string | null;
    started_at: number | string;
    last_progress_at: number | string | null;
  }>;
  const allDeadOnArrival =
    recent.length === STALE_RUN_RECOVERY_CONSECUTIVE_NO_PROGRESS_LIMIT &&
    recent.every((r) => {
      if (r.error_code !== STALE_RUN_ERROR_EVENT.errorCode) return false;
      const started = Number(r.started_at) || 0;
      const progress =
        r.last_progress_at == null ? null : Number(r.last_progress_at);
      return (
        progress === null ||
        progress - started < STALE_RUN_RECOVERY_NO_PROGRESS_WINDOW_MS
      );
    });
  if (allDeadOnArrival) {
    return { outcome: "repeated_no_progress" };
  }

  const successorRunId = generateRecoveryRunId();
  const now = Date.now();
  const continuationOrder = await nextContinuationOrder(orderLock);
  assertNoInlineImageBytes(
    recoveryPayload.payload,
    "stale recovery dispatch_payload",
  );
  const inserted = await db.execute({
    sql: `INSERT INTO agent_runs (id, thread_id, status, started_at, heartbeat_at, last_progress_at, turn_id, dispatch_mode, dispatch_payload, continuation_order) VALUES (?, ?, 'running', ?, ?, ?, ?, 'background', ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id`,
    args: [
      successorRunId,
      threadId,
      now,
      now,
      now,
      turnId,
      recoveryPayload.payload,
      continuationOrder,
    ],
  });
  if (inserted.rows.length !== 1) {
    throw new Error(`Stale-run successor ${successorRunId} was not inserted`);
  }
  return { outcome: "recovered", successorRunId, threadId, turnId };
}

function attemptStaleRunRecoveryDispatch(successorRunId: string): void {
  void (async () => {
    try {
      const [
        {
          AGENT_CHAT_BACKGROUND_RUN_FIELD,
          backgroundRunInitiatorMarker,
          resolveAgentChatProcessRunDispatchPath,
        },
        { fireInternalDispatch },
      ] = await Promise.all([
        import("./durable-background.js"),
        import("../server/self-dispatch.js"),
      ]);
      const initiator = await getTurnInitiatorByRun(successorRunId);
      await fireInternalDispatch({
        path: resolveAgentChatProcessRunDispatchPath(),
        taskId: successorRunId,
        body: {
          internalContinuation: true,
          [AGENT_CHAT_BACKGROUND_RUN_FIELD]: {
            runId: successorRunId,
            payloadRef: true,
            ...backgroundRunInitiatorMarker(successorRunId, initiator),
          },
        },
      });
    } catch (err) {
      console.error(
        "[run-store] stale-run recovery redispatch attempt failed (leaving successor claimable for the sweep):",
        successorRunId,
        err instanceof Error ? err.message : err,
      );
    }
  })();
}

function priorDiagStageLabel(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as { stage?: unknown }).stage === "string"
    ) {
      return (parsed as { stage: string }).stage;
    }
  } catch {
    // coercion-ok: not the `{stage,...}` JSON shape — the raw text is returned
    // below, so the caller still sees the original value, not a blank.
  }
  return raw.slice(0, 120);
}

async function reconcileTerminalRunInRecoveryTransaction(
  tx: DbExec,
  runId: string,
): Promise<SqlEndedRun | null> {
  const latest = await getRunEventForReconciliation(runId, tx);
  if (!latest) return null;
  const status = terminalStatusForEvent(latest.event);
  const terminalReason = terminalReasonForEvent(latest.event);
  if (!status || !terminalReason) return null;

  const errorCode = errorCodeForTerminalEvent(latest.event);
  const { rows, rowsAffected } = await tx.execute({
    sql: `UPDATE agent_runs
          SET status = ?,
              completed_at = COALESCE(completed_at, ?, ${livenessBasisSql()}),
              error_code = ?,
              error_detail = ?,
              terminal_reason = ?
          WHERE id = ? AND status = 'running'
            AND ${earlierTurnProjectionPendingSql()}
          ${ENDED_RUN_RETURNING}`,
    args: [
      status,
      latest.eventAt,
      errorCode,
      errorDetailForTerminalEvent(latest.event),
      terminalReason,
      runId,
    ],
  });
  if ((rowsAffected ?? 0) !== 1) return null;
  return {
    runId,
    ending: { status, terminalReason, errorCode: errorCode ?? undefined },
    row: rows?.[0] as EndedRunRow | undefined,
  };
}

async function reapSingleStaleRun(
  runId: string,
  source: string,
  maxStaleMs?: number,
): Promise<{ reaped: boolean; projection: StaleRunProjectionOutcome }> {
  const completedAt = Date.now();
  const staleClause =
    typeof maxStaleMs === "number"
      ? `${livenessBasisSql()} < ?`
      : `${livenessBasisSql()} < ${backgroundAwareStaleCutoffSql()}`;
  const staleArgs =
    typeof maxStaleMs === "number" ? [completedAt - maxStaleMs] : [completedAt];
  const updateSql = `UPDATE agent_runs
          SET status = 'errored',
              completed_at = COALESCE(completed_at, ${livenessBasisSql()}),
              error_code = ?,
              error_detail = ?,
              terminal_reason = ?
          WHERE id = ?
            AND status = 'running'
            AND ${earlierTurnProjectionPendingSql()}
            AND ${terminalRunEventExclusionSql()}
            AND ${staleClause}
          ${ENDED_RUN_RETURNING}`;
  const updateArgs = [
    STALE_RUN_ERROR_EVENT.errorCode,
    STALE_RUN_ERROR_EVENT.details,
    STALE_RUN_TERMINAL_REASON,
    runId,
    ...staleArgs,
  ];

  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Atomic stale-run fencing requires transaction support");
  }
  const owner = await client.execute({
    sql: `SELECT thread_id, COALESCE(turn_id, id) AS turn_id
          FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  const runScope = owner.rows[0] as
    | { thread_id?: unknown; turn_id?: unknown }
    | undefined;
  if (
    typeof runScope?.thread_id !== "string" ||
    typeof runScope.turn_id !== "string"
  ) {
    return { reaped: false, projection: "projected" };
  }
  const reapResult = await client.transaction(async (tx) => {
    await lockThreadRunSlot(tx, runScope.thread_id as string);
    const lease = await lockTurnExecutionLease(
      tx,
      runScope.thread_id as string,
      runScope.turn_id as string,
    );
    const currentRun = await tx.execute({
      sql: `SELECT status, worker_generation FROM agent_runs WHERE id = ? FOR UPDATE`,
      args: [runId],
    });
    const run = currentRun.rows[0] as
      | { status?: unknown; worker_generation?: number | string | null }
      | undefined;
    if (run?.status !== "running") return { reaped: false, outcome: null };
    const generationMatches =
      lease !== null &&
      lease.ownerRunId === runId &&
      (run.worker_generation == null ||
        String(run.worker_generation) === lease.generation);
    if (lease?.isLive && generationMatches) {
      return { reaped: false, outcome: null };
    }
    if (
      typeof maxStaleMs !== "number" &&
      lease &&
      generationMatches &&
      (await ownsLapsedTurnLease(
        tx,
        {
          threadId: runScope.thread_id as string,
          turnId: runScope.turn_id as string,
          runId,
          generation: lease.generation,
        },
        { lapsedWithinMs: TURN_EXECUTION_LEASE_MS },
      ))
    ) {
      return { reaped: false, outcome: null };
    }
    const repaired = await reconcileTerminalRunInRecoveryTransaction(tx, runId);
    if (repaired) {
      if (generationMatches && lease) {
        await tx.execute({
          sql: `UPDATE agent_execution_leases
                SET lease_expires_at = clock_timestamp(), updated_at = clock_timestamp()
                WHERE thread_id = ? AND turn_id = ? AND owner_run_id = ?
                  AND generation = CAST(? AS BIGINT)`,
          args: [runScope.thread_id, runScope.turn_id, runId, lease.generation],
        });
      }
      const executionLeaseChanged =
        !generationMatches && (lease !== null || run.worker_generation != null);
      const shouldProjectRepairedRun =
        generationMatches || (!lease && run.worker_generation == null);
      const outcome =
        isContinuationTerminalReason(repaired.ending.terminalReason) &&
        !executionLeaseChanged
          ? await attemptStaleRunRecovery(tx, runId)
          : null;
      if (shouldProjectRepairedRun) {
        const projection = await tx.execute({
          sql: `UPDATE agent_runs
                SET thread_projection_pending = TRUE,
                    thread_projection_retry_order = COALESCE(thread_projection_retry_order, nextval('agent_run_projection_retry_order_seq'))
                WHERE id = ? AND status = ?
                RETURNING id`,
          args: [runId, repaired.ending.status],
        });
        if ((projection.rowsAffected ?? projection.rows.length) !== 1) {
          throw new Error(
            `Repaired run ${runId} did not retain its thread projection retry marker`,
          );
        }
      }
      return {
        reaped: false,
        outcome,
        repaired,
        shouldProjectRepairedRun,
      };
    }
    const { rows, rowsAffected } = await tx.execute({
      sql: updateSql,
      args: updateArgs,
    });
    const reaped = (rowsAffected ?? 0) > 0;
    let outcome: StaleRunRecoveryOutcome | null = null;
    if (reaped) {
      if (generationMatches && lease) {
        await tx.execute({
          sql: `UPDATE agent_execution_leases
                SET lease_expires_at = clock_timestamp(), updated_at = clock_timestamp()
                WHERE thread_id = ? AND turn_id = ? AND owner_run_id = ?
                  AND generation = CAST(? AS BIGINT)`,
          args: [runScope.thread_id, runScope.turn_id, runId, lease.generation],
        });
      }
      const executionLeaseChanged =
        !generationMatches && (lease !== null || run.worker_generation != null);
      outcome = executionLeaseChanged
        ? { outcome: "execution_lease_changed" }
        : await attemptStaleRunRecovery(tx, runId);
      await appendTerminalRunEventInTransaction(
        tx,
        runId,
        STALE_RUN_ERROR_EVENT,
      );
      if (outcome.outcome !== "execution_lease_changed") {
        const projection = await tx.execute({
          sql: `UPDATE agent_runs
                SET thread_projection_pending = TRUE,
                    thread_projection_retry_order = COALESCE(thread_projection_retry_order, nextval('agent_run_projection_retry_order_seq'))
                WHERE id = ? AND status = 'errored'
                RETURNING id`,
          args: [runId],
        });
        if ((projection.rowsAffected ?? projection.rows.length) !== 1) {
          throw new Error(
            `Stale run ${runId} did not retain its thread projection retry marker`,
          );
        }
      }
    }
    return {
      reaped,
      outcome,
      reapedRow: rows?.[0] as EndedRunRow | undefined,
    };
  });
  const { reaped, outcome } = reapResult;
  // Taken from the committed attempt: a rolled-back one ended nothing.
  const ended: SqlEndedRun | null =
    "repaired" in reapResult && reapResult.repaired
      ? reapResult.repaired
      : reaped
        ? {
            runId,
            ending: reapedRunEnding({
              source,
              errorCode: STALE_RUN_ERROR_EVENT.errorCode,
              terminalReason: STALE_RUN_TERMINAL_REASON,
              recoveryOutcome: staleRunRecoveryLabel(outcome),
            }),
            row: "reapedRow" in reapResult ? reapResult.reapedRow : undefined,
          }
        : null;
  // Handed off as soon as it commits: a sweep cut short must not lose the
  // runs it already ended, which no later sweep can see.
  if (ended) trackRunsEndedInSql([ended]);

  let forensics = "";
  let priorStageInfo = "";
  if (reaped) {
    const read = await client
      .execute({
        sql: `SELECT started_at, heartbeat_at, last_progress_at, in_flight_since,
                     dispatch_mode, dispatch_payload, diag_stage, worker_stage
                FROM agent_runs WHERE id = ?`,
        args: [runId],
      })
      .then((res) => {
        const row = (res.rows as unknown as Array<Record<string, unknown>>)[0];
        if (!row)
          return { forensics: "forensics=row_missing", priorStageInfo: "" };
        const num = (v: unknown) => (v == null ? null : Number(v));
        const priorParts: string[] = [];
        const priorDiag = priorDiagStageLabel(row.diag_stage);
        const priorWorker = priorDiagStageLabel(row.worker_stage);
        if (priorDiag) priorParts.push(`priorDiag=${priorDiag}`);
        if (priorWorker) priorParts.push(`priorWorker=${priorWorker}`);
        return {
          forensics: describeStaleReap({
            startedAt: num(row.started_at),
            heartbeatAt: num(row.heartbeat_at),
            lastProgressAt: num(row.last_progress_at),
            inFlightSince: num(row.in_flight_since),
            dispatchMode: (row.dispatch_mode as string | null) ?? null,
            hasDispatchPayload: row.dispatch_payload != null,
            ...(typeof maxStaleMs === "number" ? { maxStaleMs } : {}),
            now: completedAt,
          }),
          priorStageInfo: priorParts.join(" "),
        };
      })
      // Best-effort throughout: a diagnostic that could fail a reap would be
      // strictly worse than no diagnostic. But an empty string reads as "reaped
      // with nothing worth saying" — the exact ambiguity these forensics exist
      // to remove — so an unreadable row says so instead of going quiet.
      .catch((err) => ({
        forensics: `forensics=unreadable ${(err instanceof Error ? err.message : String(err)).slice(0, 120)}`,
        priorStageInfo: "",
      }));
    forensics = read.forensics;
    priorStageInfo = read.priorStageInfo;
  }

  // Saved before the successor starts: a successor that folds its own reply
  // first would have this older run's steps land after its, and take its
  // error and status.
  let projection: StaleRunProjectionOutcome = "projected";
  if ("repaired" in reapResult && reapResult.shouldProjectRepairedRun) {
    projection = await finalizeStaleRun(runId, source);
  } else if (reaped) {
    // A newer generation owns the turn, so it must remain the sole thread projector.
    projection = await finalizeStaleRun(
      runId,
      source,
      outcome?.outcome !== "execution_lease_changed",
    );
  }

  if (
    (reaped || "repaired" in reapResult) &&
    outcome &&
    outcome.outcome !== "not_background"
  ) {
    const outcomeDetail =
      outcome.outcome === "recovered"
        ? `recovered successorRunId=${outcome.successorRunId}`
        : `declined reason=${outcome.outcome}`;
    const detail = priorStageInfo
      ? `${outcomeDetail} ${priorStageInfo}`
      : outcomeDetail;
    await recordRunDiagnostic(
      runId,
      RUN_DIAG_STAGE.staleRunRecoveryAttempted,
      forensics ? `${detail} ${forensics}` : detail,
    ).catch(() => {});
    if (outcome.outcome === "recovered" && projection === "projected") {
      attemptStaleRunRecoveryDispatch(outcome.successorRunId);
    }
  } else if (reaped && forensics) {
    await recordRunDiagnostic(
      runId,
      RUN_DIAG_STAGE.staleRunReaped,
      forensics,
    ).catch(() => {});
  }

  return { reaped, projection };
}

export async function reapIfStale(
  runId: string,
  maxStaleMs?: number,
): Promise<boolean> {
  await ensureRunTables();
  if (await reconcileTerminalRunFromEvents(runId)) return false;
  const result = await reapSingleStaleRun(runId, "reap-if-stale", maxStaleMs);
  if (!result.reaped && (await reconcileTerminalRunFromEvents(runId)))
    return false;
  return result.reaped;
}

export async function reapUnclaimedBackgroundRun(
  runId: string,
): Promise<boolean> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error(
      "Atomic unclaimed-background reaping requires transaction support",
    );
  }
  const completedAt = Date.now();
  const cutoff = completedAt - UNCLAIMED_BACKGROUND_RUN_GRACE_MS;
  const { reaped, row } = await client.transaction(async (tx) => {
    const { rows, rowsAffected } = await tx.execute({
      sql: `UPDATE agent_runs
            SET status = 'errored',
                completed_at = ?,
                error_code = ?,
                error_detail = ?,
                terminal_reason = ?
            WHERE id = ?
              AND status = 'running'
              AND dispatch_mode = 'background'
              AND COALESCE(heartbeat_at, started_at) < ?
              AND ${earlierTurnProjectionPendingSql()}
            ${ENDED_RUN_RETURNING}`,
      args: [
        completedAt,
        UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT.errorCode,
        UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT.details,
        UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT.errorCode,
        runId,
        cutoff,
      ],
    });
    const updated = (rowsAffected ?? 0) > 0;
    if (updated) {
      await appendTerminalRunEventInTransaction(
        tx,
        runId,
        UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT,
      );
    }
    return { reaped: updated, row: rows?.[0] as EndedRunRow | undefined };
  });
  if (reaped) {
    try {
      await recordRunDiagnostic(
        runId,
        RUN_DIAG_STAGE.workerThrew,
        "unclaimed background dispatch reaped (worker never claimed the run)",
      );
    } catch (error) {
      captureError(error, {
        tags: {
          component: "agent-run-store",
          operation: "record-unclaimed-background-reap-diagnostic",
        },
        extra: { runId },
      });
    }
    trackReapedRun(
      runId,
      {
        source: "reap-unclaimed-background",
        errorCode: UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT.errorCode,
        terminalReason: UNCLAIMED_BACKGROUND_RUN_ERROR_EVENT.errorCode,
      },
      row,
    );
  }
  return reaped;
}

export async function updateRunStatus(
  runId: string,
  status: "completed" | "truncated" | "errored" | "aborted",
): Promise<void> {
  await ensureRunTables();
  await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs SET status = ?, completed_at = ?, dispatch_payload = NULL WHERE id = ?`,
        args: [status, Date.now(), runId],
      }),
    { runId },
  );
}

export async function updateRunStatusIfRunning(
  runId: string,
  status: "completed" | "truncated" | "errored" | "aborted",
  options: { threadProjectionPending?: boolean; terminalReason?: string } = {},
): Promise<boolean> {
  await ensureRunTables();
  const terminalReason = options.terminalReason?.slice(0, 200);
  const { rowsAffected } = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs SET status = ?, completed_at = ?, dispatch_payload = NULL,
                     thread_projection_retry_order = CASE WHEN ? THEN COALESCE(thread_projection_retry_order, nextval('agent_run_projection_retry_order_seq')) ELSE thread_projection_retry_order END,
                     thread_projection_pending = CASE WHEN ? THEN TRUE ELSE thread_projection_pending END
                     ${terminalReason === undefined ? "" : ", terminal_reason = ?"}
              WHERE id = ? AND status = 'running'`,
        args: [
          status,
          Date.now(),
          options.threadProjectionPending === true,
          options.threadProjectionPending === true,
          ...(terminalReason === undefined ? [] : [terminalReason]),
          runId,
        ],
      }),
    { runId },
  );
  return (rowsAffected ?? 0) > 0;
}

export async function updateRunTerminalStateIfRunning(
  runId: string,
  terminal: {
    status: "completed" | "truncated" | "errored" | "aborted";
    terminalReason: string;
    errorCode?: string;
    errorDetail?: string;
  },
): Promise<boolean> {
  await ensureRunTables();
  const terminalReason = terminal.terminalReason.slice(0, 200);
  const status =
    terminal.status === "completed" &&
    isContinuationTerminalReason(terminalReason)
      ? "truncated"
      : terminal.status;
  const { rowsAffected } = await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `UPDATE agent_runs
              SET status = ?, completed_at = ?, dispatch_payload = NULL,
                  error_code = ?, error_detail = ?, terminal_reason = ?
              WHERE id = ? AND status = 'running'`,
        args: [
          status,
          Date.now(),
          terminal.errorCode ?? null,
          terminal.errorDetail?.slice(0, 2000) ?? null,
          terminalReason,
          runId,
        ],
      }),
    { runId },
  );
  return (rowsAffected ?? 0) > 0;
}

/** A setup failure can precede the run-manager fence, so serialize it with reaping. */
export async function finalizeClaimedBackgroundRunFailure(
  runId: string,
  failure: {
    errorCode: string;
    errorDetail: string;
    event: Extract<AgentChatEvent, { type: "error" }>;
  },
): Promise<boolean> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error(
      "Background run failure finalization requires transaction support",
    );
  }
  const owner = await client.execute({
    sql: `SELECT thread_id, COALESCE(turn_id, id) AS turn_id, worker_generation
          FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  const scope = owner.rows[0] as
    | {
        thread_id?: unknown;
        turn_id?: unknown;
        worker_generation?: number | string | null;
      }
    | undefined;
  if (
    typeof scope?.thread_id !== "string" ||
    typeof scope.turn_id !== "string"
  ) {
    return false;
  }
  const expectedGeneration =
    scope.worker_generation == null ? null : String(scope.worker_generation);

  const ended = await client.transaction(async (tx) => {
    await lockThreadRunSlot(tx, scope.thread_id as string);
    const lease = await lockTurnExecutionLease(
      tx,
      scope.thread_id as string,
      scope.turn_id as string,
    );
    const selected = await tx.execute({
      sql: `SELECT status, dispatch_mode, worker_generation
            FROM agent_runs WHERE id = ? FOR UPDATE`,
      args: [runId],
    });
    const run = selected.rows[0] as
      | {
          status?: unknown;
          dispatch_mode?: unknown;
          worker_generation?: number | string | null;
        }
      | undefined;
    if (
      run?.status !== "running" ||
      run.dispatch_mode !== "background-processing" ||
      (run.worker_generation == null ? null : String(run.worker_generation)) !==
        expectedGeneration
    ) {
      return null;
    }
    const generationMatches =
      run.worker_generation == null
        ? lease === null || lease.ownerRunId === runId
        : lease !== null &&
          lease.ownerRunId === runId &&
          String(run.worker_generation) === lease.generation;
    if (!generationMatches) return null;

    const updated = await tx.execute({
      sql: `UPDATE agent_runs
            SET status = 'errored', completed_at = ?, error_code = ?,
                error_detail = ?, terminal_reason = ?, dispatch_payload = NULL
            WHERE id = ? AND status = 'running'
              AND dispatch_mode = 'background-processing'
              AND ${terminalRunEventExclusionSql()}
            ${ENDED_RUN_RETURNING}`,
      args: [
        Date.now(),
        failure.errorCode,
        failure.errorDetail.slice(0, 2000),
        `error:${failure.errorCode}`.slice(0, 200),
        runId,
      ],
    });
    if ((updated.rowsAffected ?? 0) !== 1) return null;

    const lastEvent = await tx.execute({
      sql: `SELECT seq FROM agent_run_events WHERE run_id = ? ORDER BY seq DESC LIMIT 1`,
      args: [runId],
    });
    const lastSeq = (lastEvent.rows[0] as { seq?: number | string } | undefined)
      ?.seq;
    const inserted = await tx.execute({
      sql: `INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
            VALUES (?, ?, ?, ?) ON CONFLICT (run_id, seq) DO NOTHING`,
      args: [
        runId,
        lastSeq === undefined ? 0 : Number(lastSeq) + 1,
        Date.now(),
        persistedRunEventData(JSON.stringify(failure.event)),
      ],
    });
    if ((inserted.rowsAffected ?? 0) !== 1) {
      throw new Error(`Failed to persist failure event for run ${runId}`);
    }
    return { row: updated.rows?.[0] as EndedRunRow | undefined };
  });
  if (!ended) return false;
  trackRunEndedInSql(
    runId,
    {
      status: "errored",
      terminalReason: `error:${failure.errorCode}`.slice(0, 200),
      errorCode: failure.errorCode,
    },
    ended.row,
  );
  return true;
}

export async function failRunBeforeDispatch(
  runId: string,
  errorCode: string,
  errorDetail: string,
  terminalReason: string,
): Promise<boolean> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Unstarted run failure requires transaction support");
  }
  const owner = await client.execute({
    sql: `SELECT thread_id, COALESCE(turn_id, id) AS turn_id
          FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  const scope = owner.rows[0] as
    | { thread_id?: unknown; turn_id?: unknown }
    | undefined;
  if (
    typeof scope?.thread_id !== "string" ||
    typeof scope.turn_id !== "string"
  ) {
    return false;
  }
  const ended = await client.transaction(async (tx) => {
    const lease = await lockTurnExecutionLease(
      tx,
      scope.thread_id as string,
      scope.turn_id as string,
    );
    const run = await tx.execute({
      sql: `SELECT status, worker_generation FROM agent_runs WHERE id = ? FOR UPDATE`,
      args: [runId],
    });
    const currentRun = run.rows[0] as
      | { status?: unknown; worker_generation?: number | string | null }
      | undefined;
    if (currentRun?.status !== "running") {
      return null;
    }
    if (
      lease?.isLive &&
      lease.ownerRunId === runId &&
      (currentRun.worker_generation == null ||
        String(currentRun.worker_generation) === lease.generation)
    ) {
      return null;
    }
    const updated = await tx.execute({
      sql: `UPDATE agent_runs
            SET status = 'errored', completed_at = ?, error_code = ?,
                error_detail = ?, terminal_reason = ?, dispatch_payload = NULL
            WHERE id = ? AND status = 'running'
            ${ENDED_RUN_RETURNING}`,
      args: [
        Date.now(),
        errorCode,
        errorDetail.slice(0, 2000),
        terminalReason.slice(0, 200),
        runId,
      ],
    });
    return (updated.rowsAffected ?? 0) === 1
      ? { row: updated.rows?.[0] as EndedRunRow | undefined }
      : null;
  });
  if (!ended) return false;
  // No run loop ever started for this row, so nothing else will report it.
  trackRunEndedInSql(
    runId,
    {
      status: "errored",
      terminalReason: terminalReason.slice(0, 200),
      errorCode,
    },
    ended.row,
  );
  return true;
}

/** The caller owns this claim and has not called startRun yet. */
export async function releaseBackgroundRunBeforeStart(
  runId: string,
  errorCode: string,
  errorDetail: string,
): Promise<void> {
  await ensureRunTables();
  const { rowsAffected, rows } = await getDbExec().execute({
    sql: `UPDATE agent_runs
          SET status = 'errored', completed_at = ?, error_code = ?, error_detail = ?, dispatch_payload = NULL
          WHERE id = ? AND status = 'running' AND dispatch_mode = 'background-processing'
          ${ENDED_RUN_RETURNING}`,
    args: [Date.now(), errorCode, errorDetail, runId],
  });
  if (rowsAffected !== 1)
    throw new Error(
      `Unstarted background worker ${runId} could not be released`,
    );
  // No run loop ever started for this row, so nothing else will report it.
  trackRunEndedInSql(
    runId,
    { status: "errored", terminalReason: `error:${errorCode}`, errorCode },
    rows?.[0] as EndedRunRow | undefined,
  );
}

export async function getRunStatus(runId: string): Promise<string | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT status FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  if (rows.length === 0) return null;
  return String((rows[0] as { status: string }).status);
}

const RECOVERABLE_ABORT_REASONS = new Set(["background_worker_died"]);

/** What a user's Stop request reports about the run it stops. */
export interface UserStopOptions {
  /** The last event of the run the user's browser had shown, or -1 for none. */
  shownThroughSeq?: number;
}

export function terminalEventForAbortReason(
  reason: string | undefined,
  stop?: UserStopOptions,
): AgentChatEvent {
  const normalized = (reason ?? "").trim() || "user";
  if (isContinuationTerminalReason(normalized)) {
    return {
      type: "auto_continue",
      reason: normalized as ContinuationReason,
    };
  }
  if (isRequestedStopAbortReason(normalized)) {
    if (normalized === "displaced") return { type: "done" };
    return {
      type: "done",
      reason: "user",
      ...(stop?.shownThroughSeq !== undefined
        ? { shownThroughSeq: stop.shownThroughSeq }
        : {}),
    };
  }
  return {
    type: "error",
    error:
      normalized === EXECUTION_LEASE_LOST_ABORT_REASON
        ? EXECUTION_LEASE_LOST_ERROR.message
        : "The agent run was stopped before it finished.",
    errorCode: `aborted_${normalized}`,
    recoverable: RECOVERABLE_ABORT_REASONS.has(normalized),
  };
}

export async function markRunAborted(
  runId: string,
  reason?: string,
  stop?: UserStopOptions,
): Promise<boolean> {
  return updateRunAborted(runId, reason, false, stop);
}

/** Abort a failed lease startup only while the run has no worker generation. */
export async function abortRunAfterExecutionLeaseClaimFailure(
  runId: string,
  reason: string,
): Promise<boolean> {
  return updateRunAborted(runId, reason, false, undefined, true);
}

/** Abort only when no model or tool work has crossed its dispatch boundary. */
export async function markRunAbortedAtSafeBoundary(
  runId: string,
  reason?: string,
  stop?: UserStopOptions,
): Promise<boolean> {
  return updateRunAborted(runId, reason, true, stop);
}

async function updateRunAborted(
  runId: string,
  reason: string | undefined,
  requireSafeBoundary: boolean,
  stop?: UserStopOptions,
  requireUnclaimed = false,
): Promise<boolean> {
  await ensureRunTables();
  const fence = requireUnclaimed
    ? undefined
    : currentExecutionFenceForScope({ runId });
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Atomic run cancellation requires transaction support");
  }
  const abortEvent = terminalEventForAbortReason(
    reason,
    stop,
  ) as unknown as Record<string, unknown>;
  const commitAbort = async (tx: DbExec) => {
    await lockExecutionLeasesForRuns(tx, [runId]);
    await lockAndAssertCurrentExecutionFences(tx);
    const runResult = await tx.execute({
      sql: `SELECT thread_id, COALESCE(turn_id, id) AS turn_id,
                   worker_generation
            FROM agent_runs WHERE id = ? FOR UPDATE`,
      args: [runId],
    });
    const lockedRun = runResult.rows[0] as
      | {
          thread_id?: string;
          turn_id?: string;
          worker_generation?: number | string | null;
        }
      | undefined;
    if (
      fence &&
      (lockedRun?.thread_id !== fence.threadId ||
        lockedRun.turn_id !== fence.turnId ||
        lockedRun.worker_generation == null ||
        String(lockedRun.worker_generation) !== fence.generation)
    ) {
      throw new StaleExecutionFenceError(fence);
    }
    if (
      requireUnclaimed &&
      (!lockedRun || lockedRun.worker_generation != null)
    ) {
      return { rowsAffected: 0, appendTerminalEvent: false };
    }
    if (requireSafeBoundary) {
      if (lockedRun) {
        if (
          typeof lockedRun.thread_id !== "string" ||
          typeof lockedRun.turn_id !== "string"
        ) {
          throw new Error(`Run ${runId} has an invalid thread or turn ID`);
        }
        const dispatchedStep = await tx.execute({
          sql: `SELECT 1 FROM agent_execution_steps
                WHERE thread_id = ? AND turn_id = ? AND status = 'dispatched'
                  AND run_id = ?
                LIMIT 1`,
          args: [lockedRun.thread_id, lockedRun.turn_id, runId],
        });
        if (dispatchedStep.rows.length > 0) {
          return { rowsAffected: 0, appendTerminalEvent: false };
        }
      }
    }
    const result = await tx.execute({
      sql: `UPDATE agent_runs SET status = 'aborted', abort_reason = ?, completed_at = ?, terminal_reason = ? WHERE id = ? AND status = 'running'${requireSafeBoundary ? " AND in_flight_since IS NULL" : ""} ${ENDED_RUN_RETURNING}`,
      args: [
        reason ?? "user",
        Date.now(),
        `aborted:${reason ?? "user"}`,
        runId,
      ],
    });
    const rowsAffected = result.rowsAffected ?? 0;
    if (rowsAffected > 0) {
      await revokeExecutionLeasesForRuns(tx, [runId]);
      await appendAbortTerminalRunEventInTransaction(tx, runId, abortEvent);
      return {
        rowsAffected,
        appendTerminalEvent: true,
        endedRow: result.rows?.[0] as EndedRunRow | undefined,
      };
    }
    const terminalState = await tx.execute({
      sql: `SELECT status, terminal_reason, in_flight_since FROM agent_runs WHERE id = ?`,
      args: [runId],
    });
    const terminalRun = terminalState.rows[0] as
      | {
          status?: string;
          terminal_reason?: string | null;
          in_flight_since?: number | string | null;
        }
      | undefined;
    const appendTerminalEvent =
      terminalRun?.status === "aborted" &&
      terminalRun.terminal_reason === `aborted:${reason ?? "user"}` &&
      (!requireSafeBoundary || terminalRun.in_flight_since == null);
    if (appendTerminalEvent) {
      await appendAbortTerminalRunEventInTransaction(
        tx,
        runId,
        await withFirstStopCutoff(tx, runId, abortEvent),
      );
      return { rowsAffected: 0, appendTerminalEvent: true };
    }
    return { rowsAffected: 0, appendTerminalEvent: false };
  };
  const abortResult = await retryAbortTerminalEventTransaction(
    "mark-aborted",
    () => client.transaction!(commitAbort),
  );
  if (abortResult.rowsAffected > 0) {
    trackAbortedRun(
      runId,
      reason ?? "user",
      "endedRow" in abortResult ? abortResult.endedRow : undefined,
    );
  }
  return abortResult.rowsAffected > 0 || abortResult.appendTerminalEvent;
}

async function withFirstStopCutoff(
  tx: DbExec,
  runId: string,
  event: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (event["type"] !== "done" || event["reason"] !== "user") return event;
  const shownThroughSeq = await readUserStopCutoff(tx, runId);
  return shownThroughSeq === undefined ? event : { ...event, shownThroughSeq };
}

async function readUserStopCutoff(
  db: DbExec,
  runId: string,
): Promise<number | undefined> {
  const { rows } = await db.execute({
    sql: `SELECT event_data FROM agent_run_events
          WHERE run_id = ? ORDER BY seq DESC LIMIT 1`,
    args: [runId],
  });
  return userStopCutoffOf(
    (rows[0] as { event_data?: string } | undefined)?.event_data,
  );
}

function userStopCutoffOf(data: string | undefined): number | undefined {
  let last: { type?: unknown; reason?: unknown; shownThroughSeq?: unknown };
  try {
    last = data ? JSON.parse(data) : {};
  } catch {
    // coercion-ok: appending the final event reports the malformed last event.
    return undefined;
  }
  return last.type === "done" &&
    last.reason === "user" &&
    typeof last.shownThroughSeq === "number" &&
    Number.isSafeInteger(last.shownThroughSeq)
    ? last.shownThroughSeq
    : undefined;
}

async function lockExecutionLeasesForRuns(
  db: DbExec,
  runIds: string[],
): Promise<void> {
  const ids = [...new Set(runIds)].sort();
  if (ids.length === 0) return;
  await db.execute({
    sql: `SELECT owner_run_id FROM agent_execution_leases
          WHERE owner_run_id IN (${ids.map(() => "?").join(", ")})
          ORDER BY owner_run_id FOR UPDATE`,
    args: ids,
  });
}

async function lockTurnExecutionLease(
  db: DbExec,
  threadId: string,
  turnId: string,
): Promise<{ ownerRunId: string; generation: string; isLive: boolean } | null> {
  await db.execute({
    sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
    args: [`agent-native:turn-execution-lease:${threadId}:${turnId}`],
  });
  const result = await db.execute({
    sql: `SELECT generation, owner_run_id,
                 lease_expires_at > clock_timestamp() AS lease_is_live
          FROM agent_execution_leases
          WHERE thread_id = ? AND turn_id = ?
          FOR UPDATE`,
    args: [threadId, turnId],
  });
  const row = result.rows[0] as
    | {
        generation?: number | string;
        owner_run_id?: string;
        lease_is_live?: boolean | string | number;
      }
    | undefined;
  if (typeof row?.owner_run_id !== "string" || row.generation === undefined) {
    return null;
  }
  return {
    ownerRunId: row.owner_run_id,
    generation: String(row.generation),
    isLive: truthySqlValue(row.lease_is_live),
  };
}

/** Serialize a task lifecycle change with worker lease claims and writes. */
export async function lockTaskExecutionLease(
  db: DbExec,
  threadId: string,
  turnId: string,
): Promise<void> {
  await lockTurnExecutionLease(db, threadId, turnId);
}

/** Revoke a task worker while its lifecycle transaction holds the lease lock. */
export async function revokeTaskExecutionLease(
  db: DbExec,
  threadId: string,
  turnId: string,
): Promise<void> {
  await db.execute({
    sql: `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp(), updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
    args: [threadId, turnId],
  });
}

async function revokeExecutionLeasesForRuns(
  db: DbExec,
  runIds: string[],
): Promise<void> {
  const ids = [...new Set(runIds)].sort();
  if (ids.length === 0) return;
  await db.execute({
    sql: `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp(), updated_at = clock_timestamp()
          WHERE owner_run_id IN (${ids.map(() => "?").join(", ")})`,
    args: ids,
  });
}

function turnAbortMarkerRunId(threadId: string, turnId: string): string {
  return `turn-abort:${encodeURIComponent(threadId)}:${encodeURIComponent(turnId)}`;
}

async function insertTurnAbortMarkers(
  tx: DbExec,
  threadId: string,
  turnId: string,
  reason: string,
  now: number,
): Promise<void> {
  await tx.execute({
    sql: `INSERT INTO agent_runs (id, thread_id, status, abort_reason, started_at, completed_at, heartbeat_at, last_progress_at, turn_id, terminal_reason, dispatch_mode) VALUES (?, ?, 'aborted', ?, ?, ?, ?, ?, ?, ?, 'turn-abort'), (?, ?, 'aborted', ?, ?, ?, ?, ?, ?, ?, 'turn-abort') ON CONFLICT (id) DO NOTHING`,
    args: [
      turnAbortMarkerRunId(threadId, turnId),
      threadId,
      reason,
      now,
      now,
      now,
      now,
      turnId,
      `aborted:${reason}`,
      `turn-abort-${turnId}`,
      threadId,
      reason,
      now,
      now,
      now,
      now,
      turnId,
      `aborted:${reason}`,
    ],
  });
}

export async function markTurnAborted(
  threadId: string,
  turnId: string,
  reason: string = "user",
): Promise<"aborted" | "already_terminal"> {
  const fence = currentExecutionFence();
  if (fence && (fence.threadId !== threadId || fence.turnId !== turnId)) {
    throw new StaleExecutionFenceError(fence);
  }
  await ensureRunTables();
  await ensureAgentToolApprovalTable();
  const now = Date.now();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Atomic turn cancellation requires transaction support");
  }
  let abortedRows: EndedRunRow[] = [];
  const commitAbort = async (tx: DbExec) => {
    // A retried transaction runs this again; only the committed attempt counts.
    abortedRows = [];
    const runIds: string[] = [];
    await lockThreadRunSlot(tx, threadId);
    await lockAndAssertCurrentExecutionFences(tx);
    const lease = await lockTurnExecutionLease(tx, threadId, turnId);
    if (
      fence &&
      (!lease ||
        !lease.isLive ||
        lease.ownerRunId !== fence.runId ||
        lease.generation !== fence.generation)
    ) {
      throw new StaleExecutionFenceError(fence);
    }
    const running = await tx.execute({
      sql: `SELECT id FROM agent_runs WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND status = 'running' AND dispatch_mode IS DISTINCT FROM 'turn-abort'`,
      args: [threadId, turnId],
    });
    const candidateRunIds = running.rows
      .map((row) => String((row as { id?: unknown }).id ?? ""))
      .filter(Boolean);
    await lockExecutionLeasesForRuns(tx, candidateRunIds);
    await revokeExecutionLeasesForRuns(tx, candidateRunIds);
    if (candidateRunIds.length > 0) {
      const aborted = await tx.execute({
        sql: `UPDATE agent_runs SET status = 'aborted', abort_reason = ?, completed_at = ?, terminal_reason = ? WHERE thread_id = ? AND COALESCE(turn_id, id) = ? AND status = 'running' ${ENDED_RUN_RETURNING}`,
        args: [reason, now, `aborted:${reason}`, threadId, turnId],
      });
      abortedRows = aborted.rows as EndedRunRow[];
      runIds.push(
        ...aborted.rows
          .map((row) => String((row as { id?: unknown }).id ?? ""))
          .filter(Boolean),
      );
    }
    if (runIds.length === 0) {
      const existing = await tx.execute({
        sql: `SELECT id, status, terminal_reason,
                     EXISTS (
                       SELECT 1 FROM agent_run_events
                       WHERE agent_run_events.run_id = agent_runs.id
                         AND (
                           event_data LIKE ?
                           OR event_data LIKE ?
                         )
                     ) AS continuation_pending
              FROM agent_runs
              WHERE thread_id = ? AND COALESCE(turn_id, id) = ?
                AND dispatch_mode IS DISTINCT FROM 'turn-abort'
              ORDER BY started_at DESC LIMIT 1 FOR UPDATE`,
        args: [
          '{"type":"loop_limit"%',
          '{"type":"auto_continue"%',
          threadId,
          turnId,
        ],
      });
      const latest = existing.rows[0] as
        | {
            status?: string;
            terminal_reason?: string | null;
            continuation_pending?: boolean;
          }
        | undefined;
      const aborted = await tx.execute({
        sql: `SELECT id FROM agent_runs
              WHERE thread_id = ? AND COALESCE(turn_id, id) = ?
                AND status = 'aborted'
                AND dispatch_mode IS DISTINCT FROM 'turn-abort'
                AND terminal_reason = ?`,
        args: [threadId, turnId, `aborted:${reason}`],
      });
      runIds.push(
        ...aborted.rows
          .map((row) => String((row as { id?: unknown }).id ?? ""))
          .filter(Boolean),
      );
      const turnPending =
        latest &&
        (latest.continuation_pending === true ||
          isContinuationTerminalReason(latest.terminal_reason ?? "") ||
          (await hasPendingCurrentTurnApproval(threadId, tx, turnId)));
      if (latest && !turnPending) {
        return "already_terminal" as const;
      }
    }
    const continuationRun = await tx.execute({
      sql: `SELECT id FROM agent_runs
            WHERE thread_id = ? AND COALESCE(turn_id, id) = ?
              AND status = 'truncated'
              AND terminal_reason IN (${CONTINUATION_TERMINAL_EVENT_REASONS.map(() => "?").join(", ")})
              AND dispatch_mode IS DISTINCT FROM 'turn-abort'
            ORDER BY started_at DESC LIMIT 1 FOR UPDATE`,
      args: [threadId, turnId, ...CONTINUATION_TERMINAL_EVENT_REASONS],
    });
    const continuationRunId = String(
      (continuationRun.rows[0] as { id?: unknown } | undefined)?.id ?? "",
    );
    if (continuationRunId) {
      const abortedContinuation = await tx.execute({
        sql: `UPDATE agent_runs
              SET status = 'aborted', abort_reason = ?, completed_at = ?, terminal_reason = ?
              WHERE id = ? AND status = 'truncated'
                AND terminal_reason IN (${CONTINUATION_TERMINAL_EVENT_REASONS.map(() => "?").join(", ")})
              RETURNING id`,
        args: [
          reason,
          now,
          `aborted:${reason}`,
          continuationRunId,
          ...CONTINUATION_TERMINAL_EVENT_REASONS,
        ],
      });
      if (abortedContinuation.rows.length > 0) {
        runIds.push(continuationRunId);
        await revokeExecutionLeasesForRuns(tx, [continuationRunId]);
      }
    }
    const abortEvent = terminalEventForAbortReason(reason) as unknown as Record<
      string,
      unknown
    >;
    for (const runId of runIds) {
      await appendAbortTerminalRunEventInTransaction(tx, runId, abortEvent);
    }
    await insertTurnAbortMarkers(tx, threadId, turnId, reason, now);
    return "aborted" as const;
  };
  const outcome = await retryAbortTerminalEventTransaction(
    "mark-turn-aborted",
    () => client.transaction!(commitAbort),
  );
  trackRunsEndedInSql(
    abortedRows
      .filter(
        (row): row is EndedRunRow & { id: string } =>
          typeof row.id === "string",
      )
      .map((row) => ({
        runId: row.id,
        ending: abortedRunEnding(reason),
        row,
      })),
  );
  return outcome;
}

export async function getRunTurnRef(
  runId: string,
): Promise<{ threadId: string; turnId: string } | null> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT thread_id, turn_id FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  const row = rows[0] as { thread_id?: unknown; turn_id?: unknown } | undefined;
  const threadId = row?.thread_id ? String(row.thread_id) : "";
  if (!threadId) return null;
  return { threadId, turnId: row?.turn_id ? String(row.turn_id) : runId };
}

export async function isTurnAborted(
  threadId: string,
  turnId: string,
): Promise<boolean> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT id FROM agent_runs WHERE id IN (?, ?) AND thread_id = ? AND status = 'aborted' LIMIT 1`,
    args: [
      turnAbortMarkerRunId(threadId, turnId),
      `turn-abort-${turnId}`,
      threadId,
    ],
  });
  return rows.length > 0;
}

export async function isRunAborted(runId: string): Promise<boolean> {
  return (await getRunAbortState(runId)).aborted;
}

/** Whether this exact fence lost its lease to a durable abort of its own run. */
export async function isExecutionLeaseRevokedByAbort(
  fence: ExecutionFence,
): Promise<boolean> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT run.abort_reason,
                 (SELECT event_data FROM agent_run_events
                   WHERE run_id = run.id ORDER BY seq DESC LIMIT 1) AS event_data
          FROM agent_runs AS run
          JOIN agent_execution_leases AS lease
            ON lease.thread_id = run.thread_id
           AND lease.turn_id = COALESCE(run.turn_id, run.id)
          WHERE run.id = ? AND run.thread_id = ?
            AND COALESCE(run.turn_id, run.id) = ?
            AND run.status = 'aborted'
            AND run.terminal_reason = 'aborted:' || run.abort_reason
            AND run.worker_generation = CAST(? AS BIGINT)
            AND lease.owner_run_id = ? AND lease.generation = CAST(? AS BIGINT)
            AND lease.lease_expires_at <= clock_timestamp()`,
    args: [
      fence.runId,
      fence.threadId,
      fence.turnId,
      fence.generation,
      fence.runId,
      fence.generation,
    ],
  });
  const row = rows[0] as
    | { abort_reason?: string; event_data?: string }
    | undefined;
  if (!row?.abort_reason) return false;
  const shownThroughSeq = userStopCutoffOf(row.event_data);
  return (
    row.event_data ===
    JSON.stringify(
      terminalEventForAbortReason(
        row.abort_reason,
        shownThroughSeq === undefined ? undefined : { shownThroughSeq },
      ),
    )
  );
}

/**
 * Reads whether a run was aborted, with the run's `status` from the same read
 * (`null` when the row is missing), so a liveness check needs no second query.
 */
export async function getRunAbortState(runId: string): Promise<{
  aborted: boolean;
  status: string | null;
  reason?: string;
  shownThroughSeq?: number;
}> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT status, abort_reason FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  if (rows.length === 0) return { aborted: false, status: null };
  const row = rows[0] as { status: string; abort_reason?: string | null };
  if (row.status !== "aborted") return { aborted: false, status: row.status };
  let shownThroughSeq: number | undefined;
  try {
    shownThroughSeq = await readUserStopCutoff(client, runId);
  } catch (error) {
    captureError(error, {
      tags: {
        component: "agent-run-store",
        operation: "read-user-stop-cutoff",
      },
      extra: { runId },
    });
  }
  return {
    aborted: true,
    status: row.status,
    ...(row.abort_reason ? { reason: row.abort_reason } : {}),
    ...(shownThroughSeq !== undefined ? { shownThroughSeq } : {}),
  };
}

// A paused peer call keeps its approval in private history, as
// approval_required keeps its tool: a replayed call without it shows no card,
// and the card is the person's way back to the peer's approval page.
function persistedPeerApproval(value: unknown): A2APeerApproval | undefined {
  if (!isJournalObject(value)) return undefined;
  const { id, tool, url } = value;
  return typeof id === "string" &&
    typeof tool === "string" &&
    typeof url === "string"
    ? { id, tool, url }
    : undefined;
}

function omitPersistedRunEventContent(event: Record<string, unknown>) {
  const base = {
    type: event.type,
    omitFromPersistedHistory: true,
  };
  switch (event.type) {
    case "text":
    case "thinking":
      return { ...base, text: "" };
    case "clear":
      return event.allText === true ? { ...base, allText: true } : base;
    case "suggestions":
      return { ...base, suggestions: [] };
    case "rich_event":
      return {
        ...base,
        event: {
          namespace: "agent-native",
          name: "private-content-omitted",
          data: {},
        },
      };
    case "model_stream":
      return {
        ...base,
        status: event.status,
      };
    case "activity":
      return {
        ...base,
        label: "Private content omitted",
        ...(typeof event.tool === "string" ? { tool: event.tool } : {}),
        ...(typeof event.id === "string" ? { id: event.id } : {}),
      };
    case "tool_input_start":
      return {
        ...base,
        ...(typeof event.tool === "string" ? { tool: event.tool } : {}),
        ...(typeof event.id === "string" ? { id: event.id } : {}),
      };
    case "tool_input_delta":
      return {
        ...base,
        ...(typeof event.tool === "string" ? { tool: event.tool } : {}),
        ...(typeof event.id === "string" ? { id: event.id } : {}),
        text: "",
      };
    case "tool_start":
      return {
        ...base,
        tool: event.tool,
        ...(typeof event.id === "string" ? { id: event.id } : {}),
        input: {},
      };
    case "tool_done":
      return {
        ...base,
        tool: event.tool,
        ...(typeof event.id === "string" ? { id: event.id } : {}),
        input: {},
        result: "[Private content omitted]",
        ...(typeof event.isError === "boolean"
          ? { isError: event.isError }
          : {}),
        ...(typeof event.completedSideEffect === "boolean"
          ? { completedSideEffect: event.completedSideEffect }
          : {}),
        ...(event.approvalPause === true ? { approvalPause: true } : {}),
        ...(event.outcomeUnknown === true ? { outcomeUnknown: true } : {}),
        ...(event.replayed === true ? { replayed: true } : {}),
        ...(typeof event.privateReplayIdentity === "string" &&
        PRIVATE_REPLAY_IDENTITY_PATTERN.test(event.privateReplayIdentity)
          ? { privateReplayIdentity: event.privateReplayIdentity }
          : {}),
      };
    case "approval_required":
      return {
        ...base,
        tool: event.tool,
        input: {},
        approvalKey:
          approvalKeyForPrivateHistory(event.askId) ??
          PRIVATE_APPROVAL_UNAVAILABLE,
        ...(event.allowPersistentApproval === false
          ? { allowPersistentApproval: false }
          : {}),
        ...(typeof event.toolCallId === "string"
          ? { toolCallId: event.toolCallId }
          : {}),
        ...(typeof event.askId === "string" ? { askId: event.askId } : {}),
      };
    case "connection_required":
      return {
        ...base,
        requestId: event.requestId,
        provider: event.provider,
        reason: event.reason,
        ...(typeof event.appId === "string" ? { appId: event.appId } : {}),
      };
    case "agent_call": {
      const approval = persistedPeerApproval(event.approval);
      return {
        ...base,
        agent: event.agent,
        status: event.status,
        ...(typeof event.agentCallId === "string"
          ? { agentCallId: event.agentCallId }
          : {}),
        ...(typeof event.taskId === "string" ? { taskId: event.taskId } : {}),
        ...(typeof event.durationMs === "number"
          ? { durationMs: event.durationMs }
          : {}),
        ...(typeof event.terminalCode === "string"
          ? { terminalCode: event.terminalCode }
          : {}),
        ...(approval ? { approval } : {}),
      };
    }
    case "agent_call_progress":
      return {
        ...base,
        agent: event.agent,
        state: "private_content_omitted",
        elapsedSeconds: event.elapsedSeconds,
        detail: "",
        ...(typeof event.agentCallId === "string"
          ? { agentCallId: event.agentCallId }
          : {}),
      };
    case "agent_call_text":
      return {
        ...base,
        agent: event.agent,
        text: "",
        ...(typeof event.agentCallId === "string"
          ? { agentCallId: event.agentCallId }
          : {}),
      };
    case "agent_call_activity":
      return {
        ...base,
        agent: event.agent,
        snapshot: {},
        ...(typeof event.agentCallId === "string"
          ? { agentCallId: event.agentCallId }
          : {}),
      };
    case "agent_task":
      return {
        ...base,
        taskId: event.taskId,
        threadId: event.threadId,
        description: "",
        status: event.status,
      };
    case "agent_task_update":
      return {
        ...base,
        taskId: event.taskId,
        preview: "",
      };
    case "agent_task_complete":
      return { ...base, taskId: event.taskId, summary: "" };
    case "done":
      return {
        ...base,
        ...(event.reason ? { reason: event.reason } : {}),
        ...(typeof event.durationMs === "number"
          ? { durationMs: event.durationMs }
          : {}),
      };
    case "error": {
      const safeError = resolvePrivateSafeError(event.errorCode);
      return {
        ...base,
        error: safeError ? safeError.message : "Private content omitted",
        ...(safeError ? { errorCode: safeError.errorCode } : {}),
        ...(event.recoverable === true ? { recoverable: true } : {}),
        ...(event.providerRetryable === true
          ? { providerRetryable: true }
          : {}),
      };
    }
    case "loop_limit":
      return {
        ...base,
        ...(typeof event.maxIterations === "number"
          ? { maxIterations: event.maxIterations }
          : {}),
      };
    case "tripwire":
      return {
        ...base,
        reason: "Private content omitted",
      };
    case "auto_continue":
      return {
        ...base,
        reason: event.reason,
        ...(typeof event.maxIterations === "number"
          ? { maxIterations: event.maxIterations }
          : {}),
      };
    default:
      return base;
  }
}

export function persistedRunEventData(
  eventData: string,
  inputSource?: "execution",
  parsedEvent?: Record<string, unknown> & { type: string },
): string {
  const original = parsedEvent ?? JSON.parse(eventData);
  if (
    original &&
    typeof original === "object" &&
    original.omitFromPersistedHistory === true
  ) {
    return JSON.stringify(omitPersistedRunEventContent(original));
  }
  const stripped = stripInlineBytesFromJson(eventData, "placeholder");
  if (original.type === "approval_required") {
    return JSON.stringify({
      ...(stripped === eventData ? original : JSON.parse(stripped)),
      approvalKey: approvalKeyForHistory(original.approvalKey),
    });
  }
  if (stripped === eventData && inputSource !== "execution") return eventData;
  if (
    (original.type !== "tool_start" && original.type !== "tool_done") ||
    original.input === undefined ||
    inputSource !== "execution" ||
    original.inputFingerprint !== undefined ||
    original.inputStoredFingerprint !== undefined
  )
    return stripped;
  const stored = stripped === eventData ? original : JSON.parse(stripped);
  // Only fresh execution input can establish identity; reserialization cannot recover lost arguments.
  return JSON.stringify({
    ...stored,
    inputFingerprint: toolCallInputFingerprint(original.input),
    inputStoredFingerprint: toolCallInputFingerprint(stored.input),
  });
}

export class AgentRunEventNotPersistedError extends Error {
  readonly terminalRun: boolean;

  constructor(
    runId: string,
    seq: number | null,
    terminalRun = false,
    cause?: unknown,
  ) {
    const detail = cause instanceof Error ? `: ${cause.message}` : "";
    super(
      seq === null
        ? `Terminal run event was not persisted: ${runId}${detail}`
        : `Run event was not persisted: ${runId} sequence ${seq}${detail}`,
    );
    this.name = "AgentRunEventNotPersistedError";
    this.terminalRun = terminalRun;
    if (cause !== undefined) {
      Object.defineProperty(this, "cause", {
        value: cause,
        configurable: true,
      });
    }
  }
}

export async function insertRunEvent(
  runId: string,
  seq: number,
  eventData: string,
  options?: {
    toolInputSource?: "execution";
    requireInserted?: boolean;
    allowContinuationTerminal?: boolean;
    eventAt?: number;
  },
): Promise<void> {
  await ensureRunTables();
  const event = parseRunEventData(eventData, `run ${runId} sequence ${seq}`);
  const continuationReason =
    options?.allowContinuationTerminal &&
    event.type === "auto_continue" &&
    isContinuationTerminalReason(event.reason)
      ? event.reason
      : null;
  const storedEventData = persistedRunEventData(
    eventData,
    options?.toolInputSource,
    event,
  );
  const eventAt = options?.eventAt ?? Date.now();
  const resolvesCheckpoint =
    terminalStatusForEvent(event as AgentChatEvent) !== null;
  // The reaper must wait for the marker's commit before exposing a successor.
  let result: {
    rowsAffected: number | undefined;
    terminalRun: boolean;
    persistedIdentically: boolean;
  };
  try {
    result = await withFencedExecutionWrite(
      async (tx) => {
        const writeEvent = async (writeTx: DbExec) => {
          if (options?.allowContinuationTerminal) {
            const runRef = await writeTx.execute({
              sql: "SELECT thread_id FROM agent_runs WHERE id = ?",
              args: [runId],
            });
            const threadId = String(
              (runRef.rows[0] as { thread_id?: unknown } | undefined)
                ?.thread_id ?? "",
            );
            if (threadId) {
              // Serialize eligibility with turn abort's marker transaction.
              await writeTx.execute({
                sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
                args: [`agent-native:run-slot:${threadId}`],
              });
            }
          }
          const runAdmissionPredicate = continuationReason
            ? `AND NOT EXISTS (
                SELECT 1 FROM agent_runs AS aborted_turn
                WHERE aborted_turn.thread_id = run.thread_id
                  AND COALESCE(aborted_turn.turn_id, aborted_turn.id) = COALESCE(run.turn_id, run.id)
                  AND aborted_turn.dispatch_mode = 'turn-abort'
                  AND aborted_turn.status = 'aborted'
              )
              AND run.status = 'truncated'
              AND run.terminal_reason = ?`
            : "AND run.status = 'running'";
          const runAdmissionArgs = continuationReason
            ? [continuationReason]
            : [];
          const insertSql = `WITH eligible_run AS MATERIALIZED (
            SELECT run.id FROM agent_runs AS run
            WHERE run.id = ? ${runAdmissionPredicate}
            FOR UPDATE
          )
          INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
          SELECT id, ?, ?, ? FROM eligible_run LIMIT 1
          ON CONFLICT (run_id, seq) DO NOTHING`;
          const insertArgs = [
            runId,
            ...runAdmissionArgs,
            seq,
            eventAt,
            storedEventData,
          ];
          const { rowsAffected } = await writeTx.execute({
            sql: insertSql,
            args: insertArgs,
          });
          if (resolvesCheckpoint) {
            let terminalPersisted = rowsAffected === 1;
            if (!terminalPersisted) {
              const existing = await writeTx.execute({
                sql: "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
                args: [runId, seq],
              });
              terminalPersisted =
                String(
                  (existing.rows[0] as { event_data?: string } | undefined)
                    ?.event_data,
                ) === storedEventData;
            }
            if (terminalPersisted) {
              // The reserved checkpoint sequence sorts after ordinary events,
              // so an authoritative terminal event must retire it atomically.
              await writeTx.execute({
                sql: "DELETE FROM agent_run_events WHERE run_id = ? AND seq = ?",
                args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
              });
            }
          }

          if (!options?.requireInserted || rowsAffected === 1)
            return {
              rowsAffected,
              terminalRun: false,
              persistedIdentically: rowsAffected === 1,
            };

          const existing = await writeTx.execute({
            sql: `SELECT event_at, event_data FROM agent_run_events
              WHERE run_id = ? AND seq = ?`,
            args: [runId, seq],
          });
          const existingRow = existing.rows[0] as
            | { event_at?: number | string; event_data?: string }
            | undefined;
          const persistedIdentically =
            existingRow !== undefined &&
            Number(existingRow.event_at) === eventAt &&
            String(existingRow.event_data) === storedEventData;

          const run = await writeTx.execute({
            sql: `SELECT run.status, run.terminal_reason,
                       EXISTS (
                         SELECT 1 FROM agent_runs AS aborted_turn
                         WHERE aborted_turn.thread_id = run.thread_id
                           AND COALESCE(aborted_turn.turn_id, aborted_turn.id) = COALESCE(run.turn_id, run.id)
                           AND aborted_turn.dispatch_mode = 'turn-abort'
                           AND aborted_turn.status = 'aborted'
                       ) AS turn_aborted
                  FROM agent_runs AS run WHERE run.id = ?`,
            args: [runId],
          });
          const runRow = run.rows[0] as
            | {
                status?: string;
                terminal_reason?: string | null;
                turn_aborted?: boolean | string;
              }
            | undefined;
          const status = runRow?.status;
          const continuationTerminalEligible =
            continuationReason !== null &&
            status === "truncated" &&
            runRow?.terminal_reason === continuationReason &&
            runRow?.turn_aborted !== true &&
            runRow?.turn_aborted !== "true";
          return {
            rowsAffected,
            terminalRun:
              status !== undefined &&
              status !== "running" &&
              !continuationTerminalEligible,
            persistedIdentically,
          };
        };

        if (!resolvesCheckpoint || currentExecutionFence()) {
          return writeEvent(tx);
        }
        if (!tx.transaction) {
          throw new Error(
            "Checkpoint resolution requires run event transaction support",
          );
        }
        return tx.transaction(writeEvent);
      },
      { runId },
    );
  } catch (error) {
    if (error instanceof StaleExecutionFenceError) {
      let status: string | null;
      try {
        status = await getRunStatus(runId);
      } catch (statusError) {
        throw new AggregateError(
          [error, statusError],
          `Could not confirm run status after a stale execution fence: ${runId}`,
        );
      }
      if (status !== null && status !== "running") {
        throw new AgentRunEventNotPersistedError(runId, seq, true, error);
      }
    }
    throw error;
  }
  const { rowsAffected, terminalRun, persistedIdentically } = result;
  if (
    options?.requireInserted &&
    rowsAffected !== 1 &&
    (!persistedIdentically || terminalRun)
  )
    throw new AgentRunEventNotPersistedError(runId, seq, terminalRun);
}

// Stays well under PostgreSQL's 65,535 bind-parameter limit at 4 per row.
const RUN_EVENT_BATCH_ROWS = 500;

/**
 * Same guarantees as `insertRunEvent` without execution-input fingerprints,
 * so tool_start/tool_done must keep going through `insertRunEvent`.
 */
/**
 * Persists a run's event batch under the execution fence. With
 * `bumpProgress`, the same statement also advances the run's
 * `last_progress_at`, so a streaming run needs no separate progress write.
 */
export async function insertRunEvents(
  runId: string,
  events: ReadonlyArray<{ seq: number; eventAt: number; eventData: string }>,
  options?: { bumpProgress?: boolean },
): Promise<void> {
  if (events.length === 0) return;
  await ensureRunTables();
  const progressAt = options?.bumpProgress ? Date.now() : null;
  const writeBatch = async (tx: DbExec) => {
    for (let start = 0; start < events.length; start += RUN_EVENT_BATCH_ROWS) {
      const chunk = events.slice(start, start + RUN_EVENT_BATCH_ROWS);
      const storedChunk = chunk.map((event) => ({
        ...event,
        eventData: persistedRunEventData(event.eventData),
      }));
      const bumpsProgress = progressAt !== null && start === 0;
      // raw-sql-ok: only "?" placeholders are interpolated; every value is bound.
      const seqPlaceholders = chunk.map(() => "?").join(", ");
      // raw-sql-ok: only "?" placeholders are interpolated; every value is bound.
      const result = await tx.execute({
        // guard:allow-unbounded-read — run is the single locked agent_runs row.
        sql: `WITH run AS (${
          bumpsProgress
            ? `UPDATE agent_runs
                  SET last_progress_at = CASE
                        WHEN status = 'running'
                         AND (last_progress_at IS NULL OR last_progress_at < ?)
                        THEN ? ELSE last_progress_at END
                WHERE id = ?
            RETURNING status`
            : "SELECT status FROM agent_runs WHERE id = ? FOR UPDATE"
        }),
        inserted AS (
          INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
          SELECT v.run_id, v.seq, v.event_at, v.event_data
          FROM (VALUES ${chunk
            .map(
              () =>
                "(CAST(? AS TEXT), CAST(? AS BIGINT), CAST(? AS BIGINT), CAST(? AS TEXT))",
            )
            .join(", ")}) AS v(run_id, seq, event_at, event_data)
          WHERE EXISTS (SELECT 1 FROM run WHERE status = 'running')
          ON CONFLICT (run_id, seq) DO NOTHING
          RETURNING seq, event_at, event_data
        )
        SELECT 'run' AS kind, CAST(NULL AS BIGINT) AS seq, CAST(NULL AS BIGINT) AS event_at, status AS event_data FROM run
        UNION ALL
        SELECT 'event', seq, event_at, event_data FROM inserted
        UNION ALL
        SELECT 'event', seq, event_at, event_data
          FROM agent_run_events
          WHERE run_id = ? AND seq IN (${seqPlaceholders})`,
        args: [
          ...(bumpsProgress ? [progressAt, progressAt] : []),
          runId,
          ...storedChunk.flatMap(({ seq, eventAt, eventData }) => [
            runId,
            seq,
            eventAt,
            eventData,
          ]),
          runId,
          ...chunk.map(({ seq }) => seq),
        ],
      });
      const runRow = result.rows.find((row) => row.kind === "run");
      const status =
        runRow?.event_data == null ? undefined : String(runRow.event_data);
      if (status !== "running") {
        throw new AgentRunEventNotPersistedError(
          runId,
          chunk[0]?.seq ?? null,
          status !== undefined,
        );
      }
      const persistedBySeq = new Map(
        result.rows
          .filter((row) => row.kind === "event")
          .map((row) => [Number(row.seq), row]),
      );
      for (const event of storedChunk) {
        const row = persistedBySeq.get(event.seq);
        if (
          !row ||
          Number(row.event_at) !== event.eventAt ||
          String(row.event_data) !== event.eventData
        ) {
          throw new AgentRunEventNotPersistedError(runId, event.seq, false);
        }
      }
    }
  };
  await withFencedExecutionWrite(
    (tx) => {
      if (currentExecutionFence() || getScopedTransactionDbExec() === tx) {
        return writeBatch(tx);
      }
      if (!tx.transaction) {
        throw new Error("Run event batch writes require transaction support");
      }
      return tx.transaction(writeBatch);
    },
    { runId },
  );
}

export const CHECKPOINT_TERMINAL_EVENT_SEQ = 1_000_000_000;

export async function persistRunCheckpointEvent(
  runId: string,
  event: AgentChatEvent,
  terminalReason: string,
): Promise<void> {
  await ensureRunTables();
  const storedEventData = persistedRunEventData(JSON.stringify(event));
  const reason = terminalReason.slice(0, 200);
  const writeCheckpoint = async (tx: DbExec) => {
    const { rows } = await tx.execute({
      sql: "SELECT status, terminal_reason FROM agent_runs WHERE id = ? FOR UPDATE",
      args: [runId],
    });
    const run = rows[0] as
      | { status?: string; terminal_reason?: string | null }
      | undefined;
    if (!run || run.status !== "running") {
      throw new AgentRunEventNotPersistedError(
        runId,
        CHECKPOINT_TERMINAL_EVENT_SEQ,
        Boolean(run),
      );
    }

    const existing = await tx.execute({
      sql: "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    });
    const existingEvent = existing.rows[0] as
      | { event_data?: string }
      | undefined;
    if (existingEvent) {
      if (existingEvent.event_data !== storedEventData) {
        throw new AgentRunEventNotPersistedError(
          runId,
          CHECKPOINT_TERMINAL_EVENT_SEQ,
          true,
        );
      }
    } else {
      const inserted = await tx.execute({
        sql: `INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
              VALUES (?, ?, ?, ?)
              ON CONFLICT (run_id, seq) DO NOTHING`,
        args: [
          runId,
          CHECKPOINT_TERMINAL_EVENT_SEQ,
          Date.now(),
          storedEventData,
        ],
      });
      if (inserted.rowsAffected !== 1) {
        throw new AgentRunEventNotPersistedError(
          runId,
          CHECKPOINT_TERMINAL_EVENT_SEQ,
        );
      }
    }

    const updated = await tx.execute({
      sql: `UPDATE agent_runs SET terminal_reason = ?
            WHERE id = ? AND status = 'running'
              AND (terminal_reason IS NULL OR terminal_reason = '' OR terminal_reason = ?)`,
      args: [reason, runId, reason],
    });
    if (updated.rowsAffected !== 1) {
      throw new AgentRunEventNotPersistedError(
        runId,
        CHECKPOINT_TERMINAL_EVENT_SEQ,
        true,
      );
    }
  };

  await withFencedExecutionWrite(
    (tx) => {
      if (currentExecutionFence()) return writeCheckpoint(tx);
      if (!tx.transaction) {
        throw new Error("Run checkpoint writes require transaction support");
      }
      return tx.transaction(writeCheckpoint);
    },
    { runId },
  );
}

export async function getRunEventsSince(
  runId: string,
  fromSeq: number,
  opts?: { limit?: number },
): Promise<
  Array<{
    seq: number;
    eventAt: number | null;
    transcriptOrder: number | null;
    eventData: string;
  }>
> {
  await ensureRunTables();
  const client = getDbExec();
  const limit =
    opts?.limit != null && Number.isInteger(opts.limit) && opts.limit > 0
      ? opts.limit
      : null;
  const args: Array<string | number> = [
    runId,
    fromSeq,
    CHECKPOINT_TERMINAL_EVENT_SEQ,
  ];
  if (limit != null) args.push(limit);
  const { rows } = await client.execute({
    sql: `SELECT seq, event_at, transcript_order, event_data
          FROM agent_run_events WHERE run_id = ? AND seq >= ? AND seq < ?
          ORDER BY seq ASC${limit == null ? "" : " LIMIT ?"}`,
    args,
  });
  return rows.map((r) => {
    const row = r as {
      seq: number | string;
      event_at: number | string | null;
      transcript_order: number | string | null;
      event_data: string;
    };
    return {
      seq: Number(row.seq),
      eventAt: row.event_at == null ? null : Number(row.event_at),
      transcriptOrder:
        row.transcript_order == null ? null : Number(row.transcript_order),
      eventData: row.event_data,
    };
  });
}

export async function getRunById(runId: string): Promise<{
  id: string;
  threadId: string;
  status: string;
  startedAt: number;
  errorCode: string | null;
  errorDetail: string | null;
  terminalReason: string | null;
  threadProjectionErrorCode: string | null;
} | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT id, thread_id, status, started_at, error_code, error_detail, terminal_reason, thread_projection_error_code FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  if (rows.length === 0) return null;
  const r = rows[0] as {
    id: string;
    thread_id: string;
    status: string;
    started_at: number | string;
    error_code?: string | null;
    error_detail?: string | null;
    terminal_reason?: string | null;
    thread_projection_error_code?: string | null;
  };
  return {
    id: r.id,
    threadId: r.thread_id,
    status: r.status,
    startedAt: Number(r.started_at),
    errorCode: r.error_code ?? null,
    errorDetail: r.error_detail ?? null,
    terminalReason: r.terminal_reason ?? null,
    threadProjectionErrorCode: r.thread_projection_error_code ?? null,
  };
}

/**
 * What saving a run the server ended on its behalf needs: the run's ledger,
 * and whether anything ran after it in its turn or in a later turn.
 */
export async function readStoppedRunForThreadFold(runId: string): Promise<{
  threadId: string;
  turnId: string;
  startedAt: number;
  workerGeneration: string | null;
  events: RunEvent[];
  continuedInTurn: boolean;
  laterTurnStarted: boolean;
} | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT r.thread_id, COALESCE(r.turn_id, r.id) AS turn_id,
                 r.status, r.started_at, r.worker_generation,
                 EXISTS (
                   SELECT 1 FROM agent_runs later
                   WHERE later.thread_id = r.thread_id
                     AND COALESCE(later.turn_id, later.id) = COALESCE(r.turn_id, r.id)
                     AND later.id <> r.id
                     AND later.started_at >= r.started_at
                     AND later.dispatch_mode IS DISTINCT FROM 'turn-abort'
                 ) AS continued_in_turn,
                 EXISTS (
                   SELECT 1 FROM agent_runs later
                   WHERE later.thread_id = r.thread_id
                     AND COALESCE(later.turn_id, later.id) <> COALESCE(r.turn_id, r.id)
                     AND later.started_at > r.started_at
                 ) AS later_turn_started
          FROM agent_runs r WHERE r.id = ?`,
    args: [runId],
  });
  const row = rows[0] as
    | {
        thread_id: string;
        turn_id: string;
        status: string;
        started_at: number | string;
        worker_generation: number | string | null;
        continued_in_turn: boolean | string;
        later_turn_started: boolean | string;
      }
    | undefined;
  // A sweep can name a run whose worker answered again before it was reaped;
  // that worker still saves its own reply.
  if (!row || row.status === "running") return null;
  const events: RunEvent[] = [];
  for (const [rowIndex, { seq, eventData }] of (
    await getRunEventsSince(runId, 0)
  ).entries()) {
    if (!Number.isSafeInteger(seq) || seq < 0) {
      throw new AgentRunJournalUnreadableError(
        row.thread_id,
        row.turn_id,
        rowIndex,
        "invalid_row",
      );
    }
    let event: unknown;
    try {
      event = JSON.parse(eventData);
    } catch (cause) {
      throw new AgentRunJournalUnreadableError(
        row.thread_id,
        row.turn_id,
        rowIndex,
        "invalid_event_json",
        { cause },
      );
    }
    if (!isReadableJournalEvent(event)) {
      throw new AgentRunJournalUnreadableError(
        row.thread_id,
        row.turn_id,
        rowIndex,
        "invalid_event",
      );
    }
    events.push({ seq, event });
  }
  return {
    threadId: row.thread_id,
    turnId: row.turn_id,
    startedAt: Number(row.started_at),
    workerGeneration:
      row.worker_generation == null ? null : String(row.worker_generation),
    events,
    continuedInTurn:
      row.continued_in_turn === true || row.continued_in_turn === "t",
    laterTurnStarted:
      row.later_turn_started === true || row.later_turn_started === "t",
  };
}

export async function getLastTerminalRunEvent(
  runId: string,
): Promise<{ seq: number; event: Record<string, unknown> } | null> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT seq, event_data FROM agent_run_events
          WHERE run_id = ? AND seq < ?
          ORDER BY seq DESC LIMIT 1`,
    args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
  });
  const last = rows[0] as
    | { seq?: number | string; event_data?: string }
    | undefined;
  if (!last?.event_data) return null;
  try {
    const parsed = JSON.parse(last.event_data) as Record<string, unknown>;
    if (
      parsed?.type === "done" ||
      parsed?.type === "error" ||
      parsed?.type === "missing_api_key" ||
      parsed?.type === "loop_limit" ||
      parsed?.type === "auto_continue"
    ) {
      return { seq: Number(last.seq ?? 0), event: parsed };
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveErroredRunTerminalEvent(run: {
  errorCode?: string | null;
  errorDetail?: string | null;
}): {
  event: Record<string, unknown>;
  shouldPersist: boolean;
} {
  const code = typeof run.errorCode === "string" ? run.errorCode.trim() : "";
  const detail =
    typeof run.errorDetail === "string" ? run.errorDetail.trim() : "";
  if (code === STALE_RUN_ERROR_EVENT.errorCode) {
    return { event: { ...STALE_RUN_ERROR_EVENT }, shouldPersist: true };
  }
  if (detail || (code && code !== "unknown")) {
    return {
      event: {
        type: "error",
        error: detail || "The agent run failed.",
        ...(code && code !== "unknown" ? { errorCode: code } : {}),
      },
      shouldPersist: true,
    };
  }
  return { event: { ...STALE_RUN_ERROR_EVENT }, shouldPersist: true };
}

export async function getRunByThread(
  threadId: string,
  options?: { includeTerminal?: boolean; turnId?: string },
): Promise<{
  id: string;
  threadId: string;
  turnId?: string | null;
  status: string;
  startedAt: number;
  heartbeatAt: number | null;
  completedAt: number | null;
  lastProgressAt: number | null;
  dispatchMode: string | null;
  terminalReason: string | null;
  diagStage: string | null;
  inFlightSince: number | null;
  model?: string | null;
} | null> {
  await ensureRunTables();
  const client = getDbExec();
  const turnClause = options?.turnId ? ` AND COALESCE(turn_id, id) = ?` : "";
  const statusClause = options?.includeTerminal
    ? ""
    : ` AND status = 'running'`;
  const markerPriority = options?.turnId
    ? `CASE WHEN dispatch_mode = 'turn-abort' THEN 0 ELSE 1 END`
    : `CASE WHEN dispatch_mode = 'turn-abort' THEN 1 ELSE 0 END`;
  const continuationOrder = options?.turnId
    ? `, COALESCE(continuation_order, 0) DESC`
    : "";
  const sql = `SELECT id, thread_id, turn_id, status, started_at, heartbeat_at, completed_at, last_progress_at, dispatch_mode, terminal_reason, diag_stage, error_code, in_flight_since, model FROM agent_runs WHERE thread_id = ?${turnClause}${statusClause} ORDER BY ${markerPriority}${continuationOrder}, started_at DESC LIMIT 1`;
  const args = options?.turnId ? [threadId, options.turnId] : [threadId];
  const { rows } = await client.execute({ sql, args });
  if (rows.length === 0) return null;
  const r = rows[0] as {
    id: string;
    thread_id: string;
    turn_id?: string | null;
    status: string;
    started_at: number | string;
    heartbeat_at: number | string | null;
    completed_at: number | string | null;
    last_progress_at: number | string | null;
    dispatch_mode?: string | null;
    terminal_reason?: string | null;
    diag_stage?: string | null;
    error_code?: string | null;
    in_flight_since?: number | string | null;
    model?: string | null;
  };
  const canReconcileFromEvents =
    r.status === "running" ||
    (r.status === "errored" &&
      r.error_code === STALE_RUN_ERROR_EVENT.errorCode);
  if (canReconcileFromEvents && (await reconcileTerminalRunFromEvents(r.id))) {
    return getRunByThread(threadId, options);
  }
  return {
    id: r.id,
    threadId: r.thread_id,
    turnId: r.turn_id ?? null,
    status: r.status,
    startedAt: Number(r.started_at),
    heartbeatAt: r.heartbeat_at == null ? null : Number(r.heartbeat_at),
    completedAt: r.completed_at == null ? null : Number(r.completed_at),
    lastProgressAt:
      r.last_progress_at == null ? null : Number(r.last_progress_at),
    dispatchMode: r.dispatch_mode ?? null,
    terminalReason: r.terminal_reason ?? null,
    diagStage: r.diag_stage ?? null,
    inFlightSince: r.in_flight_since == null ? null : Number(r.in_flight_since),
    model: r.model ?? null,
  };
}

/** The connection request that a restored client may still need to resolve. */
export async function getRunPendingConnectionRequestId(
  runId: string,
): Promise<string | null> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT event_data FROM agent_run_events request_event
          JOIN agent_runs requested_run ON requested_run.id = request_event.run_id
          WHERE request_event.run_id = ?
            AND request_event.event_data LIKE ?
            AND NOT EXISTS (
              SELECT 1 FROM agent_runs successor
              WHERE successor.thread_id = requested_run.thread_id
                AND COALESCE(successor.turn_id, successor.id) =
                    COALESCE(requested_run.turn_id, requested_run.id)
                AND successor.id <> requested_run.id
                AND successor.dispatch_mode IS DISTINCT FROM 'turn-abort'
                AND (
                  COALESCE(successor.continuation_order, 0) >
                    COALESCE(requested_run.continuation_order, 0)
                  OR (
                    COALESCE(successor.continuation_order, 0) =
                      COALESCE(requested_run.continuation_order, 0)
                    AND successor.started_at > requested_run.started_at
                  )
                )
            )
          ORDER BY request_event.seq DESC
          LIMIT 1`,
    args: [runId, '{"type":"connection_required"%'],
  });
  if (rows.length === 0) return null;
  const row = rows[0] as { event_data?: unknown };
  if (typeof row.event_data !== "string") {
    throw new TypeError(
      `Agent run ${runId} has an unreadable connection request event.`,
    );
  }
  const event: unknown = JSON.parse(row.event_data);
  if (!isReadableJournalEvent(event) || event.type !== "connection_required") {
    throw new TypeError(
      `Agent run ${runId} has an unreadable connection request event.`,
    );
  }
  return event.requestId;
}

export interface AgentRunSummary {
  id: string;
  threadId: string;
  turnId: string | null;
  status: string;
  startedAt: number;
  heartbeatAt: number | null;
  completedAt: number | null;
  lastProgressAt: number | null;
  errorCode: string | null;
  abortReason: string | null;
  dispatchMode: string | null;
  terminalReason: string | null;
  diagStage: string | null;
  threadProjectionErrorCode: string | null;
  inFlightSince: number | null;
}

export async function recordThreadPrivateRun(
  threadId: string,
  runId: string,
): Promise<void> {
  await ensureRunTables();
  await getDbExec().execute({
    sql: `INSERT INTO agent_thread_private_runs (thread_id, run_id) VALUES (?, ?) ON CONFLICT (thread_id, run_id) DO NOTHING`,
    args: [threadId, runId],
  });
}

/** Caller must establish thread access before invoking this query. */
export async function getThreadPrivateHistoryState(threadId: string): Promise<{
  hasPrivateHistory: boolean;
  projectionPending: boolean;
  privateRunIds: string[];
}> {
  await ensureRunTables();
  // Keep the jsonb cast join-dependent so Postgres cannot push it into a scan
  // of every stored event row before the thread filter applies.
  const { rows } = await getDbExec().execute({
    sql: `SELECT
      EXISTS (
        SELECT 1 FROM agent_thread_private_runs p WHERE p.thread_id = ?
        UNION ALL
        SELECT 1 FROM agent_runs r JOIN agent_run_events e ON e.run_id = r.id
        WHERE r.thread_id = ?
          AND CASE
            WHEN r.thread_id = ?
            THEN replace(e.event_data, '\\u0000', '\\ufffd')::jsonb @> '{"omitFromPersistedHistory":true}'::jsonb
            ELSE false
          END
      ) AS has_private_history,
      ARRAY(SELECT p.run_id FROM agent_thread_private_runs p WHERE p.thread_id = ?
        UNION SELECT r.id FROM agent_runs r JOIN agent_run_events e ON e.run_id = r.id
        WHERE r.thread_id = ?
          AND CASE
            WHEN r.thread_id = ?
            THEN replace(e.event_data, '\\u0000', '\\ufffd')::jsonb @> '{"omitFromPersistedHistory":true}'::jsonb
            ELSE false
          END) AS private_run_ids,
      EXISTS (
        SELECT 1 FROM agent_runs r WHERE r.thread_id = ?
        AND (r.thread_projection_pending IS TRUE OR r.thread_projection_error_code IS NOT NULL)
      ) AS projection_pending`,
    args: [
      threadId,
      threadId,
      threadId,
      threadId,
      threadId,
      threadId,
      threadId,
    ],
  });
  const row = rows[0] as
    | {
        has_private_history?: unknown;
        projection_pending?: unknown;
        private_run_ids?: unknown;
      }
    | undefined;
  if (
    !row ||
    typeof row.has_private_history !== "boolean" ||
    typeof row.projection_pending !== "boolean" ||
    !Array.isArray(row.private_run_ids) ||
    !row.private_run_ids.every((id) => typeof id === "string")
  ) {
    throw new Error("Could not read thread privacy provenance");
  }
  return {
    hasPrivateHistory: row.has_private_history,
    projectionPending: row.projection_pending,
    privateRunIds: row.private_run_ids as string[],
  };
}

/**
 * The caller's own recent chat runs, newest first, with the thread title so a
 * "recent runs" list can name them. Ownership lives on the thread row, not on
 * agent_runs, so the join is the authorization: only threads this person owns are
 * counted, and shared threads' runs stay out of their list.
 *
 * Bounded and index-backed: the runs list is polled by the progress tray, so this
 * is one query with a LIMIT, not one query per thread.
 */
export async function listRecentRunsForOwner(
  ownerEmail: string,
  limit = 5,
  appScope?: { sourceAppId: string | null },
): Promise<Array<AgentRunSummary & { threadTitle: string | null }>> {
  const sourceAppId = appScope?.sourceAppId?.trim();
  if (appScope !== undefined && !sourceAppId) return [];
  await ensureRunTables();
  const bounded = Math.min(Math.max(limit, 1), 25);
  const client = getDbExec();
  // raw-sql-ok: the optional app filter is a fixed clause; its value is bound
  const { rows } = await client.execute({
    sql: `SELECT r.id, r.thread_id, r.turn_id, r.status, r.started_at, r.heartbeat_at,
                 r.completed_at, r.last_progress_at, r.error_code, r.abort_reason,
                 r.dispatch_mode, r.terminal_reason, r.diag_stage,
                 r.thread_projection_error_code, r.in_flight_since, t.title
          FROM agent_runs r
          JOIN chat_threads t ON t.id = r.thread_id
          WHERE LOWER(t.owner_email) = ?
          ${appScope === undefined ? "" : "AND t.source_app_id = ?"}
          ORDER BY r.started_at DESC
          LIMIT ?`,
    args: [
      ownerEmail.trim().toLowerCase(),
      ...(appScope === undefined ? [] : [sourceAppId]),
      bounded,
    ],
  });
  return rows.flatMap((raw) => {
    const row = raw as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.thread_id !== "string")
      return [];
    return [
      {
        id: row.id,
        threadId: row.thread_id,
        turnId: typeof row.turn_id === "string" ? row.turn_id : null,
        status: typeof row.status === "string" ? row.status : "unknown",
        startedAt: Number(row.started_at ?? 0),
        heartbeatAt: row.heartbeat_at == null ? null : Number(row.heartbeat_at),
        completedAt: row.completed_at == null ? null : Number(row.completed_at),
        lastProgressAt:
          row.last_progress_at == null ? null : Number(row.last_progress_at),
        errorCode: typeof row.error_code === "string" ? row.error_code : null,
        abortReason:
          typeof row.abort_reason === "string" ? row.abort_reason : null,
        dispatchMode:
          typeof row.dispatch_mode === "string" ? row.dispatch_mode : null,
        terminalReason:
          typeof row.terminal_reason === "string" ? row.terminal_reason : null,
        diagStage: typeof row.diag_stage === "string" ? row.diag_stage : null,
        threadProjectionErrorCode:
          typeof row.thread_projection_error_code === "string"
            ? row.thread_projection_error_code
            : null,
        inFlightSince:
          row.in_flight_since == null ? null : Number(row.in_flight_since),
        threadTitle: typeof row.title === "string" ? row.title : null,
      },
    ];
  });
}

export async function listRunsForThread(
  threadId: string,
  options: { limit?: number; runIds?: readonly string[] } = {},
): Promise<AgentRunSummary[]> {
  await ensureRunTables();
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 50);
  const runIds =
    options.runIds === undefined ? undefined : [...new Set(options.runIds)];
  if (runIds?.length === 0) return [];
  const runIdBatches: (string[] | undefined)[] = runIds
    ? Array.from({ length: Math.ceil(runIds.length / 500) }, (_, index) =>
        runIds.slice(index * 500, index * 500 + 500),
      )
    : [undefined];
  const runQueries = runIdBatches.map((batch) => {
    const runIdFilter = batch
      ? ` AND id IN (${batch.map(() => "?").join(", ")})`
      : "";
    return {
      sql: `SELECT id, thread_id, turn_id, status, started_at, heartbeat_at, completed_at, last_progress_at, error_code, abort_reason, dispatch_mode, terminal_reason, diag_stage, thread_projection_error_code, in_flight_since
            FROM agent_runs
            WHERE thread_id = ?${runIdFilter}${batch ? "" : " ORDER BY started_at DESC LIMIT ?"}`,
      args: [threadId, ...(batch ?? []), ...(batch ? [] : [limit])],
    };
  });
  const client = getDbExec();
  const readRows = async () =>
    (
      await Promise.all(runQueries.map((query) => client.execute(query)))
    ).flatMap(({ rows }) => rows);
  let rows = await readRows();
  const reconcileCandidateIds: string[] = [];
  for (const r of rows) {
    const row = r as {
      id?: string;
      status?: string;
      error_code?: string | null;
    };
    const runId = row.id;
    if (!runId) continue;
    const canReconcileFromEvents =
      row.status === "running" ||
      (row.status === "errored" &&
        row.error_code === STALE_RUN_ERROR_EVENT.errorCode);
    if (!canReconcileFromEvents) continue;
    reconcileCandidateIds.push(runId);
  }
  const reconcileResults = await Promise.all(
    reconcileCandidateIds.map((runId) => reconcileTerminalRunFromEvents(runId)),
  );
  const repairedTerminalRow = reconcileResults.some(Boolean);
  if (repairedTerminalRow) {
    rows = await readRows();
  }
  return rows.map((r) => {
    const row = r as {
      id: string;
      thread_id: string;
      turn_id?: string | null;
      status: string;
      started_at: number | string;
      heartbeat_at?: number | string | null;
      completed_at?: number | string | null;
      last_progress_at?: number | string | null;
      error_code?: string | null;
      abort_reason?: string | null;
      dispatch_mode?: string | null;
      terminal_reason?: string | null;
      diag_stage?: string | null;
      thread_projection_error_code?: string | null;
      in_flight_since?: number | string | null;
    };
    return {
      id: row.id,
      threadId: row.thread_id,
      turnId: row.turn_id ?? null,
      status: row.status,
      startedAt: Number(row.started_at),
      heartbeatAt: row.heartbeat_at == null ? null : Number(row.heartbeat_at),
      completedAt: row.completed_at == null ? null : Number(row.completed_at),
      lastProgressAt:
        row.last_progress_at == null ? null : Number(row.last_progress_at),
      errorCode: row.error_code ?? null,
      abortReason: row.abort_reason ?? null,
      dispatchMode: row.dispatch_mode ?? null,
      terminalReason: row.terminal_reason ?? null,
      diagStage: row.diag_stage ?? null,
      threadProjectionErrorCode: row.thread_projection_error_code ?? null,
      inFlightSince:
        row.in_flight_since == null ? null : Number(row.in_flight_since),
    };
  });
}

export interface CurrentTurnRunEvent {
  runId: string;
  seq: number;
  event: AgentChatEvent;
}

export class AgentRunJournalUnreadableError extends Error {
  readonly errorCode = "tool_call_journal_unreadable";

  constructor(
    readonly threadId: string,
    readonly turnId: string | undefined,
    readonly rowIndex: number,
    readonly reason:
      | "invalid_turn"
      | "invalid_row"
      | "invalid_event_json"
      | "invalid_event"
      | "invalid_thread_data"
      | "invalid_execution_step",
    options?: ErrorOptions,
  ) {
    super(automationRecoveryMessagesForLocale().unreadable, options);
    this.name = "AgentRunJournalUnreadableError";
  }
}

function isJournalObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const JOURNAL_EVENT_STRING_FIELDS = {
  text: ["text"],
  thinking: ["text"],
  suggestions: [],
  rich_event: [],
  activity: ["label"],
  tool_input_start: [],
  tool_input_delta: ["text"],
  stream_keepalive: [],
  model_stream: ["status"],
  tool_start: ["tool"],
  tool_done: ["tool", "result"],
  approval_required: ["tool", "approvalKey"],
  connection_required: ["requestId", "provider", "reason"],
  agent_call: ["agent", "status"],
  agent_call_progress: ["agent", "state"],
  agent_call_text: ["agent", "text"],
  agent_call_activity: ["agent"],
  agent_task: ["taskId", "threadId", "description", "status"],
  agent_task_update: ["taskId", "preview"],
  agent_task_complete: ["taskId", "summary"],
  done: [],
  error: ["error"],
  missing_api_key: [],
  loop_limit: [],
  tripwire: ["reason"],
  auto_continue: ["reason"],
  clear: [],
  user_message: ["continuationMessageId"],
} satisfies Record<AgentChatEvent["type"], readonly string[]>;

function isReadableJournalEvent(value: unknown): value is AgentChatEvent {
  if (!isJournalObject(value) || typeof value.type !== "string") return false;
  if (!Object.hasOwn(JOURNAL_EVENT_STRING_FIELDS, value.type)) return false;
  const type = value.type as AgentChatEvent["type"];
  if (
    !JOURNAL_EVENT_STRING_FIELDS[type].every(
      (field) => typeof value[field] === "string",
    )
  )
    return false;
  switch (type) {
    case "tool_start":
    case "tool_done":
      // These fields determine whether a completed write is safe to replay.
      return (
        (value.tool as string).trim().length > 0 &&
        (value.id === undefined ||
          (typeof value.id === "string" && value.id.trim().length > 0)) &&
        (value.inputFingerprint === undefined ||
          (typeof value.inputFingerprint === "string" &&
            /^[a-f0-9]{64}$/.test(value.inputFingerprint))) &&
        (value.inputStoredFingerprint === undefined ||
          (typeof value.inputStoredFingerprint === "string" &&
            /^[a-f0-9]{64}$/.test(value.inputStoredFingerprint))) &&
        isConsistentToolCallInputFingerprint(
          value.input,
          value.inputFingerprint as string | undefined,
          value.inputStoredFingerprint as string | undefined,
        ) &&
        (!isUnavailableToolCallInput(value.input) ||
          value.inputFingerprint !== undefined) &&
        (type === "tool_start"
          ? Object.hasOwn(value, "input")
          : ["isError", "completedSideEffect", "replayed"].every(
              (field) =>
                value[field] === undefined || typeof value[field] === "boolean",
            ) &&
            (value.argumentsHash === undefined ||
              (typeof value.argumentsHash === "string" &&
                /^[a-f0-9]{64}$/.test(value.argumentsHash))) &&
            (value.privateReplayIdentity === undefined ||
              (typeof value.privateReplayIdentity === "string" &&
                PRIVATE_REPLAY_IDENTITY_PATTERN.test(
                  value.privateReplayIdentity,
                ))) &&
            (value.approvalPause === undefined ||
              typeof value.approvalPause === "boolean") &&
            (value.outcomeUnknown === undefined ||
              value.outcomeUnknown === true) &&
            (value.receipt === undefined ||
              readWriteReceipt({ _receipt: value.receipt }) !== undefined))
      );
    case "suggestions":
      return Array.isArray(value.suggestions);
    case "rich_event":
      return (
        isJournalObject(value.event) &&
        typeof value.event.namespace === "string" &&
        typeof value.event.name === "string"
      );
    case "approval_required":
      return isJournalObject(value.input);
    case "user_message":
      return (
        isJournalObject(value.message) &&
        typeof value.message.id === "string" &&
        typeof value.message.text === "string" &&
        typeof value.message.createdAt === "string"
      );
    case "agent_call_activity":
      return isJournalObject(value.snapshot);
    case "agent_call_progress":
      return (
        typeof value.elapsedSeconds === "number" &&
        Number.isFinite(value.elapsedSeconds)
      );
    case "model_stream":
      return value.status === "start" || value.status === "end";
    case "agent_call":
      return ["start", "done", "pending", "error"].includes(
        value.status as string,
      );
    case "agent_task":
      return (
        ["running", "completed", "errored"].includes(value.status as string) &&
        (value.name === undefined || typeof value.name === "string")
      );
    case "connection_required":
      return ["connect", "grant", "reauthorize", "admin_required"].includes(
        value.reason as string,
      );
    case "auto_continue":
      return CONTINUATION_REASONS.includes(value.reason as ContinuationReason);
    default:
      return true;
  }
}

async function getCurrentTurnRunEvents(
  threadId: string,
  knownTurnId?: string,
): Promise<CurrentTurnRunEvent[]> {
  await ensureRunTables();
  const client = getDbExec();
  let turnId = knownTurnId;
  if (!turnId) {
    const latest = await client.execute({
      sql: `SELECT id, turn_id FROM agent_runs WHERE thread_id = ? ORDER BY started_at DESC LIMIT 1`,
      args: [threadId],
    });
    if (latest.rows.length === 0) return [];
    const latestRow = latest.rows[0];
    if (!isJournalObject(latestRow)) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        0,
        "invalid_turn",
      );
    }
    const currentTurnId = latestRow.turn_id ?? latestRow.id;
    if (typeof currentTurnId !== "string" || !currentTurnId.trim()) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        0,
        "invalid_turn",
      );
    }
    turnId = currentTurnId;
  }
  const { rows } = await client.execute({
    sql: `SELECT e.run_id AS run_id, e.seq AS seq, e.event_data AS event_data
          FROM agent_run_events e
          JOIN agent_runs r ON r.id = e.run_id
          WHERE r.thread_id = ?
            AND COALESCE(r.turn_id, r.id) = ?
            AND r.dispatch_mode IS DISTINCT FROM 'turn-abort'
            AND (r.status IS DISTINCT FROM 'aborted' OR r.terminal_reason IS DISTINCT FROM 'aborted:duplicate_submission')
          ORDER BY COALESCE(r.continuation_order, 0) ASC,
                   r.started_at ASC,
                   e.seq ASC,
                   r.id ASC`,
    args: [threadId, turnId],
  });
  const events: CurrentTurnRunEvent[] = [];
  for (const [rowIndex, row] of rows.entries()) {
    if (!isJournalObject(row)) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        rowIndex,
        "invalid_row",
      );
    }
    const raw = row.event_data;
    const validSeq =
      typeof row.seq === "number" ||
      (typeof row.seq === "string" && /^\d+$/.test(row.seq));
    const seq = validSeq ? Number(row.seq) : Number.NaN;
    if (
      typeof row.run_id !== "string" ||
      !row.run_id.trim() ||
      !Number.isSafeInteger(seq) ||
      seq < 0 ||
      typeof raw !== "string" ||
      !raw
    ) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        rowIndex,
        "invalid_row",
      );
    }
    let event: unknown;
    try {
      event = JSON.parse(raw);
    } catch (cause) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        rowIndex,
        "invalid_event_json",
        { cause },
      );
    }
    if (!isReadableJournalEvent(event)) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        rowIndex,
        "invalid_event",
      );
    }
    events.push({ runId: row.run_id, seq, event });
  }
  return events;
}

export async function getCurrentTurnRunEventsForThread(
  threadId: string,
  knownTurnId?: string,
): Promise<CurrentTurnRunEvent[]> {
  return getCurrentTurnRunEvents(threadId, knownTurnId);
}

export async function getCurrentTurnRunIdsForThread(
  threadId: string,
  turnId: string,
): Promise<string[]> {
  await ensureRunTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT id FROM agent_runs
          WHERE thread_id = ?
            AND COALESCE(turn_id, id) = ?
            AND dispatch_mode IS DISTINCT FROM 'turn-abort'
            AND (status IS DISTINCT FROM 'aborted' OR terminal_reason IS DISTINCT FROM 'aborted:duplicate_submission')
          ORDER BY COALESCE(continuation_order, 0) ASC,
                   started_at ASC,
                   id ASC`,
    args: [threadId, turnId],
  });
  return rows.map((row, rowIndex) => {
    if (!isJournalObject(row) || typeof row.id !== "string" || !row.id.trim()) {
      throw new AgentRunJournalUnreadableError(
        threadId,
        turnId,
        rowIndex,
        "invalid_row",
      );
    }
    return row.id;
  });
}

export async function getCurrentTurnEventsForThread(
  threadId: string,
  knownTurnId?: string,
): Promise<AgentChatEvent[]> {
  const persisted = await getCurrentTurnRunEvents(threadId, knownTurnId);
  return persisted.map(({ event }) => event);
}

const REAP_ALL_STALE_BATCH_LIMIT = 200;

type StaleRunProjectionOutcome = "projected" | "deferred" | "failed";

export interface StaleRunReapResult {
  reaped: number;
  failed: number;
  deferred: number;
  stuck: number;
  truncated: boolean;
}

export async function reapAllStaleRuns(): Promise<StaleRunReapResult> {
  const result: StaleRunReapResult = {
    reaped: 0,
    failed: 0,
    deferred: 0,
    stuck: 0,
    truncated: false,
  };
  await ensureRunTables();
  const client = getDbExec();
  try {
    Object.assign(result, await retryPendingStaleRunThreadProjections(client));
  } catch (error) {
    result.failed += 1;
    console.error(
      "[run-store] stale-run thread projection retry failed:",
      error,
    );
  }
  if (!(await hasRunningRuns())) {
    return result;
  }
  const now = Date.now();
  const scanned = await client.execute({
    sql: `SELECT id FROM agent_runs
          WHERE status = 'running'
            AND ${earlierTurnProjectionPendingSql()}
            AND ${livenessBasisSql()} < ${backgroundAwareStaleCutoffSql()}
          ORDER BY started_at ASC
          LIMIT ${REAP_ALL_STALE_BATCH_LIMIT + 1}`,
    args: [now],
  });
  result.truncated ||= scanned.rows.length > REAP_ALL_STALE_BATCH_LIMIT;
  const stale = {
    rows: result.truncated
      ? scanned.rows.slice(0, REAP_ALL_STALE_BATCH_LIMIT)
      : scanned.rows,
  };
  for (const row of stale.rows) {
    const id = (row as { id?: unknown }).id;
    if (typeof id === "string") {
      await reconcileTerminalRunFromEvents(id);
    }
  }
  for (const row of stale.rows) {
    const id = (row as { id?: unknown }).id;
    if (typeof id !== "string") continue;
    try {
      const reap = await reapSingleStaleRun(id, "reap-all-stale");
      if (reap.reaped) result.reaped += 1;
      if (reap.projection !== "projected") result[reap.projection] += 1;
    } catch (error) {
      result.failed += 1;
      console.error(`[run-store] stale reap failed for run ${id}:`, error);
    }
  }
  return result;
}

const RUN_OUTCOME_DAY_MS = 86_400_000;

const UNSUCCESSFUL_STATUS_SQL_LIST = `('errored', 'aborted', 'truncated')`;
const RUN_OUTCOME_PRUNE_BATCH_LIMIT = 200;
const RUN_OUTCOME_PRUNE_LOCK_KEY = "agent-native:run-outcome-prune";

async function pruneAndRollUpPrunedRunOutcomes(
  client: ReturnType<typeof getDbExec>,
  cutoff: number,
  erroredCutoff: number,
): Promise<void> {
  const prune = async (tx: ReturnType<typeof getDbExec>): Promise<void> => {
    {
      const lockResult = await tx.execute({
        sql: "SELECT pg_try_advisory_xact_lock(hashtextextended(?, 0::bigint)) AS acquired",
        args: [RUN_OUTCOME_PRUNE_LOCK_KEY],
      });
      const acquired = lockResult.rows[0]?.acquired;
      if (acquired !== true && acquired !== "t") return;
    }

    const { rows } = await tx.execute({
      sql: `DELETE FROM agent_runs
            WHERE id IN (
              SELECT id FROM agent_runs
              WHERE (
                (status = 'completed' AND completed_at < ?)
                OR (status IN ${UNSUCCESSFUL_STATUS_SQL_LIST} AND completed_at < ?)
              )
                AND thread_projection_pending IS NOT TRUE
              ORDER BY completed_at ASC, id ASC
              LIMIT ${RUN_OUTCOME_PRUNE_BATCH_LIMIT}
            )
            RETURNING id, status, completed_at, terminal_reason`,
      args: [cutoff, erroredCutoff],
    });

    const runIds = rows
      .map((row) => (row as { id?: unknown }).id)
      .filter((id): id is string => typeof id === "string");
    if (runIds.length > 0) {
      const placeholders = runIds.map(() => "?").join(", ");
      await tx.execute({
        sql: `DELETE FROM agent_run_events WHERE run_id IN (${placeholders})`,
        args: runIds,
      });
    }
    // Same-turn recovery can outlive the run row, so keep recent receipts
    // until the longest configured run-retention window has elapsed.
    await tx.execute({
      sql: `DELETE FROM agent_execution_steps AS s
            WHERE s.updated_at < to_timestamp(CAST(? AS DOUBLE PRECISION) / 1000.0)
              AND NOT EXISTS (
                SELECT 1 FROM agent_runs r
                WHERE r.thread_id = s.thread_id
                  AND COALESCE(r.turn_id, r.id) = s.turn_id
              )
              AND NOT EXISTS (
                SELECT 1 FROM agent_execution_leases l
                WHERE l.thread_id = s.thread_id
                  AND l.turn_id = s.turn_id
                  AND l.lease_expires_at > clock_timestamp()
              )
              AND NOT EXISTS (
                SELECT 1 FROM agent_execution_steps active
                WHERE active.thread_id = s.thread_id
                  AND active.turn_id = s.turn_id
                  AND active.status <> 'completed'
                  AND (active.status <> 'prepared' OR active.dispatched_at IS NOT NULL)
                  AND active.updated_at >= to_timestamp(CAST(? AS DOUBLE PRECISION) / 1000.0)
              )`,
      args: [erroredCutoff, erroredCutoff],
    });
    await tx.execute({
      sql: `DELETE FROM agent_execution_leases AS l
            WHERE l.updated_at < to_timestamp(CAST(? AS DOUBLE PRECISION) / 1000.0)
              AND NOT EXISTS (
                SELECT 1 FROM agent_runs r
                WHERE r.thread_id = l.thread_id
                  AND COALESCE(r.turn_id, r.id) = l.turn_id
              )
              AND l.lease_expires_at <= clock_timestamp()
              AND NOT EXISTS (
                SELECT 1 FROM agent_execution_steps active
                WHERE active.thread_id = l.thread_id
                  AND active.turn_id = l.turn_id
                  AND active.status <> 'completed'
                  AND (active.status <> 'prepared' OR active.dispatched_at IS NOT NULL)
                  AND active.updated_at >= to_timestamp(CAST(? AS DOUBLE PRECISION) / 1000.0)
              )`,
      args: [erroredCutoff, erroredCutoff],
    });
    await tx.execute({
      sql: `DELETE FROM agent_turn_initiators i
            WHERE i.created_at < ?
              AND NOT EXISTS (
                SELECT 1 FROM agent_runs r
                WHERE r.thread_id = i.thread_id
                  AND COALESCE(r.turn_id, r.id) = i.turn_id
              )`,
      args: [cutoff],
    });

    const groups = new Map<
      string,
      { day: string; status: string; terminalReason: string; count: number }
    >();
    for (const row of rows) {
      const outcome = row as {
        completed_at?: number | string | null;
        status?: string;
        terminal_reason?: string | null;
      };
      const dayIndex = Number(outcome.completed_at) / RUN_OUTCOME_DAY_MS;
      if (!Number.isFinite(dayIndex) || !outcome.status) continue;
      const day = new Date(Math.floor(dayIndex) * RUN_OUTCOME_DAY_MS)
        .toISOString()
        .slice(0, 10);
      const terminalReason = outcome.terminal_reason ?? "";
      const key = `${day}\u0000${outcome.status}\u0000${terminalReason}`;
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(key, {
          day,
          status: outcome.status,
          terminalReason,
          count: 1,
        });
      }
    }

    for (const group of groups.values()) {
      await tx.execute({
        sql: `INSERT INTO agent_run_outcome_daily (day, status, terminal_reason, run_count)
              VALUES (?, ?, ?, ?)
              ON CONFLICT (day, status, terminal_reason)
              DO UPDATE SET run_count = agent_run_outcome_daily.run_count + excluded.run_count`,
        args: [group.day, group.status, group.terminalReason, group.count],
      });
    }
  };

  try {
    if (client.transaction) {
      await client.transaction(prune);
      return;
    }

    await client.execute("BEGIN");
    try {
      await prune(client);
      await client.execute("COMMIT");
    } catch (error) {
      await client.execute("ROLLBACK").catch(() => {});
      throw error;
    }
  } catch {
    // A transactional failure leaves the rows available for the next sweep.
  }
}

export async function getRunOutcomeCounters(options?: {
  sinceDay?: string;
}): Promise<
  Array<{
    day: string;
    status: string;
    terminalReason: string;
    count: number;
  }>
> {
  await ensureRunTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT day, status, terminal_reason, run_count
          FROM agent_run_outcome_daily
          WHERE day >= ?
          ORDER BY day DESC`,
    args: [options?.sinceDay ?? ""],
  });
  return rows.map((r) => {
    const row = r as {
      day: string;
      status: string;
      terminal_reason: string | null;
      run_count: number | string | null;
    };
    return {
      day: row.day,
      status: row.status,
      terminalReason: row.terminal_reason ?? "",
      count: Number(row.run_count ?? 0),
    };
  });
}

let cleanupOldRunsInFlight: Promise<void> | undefined;

async function cleanupOldRunsInternal(
  olderThanMs: number,
  erroredOlderThanMs?: number,
): Promise<void> {
  await ensureRunTables();
  const client = getDbExec();
  const cutoff = Date.now() - olderThanMs;
  const erroredCutoff =
    Date.now() - Math.max(erroredOlderThanMs ?? 0, olderThanMs);
  await reapAllStaleRuns();
  await pruneAndRollUpPrunedRunOutcomes(client, cutoff, erroredCutoff);
}

export function cleanupOldRuns(
  olderThanMs: number,
  erroredOlderThanMs?: number,
): Promise<void> {
  if (cleanupOldRunsInFlight) return cleanupOldRunsInFlight;

  const current = cleanupOldRunsInternal(olderThanMs, erroredOlderThanMs);
  let settled: Promise<void>;
  settled = current.finally(() => {
    if (cleanupOldRunsInFlight === settled) cleanupOldRunsInFlight = undefined;
  });
  cleanupOldRunsInFlight = settled;
  return settled;
}

export async function listErroredRuns(options?: {
  limit?: number;
  sinceMs?: number;
}): Promise<
  Array<{
    id: string;
    threadId: string;
    turnId: string | null;
    status: string;
    errorCode: string | null;
    errorDetail: string | null;
    terminalReason: string | null;
    startedAt: number;
    completedAt: number | null;
    durationMs: number | null;
  }>
> {
  await ensureRunTables();
  const client = getDbExec();
  const limit = Math.min(Math.max(Math.floor(options?.limit ?? 100), 1), 1000);
  const since =
    options?.sinceMs && options.sinceMs > 0 ? Date.now() - options.sinceMs : 0;
  const { rows } = await client.execute({
    sql: `SELECT id, thread_id, turn_id, status, error_code, error_detail, terminal_reason, started_at, completed_at
          FROM agent_runs
          WHERE status IN ${UNSUCCESSFUL_STATUS_SQL_LIST}
            AND COALESCE(completed_at, started_at) >= ?
          ORDER BY COALESCE(completed_at, started_at) DESC
          LIMIT ${limit}`,
    args: [since],
  });
  return rows.map((r) => {
    const row = r as {
      id: string;
      thread_id: string;
      turn_id: string | null;
      status: string;
      error_code: string | null;
      error_detail: string | null;
      terminal_reason: string | null;
      started_at: number | string;
      completed_at: number | string | null;
    };
    const startedAt = Number(row.started_at);
    const completedAt =
      row.completed_at == null ? null : Number(row.completed_at);
    return {
      id: row.id,
      threadId: row.thread_id,
      turnId: row.turn_id ?? null,
      status: row.status,
      errorCode: row.error_code ?? null,
      errorDetail: row.error_detail ?? null,
      terminalReason: row.terminal_reason ?? null,
      startedAt,
      completedAt,
      durationMs: completedAt == null ? null : completedAt - startedAt,
    };
  });
}

export async function ensureTerminalRunEvent(
  runId: string,
  event: Record<string, unknown>,
): Promise<void> {
  return appendTerminalRunEvent(runId, event);
}

/** Hands a terminal run's thread save to the stale-run projection retry. */
export async function markRunThreadProjectionPending(
  runId: string,
): Promise<void> {
  await ensureRunTables();
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE agent_runs
          SET thread_projection_pending = TRUE,
              thread_projection_retry_order = COALESCE(thread_projection_retry_order, nextval('agent_run_projection_retry_order_seq'))
          WHERE id = ? AND status <> 'running'`,
    args: [runId],
  });
  if (rowsAffected !== 1) {
    throw new Error(
      `Run ${runId} did not retain its thread projection retry marker`,
    );
  }
}

/**
 * A duplicate request, or a worker that lost its turn's execution lease, is
 * aborted before it does any work; the run it stood in for reports the turn.
 */
const NOT_A_RUN_ABORT_REASONS = new Set([
  "duplicate_submission",
  "execution-lease-busy",
]);

function trackAbortedRun(
  runId: string,
  abortReason: string,
  returnedRow: EndedRunRow | undefined,
): void {
  trackRunEndedInSql(runId, abortedRunEnding(abortReason), returnedRow);
}

function abortedRunEnding(abortReason: string): SqlRunEnding {
  return {
    status: "aborted",
    terminalReason: `aborted:${abortReason}`,
    abortReason,
  };
}

/**
 * The ended run and its turn's initiator, read in the write that ended it: a
 * later read can find the initiator row already pruned.
 */
const ENDED_RUN_COLUMNS = `id, thread_id, turn_id, dispatch_mode, started_at, completed_at,
  (SELECT principal_email FROM agent_turn_initiators i
    WHERE i.thread_id = agent_runs.thread_id
      AND i.turn_id = COALESCE(agent_runs.turn_id, agent_runs.id)) AS principal_email,
  (SELECT auth_user_id FROM agent_turn_initiators i
    WHERE i.thread_id = agent_runs.thread_id
      AND i.turn_id = COALESCE(agent_runs.turn_id, agent_runs.id)) AS auth_user_id,
  (SELECT is_anonymous FROM agent_turn_initiators i
    WHERE i.thread_id = agent_runs.thread_id
      AND i.turn_id = COALESCE(agent_runs.turn_id, agent_runs.id)) AS is_anonymous`;

const ENDED_RUN_RETURNING = `RETURNING ${ENDED_RUN_COLUMNS}`;

interface EndedRunRow {
  id?: unknown;
  thread_id?: unknown;
  turn_id?: unknown;
  dispatch_mode?: unknown;
  started_at?: unknown;
  completed_at?: unknown;
  principal_email?: unknown;
  auth_user_id?: unknown;
  is_anonymous?: unknown;
}

function finiteMs(value: unknown): number | undefined {
  if (value == null) return undefined;
  const ms = Number(value);
  return Number.isFinite(ms) ? ms : undefined;
}

/**
 * Sends `agent_run_terminal` for a run this process ended on another
 * process's behalf. Call it only once the reap's UPDATE has affected the run:
 * the conditional `status = 'running'` write is what makes each run's terminal
 * event fire once across the reaper and the run's own process.
 *
 * Returns synchronously; the reap never waits on tracking or sees it fail.
 */
function trackReapedRun(
  runId: string,
  reap: RunReap,
  returnedRow: EndedRunRow | undefined,
): void {
  trackRunEndedInSql(runId, reapedRunEnding(reap), returnedRow);
}

interface RunReap {
  source: string;
  errorCode: string;
  terminalReason: string;
  recoveryOutcome?: string;
}

/** `recovered` and `not_background` stand alone; any other outcome declined. */
function staleRunRecoveryLabel(
  recovery: StaleRunRecoveryOutcome | null,
): string | undefined {
  if (!recovery) return undefined;
  return recovery.outcome === "recovered" ||
    recovery.outcome === "not_background"
    ? recovery.outcome
    : `declined:${recovery.outcome}`;
}

function reapedRunEnding(reap: RunReap): SqlRunEnding {
  return {
    status: "errored",
    terminalReason: reap.terminalReason,
    errorCode: reap.errorCode,
    reap: { source: reap.source, recoveryOutcome: reap.recoveryOutcome },
  };
}

type SqlRunEnding = Pick<
  RunTerminalTrackingFields,
  "status" | "terminalReason" | "errorCode" | "abortReason" | "reap"
>;

interface SqlEndedRun {
  runId: string;
  ending: SqlRunEnding;
  /** The ending UPDATE's RETURNING row; without it nothing is sent. */
  row: EndedRunRow | undefined;
}

/**
 * Sends `agent_run_terminal` for a run a SQL write ended (a reap, stop,
 * repair, or pre-start release),
 * which the run's own process then cannot report: its own conditional
 * terminal write finds no running row. Call it only for runs the ending
 * UPDATE affected, so whichever write wins is the one that reports.
 */
function trackRunEndedInSql(
  runId: string,
  ending: SqlRunEnding,
  returnedRow: EndedRunRow | undefined,
): void {
  trackRunsEndedInSql([{ runId, ending, row: returnedRow }]);
}

/** One background send for the runs one write ended. */
function trackRunsEndedInSql(endedRuns: SqlEndedRun[]): void {
  const runs = endedRuns.filter(
    (run) =>
      !run.ending.abortReason ||
      !NOT_A_RUN_ABORT_REASONS.has(run.ending.abortReason),
  );
  if (runs.length === 0) return;
  const label = () => runs.map((run) => run.runId).join(", ");
  try {
    // The ending request is whoever happened to sweep or stop the run: its
    // synthetic flag, email and client platform must not decide or describe
    // another user's run, so the send runs without them.
    const work = Promise.resolve(
      runWithRequestContext({ isSyntheticTraffic: false }, () =>
        sendSqlEndedRunTerminals(runs),
      ),
    ).catch((error: unknown) => {
      console.error(
        "[run-store] agent_run_terminal was not sent for a run ended in SQL:",
        label(),
        error instanceof Error ? error.message : error,
      );
    });
    platformWaitUntil()?.(work);
  } catch (error) {
    console.error(
      "[run-store] agent_run_terminal was not sent for a run ended in SQL:",
      label(),
      error instanceof Error ? error.message : error,
    );
  }
}

async function sendSqlEndedRunTerminals(runs: SqlEndedRun[]): Promise<void> {
  await Promise.all(
    runs.map(async (run) => {
      const row = run.row;
      if (typeof row?.thread_id !== "string") {
        console.error(
          "[run-store] agent_run_terminal was not sent: ended run row is unreadable:",
          run.runId,
        );
        return;
      }
      const startedAt = finiteMs(row.started_at);
      const completedAt = finiteMs(row.completed_at);
      await trackRunTerminal(
        {
          ...run.ending,
          runId: run.runId,
          threadId: row.thread_id,
          // Same turn the initiator row and the run's own process key on.
          turnId:
            typeof row.turn_id === "string" && row.turn_id
              ? row.turn_id
              : run.runId,
          dispatchMode:
            typeof row.dispatch_mode === "string"
              ? row.dispatch_mode
              : undefined,
          durationMs:
            startedAt !== undefined && completedAt !== undefined
              ? completedAt - startedAt
              : undefined,
        },
        // The turn's initiator, not the request that ended the run; `track()`
        // drops it when it is a test identity. An anonymous one is not a user.
        row.is_anonymous === true || row.is_anonymous === "t"
          ? undefined
          : {
              userId:
                typeof row.principal_email === "string"
                  ? row.principal_email
                  : undefined,
              authUserId:
                typeof row.auth_user_id === "string"
                  ? row.auth_user_id
                  : undefined,
            },
      );
    }),
  );
  const { flushTracking } = await import("../tracking/registry.js");
  await flushTracking();
}

/** Projects a run after its stale status and terminal event committed. */
async function finalizeStaleRun(
  runId: string,
  source: string,
  projectThread = true,
): Promise<StaleRunProjectionOutcome> {
  if (!projectThread) return "projected";
  try {
    return await projectRunThread(runId);
  } catch (error) {
    console.error(
      `[run-store] stale run ${runId} projection failed (${source}):`,
      error instanceof Error ? error.message : error,
    );
    captureError(error, {
      tags: {
        component: "agent-run-store",
        operation: "fold-reaped-run",
        source,
      },
      extra: { runId },
    });
    return "failed";
  }
}

async function bumpRunThreadProjectionRetryOrder(runId: string): Promise<void> {
  await getDbExec().execute({
    sql: `UPDATE agent_runs
          SET thread_projection_retry_order = nextval('agent_run_projection_retry_order_seq')
          WHERE id = ? AND thread_projection_pending IS TRUE`,
    args: [runId],
  });
}

async function projectRunThread(
  runId: string,
): Promise<"projected" | "deferred"> {
  const { foldReapedRunIntoThread } = await import("./reaped-run-thread.js");
  let disposition: "projected" | "superseded" | "retry";
  try {
    disposition = await foldReapedRunIntoThread(runId);
  } catch (error) {
    if (error instanceof AgentRunJournalUnreadableError) {
      await getDbExec().execute({
        sql: `UPDATE agent_runs
              SET thread_projection_error_code = 'tool_call_journal_unreadable',
                  thread_projection_retry_order = NULL
              WHERE id = ? AND thread_projection_pending IS TRUE`,
        args: [runId],
      });
      throw error;
    }
    try {
      await bumpRunThreadProjectionRetryOrder(runId);
    } catch (retryOrderError) {
      throw new AggregateError(
        [error, retryOrderError],
        `Run ${runId} projection failed and its retry order could not be advanced`,
        { cause: error },
      );
    }
    throw error;
  }
  if (disposition === "retry") {
    await bumpRunThreadProjectionRetryOrder(runId);
    return "deferred";
  }
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error(
      "Run thread projection completion requires transaction support",
    );
  }
  await client.transaction(async (tx) => {
    const { rows } = await tx.execute({
      sql: `UPDATE agent_runs
            SET thread_projection_pending = FALSE,
                thread_projection_retry_order = NULL,
                thread_projection_error_code = NULL
            WHERE id = ? AND thread_projection_pending IS TRUE
            RETURNING id`,
      args: [runId],
    });
    if (rows.length === 0) return;
    // Give queued same-turn successors a dispatch window when their gate opens.
    await tx.execute({
      sql: `UPDATE agent_runs AS successor
            SET heartbeat_at = ?
            FROM agent_runs AS predecessor
            WHERE predecessor.id = ?
              AND successor.thread_id = predecessor.thread_id
              AND COALESCE(successor.turn_id, successor.id) =
                  COALESCE(predecessor.turn_id, predecessor.id)
              AND successor.id <> predecessor.id
              AND successor.status = 'running'
              AND successor.dispatch_mode = 'background'
              AND (
                COALESCE(predecessor.continuation_order, 0) <
                    COALESCE(successor.continuation_order, 0)
                OR (
                  COALESCE(predecessor.continuation_order, 0) =
                      COALESCE(successor.continuation_order, 0)
                  AND (
                    predecessor.started_at < successor.started_at
                    OR (
                      predecessor.started_at = successor.started_at
                      AND predecessor.id < successor.id
                    )
                  )
                )
              )`,
      args: [Date.now(), runId],
    });
  });
  return "projected";
}

export type RunThreadProjectionRetry =
  | { state: "untracked" }
  | { state: "already_projected" }
  | { state: "projected" }
  | { state: "deferred" };

/** Retry after repairing persisted source data; until success, the marker keeps later same-turn runs gated. */
export async function retryRunThreadProjection(
  runId: string,
): Promise<RunThreadProjectionRetry> {
  await ensureRunTables();
  const retried = await getDbExec().execute({
    sql: `UPDATE agent_runs
          SET thread_projection_error_code = NULL
          WHERE id = ?
            AND thread_projection_pending IS TRUE
            AND ${earlierTurnProjectionPendingSql()}
          RETURNING id`,
    args: [runId],
  });
  if (retried.rows.length > 0) {
    return { state: await projectRunThread(runId) };
  }
  const { rows } = await getDbExec().execute({
    sql: `SELECT thread_projection_pending FROM agent_runs WHERE id = ?`,
    args: [runId],
  });
  // Outcome pruning retains every run whose projection marker is still set.
  if (rows.length === 0) return { state: "untracked" };
  const pending = (
    rows[0] as { thread_projection_pending?: unknown } | undefined
  )?.thread_projection_pending;
  if (pending === true || pending === "t" || pending === 1) {
    return { state: "deferred" };
  }
  if (pending === false || pending === "f" || pending === 0) {
    return { state: "already_projected" };
  }
  throw new Error(`Run ${runId} has an unreadable thread projection marker`);
}

class AbortTerminalEventWriteError extends Error {
  readonly runId: string;

  constructor(runId: string, cause: unknown) {
    const detail = cause instanceof Error ? `: ${cause.message}` : "";
    super(`Abort terminal event was not persisted for run ${runId}${detail}`);
    this.name = "AbortTerminalEventWriteError";
    this.runId = runId;
    if (cause !== undefined) {
      Object.defineProperty(this, "cause", {
        value: cause,
        configurable: true,
      });
    }
  }
}

async function retryAbortTerminalEventTransaction<T>(
  source: string,
  transaction: () => Promise<T>,
): Promise<T> {
  let firstError: AbortTerminalEventWriteError;
  try {
    return await transaction();
  } catch (error) {
    if (!(error instanceof AbortTerminalEventWriteError)) throw error;
    firstError = error;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 100));
  try {
    return await transaction();
  } catch (error) {
    if (!(error instanceof AbortTerminalEventWriteError)) throw error;
    const cause = error.cause ?? error;
    captureError(cause, {
      tags: {
        component: "agent-run-store",
        operation: "append-terminal-event",
        source,
      },
      extra: {
        runId: error.runId,
        eventType: "abort",
        firstError:
          firstError.cause instanceof Error
            ? firstError.cause.message
            : String(firstError.cause ?? firstError),
      },
    });
    throw new AgentRunEventNotPersistedError(error.runId, null, false, cause);
  }
}

async function appendAbortTerminalRunEventInTransaction(
  tx: DbExec,
  runId: string,
  event: Record<string, unknown>,
): Promise<void> {
  try {
    await appendTerminalRunEventInTransaction(tx, runId, event, true);
  } catch (error) {
    throw new AbortTerminalEventWriteError(runId, error);
  }
}

async function appendTerminalRunEventInTransaction(
  tx: DbExec,
  runId: string,
  event: Record<string, unknown>,
  replaceExistingTerminal = false,
): Promise<void> {
  const eventData = stripInlineBytesFromJson(
    JSON.stringify(event),
    "placeholder",
  );
  const { rows } = await tx.execute({
    sql: `SELECT seq, event_data
          FROM agent_run_events
          WHERE run_id = ?
          ORDER BY seq DESC
          LIMIT 1 FOR UPDATE`,
    args: [runId],
  });
  const last = rows[0] as
    | { seq?: number | string; event_data?: string }
    | undefined;
  let nextSeq = last ? Number(last.seq ?? -1) + 1 : 0;
  if (last?.event_data) {
    let parsed: { type?: unknown; reason?: unknown } | undefined;
    try {
      parsed = JSON.parse(last.event_data) as {
        type?: unknown;
        reason?: unknown;
      };
    } catch (error) {
      throw new Error(`Run ${runId} has malformed last event data`, {
        cause: error,
      });
    }
    if (parsed) {
      const lastEventIsTerminal = Boolean(
        terminalStatusForEvent(parsed as AgentChatEvent),
      );
      if (lastEventIsTerminal && last.event_data === eventData) return;
      if (lastEventIsTerminal && !replaceExistingTerminal) return;
      if (lastEventIsTerminal && replaceExistingTerminal) {
        await tx.execute({
          sql: "DELETE FROM agent_run_events WHERE run_id = ? AND seq = ?",
          args: [runId, Number(last.seq)],
        });
        if (Number(last.seq) === CHECKPOINT_TERMINAL_EVENT_SEQ) {
          const regularEvents = await tx.execute({
            sql: `SELECT COALESCE(MAX(seq), -1) AS seq FROM agent_run_events
                  WHERE run_id = ? AND seq < ?`,
            args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
          });
          nextSeq =
            Number(
              (regularEvents.rows[0] as { seq?: number | string } | undefined)
                ?.seq ?? -1,
            ) + 1;
        } else {
          nextSeq = Number(last.seq);
        }
      }
    }
  }
  if (!Number.isSafeInteger(nextSeq)) {
    throw new Error(`Run ${runId} has no safe sequence for its terminal event`);
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const inserted = await tx.execute({
      sql: `INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (run_id, seq) DO NOTHING
            RETURNING seq`,
      args: [runId, nextSeq, Date.now(), eventData],
    });
    if ((inserted.rowsAffected ?? inserted.rows.length) === 1) return;

    const conflict = await tx.execute({
      sql: "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      args: [runId, nextSeq],
    });
    const conflictingEventData = (
      conflict.rows[0] as { event_data?: string } | undefined
    )?.event_data;
    if (typeof conflictingEventData !== "string") {
      throw new Error(
        `Run ${runId} terminal event sequence ${nextSeq} was not persisted`,
      );
    }
    const conflictingEvent = parseRunEventData(
      conflictingEventData,
      `conflicting event at sequence ${nextSeq} for run ${runId}`,
    );
    if (terminalStatusForEvent(conflictingEvent as AgentChatEvent)) return;

    const regularEvents = await tx.execute({
      sql: `SELECT COALESCE(MAX(seq), -1) AS seq FROM agent_run_events
            WHERE run_id = ? AND seq < ?`,
      args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    });
    nextSeq =
      Number(
        (regularEvents.rows[0] as { seq?: number | string } | undefined)?.seq ??
          -1,
      ) + 1;
    if (!Number.isSafeInteger(nextSeq)) {
      throw new Error(
        `Run ${runId} has no safe sequence for its terminal event`,
      );
    }
  }
  throw new Error(
    `Run ${runId} terminal event conflicted repeatedly at sequence ${nextSeq}`,
  );
}

async function retryPendingStaleRunThreadProjections(
  client: ReturnType<typeof getDbExec>,
): Promise<Omit<StaleRunReapResult, "reaped">> {
  const { rows } = await client.execute({
    sql: `SELECT id, thread_projection_error_code FROM agent_runs
          WHERE thread_projection_pending IS TRUE
            AND (thread_projection_error_code IS NOT NULL
              OR ${earlierTurnProjectionPendingSql()})
          ORDER BY CASE WHEN thread_projection_error_code IS NULL THEN 0 ELSE 1 END,
                   thread_projection_retry_order ASC NULLS FIRST,
                   completed_at ASC, id ASC
          LIMIT ${REAP_ALL_STALE_BATCH_LIMIT + 1}`,
    args: [],
  });
  const truncated = rows.length > REAP_ALL_STALE_BATCH_LIMIT;
  const pending = truncated ? rows.slice(0, REAP_ALL_STALE_BATCH_LIMIT) : rows;
  const result = { failed: 0, deferred: 0, stuck: 0, truncated };
  for (const row of pending) {
    const projection = row as {
      id?: unknown;
      thread_projection_error_code?: unknown;
    };
    if (projection.thread_projection_error_code != null) {
      result.stuck += 1;
      console.warn(
        `[run-store] stale projection stuck for run ${String(projection.id)}:`,
        projection.thread_projection_error_code,
      );
      continue;
    }
    const runId = projection.id;
    if (typeof runId !== "string") continue;
    const projectionOutcome = await finalizeStaleRun(
      runId,
      "stale-projection-retry",
    );
    if (projectionOutcome !== "projected") result[projectionOutcome] += 1;
  }
  return result;
}

async function appendTerminalRunEvent(
  runId: string,
  event: Record<string, unknown>,
): Promise<void> {
  await ensureRunTables();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Terminal run event writes require transaction support");
  }
  const storedEventData = stripInlineBytesFromJson(
    JSON.stringify(event),
    "placeholder",
  );
  await client.transaction(async (tx) => {
    const { rows } = await tx.execute({
      sql: `SELECT seq, event_data FROM agent_run_events
            WHERE run_id = ? ORDER BY seq DESC LIMIT 1 FOR UPDATE`,
      args: [runId],
    });
    const last = rows[0] as
      | { seq?: number | string; event_data?: string }
      | undefined;
    let nextSeq = last ? Number(last.seq ?? -1) + 1 : 0;
    if (last?.event_data) {
      const parsed = parseRunEventData(
        last.event_data,
        `last persisted event for run ${runId}`,
      );
      const lastEventIsTerminal =
        parsed.type === "done" ||
        parsed.type === "error" ||
        parsed.type === "missing_api_key" ||
        parsed.type === "loop_limit" ||
        parsed.type === "auto_continue";
      const replacesCheckpoint =
        Number(last.seq) === CHECKPOINT_TERMINAL_EVENT_SEQ &&
        parsed.type === "auto_continue" &&
        (event.type !== "auto_continue" || parsed.reason !== event.reason);
      if (lastEventIsTerminal && !replacesCheckpoint) return;
      if (replacesCheckpoint) {
        await tx.execute({
          sql: "DELETE FROM agent_run_events WHERE run_id = ? AND seq = ?",
          args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
        });
        const regularEvents = await tx.execute({
          sql: `SELECT COALESCE(MAX(seq), -1) AS seq FROM agent_run_events
                WHERE run_id = ? AND seq < ?`,
          args: [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
        });
        nextSeq =
          Number(
            (regularEvents.rows[0] as { seq?: number | string } | undefined)
              ?.seq ?? -1,
          ) + 1;
      }
    }
    const inserted = await tx.execute({
      sql: `INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, ?, ?, ?) ON CONFLICT (run_id, seq) DO NOTHING RETURNING seq`,
      args: [runId, nextSeq, Date.now(), storedEventData],
    });
    if (inserted.rows.length === 0) {
      throw new Error(
        `Run ${runId} terminal event conflicted with sequence ${nextSeq}`,
      );
    }
  });
}

function parseRunEventData(
  eventData: string,
  context: string,
): Record<string, unknown> & { type: string } {
  const parsed: unknown = JSON.parse(eventData);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    typeof (parsed as { type?: unknown }).type !== "string"
  ) {
    throw new Error(`Run event data is malformed for ${context}`);
  }
  return parsed as Record<string, unknown> & { type: string };
}
