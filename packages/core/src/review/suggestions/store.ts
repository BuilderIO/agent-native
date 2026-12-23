import { getDbExec, type DbExec } from "../../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../../db/ddl-guard.js";
import { defineStore } from "../../db/store-registry.js";
import type { Visibility } from "../../sharing/schema.js";
import type {
  ResourceSuggestion,
  SuggestionDecision,
  SuggestionStatus,
  SuggestionOperation,
  ResourceSuggestionProposal,
} from "./types.js";

export function __resetSuggestionTablesForTests(): void {
  reviewSuggestionsStore.reset();
}
const newId = () => globalThis.crypto.randomUUID();
const encode = (value: unknown) =>
  value == null ? null : JSON.stringify(value);
const decode = <T>(value: unknown) =>
  typeof value === "string" ? (JSON.parse(value) as T) : ((value as T) ?? null);
function decodeSuggestionIds(value: unknown): string[] {
  const ids = decode<unknown>(value);
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
    throw new Error("Proposal receipt has invalid suggestion IDs");
  }
  return ids;
}

export const reviewSuggestionsStore = defineStore({
  id: "review_suggestions",
  migrations: [
    {
      name: "baseline",
      run: async (exec) => {
        const ddl = [
          `CREATE TABLE IF NOT EXISTS agent_review_suggestions (id TEXT PRIMARY KEY, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL, adapter_kind TEXT NOT NULL, adapter_version INTEGER NOT NULL, thread_id TEXT NOT NULL, author_email TEXT, actor_kind TEXT NOT NULL, base_revision TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', summary TEXT NOT NULL, owner_email TEXT, org_id TEXT, visibility TEXT NOT NULL DEFAULT 'private', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, metadata_json TEXT)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_operations (id TEXT PRIMARY KEY, suggestion_id TEXT NOT NULL, ordinal INTEGER NOT NULL, operation_kind TEXT NOT NULL, target_id TEXT, before_json TEXT, after_json TEXT, anchor_json TEXT, dependencies_json TEXT, schema_version INTEGER NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_decisions (id TEXT PRIMARY KEY, suggestion_id TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE, reviewer TEXT, decision TEXT NOT NULL, observed_base TEXT, outcome TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_creations (idempotency_key TEXT PRIMARY KEY, suggestion_id TEXT NOT NULL UNIQUE, author_email TEXT, actor_kind TEXT, request_hash TEXT, created_at TEXT NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_amendments (idempotency_key TEXT PRIMARY KEY, suggestion_id TEXT NOT NULL, revision INTEGER NOT NULL, author_email TEXT NOT NULL, owner_email TEXT, org_id TEXT, visibility TEXT NOT NULL DEFAULT 'private', request_json TEXT NOT NULL, before_json TEXT NOT NULL, after_json TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (suggestion_id, revision))`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_proposals (id TEXT PRIMARY KEY, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL, adapter_kind TEXT NOT NULL, summary TEXT NOT NULL, author_email TEXT, actor_kind TEXT NOT NULL, created_at TEXT NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_proposal_creations (idempotency_key TEXT PRIMARY KEY, proposal_id TEXT NOT NULL, author_email TEXT, actor_kind TEXT NOT NULL, request_hash TEXT NOT NULL, suggestion_ids_json TEXT NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS agent_review_suggestion_proposal_decisions (idempotency_key TEXT PRIMARY KEY, proposal_id TEXT NOT NULL, reviewer TEXT, decision TEXT NOT NULL, request_json TEXT NOT NULL, suggestion_ids_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
        ];
        for (const sql of ddl) {
          const name = sql.match(/agent_review_[a-z_]+/)![0];
          await ensureTableExists(name, sql);
        }
        for (const [table, definitions] of [
          [
            "agent_review_suggestions",
            [
              ["revision", "INTEGER NOT NULL DEFAULT 1"],
              ["proposal_id", "TEXT"],
            ],
          ],
          [
            "agent_review_suggestion_amendments",
            [
              ["owner_email", "TEXT"],
              ["org_id", "TEXT"],
              ["visibility", "TEXT NOT NULL DEFAULT 'private'"],
            ],
          ],
          [
            "agent_review_suggestion_creations",
            [
              ["author_email", "TEXT"],
              ["actor_kind", "TEXT"],
              ["request_hash", "TEXT"],
              ["receipt_version", "INTEGER NOT NULL DEFAULT 1"],
            ],
          ],
        ] as const) {
          for (const [column, type] of definitions) {
            await ensureColumnExists(
              table,
              column,
              `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} ${type}`,
            );
          }
        }
        await exec.execute(
          "CREATE INDEX IF NOT EXISTS idx_review_suggestions_resource ON agent_review_suggestions (resource_type, resource_id, created_at)",
        );
        await exec.execute(
          "CREATE INDEX IF NOT EXISTS idx_review_suggestion_operations ON agent_review_suggestion_operations (suggestion_id, ordinal)",
        );
        await exec.execute(
          "CREATE INDEX IF NOT EXISTS idx_review_suggestion_proposal_members ON agent_review_suggestions (proposal_id, created_at)",
        );
      },
    },
    {
      name: "author-source-and-client",
      run: async () => {
        for (const column of ["author_source", "author_client"]) {
          await ensureColumnExists(
            "agent_review_suggestions",
            column,
            `ALTER TABLE agent_review_suggestions ADD COLUMN IF NOT EXISTS ${column} TEXT`,
          );
        }
      },
    },
  ],
});

export function ensureSuggestionTables(client = getDbExec()): Promise<void> {
  if (client !== getDbExec()) return Promise.resolve();
  return reviewSuggestionsStore.ready();
}

export interface SuggestionCreationReceipt {
  suggestion: ResourceSuggestion;
  authorEmail: string | null;
  actorKind: ResourceSuggestion["actorKind"] | null;
  requestHash: string | null;
  receiptVersion: number;
}

export const SUGGESTION_RECEIPT_VERSION = 2;

export async function getSuggestionByCreationKey(
  client: DbExec,
  idempotencyKey: string,
): Promise<SuggestionCreationReceipt | null> {
  const row = (
    await client.execute({
      sql: "SELECT suggestion_id,author_email,actor_kind,request_hash,receipt_version FROM agent_review_suggestion_creations WHERE idempotency_key = ?",
      args: [idempotencyKey],
    })
  ).rows[0];
  if (!row) return null;
  const current = await getSuggestion(String(row.suggestion_id), client);
  const amendment = (
    await client.execute({
      sql: "SELECT before_json FROM agent_review_suggestion_amendments WHERE suggestion_id = ? ORDER BY revision LIMIT 1",
      args: [String(row.suggestion_id)],
    })
  ).rows[0];
  const suggestion = amendment
    ? decode<ResourceSuggestion>(amendment.before_json)
    : current
      ? {
          ...current,
          revision: 1,
          status: "pending" as const,
          updatedAt: current.createdAt,
        }
      : null;
  if (!suggestion) {
    throw new Error(
      "Suggestion creation receipt references a missing suggestion",
    );
  }
  return {
    suggestion,
    authorEmail: row.author_email as string | null,
    actorKind: row.actor_kind as ResourceSuggestion["actorKind"] | null,
    requestHash: row.request_hash as string | null,
    receiptVersion:
      typeof row.receipt_version === "number" ? row.receipt_version : 1,
  };
}

export async function recordSuggestionCreation(
  client: DbExec,
  idempotencyKey: string,
  suggestion: ResourceSuggestion,
  authorEmail: string | null,
  actorKind: ResourceSuggestion["actorKind"],
  requestHash: string,
): Promise<SuggestionCreationReceipt> {
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_creations (idempotency_key,suggestion_id,author_email,actor_kind,request_hash,created_at,receipt_version) VALUES (?,?,?,?,?,?,?) ON CONFLICT (idempotency_key) DO NOTHING",
    args: [
      idempotencyKey,
      suggestion.id,
      authorEmail,
      actorKind,
      requestHash,
      new Date().toISOString(),
      SUGGESTION_RECEIPT_VERSION,
    ],
  });
  const receipt = await getSuggestionByCreationKey(client, idempotencyKey);
  if (!receipt) throw new Error("Suggestion creation receipt was not recorded");
  return receipt;
}

export async function deleteUnclaimedSuggestion(
  client: DbExec,
  suggestionId: string,
): Promise<void> {
  await client.execute({
    sql: "DELETE FROM agent_review_suggestion_operations WHERE suggestion_id = ? AND NOT EXISTS (SELECT 1 FROM agent_review_suggestion_creations WHERE suggestion_id = ?)",
    args: [suggestionId, suggestionId],
  });
  await client.execute({
    sql: "DELETE FROM agent_review_suggestions WHERE id = ? AND NOT EXISTS (SELECT 1 FROM agent_review_suggestion_creations WHERE suggestion_id = ?)",
    args: [suggestionId, suggestionId],
  });
}

export async function insertSuggestion(
  input: Omit<
    ResourceSuggestion,
    "id" | "revision" | "createdAt" | "updatedAt"
  >,
  client = getDbExec(),
): Promise<ResourceSuggestion> {
  await ensureSuggestionTables(client);
  const suggestionId = `suggestion-${newId()}`;
  const now = new Date().toISOString();
  await client.execute({
    sql: "INSERT INTO agent_review_suggestions (id,resource_type,resource_id,adapter_kind,adapter_version,thread_id,author_email,actor_kind,author_source,author_client,base_revision,status,summary,owner_email,org_id,visibility,created_at,updated_at,metadata_json,proposal_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    args: [
      suggestionId,
      input.resourceType,
      input.resourceId,
      input.adapterKind,
      input.adapterVersion,
      input.threadId,
      input.authorEmail,
      input.actorKind,
      input.authorSource ?? null,
      input.authorClient ?? null,
      input.baseRevision,
      input.status,
      input.summary,
      input.ownerEmail,
      input.orgId,
      input.visibility,
      now,
      now,
      encode(input.metadata),
      input.proposalId ?? null,
    ],
  });
  await insertSuggestionOperations(client, suggestionId, input.operations);
  return {
    ...input,
    id: suggestionId,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  };
}

async function insertSuggestionOperations(
  client: DbExec,
  suggestionId: string,
  operations: SuggestionOperation[],
) {
  for (const operation of operations)
    await client.execute({
      sql: "INSERT INTO agent_review_suggestion_operations (id,suggestion_id,ordinal,operation_kind,target_id,before_json,after_json,anchor_json,dependencies_json,schema_version) VALUES (?,?,?,?,?,?,?,?,?,?)",
      args: [
        `${suggestionId}-${operation.ordinal}`,
        suggestionId,
        operation.ordinal,
        operation.kind,
        operation.targetId ?? null,
        encode(operation.before),
        encode(operation.after),
        encode(operation.anchor),
        encode(operation.dependencies),
        operation.schemaVersion,
      ],
    });
}

export async function getSuggestionAmendment(client: DbExec, key: string) {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_amendments WHERE idempotency_key = ?",
      args: [key],
    })
  ).rows[0];
  return row
    ? {
        suggestionId: String(row.suggestion_id),
        request: String(row.request_json),
        suggestion: decode<ResourceSuggestion>(row.after_json),
      }
    : null;
}

export async function amendSuggestion(
  client: DbExec,
  before: ResourceSuggestion,
  operations: SuggestionOperation[],
  summary: string,
  idempotencyKey: string,
  request: string,
  baseRevision: string = before.baseRevision,
): Promise<ResourceSuggestion | null> {
  const now = new Date().toISOString();
  const claimed = await client.execute({
    sql: "UPDATE agent_review_suggestions SET revision = revision + 1, summary = ?, base_revision = ?, updated_at = ? WHERE id = ? AND status = 'pending' AND revision = ?",
    args: [summary, baseRevision, now, before.id, before.revision],
  });
  if (claimed.rowsAffected !== 1) return null;
  await client.execute({
    sql: "DELETE FROM agent_review_suggestion_operations WHERE suggestion_id = ?",
    args: [before.id],
  });
  await insertSuggestionOperations(client, before.id, operations);
  const after = await getSuggestion(before.id, client);
  if (!after) throw new Error("Amended suggestion disappeared");
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_amendments (idempotency_key,suggestion_id,revision,author_email,owner_email,org_id,visibility,request_json,before_json,after_json,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    args: [
      idempotencyKey,
      before.id,
      after.revision,
      before.authorEmail,
      before.ownerEmail,
      before.orgId,
      before.visibility,
      request,
      encode(before),
      encode(after),
      now,
    ],
  });
  return after;
}

/**
 * Moves a pending suggestion onto `baseRevision` with `operations` that make
 * the same change there, as when its resource was rewritten into an
 * equivalent form. It is recorded as an amendment, so the suggestion's
 * revision moves and anyone holding the old one refreshes before deciding.
 * Null when the suggestion was decided or changed since `before` was read.
 */
export function rebaseSuggestion(
  client: DbExec,
  before: ResourceSuggestion,
  input: {
    operations: SuggestionOperation[];
    baseRevision: string;
    idempotencyKey: string;
    reason: string;
  },
): Promise<ResourceSuggestion | null> {
  return amendSuggestion(
    client,
    before,
    input.operations,
    before.summary,
    input.idempotencyKey,
    JSON.stringify({
      rebase: input.reason,
      baseRevision: input.baseRevision,
    }),
    input.baseRevision,
  );
}

export async function getSuggestion(
  suggestionId: string,
  client = getDbExec(),
): Promise<ResourceSuggestion | null> {
  await ensureSuggestionTables(client);
  const row = (
    await client.execute({
      sql: "SELECT s.*,p.summary AS proposal_summary FROM agent_review_suggestions s LEFT JOIN agent_review_suggestion_proposals p ON p.id = s.proposal_id WHERE s.id = ?",
      args: [suggestionId],
    })
  ).rows[0];
  if (!row) return null;
  const rows = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_operations WHERE suggestion_id = ? ORDER BY ordinal",
      args: [suggestionId],
    })
  ).rows;
  return suggestionFromRows(row, rows);
}

/** Loads several suggestions in two queries; missing ids come back as null. */
export async function getSuggestions(
  suggestionIds: readonly string[],
  client = getDbExec(),
): Promise<(ResourceSuggestion | null)[]> {
  await ensureSuggestionTables(client);
  if (suggestionIds.length === 0) return [];
  const placeholders = suggestionIds.map(() => "?").join(",");
  const rows = (
    await client.execute({
      sql: `SELECT s.*,p.summary AS proposal_summary FROM agent_review_suggestions s LEFT JOIN agent_review_suggestion_proposals p ON p.id = s.proposal_id WHERE s.id IN (${placeholders})`,
      args: [...suggestionIds],
    })
  ).rows;
  const operations = new Map<string, Record<string, unknown>[]>();
  for (const operation of (
    await client.execute({
      sql: `SELECT * FROM agent_review_suggestion_operations WHERE suggestion_id IN (${placeholders}) ORDER BY suggestion_id,ordinal`,
      args: [...suggestionIds],
    })
  ).rows) {
    const id = String(operation.suggestion_id);
    const list = operations.get(id);
    if (list) list.push(operation);
    else operations.set(id, [operation]);
  }
  const byId = new Map(
    rows.map((row) => [
      String(row.id),
      suggestionFromRows(row, operations.get(String(row.id)) ?? []),
    ]),
  );
  return suggestionIds.map((id) => byId.get(id) ?? null);
}

function suggestionFromRows(
  row: Record<string, unknown>,
  operationRows: Record<string, unknown>[],
): ResourceSuggestion {
  return {
    id: String(row.id),
    proposalId: row.proposal_id == null ? null : String(row.proposal_id),
    proposalSummary:
      row.proposal_summary == null ? null : String(row.proposal_summary),
    revision: Number(row.revision),
    resourceType: String(row.resource_type),
    resourceId: String(row.resource_id),
    adapterKind: String(row.adapter_kind),
    adapterVersion: Number(row.adapter_version),
    threadId: String(row.thread_id),
    authorEmail: row.author_email as string | null,
    actorKind: row.actor_kind as ResourceSuggestion["actorKind"],
    authorSource: (row.author_source ??
      null) as ResourceSuggestion["authorSource"],
    authorClient: (row.author_client ?? null) as string | null,
    baseRevision: String(row.base_revision),
    status: row.status as SuggestionStatus,
    summary: String(row.summary),
    ownerEmail: row.owner_email as string | null,
    orgId: row.org_id as string | null,
    visibility: row.visibility as Visibility,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    metadata: decode<Record<string, unknown>>(row.metadata_json),
    operations: operationRows.map((value) => ({
      id: String(value.id),
      ordinal: Number(value.ordinal),
      kind: String(value.operation_kind),
      targetId: value.target_id as string | null,
      before: decode(value.before_json),
      after: decode(value.after_json),
      anchor: decode(value.anchor_json),
      dependencies: decode(value.dependencies_json),
      schemaVersion: Number(value.schema_version),
    })),
  };
}

export async function listSuggestions(
  resourceType: string,
  resourceId: string,
  statuses?: readonly SuggestionStatus[],
  client = getDbExec(),
): Promise<ResourceSuggestion[]> {
  await ensureSuggestionTables(client);
  const args: unknown[] = [resourceType, resourceId];
  const filter = statuses?.length
    ? ` AND s.status IN (${statuses.map(() => "?").join(",")})`
    : "";
  args.push(...(statuses ?? []));
  // raw-sql-ok: the filter adds only ? placeholders, one per bound status.
  const rows = (
    await client.execute({
      sql: `SELECT s.id AS suggestion_id,s.proposal_id,p.summary AS proposal_summary,s.revision,s.resource_type,s.resource_id,s.adapter_kind,s.adapter_version,s.thread_id,s.author_email,s.actor_kind,s.author_source,s.author_client,s.base_revision,s.status,s.summary,s.owner_email,s.org_id,s.visibility,s.created_at,s.updated_at,s.metadata_json,o.id AS operation_id,o.ordinal AS operation_ordinal,o.operation_kind,o.target_id,o.before_json,o.after_json,o.anchor_json,o.dependencies_json,o.schema_version FROM agent_review_suggestions s LEFT JOIN agent_review_suggestion_proposals p ON p.id = s.proposal_id LEFT JOIN agent_review_suggestion_operations o ON o.suggestion_id = s.id WHERE s.resource_type = ? AND s.resource_id = ?${filter} ORDER BY s.created_at,o.ordinal`,
      args,
    })
  ).rows;
  const grouped = new Map<
    string,
    { row: Record<string, unknown>; operations: Record<string, unknown>[] }
  >();
  for (const row of rows) {
    const suggestionId = String(row.suggestion_id);
    let suggestion = grouped.get(suggestionId);
    if (!suggestion) {
      suggestion = { row: { ...row, id: suggestionId }, operations: [] };
      grouped.set(suggestionId, suggestion);
    }
    if (row.operation_id != null) {
      suggestion.operations.push({
        ...row,
        id: row.operation_id,
        suggestion_id: suggestionId,
        ordinal: row.operation_ordinal,
      });
    }
  }
  return Array.from(grouped.values(), ({ row, operations }) =>
    suggestionFromRows(row, operations),
  );
}

export interface SuggestionDecisionRecord {
  id: string;
  suggestionId: string;
  idempotencyKey: string;
  reviewer: string | null;
  decision: SuggestionDecision | "withdrawn" | "superseded" | "reopened";
  observedBase: string;
  outcome: string;
  detail: string | null;
  createdAt: string;
}
export async function recordDecision(
  client: DbExec,
  input: Omit<SuggestionDecisionRecord, "id" | "createdAt">,
): Promise<{ record: SuggestionDecisionRecord; duplicate: boolean }> {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_decisions WHERE idempotency_key = ?",
      args: [input.idempotencyKey],
    })
  ).rows[0];
  if (row) {
    if (
      String(row.suggestion_id) !== input.suggestionId ||
      String(row.decision) !== input.decision
    )
      throw new Error(
        "Idempotency key was already used for a different decision",
      );
    return {
      duplicate: true,
      record: {
        id: String(row.id),
        suggestionId: String(row.suggestion_id),
        idempotencyKey: String(row.idempotency_key),
        reviewer: row.reviewer as string | null,
        decision: row.decision as SuggestionDecisionRecord["decision"],
        observedBase: String(row.observed_base),
        outcome: String(row.outcome),
        detail: row.detail as string | null,
        createdAt: String(row.created_at),
      },
    };
  }
  const record = {
    ...input,
    id: `decision-${newId()}`,
    createdAt: new Date().toISOString(),
  };
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_decisions (id,suggestion_id,idempotency_key,reviewer,decision,observed_base,outcome,detail,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    args: [
      record.id,
      record.suggestionId,
      record.idempotencyKey,
      record.reviewer,
      record.decision,
      record.observedBase,
      record.outcome,
      record.detail,
      record.createdAt,
    ],
  });
  return { duplicate: false, record };
}

export async function getDecision(
  client: DbExec,
  idempotencyKey: string,
): Promise<SuggestionDecisionRecord | null> {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_decisions WHERE idempotency_key = ?",
      args: [idempotencyKey],
    })
  ).rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    suggestionId: String(row.suggestion_id),
    idempotencyKey: String(row.idempotency_key),
    reviewer: row.reviewer as string | null,
    decision: row.decision as SuggestionDecisionRecord["decision"],
    observedBase: String(row.observed_base),
    outcome: String(row.outcome),
    detail: row.detail as string | null,
    createdAt: String(row.created_at),
  };
}
/** Makes an accepted suggestion pending again, as its next revision, if unchanged. */
export async function reopenAcceptedSuggestion(
  client: DbExec,
  suggestionId: string,
  observedRevision: number,
): Promise<boolean> {
  const result = await client.execute({
    sql: "UPDATE agent_review_suggestions SET status = 'pending', revision = revision + 1, updated_at = ? WHERE id = ? AND status = 'accepted' AND revision = ?",
    args: [new Date().toISOString(), suggestionId, observedRevision],
  });
  return result.rowsAffected === 1;
}
export async function updateSuggestionStatus(
  client: DbExec,
  suggestionId: string,
  status: SuggestionStatus,
  observedRevision?: number,
): Promise<boolean> {
  const result = await client.execute({
    sql: "UPDATE agent_review_suggestions SET status = ?, updated_at = ? WHERE id = ? AND status = 'pending' AND revision = ?",
    args: [
      status,
      new Date().toISOString(),
      suggestionId,
      observedRevision ?? 1,
    ],
  });
  return result.rowsAffected === 1;
}

export async function getSuggestionProposal(
  client: DbExec,
  id: string,
): Promise<ResourceSuggestionProposal | null> {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_proposals WHERE id = ?",
      args: [id],
    })
  ).rows[0];
  return row
    ? {
        id: String(row.id),
        resourceType: String(row.resource_type),
        resourceId: String(row.resource_id),
        adapterKind: String(row.adapter_kind),
        summary: String(row.summary),
        authorEmail: row.author_email as string | null,
        actorKind: row.actor_kind as ResourceSuggestionProposal["actorKind"],
        createdAt: String(row.created_at),
      }
    : null;
}

export async function insertSuggestionProposal(
  client: DbExec,
  input: Omit<ResourceSuggestionProposal, "id" | "createdAt">,
): Promise<ResourceSuggestionProposal> {
  const proposal = {
    ...input,
    id: `proposal-${newId()}`,
    createdAt: new Date().toISOString(),
  };
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_proposals (id,resource_type,resource_id,adapter_kind,summary,author_email,actor_kind,created_at) VALUES (?,?,?,?,?,?,?,?)",
    args: [
      proposal.id,
      proposal.resourceType,
      proposal.resourceId,
      proposal.adapterKind,
      proposal.summary,
      proposal.authorEmail,
      proposal.actorKind,
      proposal.createdAt,
    ],
  });
  return proposal;
}

export async function listProposalSuggestions(
  client: DbExec,
  proposalId: string,
): Promise<ResourceSuggestion[]> {
  const ids = (
    await client.execute({
      sql: "SELECT id FROM agent_review_suggestions WHERE proposal_id = ? ORDER BY created_at,id",
      args: [proposalId],
    })
  ).rows;
  return Promise.all(
    ids.map((row) =>
      getSuggestion(String(row.id), client).then((suggestion) => {
        if (!suggestion) throw new Error("Proposal member disappeared");
        return suggestion;
      }),
    ),
  );
}

export async function getProposalCreation(
  client: DbExec,
  key: string,
): Promise<{
  proposalId: string;
  authorEmail: string | null;
  actorKind: string;
  requestHash: string;
  suggestionIds: string[];
} | null> {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_proposal_creations WHERE idempotency_key = ?",
      args: [key],
    })
  ).rows[0];
  return row
    ? {
        proposalId: String(row.proposal_id),
        authorEmail: row.author_email as string | null,
        actorKind: String(row.actor_kind),
        requestHash: String(row.request_hash),
        suggestionIds: decodeSuggestionIds(row.suggestion_ids_json),
      }
    : null;
}

export async function recordProposalCreation(
  client: DbExec,
  key: string,
  proposalId: string,
  authorEmail: string | null,
  actorKind: string,
  requestHash: string,
  suggestionIds: string[],
): Promise<boolean> {
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_proposal_creations (idempotency_key,proposal_id,author_email,actor_kind,request_hash,suggestion_ids_json) VALUES (?,?,?,?,?,?) ON CONFLICT (idempotency_key) DO NOTHING",
    args: [
      key,
      proposalId,
      authorEmail,
      actorKind,
      requestHash,
      encode(suggestionIds),
    ],
  });
  const receipt = await getProposalCreation(client, key);
  if (!receipt)
    throw new Error("Proposal creation receipt disappeared after insertion");
  return (
    receipt.proposalId === proposalId &&
    receipt.requestHash === requestHash &&
    receipt.authorEmail === authorEmail &&
    receipt.actorKind === actorKind &&
    receipt.suggestionIds.length === suggestionIds.length &&
    receipt.suggestionIds.every((id, index) => id === suggestionIds[index])
  );
}

export async function getProposalDecision(
  client: DbExec,
  key: string,
): Promise<{
  proposalId: string;
  reviewer: string | null;
  decision: SuggestionDecision;
  request: string;
  suggestionIds: string[];
} | null> {
  const row = (
    await client.execute({
      sql: "SELECT * FROM agent_review_suggestion_proposal_decisions WHERE idempotency_key = ?",
      args: [key],
    })
  ).rows[0];
  return row
    ? {
        proposalId: String(row.proposal_id),
        reviewer: row.reviewer as string | null,
        decision: row.decision as SuggestionDecision,
        request: String(row.request_json),
        suggestionIds: decodeSuggestionIds(row.suggestion_ids_json),
      }
    : null;
}

export async function recordProposalDecision(
  client: DbExec,
  key: string,
  proposalId: string,
  reviewer: string | null,
  decision: SuggestionDecision,
  request: string,
  suggestionIds: string[],
): Promise<void> {
  await client.execute({
    sql: "INSERT INTO agent_review_suggestion_proposal_decisions (idempotency_key,proposal_id,reviewer,decision,request_json,suggestion_ids_json,created_at) VALUES (?,?,?,?,?,?,?)",
    args: [
      key,
      proposalId,
      reviewer,
      decision,
      request,
      encode(suggestionIds),
      new Date().toISOString(),
    ],
  });
}
