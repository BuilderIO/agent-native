import type {
  ContinuationOperationContext,
  ContinuationStorage,
  RunContinuationState,
  StoredContinuation,
} from "run";

import type { McpScriptApprovalChange } from "../action.js";
import { type DbExec, getDbExec } from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import {
  SCRIPT_APPROVAL_MAX_CALLS,
  type ScriptApprovalReadSummary,
} from "./script-approvals.js";
import { SCRIPT_LEDGER_RETENTION_MS } from "./script-ledger.js";

export const mcpScriptApprovalStore = defineStore({
  id: "mcp_script_approvals",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "mcp_script_continuations",
          `CREATE TABLE IF NOT EXISTS mcp_script_continuations (
            continuation_key TEXT PRIMARY KEY,
            app_id TEXT NOT NULL,
            run_id TEXT NOT NULL,
            owner_email TEXT,
            org_id TEXT,
            oauth_client_id TEXT,
            context_hash TEXT NOT NULL,
            source_hash TEXT NOT NULL,
            logical_run_id TEXT,
            state_json TEXT,
            run_state TEXT,
            batch_id TEXT,
            expires_at BIGINT NOT NULL,
            claim_id TEXT,
            claimed_until BIGINT,
            consumed_at BIGINT,
            created_at BIGINT NOT NULL
          )`,
        );
        await ensureTableExists(
          "mcp_script_approval_batches",
          `CREATE TABLE IF NOT EXISTS mcp_script_approval_batches (
            batch_id TEXT PRIMARY KEY,
            format_version INTEGER NOT NULL,
            app_id TEXT NOT NULL,
            run_id TEXT NOT NULL,
            logical_run_id TEXT NOT NULL,
            owner_email TEXT,
            org_id TEXT,
            oauth_client_id TEXT,
            context_hash TEXT NOT NULL,
            round INTEGER NOT NULL,
            continuation_key TEXT,
            inline_only INTEGER NOT NULL DEFAULT 0,
            reads_note TEXT,
            state TEXT NOT NULL,
            state_reason TEXT,
            answer_claim TEXT,
            expires_at BIGINT NOT NULL,
            created_at BIGINT NOT NULL,
            updated_at BIGINT NOT NULL,
            retain_until BIGINT NOT NULL
          )`,
        );
        await ensureTableExists(
          "mcp_script_approval_items",
          `CREATE TABLE IF NOT EXISTS mcp_script_approval_items (
            batch_id TEXT NOT NULL,
            interruption_id TEXT NOT NULL,
            app_id TEXT NOT NULL,
            run_id TEXT NOT NULL,
            seq INTEGER NOT NULL,
            position INTEGER NOT NULL,
            round INTEGER NOT NULL,
            function_name TEXT NOT NULL,
            action_name TEXT NOT NULL,
            call_arguments TEXT,
            arguments_hash TEXT NOT NULL,
            preview TEXT NOT NULL,
            inline_only INTEGER NOT NULL DEFAULT 0,
            state TEXT NOT NULL,
            state_reason TEXT,
            created_at BIGINT NOT NULL,
            decided_at BIGINT,
            updated_at BIGINT NOT NULL,
            retain_until BIGINT NOT NULL,
            PRIMARY KEY (batch_id, interruption_id)
          )`,
        );
      },
    },
    {
      name: "sweep-indexes",
      sql: [
        "CREATE INDEX IF NOT EXISTS idx_mcp_script_continuations_expiry ON mcp_script_continuations (app_id, expires_at)",
        "CREATE INDEX IF NOT EXISTS idx_mcp_script_approval_batches_state ON mcp_script_approval_batches (app_id, state, expires_at)",
        "CREATE INDEX IF NOT EXISTS idx_mcp_script_approval_batches_run ON mcp_script_approval_batches (run_id, round)",
        "CREATE INDEX IF NOT EXISTS idx_mcp_script_approval_items_run ON mcp_script_approval_items (app_id, run_id, seq)",
        "CREATE INDEX IF NOT EXISTS idx_mcp_script_approval_items_state ON mcp_script_approval_items (app_id, state)",
      ],
    },
  ],
});

export function ensureScriptApprovalTables(): Promise<void> {
  return mcpScriptApprovalStore.ready();
}

/** The format of a batch and its items, so a later change can tell them apart. */
export const SCRIPT_APPROVAL_FORMAT_VERSION = 1;

/** How long a paused run waits for an answer, as a direct prompt's round does. */
export const SCRIPT_APPROVAL_TTL_MS = 10 * 60_000;

/** How long a resume may hold a continuation's claim before another may take it. */
export const SCRIPT_CONTINUATION_CLAIM_LEASE_MS = 60_000;

/** How long a batch may stay mid-resume before the sweep closes it. */
export const SCRIPT_APPROVAL_RESUME_LEASE_MS = 5 * 60_000;

/**
 * Who a paused run belongs to, from the signed-in request that ran it. Every
 * resume and every read of its rows is matched against it.
 */
export interface ScriptContinuationBinding {
  appId: string;
  runId: string;
  ownerEmail: string | null;
  orgId: string | null;
  oauthClientId: string | null;
}

/**
 * `waiting` for an answer; then `approved`, `denied`, `expired` or
 * `cancelled`. An approved change becomes `running` just before it enters the
 * write ledger, and ends `committed`, `not-applied` or `unknown` as its ledger
 * row does. An approved change that never started ends `not-applied`.
 */
export type ScriptApprovalItemState =
  | "waiting"
  | "approved"
  | "denied"
  | "expired"
  | "cancelled"
  | "running"
  | "committed"
  | "not-applied"
  | "unknown";

/** `waiting`; `resuming` once one answer claimed it; then `resumed`, `expired` or `cancelled`. */
export type ScriptApprovalBatchState =
  | "waiting"
  | "resuming"
  | "resumed"
  | "expired"
  | "cancelled";

function normalizedEmail(email: string | null): string | null {
  return email ? email.trim().toLowerCase() : null;
}

function stringOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function bindingArgs(binding: ScriptContinuationBinding): unknown[] {
  return [
    binding.appId,
    binding.runId,
    normalizedEmail(binding.ownerEmail),
    binding.orgId,
    binding.oauthClientId,
  ];
}

/**
 * `run`'s continuation storage over `mcp_script_continuations`, for one
 * signed-in caller. A row is found only under the binding and context hash
 * it was stored with, so another caller's resume finds nothing. A claim is a
 * compare-and-swap on its claim id with a lease, so an abandoned claim
 * frees itself; consuming clears the replay state for good.
 */
export function createScriptContinuationStorage(options: {
  binding: ScriptContinuationBinding;
  contextHash: string;
  sourceHash: string;
  now?: () => number;
}): ContinuationStorage {
  const now = options.now ?? Date.now;
  const { binding, contextHash, sourceHash } = options;
  return {
    async set(key: string, value: StoredContinuation) {
      await ensureScriptApprovalTables();
      await getDbExec().execute({
        sql: `INSERT INTO mcp_script_continuations (continuation_key, app_id, run_id, owner_email, org_id, oauth_client_id, context_hash, source_hash, logical_run_id, state_json, expires_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          key,
          ...bindingArgs(binding),
          contextHash,
          sourceHash,
          value.state.logicalRunId,
          JSON.stringify(value.state),
          value.expiresAtMs,
          now(),
        ],
      });
    },
    async acquire(
      key: string,
      claimId: string,
      _context?: ContinuationOperationContext,
    ) {
      await ensureScriptApprovalTables();
      const at = now();
      const { rows } = await getDbExec().execute({
        sql: `UPDATE mcp_script_continuations
          SET claim_id = ?, claimed_until = ?
          WHERE continuation_key = ? AND app_id = ? AND run_id = ?
            AND owner_email IS NOT DISTINCT FROM ?
            AND org_id IS NOT DISTINCT FROM ?
            AND oauth_client_id IS NOT DISTINCT FROM ?
            AND context_hash = ? AND source_hash = ?
            AND consumed_at IS NULL AND state_json IS NOT NULL
            AND (claim_id IS NULL OR claimed_until < ?)
          RETURNING state_json, expires_at`,
        args: [
          claimId,
          at + SCRIPT_CONTINUATION_CLAIM_LEASE_MS,
          key,
          ...bindingArgs(binding),
          contextHash,
          sourceHash,
          at,
        ],
      });
      const row = rows[0] as Record<string, unknown> | undefined;
      if (!row) return undefined;
      return {
        state: JSON.parse(String(row.state_json)) as RunContinuationState,
        expiresAtMs: Number(row.expires_at),
      };
    },
    async consume(key: string, claimId: string) {
      const result = await getDbExec().execute({
        sql: `UPDATE mcp_script_continuations
          SET consumed_at = ?, state_json = NULL, claim_id = NULL, claimed_until = NULL
          WHERE continuation_key = ? AND claim_id = ? AND consumed_at IS NULL`,
        args: [now(), key, claimId],
      });
      if (result.rowsAffected !== 1) {
        throw new Error(
          "The paused script's continuation was claimed by another resume.",
        );
      }
    },
    async release(key: string, claimId: string) {
      await getDbExec().execute({
        sql: `UPDATE mcp_script_continuations
          SET claim_id = NULL, claimed_until = NULL
          WHERE continuation_key = ? AND claim_id = ? AND consumed_at IS NULL`,
        args: [key, claimId],
      });
    },
  };
}

/** Clears a continuation's replay state so it can never resume. */
export async function discardScriptContinuation(
  key: string,
  now = Date.now(),
): Promise<void> {
  await ensureScriptApprovalTables();
  await getDbExec().execute({
    sql: `UPDATE mcp_script_continuations
      SET consumed_at = COALESCE(consumed_at, ?), state_json = NULL, claim_id = NULL, claimed_until = NULL
      WHERE continuation_key = ?`,
    args: [now, key],
  });
}

/** One paused call as its batch records it. */
export interface ScriptApprovalItemInput {
  interruptionId: string;
  seq: number;
  functionName: string;
  action: string;
  /** The prepared arguments, exactly as the call would run them. */
  args: unknown;
  argumentsHash: string;
  preview: readonly McpScriptApprovalChange[];
  inlineOnly: boolean;
}

export interface ScriptApprovalItem extends ScriptApprovalItemInput {
  batchId: string;
  position: number;
  round: number;
  state: ScriptApprovalItemState;
  stateReason: string | null;
}

export interface ScriptApprovalBatch {
  batchId: string;
  formatVersion: number;
  binding: ScriptContinuationBinding;
  logicalRunId: string;
  round: number;
  continuationKey: string | null;
  inlineOnly: boolean;
  state: ScriptApprovalBatchState;
  stateReason: string | null;
  expiresAt: number;
}

/** Runs `work` in one transaction, where every statement commits or none does. */
export function inScriptApprovalTransaction<T>(
  work: (exec: DbExec) => Promise<T>,
): Promise<T> {
  const client = getDbExec();
  if (!client.transaction) {
    return Promise.reject(
      new Error("Script approvals need a database with transactions."),
    );
  }
  return client.transaction(work);
}

/**
 * Records a paused run in one transaction: its batch and items, `waiting`,
 * and its server run state on the continuation row. Throws, having written
 * none of it, when any part cannot be written or the batch holds more than
 * one round may; the caller then closes the batch and asks nothing.
 */
export async function insertScriptApprovalBatch(
  input: {
    batchId: string;
    binding: ScriptContinuationBinding;
    logicalRunId: string;
    round: number;
    continuationKey: string;
    contextHash: string;
    reads: readonly ScriptApprovalReadSummary[];
    runState: unknown;
    items: readonly ScriptApprovalItemInput[];
    state?: ScriptApprovalBatchState;
    stateReason?: string;
    expiresAt: number;
  },
  now = Date.now(),
): Promise<void> {
  const state = input.state ?? "waiting";
  if (input.items.length > SCRIPT_APPROVAL_MAX_CALLS) {
    throw new RangeError(
      `A batch holds at most ${SCRIPT_APPROVAL_MAX_CALLS} paused calls, not ${input.items.length}.`,
    );
  }
  if (state === "waiting" && input.items.length === 0) {
    throw new RangeError("A waiting batch needs a paused call.");
  }
  await ensureScriptApprovalTables();
  const inlineOnly = input.items.some((item) => item.inlineOnly);
  const itemState: ScriptApprovalItemState =
    state === "waiting" ? "waiting" : "cancelled";
  const retainUntil = now + SCRIPT_LEDGER_RETENTION_MS;
  await inScriptApprovalTransaction(async (client) => {
    await client.execute({
      sql: `INSERT INTO mcp_script_approval_batches (batch_id, format_version, app_id, run_id, logical_run_id, owner_email, org_id, oauth_client_id, context_hash, round, continuation_key, inline_only, reads_note, state, state_reason, expires_at, created_at, updated_at, retain_until)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        input.batchId,
        SCRIPT_APPROVAL_FORMAT_VERSION,
        input.binding.appId,
        input.binding.runId,
        input.logicalRunId,
        normalizedEmail(input.binding.ownerEmail),
        input.binding.orgId,
        input.binding.oauthClientId,
        input.contextHash,
        input.round,
        input.continuationKey,
        inlineOnly ? 1 : 0,
        JSON.stringify(input.reads),
        state,
        input.stateReason ?? null,
        input.expiresAt,
        now,
        now,
        retainUntil,
      ],
    });
    for (const [position, item] of input.items.entries()) {
      await client.execute({
        sql: `INSERT INTO mcp_script_approval_items (batch_id, interruption_id, app_id, run_id, seq, position, round, function_name, action_name, call_arguments, arguments_hash, preview, inline_only, state, state_reason, created_at, updated_at, retain_until)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          input.batchId,
          item.interruptionId,
          input.binding.appId,
          input.binding.runId,
          item.seq,
          position,
          input.round,
          item.functionName,
          item.action,
          JSON.stringify(item.args ?? null),
          item.argumentsHash,
          JSON.stringify(item.preview),
          item.inlineOnly ? 1 : 0,
          itemState,
          state === "waiting" ? null : (input.stateReason ?? null),
          now,
          now,
          retainUntil,
        ],
      });
    }
    if (state !== "waiting") return;
    const updated = await client.execute({
      sql: `UPDATE mcp_script_continuations SET run_state = ?, batch_id = ?
        WHERE continuation_key = ? AND consumed_at IS NULL`,
      args: [
        JSON.stringify(input.runState),
        input.batchId,
        input.continuationKey,
      ],
    });
    if (updated.rowsAffected !== 1) {
      throw new Error("The paused script's continuation was not stored.");
    }
  });
}

function readSummaries(text: unknown): ScriptApprovalReadSummary[] {
  const parsed = parsedJson(text);
  if (parsed === undefined) return [];
  if (!Array.isArray(parsed)) {
    throw new TypeError("A batch's reads could not be read.");
  }
  return parsed as ScriptApprovalReadSummary[];
}

function batchFromRow(row: Record<string, unknown>): ScriptApprovalBatch {
  return {
    batchId: String(row.batch_id),
    formatVersion: Number(row.format_version),
    binding: {
      appId: String(row.app_id),
      runId: String(row.run_id),
      ownerEmail: stringOrNull(row.owner_email),
      orgId: stringOrNull(row.org_id),
      oauthClientId: stringOrNull(row.oauth_client_id),
    },
    logicalRunId: String(row.logical_run_id),
    round: Number(row.round),
    continuationKey: stringOrNull(row.continuation_key),
    inlineOnly: Number(row.inline_only) === 1,
    state: String(row.state) as ScriptApprovalBatchState,
    stateReason: stringOrNull(row.state_reason),
    expiresAt: Number(row.expires_at),
  };
}

function parsedJson(text: unknown): unknown {
  if (typeof text !== "string") return undefined;
  return JSON.parse(text);
}

function itemFromRow(row: Record<string, unknown>): ScriptApprovalItem {
  return {
    batchId: String(row.batch_id),
    interruptionId: String(row.interruption_id),
    seq: Number(row.seq),
    position: Number(row.position),
    round: Number(row.round),
    functionName: String(row.function_name),
    action: String(row.action_name),
    args: parsedJson(row.call_arguments),
    argumentsHash: String(row.arguments_hash),
    preview: parsedJson(row.preview) as McpScriptApprovalChange[],
    inlineOnly: Number(row.inline_only) === 1,
    state: String(row.state) as ScriptApprovalItemState,
    stateReason: stringOrNull(row.state_reason),
  };
}

export async function listScriptApprovalItems(
  batchId: string,
): Promise<ScriptApprovalItem[]> {
  await ensureScriptApprovalTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT * FROM mcp_script_approval_items WHERE batch_id = ? ORDER BY position`,
    args: [batchId],
  });
  return rows.map((row: Record<string, unknown>) => itemFromRow(row));
}

/** The highest round any batch of this run has reached, or 0. */
export async function scriptApprovalRounds(
  appId: string,
  runId: string,
): Promise<number> {
  await ensureScriptApprovalTables();
  const { rows } = await getDbExec().execute({
    sql: `SELECT MAX(round) AS round FROM mcp_script_approval_batches WHERE app_id = ? AND run_id = ?`,
    args: [appId, runId],
  });
  const round = (rows[0] as Record<string, unknown> | undefined)?.round;
  return round === null || round === undefined ? 0 : Number(round);
}

export type ScriptApprovalClaim =
  | {
      status: "claimed";
      batch: ScriptApprovalBatch;
      items: ScriptApprovalItem[];
      runState: unknown;
      sourceHash: string;
    }
  | { status: "not-found" }
  | { status: "used"; batch: ScriptApprovalBatch }
  | {
      status: "expired";
      batch: ScriptApprovalBatch;
      items: ScriptApprovalItem[];
      runState: unknown;
    };

/**
 * Takes a waiting batch for one answer: a compare-and-swap from `waiting` to
 * `resuming` under a new claim, so of two answers sent at once one wins and
 * the other finds it used. Only the binding the run was paused under finds
 * it at all. A batch past its expiry is reported, not claimed.
 */
export async function claimScriptApprovalBatch(
  batchId: string,
  binding: ScriptContinuationBinding,
  now = Date.now(),
): Promise<ScriptApprovalClaim> {
  await ensureScriptApprovalTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM mcp_script_approval_batches
      WHERE batch_id = ? AND app_id = ? AND run_id = ?
        AND owner_email IS NOT DISTINCT FROM ?
        AND org_id IS NOT DISTINCT FROM ?
        AND oauth_client_id IS NOT DISTINCT FROM ?`,
    args: [batchId, ...bindingArgs(binding)],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return { status: "not-found" };
  const batch = batchFromRow(row);
  const runStateOf = async () => {
    if (!batch.continuationKey) return { runState: undefined, sourceHash: "" };
    const found = await client.execute({
      sql: `SELECT run_state, source_hash FROM mcp_script_continuations WHERE continuation_key = ?`,
      args: [batch.continuationKey],
    });
    const continuation = found.rows[0] as Record<string, unknown> | undefined;
    return {
      runState: parsedJson(continuation?.run_state),
      sourceHash: String(continuation?.source_hash ?? ""),
    };
  };
  if (batch.state !== "waiting") return { status: "used", batch };
  if (batch.expiresAt <= now) {
    return {
      status: "expired",
      batch,
      items: await listScriptApprovalItems(batchId),
      runState: (await runStateOf()).runState,
    };
  }
  const claim = globalThis.crypto.randomUUID();
  const moved = await client.execute({
    sql: `UPDATE mcp_script_approval_batches
      SET state = 'resuming', answer_claim = ?, updated_at = ?
      WHERE batch_id = ? AND state = 'waiting' AND expires_at > ?`,
    args: [claim, now, batchId, now],
  });
  if (moved.rowsAffected !== 1) return { status: "used", batch };
  const { runState, sourceHash } = await runStateOf();
  return {
    status: "claimed",
    batch: { ...batch, state: "resuming" },
    items: await listScriptApprovalItems(batchId),
    runState,
    sourceHash,
  };
}

/**
 * Moves one item from one of `from` to `to`. Returns whether it moved, so a
 * change claimed to run is claimed once. `exec` is the transaction it joins.
 */
export async function moveScriptApprovalItem(
  batchId: string,
  interruptionId: string,
  from: readonly ScriptApprovalItemState[],
  to: ScriptApprovalItemState,
  reason: string | null = null,
  now = Date.now(),
  exec?: DbExec,
): Promise<boolean> {
  if (exec === undefined) await ensureScriptApprovalTables();
  const placeholders = from.map(() => "?").join(", ");
  // raw-sql-ok: the placeholder list is built from the count of bound states.
  const result = await (exec ?? getDbExec()).execute({
    sql: `UPDATE mcp_script_approval_items
      SET state = ?, state_reason = COALESCE(?, state_reason), updated_at = ?,
        decided_at = CASE WHEN state = 'waiting' THEN ? ELSE decided_at END
      WHERE batch_id = ? AND interruption_id = ? AND state IN (${placeholders})`,
    args: [to, reason, now, now, batchId, interruptionId, ...from],
  });
  return result.rowsAffected === 1;
}

/** Moves every item of a batch in one of `from` to `to`. */
export async function moveScriptApprovalItems(
  batchId: string,
  from: readonly ScriptApprovalItemState[],
  to: ScriptApprovalItemState,
  reason: string | null,
  now = Date.now(),
): Promise<void> {
  await ensureScriptApprovalTables();
  const placeholders = from.map(() => "?").join(", ");
  // raw-sql-ok: the placeholder list is built from the count of bound states.
  await getDbExec().execute({
    sql: `UPDATE mcp_script_approval_items
      SET state = ?, state_reason = COALESCE(?, state_reason), updated_at = ?,
        decided_at = CASE WHEN state = 'waiting' THEN ? ELSE decided_at END
      WHERE batch_id = ? AND state IN (${placeholders})`,
    args: [to, reason, now, now, batchId, ...from],
  });
}

/**
 * Closes a batch: its state, every item still waiting to `itemState`, and
 * every approved change that never started to `not-applied`. Its
 * continuation is discarded, so nothing it paused can run after.
 */
export async function closeScriptApprovalBatch(
  batch: Pick<ScriptApprovalBatch, "batchId" | "continuationKey">,
  state: Exclude<ScriptApprovalBatchState, "waiting" | "resuming">,
  reason: string | null,
  now = Date.now(),
): Promise<void> {
  await ensureScriptApprovalTables();
  const waitingTo: ScriptApprovalItemState =
    state === "expired" ? "expired" : "cancelled";
  await moveScriptApprovalItems(
    batch.batchId,
    ["waiting"],
    state === "resumed" ? "cancelled" : waitingTo,
    reason,
    now,
  );
  await moveScriptApprovalItems(
    batch.batchId,
    ["approved"],
    "not-applied",
    reason ?? "not_started",
    now,
  );
  await getDbExec().execute({
    sql: `UPDATE mcp_script_approval_batches
      SET state = ?, state_reason = COALESCE(?, state_reason), updated_at = ?
      WHERE batch_id = ? AND state IN ('waiting', 'resuming')`,
    args: [state, reason, now, batch.batchId],
  });
  if (batch.continuationKey) {
    await discardScriptContinuation(batch.continuationKey, now);
  }
}

/**
 * Copies a running change's ledger effect onto its item, once settled. An
 * approved change refused before it started ends `not-applied` with `reason`.
 */
export async function settleScriptApprovalItem(
  batchId: string,
  interruptionId: string,
  effect: "committed" | "not-applied" | "unknown",
  reason: string | null = null,
  now = Date.now(),
): Promise<void> {
  await moveScriptApprovalItem(
    batchId,
    interruptionId,
    effect === "committed"
      ? ["running", "unknown", "not-applied"]
      : effect === "not-applied"
        ? ["approved", "running"]
        : ["running"],
    effect,
    reason,
    now,
  );
}

/**
 * The sweep: expires batches nobody answered in time, closes resumes that
 * stopped mid-way, brings running changes up to their ledger rows, and
 * prunes. It needs no client, so a run nobody came back to still ends with
 * every change in a final state.
 */
export async function sweepScriptApprovals(
  appId: string,
  now = Date.now(),
): Promise<{ expired: number; closed: number }> {
  await ensureScriptApprovalTables();
  const client = getDbExec();
  const { rows: expiring } = await client.execute({
    sql: `SELECT * FROM mcp_script_approval_batches
      WHERE app_id = ? AND state = 'waiting' AND expires_at <= ?
      LIMIT 100`,
    args: [appId, now],
  });
  for (const row of expiring) {
    await closeScriptApprovalBatch(
      batchFromRow(row as Record<string, unknown>),
      "expired",
      "expired",
      now,
    );
  }
  const { rows: stalled } = await client.execute({
    sql: `SELECT * FROM mcp_script_approval_batches
      WHERE app_id = ? AND state = 'resuming' AND updated_at <= ?
      LIMIT 100`,
    args: [appId, now - SCRIPT_APPROVAL_RESUME_LEASE_MS],
  });
  for (const row of stalled) {
    await closeScriptApprovalBatch(
      batchFromRow(row as Record<string, unknown>),
      "cancelled",
      "resume_stopped",
      now,
    );
  }
  await client.execute({
    sql: `UPDATE mcp_script_approval_items
      SET state = (
          SELECT c.effect_status FROM mcp_script_calls c
          WHERE c.run_id = mcp_script_approval_items.run_id
            AND c.seq = mcp_script_approval_items.seq
            AND c.app_id = mcp_script_approval_items.app_id
            AND c.kind = 'write'
        ),
        updated_at = ?
      WHERE app_id = ? AND state IN ('running', 'unknown')
        AND EXISTS (
          SELECT 1 FROM mcp_script_calls c
          WHERE c.run_id = mcp_script_approval_items.run_id
            AND c.seq = mcp_script_approval_items.seq
            AND c.app_id = mcp_script_approval_items.app_id
            AND c.kind = 'write'
            AND c.effect_status IN ('committed', 'not-applied', 'unknown')
            AND c.effect_status <> mcp_script_approval_items.state
        )`,
    args: [now, appId],
  });
  await client.execute({
    sql: `UPDATE mcp_script_continuations
      SET state_json = NULL, consumed_at = COALESCE(consumed_at, ?)
      WHERE app_id = ? AND state_json IS NOT NULL AND expires_at <= ?`,
    args: [now, appId, now],
  });
  await client.execute({
    sql: `UPDATE mcp_script_approval_items SET call_arguments = NULL
      WHERE app_id = ? AND call_arguments IS NOT NULL
        AND state NOT IN ('waiting', 'approved', 'running') AND updated_at < ?`,
    args: [appId, now - 7 * 24 * 60 * 60_000],
  });
  await client.execute({
    sql: `DELETE FROM mcp_script_continuations
      WHERE app_id = ? AND state_json IS NULL AND expires_at < ?`,
    args: [appId, now - SCRIPT_LEDGER_RETENTION_MS],
  });
  await client.execute({
    sql: `DELETE FROM mcp_script_approval_items
      WHERE app_id = ? AND retain_until < ?
        AND state IN ('denied', 'expired', 'cancelled', 'committed', 'not-applied')`,
    args: [appId, now],
  });
  await client.execute({
    sql: `DELETE FROM mcp_script_approval_batches
      WHERE app_id = ? AND retain_until < ?
        AND state IN ('resumed', 'expired', 'cancelled')
        AND NOT EXISTS (
          SELECT 1 FROM mcp_script_approval_items i
          WHERE i.batch_id = mcp_script_approval_batches.batch_id
        )`,
    args: [appId, now],
  });
  return { expired: expiring.length, closed: stalled.length };
}

/** One paused change, as run status shows it. */
export interface ScriptRunApprovalRecord {
  seq: number;
  round: number;
  interruptionId: string;
  function: string;
  action: string;
  state: ScriptApprovalItemState;
  /** The run-record view: what became of the change. */
  change: "committed" | "not-applied" | "waiting" | "unknown";
  reason: string | null;
  /** What the prompt showed; only for the run's owner. */
  preview: unknown;
}

export function scriptApprovalChange(
  state: ScriptApprovalItemState,
): ScriptRunApprovalRecord["change"] {
  switch (state) {
    case "waiting":
    case "approved":
      return "waiting";
    case "running":
    case "unknown":
      return "unknown";
    case "committed":
      return "committed";
    case "denied":
    case "expired":
    case "cancelled":
    case "not-applied":
      return "not-applied";
  }
}

/** A run's paused changes, for its owner, or an admin of its org without previews. */
export async function listScriptRunApprovals(
  appId: string,
  runId: string,
  reader: { email: string; orgId: string | null; isOrgAdmin: boolean },
): Promise<ScriptRunApprovalRecord[]> {
  await ensureScriptApprovalTables();
  const email = normalizedEmail(reader.email);
  const asAdmin = reader.isOrgAdmin && reader.orgId !== null;
  // raw-sql-ok: the admin clause is a literal; the org id is bound.
  const { rows } = await getDbExec().execute({
    sql: `SELECT i.*, b.owner_email AS batch_owner
      FROM mcp_script_approval_items i
      JOIN mcp_script_approval_batches b ON b.batch_id = i.batch_id
      WHERE i.app_id = ? AND i.run_id = ?
        AND (b.owner_email = ?${asAdmin ? " OR b.org_id = ?" : ""})
      ORDER BY i.round, i.position`,
    args: [appId, runId, email, ...(asAdmin ? [reader.orgId] : [])],
  });
  return rows.map((raw: Record<string, unknown>) => {
    const item = itemFromRow(raw);
    return {
      seq: item.seq,
      round: item.round,
      interruptionId: item.interruptionId,
      function: item.functionName,
      action: item.action,
      state: item.state,
      change: scriptApprovalChange(item.state),
      reason: item.stateReason,
      preview:
        email !== null && raw.batch_owner === email ? item.preview : null,
    };
  });
}

/** The reads each round's changes may rest on, for the run's owner or an
 *  admin of its org. */
export async function listScriptRunApprovalReads(
  appId: string,
  runId: string,
  reader: { email: string; orgId: string | null; isOrgAdmin: boolean },
): Promise<Array<{ round: number; reads: ScriptApprovalReadSummary[] }>> {
  await ensureScriptApprovalTables();
  const email = normalizedEmail(reader.email);
  const { rows } =
    reader.isOrgAdmin && reader.orgId !== null
      ? await getDbExec().execute({
          sql: `SELECT round, reads_note FROM mcp_script_approval_batches
            WHERE app_id = ? AND run_id = ? AND (owner_email = ? OR org_id = ?)
            ORDER BY round`,
          args: [appId, runId, email, reader.orgId],
        })
      : await getDbExec().execute({
          sql: `SELECT round, reads_note FROM mcp_script_approval_batches
            WHERE app_id = ? AND run_id = ? AND owner_email = ?
            ORDER BY round`,
          args: [appId, runId, email],
        });
  return rows
    .map((row: Record<string, unknown>) => ({
      round: Number(row.round),
      reads: readSummaries(row.reads_note),
    }))
    .filter((batch) => batch.reads.length > 0);
}
