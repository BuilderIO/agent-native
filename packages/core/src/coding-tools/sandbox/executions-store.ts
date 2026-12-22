function stringifyValue(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return String(value);
  return value == null ? "" : (JSON.stringify(value) ?? "");
}

/**
 * Durable storage for queued `run-code` sandbox executions.
 *
 * A row in `sandbox_executions` is one background code-execution request: the
 * raw user code plus enough identity (owner email, org, thread) to rebuild the
 * action bridge context in a fresh process, and the full result once an
 * executor finishes. This is what lets a long compute job survive the hosted
 * serverless wall: the enqueueing request returns immediately, and any later
 * invocation (self-dispatch processor, status poll, warm-instance sweep) can
 * claim and run the row under its own budget.
 *
 * Concurrency model (single-writer via claim token + lease):
 *  - `claimSandboxExecution` atomically flips `queued → running` (or reclaims
 *    a `running` row whose lease expired) with `UPDATE … WHERE status = …`
 *    guards, so exactly one executor wins even when several invocations race.
 *  - The winning executor holds a random `claim_token` and heartbeats
 *    `lease_expires_at`; `finalizeSandboxExecution` only writes results when
 *    the token still matches, so a displaced executor can never clobber the
 *    reclaimer's result.
 *  - A row whose lease expired with attempts remaining is re-claimable; once
 *    attempts are exhausted `failExpiredSandboxExecution` marks it `failed`
 *    instead of leaving it "running" forever.
 *
 * Schema notes: additive-only Postgres schema. Timestamps are epoch-ms in
 * `BIGINT` columns.
 * Reads for user-facing surfaces are always owner-scoped
 * (`getSandboxExecutionForOwner`); the unscoped internal reader exists only
 * for the trusted executor/sweep paths.
 */

import crypto from "node:crypto";

import type { ActionCaller, ActionRunContext } from "../../action.js";
import type { CredentialUse } from "../../credentials/use-ledger.js";
import { getDbExec } from "../../db/client.js";
import {
  ensureColumnExists,
  ensureIndexExists,
  ensureTableExists,
} from "../../db/ddl-guard.js";
import { defineStore } from "../../db/store-registry.js";
import { isOrgMember } from "../../org/membership.js";

export type SandboxExecutionStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "timed_out";

export type SandboxExecutionNetworkProtocol = NonNullable<
  ActionRunContext["networkProtocol"]
>;

export interface SandboxOrgSharedReadPolicy {
  credentialScope: "org";
  readsOnly: true;
  orgCredentialsOnly: true;
  bridgeTools: string[];
}

export interface SandboxExecutionRow {
  id: string;
  owner: string;
  orgId: string | null;
  threadId: string | null;
  runtime: string;
  code: string;
  status: SandboxExecutionStatus;
  timeoutMs: number;
  maxOutputChars: number;
  attemptCount: number;
  maxAttempts: number;
  claimToken: string | null;
  leaseExpiresAt: number | null;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  exitCode: number | null;
  timedOut: boolean;
  error: string | null;
  bridgeToolsUsed: string[];
  allowedActionNames: string[] | undefined;
  /** Who queued the run; null for runs queued before this was kept. */
  caller: ActionCaller | null;
  networkProtocol: SandboxExecutionNetworkProtocol | null;
  credentialPolicy: SandboxOrgSharedReadPolicy | null;
  credentialUsesJson: string | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  updatedAt: number;
}

export interface CreateSandboxExecutionInput {
  owner: string;
  orgId?: string | null;
  threadId?: string | null;
  code: string;
  timeoutMs: number;
  maxOutputChars: number;
  maxAttempts?: number;
  runtime?: string;
  allowedActionNames?: readonly string[];
  caller?: ActionCaller | null;
  networkProtocol?: SandboxExecutionNetworkProtocol | null;
  credentialPolicy?: SandboxOrgSharedReadPolicy | null;
}

export interface FinalizeSandboxExecutionInput {
  status: Extract<SandboxExecutionStatus, "succeeded" | "failed" | "timed_out">;
  stdout?: string;
  stderr?: string;
  /** The evaluator already dropped stdout past the execution's cap. */
  stdoutTruncated?: boolean;
  exitCode?: number | null;
  timedOut?: boolean;
  error?: string | null;
  bridgeToolsUsed?: string[];
  credentialUses?: readonly CredentialUse[];
}

export const SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS = 2;
export const SANDBOX_EXECUTION_MAX_STORED_OUTPUT_CHARS = 5 * 1024 * 1024;

const TABLE = "sandbox_executions";

export const sandboxExecutionsStore = defineStore({
  id: "sandbox_executions",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const createSql = `
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      org_id TEXT,
      thread_id TEXT,
      runtime TEXT NOT NULL DEFAULT 'node',
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      timeout_ms BIGINT NOT NULL,
      max_output_chars BIGINT NOT NULL,
      attempt_count BIGINT NOT NULL DEFAULT 0,
      max_attempts BIGINT NOT NULL DEFAULT ${SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS},
      claim_token TEXT,
      lease_expires_at BIGINT,
      stdout TEXT NOT NULL DEFAULT '',
      stderr TEXT NOT NULL DEFAULT '',
      stdout_truncated BIGINT NOT NULL DEFAULT 0,
      stderr_truncated BIGINT NOT NULL DEFAULT 0,
      exit_code BIGINT,
      timed_out BIGINT NOT NULL DEFAULT 0,
      error TEXT,
      bridge_tools_used TEXT,
      allowed_action_names TEXT,
      created_at BIGINT NOT NULL,
      started_at BIGINT,
      finished_at BIGINT,
      updated_at BIGINT NOT NULL
    )
  `;
        const ownerIdxSql = `CREATE INDEX IF NOT EXISTS sandbox_executions_owner_created_idx ON ${TABLE} (owner, created_at)`;
        const dueIdxSql = `CREATE INDEX IF NOT EXISTS sandbox_executions_due_idx ON ${TABLE} (status, lease_expires_at)`;

        await ensureTableExists(TABLE, createSql);
        const pgColumns: Array<[string, string]> = [
          ["bridge_tools_used", "TEXT"],
          ["allowed_action_names", "TEXT"],
        ];
        for (const [col, def] of pgColumns) {
          await ensureColumnExists(
            TABLE,
            col,
            `ALTER TABLE ${TABLE} ADD COLUMN IF NOT EXISTS ${col} ${def}`,
          );
        }
        await ensureIndexExists(
          "sandbox_executions_owner_created_idx",
          ownerIdxSql,
        );
        await ensureIndexExists("sandbox_executions_due_idx", dueIdxSql);
      },
    },
    {
      name: "sandbox-executions-origin-caller",
      run: async (exec) => {
        for (const column of ["caller", "network_protocol"] as const) {
          await ensureColumnExists(
            TABLE,
            column,
            `ALTER TABLE ${TABLE} ADD COLUMN IF NOT EXISTS ${column} TEXT`,
            { injectedClient: exec },
          );
        }
      },
    },
    {
      name: "sandbox-executions-credential-policy",
      run: async (exec) => {
        for (const column of [
          "credential_policy",
          "credential_uses",
        ] as const) {
          await ensureColumnExists(
            TABLE,
            column,
            `ALTER TABLE ${TABLE} ADD COLUMN IF NOT EXISTS ${column} TEXT`,
            { injectedClient: exec },
          );
        }
      },
    },
  ],
});

export function ensureTable(): Promise<void> {
  return sandboxExecutionsStore.ready();
}

export function resetSandboxExecutionsStoreForTests(): void {
  sandboxExecutionsStore.reset();
}

function capOutput(
  value: string | undefined,
  maxChars: number,
): { text: string; truncated: boolean } {
  const raw = typeof value === "string" ? value : "";
  const cap = Math.max(
    1,
    Math.min(maxChars, SANDBOX_EXECUTION_MAX_STORED_OUTPUT_CHARS),
  );
  if (raw.length <= cap) return { text: raw, truncated: false };
  return { text: raw.slice(0, cap), truncated: true };
}

const ACTION_CALLERS: Record<ActionCaller, true> = {
  tool: true,
  http: true,
  frontend: true,
  "mcp-widget": true,
  "mcp-widget-write": true,
  cli: true,
  mcp: true,
  webmcp: true,
  a2a: true,
  automation: true,
};
const NETWORK_PROTOCOLS: Record<SandboxExecutionNetworkProtocol, true> = {
  a2a: true,
  mcp: true,
  "provider-api": true,
};

function toBool(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

function credentialPolicyFromDb(
  value: unknown,
): SandboxOrgSharedReadPolicy | null {
  if (value === null || value === undefined) return null;
  const restricted: SandboxOrgSharedReadPolicy = {
    credentialScope: "org",
    readsOnly: true,
    orgCredentialsOnly: true,
    bridgeTools: [],
  };
  if (typeof value !== "string") return restricted;
  try {
    const parsed: unknown = JSON.parse(value);
    const tools =
      parsed && typeof parsed === "object" && "bridgeTools" in parsed
        ? parsed.bridgeTools
        : null;
    if (
      Array.isArray(tools) &&
      tools.every((tool): tool is string => typeof tool === "string")
    ) {
      return { ...restricted, bridgeTools: [...new Set(tools)] };
    }
  } catch {
    return restricted;
  }
  return restricted;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function rowFromDb(raw: Record<string, unknown>): SandboxExecutionRow {
  let bridgeToolsUsed: string[] = [];
  if (typeof raw.bridge_tools_used === "string" && raw.bridge_tools_used) {
    try {
      const parsed = JSON.parse(raw.bridge_tools_used);
      if (Array.isArray(parsed)) {
        bridgeToolsUsed = parsed.filter(
          (item): item is string => typeof item === "string",
        );
      }
    } catch {
      bridgeToolsUsed = [];
    }
  }
  let allowedActionNames: string[] | undefined;
  if (
    raw.allowed_action_names !== null &&
    raw.allowed_action_names !== undefined
  ) {
    if (typeof raw.allowed_action_names !== "string") {
      allowedActionNames = [];
    } else {
      try {
        const parsed = JSON.parse(raw.allowed_action_names);
        allowedActionNames =
          Array.isArray(parsed) &&
          parsed.every((item) => typeof item === "string")
            ? [...new Set(parsed)]
            : [];
      } catch {
        allowedActionNames = [];
      }
    }
  }
  return {
    id: stringifyValue(raw.id),
    owner: stringifyValue(raw.owner),
    orgId:
      raw.org_id === null || raw.org_id === undefined
        ? null
        : stringifyValue(raw.org_id),
    threadId:
      raw.thread_id === null || raw.thread_id === undefined
        ? null
        : stringifyValue(raw.thread_id),
    runtime: stringifyValue(raw.runtime ?? "node"),
    code: stringifyValue(raw.code ?? ""),
    status: stringifyValue(raw.status ?? "queued") as SandboxExecutionStatus,
    timeoutMs: toNumberOrNull(raw.timeout_ms) ?? 0,
    maxOutputChars: toNumberOrNull(raw.max_output_chars) ?? 0,
    attemptCount: toNumberOrNull(raw.attempt_count) ?? 0,
    maxAttempts:
      toNumberOrNull(raw.max_attempts) ??
      SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS,
    claimToken:
      raw.claim_token === null || raw.claim_token === undefined
        ? null
        : stringifyValue(raw.claim_token),
    leaseExpiresAt: toNumberOrNull(raw.lease_expires_at),
    stdout: stringifyValue(raw.stdout ?? ""),
    stderr: stringifyValue(raw.stderr ?? ""),
    stdoutTruncated: toBool(raw.stdout_truncated),
    stderrTruncated: toBool(raw.stderr_truncated),
    exitCode: toNumberOrNull(raw.exit_code),
    timedOut: toBool(raw.timed_out),
    error:
      raw.error === null || raw.error === undefined
        ? null
        : stringifyValue(raw.error),
    bridgeToolsUsed,
    allowedActionNames,
    caller:
      typeof raw.caller === "string" &&
      Object.hasOwn(ACTION_CALLERS, raw.caller)
        ? (raw.caller as ActionCaller)
        : null,
    networkProtocol:
      typeof raw.network_protocol === "string" &&
      Object.hasOwn(NETWORK_PROTOCOLS, raw.network_protocol)
        ? (raw.network_protocol as SandboxExecutionNetworkProtocol)
        : null,
    credentialPolicy: credentialPolicyFromDb(raw.credential_policy),
    credentialUsesJson:
      typeof raw.credential_uses === "string" ? raw.credential_uses : null,
    createdAt: toNumberOrNull(raw.created_at) ?? 0,
    startedAt: toNumberOrNull(raw.started_at),
    finishedAt: toNumberOrNull(raw.finished_at),
    updatedAt: toNumberOrNull(raw.updated_at) ?? 0,
  };
}

export async function createSandboxExecution(
  input: CreateSandboxExecutionInput,
): Promise<SandboxExecutionRow> {
  await ensureTable();
  const client = getDbExec();
  const now = Date.now();
  const id = `sbx_${crypto.randomUUID()}`;
  const maxAttempts = Math.max(
    1,
    Math.min(input.maxAttempts ?? SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS, 5),
  );
  // raw-sql-ok: TABLE is a module constant; every value is a bound ? arg.
  await client.execute({
    sql: `INSERT INTO ${TABLE}
      (id, owner, org_id, thread_id, runtime, code, status, timeout_ms, max_output_chars, attempt_count, max_attempts, allowed_action_names, caller, network_protocol, credential_policy, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.owner,
      input.orgId ?? null,
      input.threadId ?? null,
      input.runtime ?? "node",
      input.code,
      input.timeoutMs,
      input.maxOutputChars,
      maxAttempts,
      input.allowedActionNames === undefined
        ? null
        : JSON.stringify([...new Set(input.allowedActionNames)]),
      input.caller ?? null,
      input.networkProtocol ?? null,
      input.credentialPolicy
        ? JSON.stringify({
            credentialScope: "org",
            readsOnly: true,
            orgCredentialsOnly: true,
            bridgeTools: [...new Set(input.credentialPolicy.bridgeTools)],
          })
        : null,
      now,
      now,
    ],
  });
  const row = await getSandboxExecutionInternal(id);
  if (!row) throw new Error(`sandbox execution ${id} vanished after insert`);
  return row;
}

export async function getSandboxExecutionForOwner(
  id: string,
  owner: string,
  orgId: string | null,
): Promise<SandboxExecutionRow | null> {
  if (!id || !owner) return null;
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: "SELECT * FROM sandbox_executions WHERE id = ? AND owner = ? AND org_id IS NOT DISTINCT FROM ? LIMIT 1",
    args: [id, owner, orgId],
  });
  const raw = result.rows?.[0] as Record<string, unknown> | undefined;
  if (
    raw &&
    orgId &&
    !(await isOrgMember(orgId, owner, { requireOrganizationMetadata: true }))
  ) {
    return null;
  }
  return raw ? rowFromDb(raw) : null;
}

export async function getSandboxExecutionInternal(
  id: string,
): Promise<SandboxExecutionRow | null> {
  if (!id) return null;
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: `SELECT * FROM ${TABLE} WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const raw = result.rows?.[0] as Record<string, unknown> | undefined;
  return raw ? rowFromDb(raw) : null;
}

export async function claimSandboxExecution(
  id: string,
  claimToken: string,
  leaseMs: number,
  now = Date.now(),
): Promise<SandboxExecutionRow | null> {
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: `UPDATE ${TABLE}
      SET status = 'running',
          claim_token = ?,
          lease_expires_at = ?,
          attempt_count = attempt_count + 1,
          started_at = COALESCE(started_at, ?),
          updated_at = ?
      WHERE id = ?
        AND attempt_count < max_attempts
        AND (
          status = 'queued'
          OR (status = 'running' AND lease_expires_at IS NOT NULL AND lease_expires_at < ?)
        )`,
    args: [claimToken, now + leaseMs, now, now, id, now],
  });
  if ((result.rowsAffected ?? 0) !== 1) return null;
  const row = await getSandboxExecutionInternal(id);
  if (!row || row.claimToken !== claimToken) return null;
  return row;
}

export async function renewSandboxExecutionLease(
  id: string,
  claimToken: string,
  leaseMs: number,
  now = Date.now(),
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: `UPDATE ${TABLE}
      SET lease_expires_at = ?, updated_at = ?
      WHERE id = ? AND claim_token = ? AND status = 'running'`,
    args: [now + leaseMs, now, id, claimToken],
  });
  return (result.rowsAffected ?? 0) === 1;
}

/**
 * Write the terminal result. Single-writer safe: only the executor whose
 * claim token still matches the row (i.e. it was not reclaimed after a lease
 * expiry) can finalize. Returns false when the row was already finalized or
 * reclaimed — the caller must discard its result.
 */
export async function finalizeSandboxExecution(
  id: string,
  claimToken: string,
  input: FinalizeSandboxExecutionInput,
  now = Date.now(),
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const row = await getSandboxExecutionInternal(id);
  if (!row) return false;
  const stdout = capOutput(input.stdout, row.maxOutputChars);
  const stderr = capOutput(input.stderr, row.maxOutputChars);
  // raw-sql-ok: TABLE is this module's fixed table name; every value is a bound ? arg
  const result = await client.execute({
    sql: `UPDATE ${TABLE}
      SET status = ?,
          stdout = ?,
          stderr = ?,
          stdout_truncated = ?,
          stderr_truncated = ?,
          exit_code = ?,
          timed_out = ?,
          error = ?,
          bridge_tools_used = ?,
          credential_uses = ?,
          finished_at = ?,
          updated_at = ?,
          lease_expires_at = NULL
      WHERE id = ? AND claim_token = ? AND status = 'running'`,
    args: [
      input.status,
      stdout.text,
      stderr.text,
      stdout.truncated || input.stdoutTruncated ? 1 : 0,
      stderr.truncated ? 1 : 0,
      input.exitCode ?? null,
      input.timedOut ? 1 : 0,
      input.error ?? null,
      JSON.stringify(input.bridgeToolsUsed ?? []),
      input.credentialUses ? JSON.stringify(input.credentialUses) : null,
      now,
      now,
      id,
      claimToken,
    ],
  });
  return (result.rowsAffected ?? 0) === 1;
}

/**
 * Empty a finished execution's stored output once its caller has kept what it
 * needed, so a large result isn't stored twice. A running execution is left
 * alone.
 */
export async function discardSandboxExecutionOutput(
  id: string,
  now = Date.now(),
): Promise<void> {
  await ensureTable();
  // raw-sql-ok: TABLE is this module's fixed table name; every value is a bound ? arg
  await getDbExec().execute({
    sql: `UPDATE ${TABLE}
      SET stdout = '', stderr = '', updated_at = ?
      WHERE id = ? AND status IN ('succeeded', 'failed', 'timed_out')`,
    args: [now, id],
  });
}

export async function failExpiredSandboxExecution(
  id: string,
  error: string,
  now = Date.now(),
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: `UPDATE ${TABLE}
      SET status = 'failed',
          error = ?,
          finished_at = ?,
          updated_at = ?,
          lease_expires_at = NULL
      WHERE id = ?
        AND status = 'running'
        AND lease_expires_at IS NOT NULL AND lease_expires_at < ?
        AND attempt_count >= max_attempts`,
    args: [error, now, now, id, now],
  });
  return (result.rowsAffected ?? 0) === 1;
}

export interface DueSandboxExecution {
  id: string;
  status: SandboxExecutionStatus;
  attemptCount: number;
  maxAttempts: number;
  leaseExpiresAt: number | null;
}

export async function listDueSandboxExecutions(options: {
  limit?: number;
  queuedOlderThanMs?: number;
  now?: number;
}): Promise<DueSandboxExecution[]> {
  const client = getDbExec();
  const now = options.now ?? Date.now();
  const limit = Math.max(1, Math.min(options.limit ?? 5, 25));
  const queuedCutoff = now - Math.max(0, options.queuedOlderThanMs ?? 30_000);
  const result = await client.execute({
    sql: `SELECT id, status, attempt_count, max_attempts, lease_expires_at
      FROM ${TABLE}
      WHERE (status = 'queued' AND updated_at < ?)
         OR (status = 'running' AND lease_expires_at IS NOT NULL AND lease_expires_at < ?)
      ORDER BY created_at ASC
      LIMIT ?`,
    args: [queuedCutoff, now, limit],
  });
  return (result.rows ?? []).map((raw: Record<string, unknown>) => ({
    id: stringifyValue(raw.id),
    status: stringifyValue(raw.status) as SandboxExecutionStatus,
    attemptCount: toNumberOrNull(raw.attempt_count) ?? 0,
    maxAttempts:
      toNumberOrNull(raw.max_attempts) ??
      SANDBOX_EXECUTION_DEFAULT_MAX_ATTEMPTS,
    leaseExpiresAt: toNumberOrNull(raw.lease_expires_at),
  }));
}
