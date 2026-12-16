import { createHash, createHmac, randomUUID } from "node:crypto";

import { getDbExec } from "../db/client.js";
import type { DbExec } from "../db/client.js";
import {
  ensureColumnExists,
  ensureIndexExists,
  ensureTableExists,
} from "../db/ddl-guard.js";
import { sql } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";
import { fromMigrationEntries } from "../db/versioned-store-migrations.js";
import { getSecretEncryptionKey } from "../secrets/crypto.js";
import { withFencedExecutionWrite } from "./execution-fence.js";
import { agentToolApprovalMachine } from "./tool-approval-lifecycle.js";
import {
  AGENT_TOOL_APPROVAL_MIGRATIONS,
  AGENT_TOOL_APPROVAL_MIGRATIONS_TABLE,
} from "./tool-approval-migrations.js";
import {
  AGENT_TOOL_APPROVAL_ARGUMENTS_HASH_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_INDEX_SQL,
  AGENT_TOOL_APPROVAL_LOGICAL_INDEX_SQL,
  AGENT_TOOL_APPROVAL_POLICY_INDEX_SQL,
  AGENT_TOOL_APPROVAL_POLICY_REVISION_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_POLICY_TABLE_SQL,
  AGENT_TOOL_APPROVAL_RECOVERY_INDEX_SQL,
  AGENT_TOOL_APPROVAL_REVISION_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_SKILL_READ_COLUMN_SQL,
  AGENT_TOOL_APPROVAL_TABLE_SQL,
} from "./tool-approval-migrations.js";

export { hashAgentToolApprovalKey } from "./approval-key.js";

const APPROVAL_TTL_MS = 60 * 60_000;
const APPROVAL_CLEANUP_AGE_MS = 24 * 60 * 60_000;

function approvalGrantDigest(
  purpose: "approval-key" | "arguments",
  value: string,
): string {
  const key = createHmac("sha256", getSecretEncryptionKey())
    .update("agent-tool-approval-grant-v1")
    .digest();
  return `hmac-v1:${createHmac("sha256", key).update(purpose).update("\0").update(value).digest("hex")}`;
}

export const agentToolApprovalsStore = defineStore({
  id: "agent_tool_approvals",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "agent_tool_approvals",
          AGENT_TOOL_APPROVAL_TABLE_SQL.postgres,
        );
        await ensureIndexExists(
          "idx_agent_tool_approvals_binding",
          AGENT_TOOL_APPROVAL_INDEX_SQL,
        );
        await ensureIndexExists(
          "idx_agent_tool_approvals_logical",
          AGENT_TOOL_APPROVAL_LOGICAL_INDEX_SQL,
        );
        await ensureIndexExists(
          "idx_agent_tool_approvals_recovery",
          AGENT_TOOL_APPROVAL_RECOVERY_INDEX_SQL,
        );
      },
    },
    {
      name: "tool-revision",
      run: async () => {
        await ensureColumnExists(
          "agent_tool_approvals",
          "tool_revision",
          AGENT_TOOL_APPROVAL_REVISION_COLUMN_SQL,
        );
      },
    },
    ...fromMigrationEntries(
      AGENT_TOOL_APPROVAL_MIGRATIONS_TABLE,
      AGENT_TOOL_APPROVAL_MIGRATIONS.filter((entry) => entry.version <= 3),
    ),
    {
      name: "arguments-hash",
      run: async () => {
        await ensureColumnExists(
          "agent_tool_approvals",
          "arguments_hash",
          AGENT_TOOL_APPROVAL_ARGUMENTS_HASH_COLUMN_SQL,
        );
      },
    },
    {
      name: "skill-read-scope",
      run: async () => {
        await ensureColumnExists(
          "agent_tool_approvals",
          "skill_read_scope",
          AGENT_TOOL_APPROVAL_SKILL_READ_COLUMN_SQL,
        );
      },
    },
  ],
});

export function ensureAgentToolApprovalTable(): Promise<void> {
  return agentToolApprovalsStore.ready();
}

export const agentToolApprovalPoliciesStore = defineStore({
  id: "agent_tool_approval_policies",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "agent_tool_approval_policies",
          AGENT_TOOL_APPROVAL_POLICY_TABLE_SQL.postgres,
        );
        await ensureIndexExists(
          "idx_agent_tool_approval_policies_scope",
          AGENT_TOOL_APPROVAL_POLICY_INDEX_SQL,
        );
      },
    },
    {
      name: "tool-revision",
      run: async () => {
        await ensureColumnExists(
          "agent_tool_approval_policies",
          "tool_revision",
          AGENT_TOOL_APPROVAL_POLICY_REVISION_COLUMN_SQL,
        );
      },
    },
    ...fromMigrationEntries(
      AGENT_TOOL_APPROVAL_MIGRATIONS_TABLE,
      AGENT_TOOL_APPROVAL_MIGRATIONS.filter((entry) => entry.version === 4),
    ),
  ],
});

export function ensureAgentToolApprovalPolicyTable(): Promise<void> {
  return agentToolApprovalPoliciesStore.ready();
}

export interface AgentToolApprovalBinding {
  ownerEmail: string;
  orgId?: string | null;
  threadId?: string | null;
  turnId?: string | null;
  toolName: string;
  /** Null for entries without a revision, and for rows written before one existed. */
  toolRevision?: string | null;
  callId: string;
  approvalKey: string;
  /** Fingerprint of the arguments the call runs with; consuming requires the same. */
  argumentsHash?: string | null;
  approvalId?: string;
  expiresAt?: number;
  importedSkillRun?: boolean;
  skillReadScope?: string;
  approveSkillRead?: boolean;
}

export interface AgentToolApprovalPolicyBinding {
  ownerEmail: string;
  orgId?: string | null;
  toolName: string;
  toolRevision?: string | null;
}

function normalizeApprovalPolicyBinding(
  binding: AgentToolApprovalPolicyBinding,
): AgentToolApprovalPolicyBinding {
  const ownerEmail = binding.ownerEmail.trim().toLowerCase();
  const toolName = binding.toolName.trim();
  if (!ownerEmail) throw new Error("Approval policy owner is required.");
  if (!toolName) throw new Error("Approval policy tool name is required.");
  return {
    ownerEmail,
    orgId: binding.orgId?.trim() || null,
    toolName,
    toolRevision: binding.toolRevision ?? null,
  };
}

function approvalPolicyId(binding: AgentToolApprovalPolicyBinding): string {
  return `agent-tool-approval-policy-${createHash("sha256")
    .update(
      `${binding.ownerEmail}\u0000${binding.orgId ?? ""}\u0000${binding.toolName}`,
    )
    .digest("hex")}`;
}

export class AgentToolApprovalNotFoundError extends Error {
  constructor() {
    super("The approval this grant was requested from was not found.");
    this.name = "AgentToolApprovalNotFoundError";
  }
}

/** Denial is a durable resolution so queued turns can resume after a pause. */
export async function denyAgentToolApproval(input: {
  approvalId: string;
  ownerEmail: string;
  orgId?: string | null;
  threadId: string;
}): Promise<"denied" | "already_resolved" | "not_applied"> {
  await ensureAgentToolApprovalTable();
  const now = Date.now();
  const updated = await withFencedExecutionWrite(
    (tx) =>
      tx.execute(sql`UPDATE agent_tool_approvals
          SET status = ${sql.value(agentToolApprovalMachine.transition(agentToolApprovalMachine.initial, "deny"))}, updated_at = ${sql.value(now)}
          WHERE id = ${sql.value(input.approvalId)}
            AND owner_email = ${sql.value(input.ownerEmail)}
            AND ((org_id IS NULL AND CAST(${sql.value(input.orgId ?? null)} AS TEXT) IS NULL) OR org_id = CAST(${sql.value(input.orgId ?? null)} AS TEXT))
            AND thread_id = ${sql.value(input.threadId)}
            AND status IN ${agentToolApprovalMachine.sqlIn("deny")}`),
    { threadId: input.threadId },
  );
  if (updated.rowsAffected === 1) return "denied";

  const existing = await getDbExec().execute({
    sql: `SELECT status FROM agent_tool_approvals
      WHERE id = ?
        AND owner_email = ?
        AND ((org_id IS NULL AND CAST(? AS TEXT) IS NULL) OR org_id = CAST(? AS TEXT))
        AND thread_id = ?
      LIMIT 1`,
    args: [
      input.approvalId,
      input.ownerEmail,
      input.orgId ?? null,
      input.orgId ?? null,
      input.threadId,
    ],
  });
  const status = (existing.rows[0] as { status?: unknown } | undefined)?.status;
  if (status === "denied") return "denied";
  if (status && status !== "pending") return "already_resolved";
  return "not_applied";
}

/**
 * Saves "always allow" for one tool name. With `approvalId`, the grant takes
 * the revision of that approval row, the card the user clicked, so it never
 * covers a revision they were not shown. Without one, it covers only an entry
 * that declares no revision.
 */
export async function setAgentToolApprovalPolicy(input: {
  binding: Omit<AgentToolApprovalPolicyBinding, "toolRevision">;
  enabled: boolean;
  approvalId?: string;
}): Promise<void> {
  const binding = normalizeApprovalPolicyBinding(input.binding);
  const toolRevision = input.approvalId
    ? await readApprovalRevision(binding, input.approvalId)
    : null;
  await ensureAgentToolApprovalPolicyTable();
  const now = Date.now();
  const id = approvalPolicyId(binding);
  await getDbExec().execute({
    sql: `INSERT INTO agent_tool_approval_policies
      (id, owner_email, org_id, tool_name, tool_revision, enabled, created_at,
       updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        tool_revision = excluded.tool_revision,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`,
    args: [
      id,
      binding.ownerEmail,
      binding.orgId,
      binding.toolName,
      toolRevision,
      input.enabled,
      now,
      now,
    ],
  });
}

async function readApprovalRevision(
  binding: Omit<AgentToolApprovalPolicyBinding, "toolRevision">,
  approvalId: string,
): Promise<string | null> {
  await ensureAgentToolApprovalTable();
  const result = await getDbExec().execute({
    // Approval rows keep the request's email casing; policies lowercase it.
    sql: `SELECT tool_revision FROM agent_tool_approvals
      WHERE id = ?
        AND LOWER(owner_email) = ?
        AND ((org_id IS NULL AND CAST(? AS TEXT) IS NULL) OR org_id = CAST(? AS TEXT))
        AND tool_name = ?`,
    args: [
      approvalId,
      binding.ownerEmail,
      binding.orgId ?? null,
      binding.orgId ?? null,
      binding.toolName,
    ],
  });
  const row = result.rows[0] as { tool_revision?: unknown } | undefined;
  if (!row) throw new AgentToolApprovalNotFoundError();
  return typeof row.tool_revision === "string" ? row.tool_revision : null;
}

/** One saved "always allow" choice, as the Approvals list reads it. */
export interface AgentToolApprovalPolicy {
  toolName: string;
  toolRevision: string | null;
  enabled: boolean;
}

/**
 * Every "always allow" choice one person saved in one organization, switched
 * on or off, so the Approvals list can show and undo them.
 */
export async function listAgentToolApprovalPolicies(input: {
  ownerEmail: string;
  orgId?: string | null;
}): Promise<AgentToolApprovalPolicy[]> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  if (!ownerEmail) throw new Error("Approval policy owner is required.");
  const orgId = input.orgId?.trim() || null;
  await ensureAgentToolApprovalPolicyTable();
  const result = await getDbExec().execute({
    sql: `SELECT tool_name, tool_revision, enabled FROM agent_tool_approval_policies
      WHERE owner_email = ?
        AND ((org_id IS NULL AND CAST(? AS TEXT) IS NULL) OR org_id = CAST(? AS TEXT))`,
    args: [ownerEmail, orgId, orgId],
  });
  return result.rows.flatMap((row) => {
    const {
      tool_name: toolName,
      tool_revision: toolRevision,
      enabled,
    } = row as {
      tool_name?: unknown;
      tool_revision?: unknown;
      enabled?: unknown;
    };
    if (typeof toolName !== "string") return [];
    return [
      {
        toolName,
        toolRevision: typeof toolRevision === "string" ? toolRevision : null,
        enabled: enabled === true || enabled === 1,
      },
    ];
  });
}

export async function isAgentToolAlwaysAllowed(
  input: AgentToolApprovalPolicyBinding,
): Promise<boolean> {
  const binding = normalizeApprovalPolicyBinding(input);
  await ensureAgentToolApprovalPolicyTable();
  const result = await getDbExec().execute({
    sql: `SELECT 1 FROM agent_tool_approval_policies
      WHERE owner_email = ?
        AND ((org_id IS NULL AND CAST(? AS TEXT) IS NULL) OR org_id = CAST(? AS TEXT))
        AND tool_name = ?
        AND ((tool_revision IS NULL AND CAST(? AS TEXT) IS NULL) OR tool_revision = ?)
        AND enabled = TRUE
      LIMIT 1`,
    args: [
      binding.ownerEmail,
      binding.orgId,
      binding.orgId,
      binding.toolName,
      binding.toolRevision,
      binding.toolRevision,
    ],
  });
  return (result.rows ?? []).length > 0;
}

export async function getPendingCurrentTurnApprovals(
  threadId: string,
  tx: DbExec,
  turnId?: string,
): Promise<Array<{ turnId: string; status: "running" | "completed" }>> {
  const { rows } = await tx.execute({
    // Legacy turns can tie without admission metadata; keep every unresolved pause in that group.
    sql: `WITH turn_runs AS (
            SELECT DISTINCT ON (COALESCE(turn_id, id))
                   COALESCE(turn_id, id) AS turn_id, status, admission_order, started_at
            FROM agent_runs
            WHERE thread_id = ? AND dispatch_mode IS DISTINCT FROM 'turn-abort'
            ORDER BY COALESCE(turn_id, id), admission_order DESC NULLS LAST,
                     COALESCE(continuation_order, 0) DESC, started_at DESC, id DESC
          ), latest_admission AS (
            SELECT turn_id, status, started_at FROM turn_runs
            WHERE admission_order IS NOT DISTINCT FROM (
              SELECT MAX(admission_order) FROM turn_runs
            )
          )
          SELECT current_turn.turn_id, current_turn.status FROM latest_admission current_turn
          WHERE current_turn.started_at = (SELECT MAX(started_at) FROM latest_admission)
            AND current_turn.status IN ('running', 'completed')
            AND (CAST(? AS TEXT) IS NULL OR current_turn.turn_id = ?)
            AND EXISTS (
              SELECT 1 FROM agent_tool_approvals approval
              WHERE approval.thread_id = ? AND approval.turn_id = current_turn.turn_id
                AND approval.status = 'pending' AND approval.expires_at > ?
            )
            AND NOT EXISTS (
              SELECT 1 FROM agent_runs stopped
              WHERE stopped.thread_id = ?
                AND stopped.turn_id = current_turn.turn_id
                AND stopped.dispatch_mode = 'turn-abort'
                AND stopped.status = 'aborted'
            )`,
    args: [
      threadId,
      turnId ?? null,
      turnId ?? null,
      threadId,
      Date.now(),
      threadId,
    ],
  });
  return rows.map((result) => {
    const row = result as { turn_id?: unknown; status?: unknown };
    if (
      typeof row.turn_id !== "string" ||
      !row.turn_id ||
      (row.status !== "running" && row.status !== "completed")
    ) {
      throw new Error(
        "Pending approval has an invalid turn identity or status",
      );
    }
    return { turnId: row.turn_id, status: row.status };
  });
}

export async function hasPendingCurrentTurnApproval(
  threadId: string,
  tx: DbExec,
  turnId?: string,
): Promise<boolean> {
  return (
    (await getPendingCurrentTurnApprovals(threadId, tx, turnId)).length > 0
  );
}

export async function resolveAgentToolApprovalTurnId(binding: {
  ownerEmail: string;
  orgId?: string | null;
  threadId?: string | null;
  requestedTurnId?: string | null;
  approvalKeys: readonly string[];
  approvalId?: string;
  onImportedSkillRun?: () => void;
}): Promise<string | null> {
  const approvalKeys = [...new Set(binding.approvalKeys)].slice(0, 200);
  if (!binding.threadId || approvalKeys.length === 0) return null;

  await ensureAgentToolApprovalTable();
  const now = Date.now();
  const hashes = approvalKeys.map((key) =>
    approvalGrantDigest("approval-key", key),
  );
  const placeholders = hashes.map(() => "?").join(", ");
  const exactApprovalFilter = binding.approvalId ? "AND id = ?" : "";
  const approvalIdArgs = binding.approvalId ? [binding.approvalId] : [];
  const result = await getDbExec().execute({
    sql: `SELECT turn_id, skill_read_scope FROM agent_tool_approvals
      WHERE owner_email = ?
        AND ((org_id IS NULL AND CAST(? AS TEXT) IS NULL) OR org_id = CAST(? AS TEXT))
        AND ((thread_id IS NULL AND CAST(? AS TEXT) IS NULL) OR thread_id = CAST(? AS TEXT))
        AND approval_key_hash IN (${placeholders})
        ${exactApprovalFilter}
        AND status = 'pending'
        AND expires_at > ?
        AND turn_id IS NOT NULL`,
    args: [
      binding.ownerEmail,
      binding.orgId ?? null,
      binding.orgId ?? null,
      binding.threadId,
      binding.threadId,
      ...hashes,
      ...approvalIdArgs,
      now,
    ],
  });

  const turnIds = new Set(
    (result.rows ?? [])
      .map((row: unknown) => {
        const value = (row as { turn_id?: unknown }).turn_id;
        return typeof value === "string" && value.trim() ? value.trim() : null;
      })
      .filter((turnId: string | null): turnId is string => turnId !== null),
  );
  const requestedTurnId = binding.requestedTurnId?.trim();
  if (binding.approvalId) {
    if (turnIds.size !== 1) return null;
    const exactTurnId = [...turnIds][0]!;
    if (requestedTurnId && requestedTurnId !== exactTurnId) return null;
    if (result.rows.some((row) => typeof row.skill_read_scope === "string"))
      binding.onImportedSkillRun?.();
    return exactTurnId;
  }
  if (requestedTurnId && turnIds.has(requestedTurnId)) return requestedTurnId;
  return turnIds.size === 1 ? [...turnIds][0]! : null;
}

export async function createAgentToolApproval(
  binding: AgentToolApprovalBinding,
): Promise<string> {
  await ensureAgentToolApprovalTable();
  const now = Date.now();
  const expiresAt = binding.expiresAt ?? now + APPROVAL_TTL_MS;
  const id = `agent-tool-approval-${randomUUID()}`;
  await withFencedExecutionWrite(
    (tx) =>
      tx.execute({
        sql: `INSERT INTO agent_tool_approvals
          (id, owner_email, org_id, thread_id, turn_id, tool_name, tool_revision,
           call_id, approval_key_hash, status, expires_at, consumed_at, created_at,
           updated_at, arguments_hash, skill_read_scope)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
        args: [
          id,
          binding.ownerEmail,
          binding.orgId ?? null,
          binding.threadId ?? null,
          binding.turnId ?? null,
          binding.toolName,
          binding.toolRevision ?? null,
          binding.callId,
          approvalGrantDigest("approval-key", binding.approvalKey),
          agentToolApprovalMachine.initial,
          expiresAt,
          now,
          now,
          binding.argumentsHash
            ? approvalGrantDigest("arguments", binding.argumentsHash)
            : null,
          binding.skillReadScope
            ? "offered:" + binding.skillReadScope
            : binding.importedSkillRun
              ? "single-call"
              : null,
        ],
      }),
    {
      threadId: binding.threadId ?? undefined,
      turnId: binding.turnId ?? undefined,
    },
  );

  try {
    await getDbExec().execute({
      sql: `DELETE FROM agent_tool_approvals
        WHERE expires_at < ? AND status <> 'pending'`,
      args: [now - APPROVAL_CLEANUP_AGE_MS],
    });
  } catch (error) {
    console.warn(
      "[agent] Could not clean expired tool approval records",
      error,
    );
  }

  return id;
}

/**
 * Atomically consume the server-created approval for one logical tool call.
 * The model's call id is transport metadata and can change when Dispatch
 * reconstructs a paused turn, so it is deliberately not part of authorization.
 * The pending row remains the boundary: client history and approval keys alone
 * cannot manufacture a grant.
 */
export async function consumeAgentToolApproval(
  binding: AgentToolApprovalBinding,
): Promise<boolean> {
  await ensureAgentToolApprovalTable();
  const now = Date.now();
  const exactApprovalFilter = binding.approvalId
    ? sql`AND id = ${sql.value(binding.approvalId)}`
    : sql``;
  const scope =
    binding.approvalId &&
    binding.approveSkillRead === true &&
    binding.argumentsHash
      ? binding.skillReadScope
      : undefined;
  const argumentsDigest = binding.argumentsHash
    ? approvalGrantDigest("arguments", binding.argumentsHash)
    : null;
  const result = await withFencedExecutionWrite(
    (tx) =>
      tx.execute(sql`UPDATE agent_tool_approvals
          SET status = ${sql.value(agentToolApprovalMachine.transition(agentToolApprovalMachine.initial, "consume"))}, consumed_at = ${sql.value(now)}, updated_at = ${sql.value(now)},
          skill_read_scope = CASE WHEN skill_read_scope = ${sql.value(scope ? "offered:" + scope : null)} THEN CAST(${sql.value(scope ? "approved:" + scope : null)} AS TEXT) ELSE NULL END
          WHERE id = (
        SELECT MIN(id) FROM agent_tool_approvals
        WHERE owner_email = ${sql.value(binding.ownerEmail)}
          AND ((org_id IS NULL AND CAST(${sql.value(binding.orgId ?? null)} AS TEXT) IS NULL) OR org_id = CAST(${sql.value(binding.orgId ?? null)} AS TEXT))
          AND ((thread_id IS NULL AND CAST(${sql.value(binding.threadId ?? null)} AS TEXT) IS NULL) OR thread_id = CAST(${sql.value(binding.threadId ?? null)} AS TEXT))
          AND ((turn_id IS NULL AND CAST(${sql.value(binding.turnId ?? null)} AS TEXT) IS NULL) OR turn_id = CAST(${sql.value(binding.turnId ?? null)} AS TEXT))
          AND tool_name = ${sql.value(binding.toolName)}
          AND ((tool_revision IS NULL AND CAST(${sql.value(binding.toolRevision ?? null)} AS TEXT) IS NULL) OR tool_revision = ${sql.value(binding.toolRevision ?? null)})
          AND approval_key_hash = ${sql.value(approvalGrantDigest("approval-key", binding.approvalKey))}
          AND ((arguments_hash IS NULL AND CAST(${sql.value(argumentsDigest)} AS TEXT) IS NULL) OR arguments_hash = ${sql.value(argumentsDigest)})
          ${exactApprovalFilter}
          AND status IN ${agentToolApprovalMachine.sqlIn("consume")}
          AND expires_at > ${sql.value(now)}
        HAVING COUNT(*) = 1
          )
          AND status IN ${agentToolApprovalMachine.sqlIn("consume")}`),
    {
      threadId: binding.threadId ?? undefined,
      turnId: binding.turnId ?? undefined,
    },
  );
  return result.rowsAffected === 1;
}

export async function isSkillReadApproved(
  binding: AgentToolApprovalBinding,
): Promise<boolean> {
  if (!binding.skillReadScope || !binding.threadId || !binding.turnId)
    return false;
  await ensureAgentToolApprovalTable();
  const { rows } = await getDbExec().execute({
    sql: `SELECT 1 FROM agent_tool_approvals
      WHERE owner_email = ? AND org_id IS NOT DISTINCT FROM CAST(? AS TEXT)
        AND thread_id = ? AND turn_id = ? AND tool_name = ?
        AND tool_revision IS NOT DISTINCT FROM CAST(? AS TEXT)
        AND skill_read_scope = ? AND status = 'consumed' AND expires_at > ?
      LIMIT 1`,
    args: [
      binding.ownerEmail,
      binding.orgId ?? null,
      binding.threadId,
      binding.turnId,
      binding.toolName,
      binding.toolRevision ?? null,
      "approved:" + binding.skillReadScope,
      Date.now(),
    ],
  });
  return (rows ?? []).length > 0;
}
