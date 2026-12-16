import { createHash, randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";

import type {
  AutoArchiveApprovalCard,
  AutoArchiveCounts,
  AutoArchiveDecider,
  AutoArchiveLogEntry,
  AutoArchiveLogStatus,
  AutoArchiveReason,
  AutoArchiveRuleDefinition,
  AutoArchiveRulePatch,
  AutoArchiveRuleView,
  AutoArchiveRunStatus,
  AutoArchiveRunSummary,
} from "../../shared/mail-auto-archive.js";
import {
  AUTO_ARCHIVE_INTERVAL_MS,
  autoArchiveDeciderSchema,
  autoArchiveReasonSchema,
} from "../../shared/mail-auto-archive.js";
import {
  addMailMatchExclusions,
  matchInstructions,
  type MailMatchExclusion,
} from "../../shared/mail-match.js";
import { getDb } from "../db/index.js";
import {
  mailAutoArchiveAiFailures,
  mailAutoArchiveDecisions,
  mailAutoArchiveLog,
  mailAutoArchiveRules,
  mailAutoArchiveRuns,
  mailThreadMessages,
} from "../db/schema.js";

export const AUTO_ARCHIVE_MAX_RULES = 50;
const LOG_PAGE_SIZE = 100;
const CLAIM_LEASE_MS = 5 * 60 * 1000;
const DECISION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const AI_FAILURE_BACKOFF_MS = 30 * 60 * 1000;
const AI_FAILURE_BACKOFF_MAX_MS = 24 * 60 * 60 * 1000;
const AI_FAILURE_EXPONENT_MAX = 10;
const AI_FAILURE_COUNT_MAX = 1000;
const LOG_METADATA_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const RUN_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const LOG_MARKER_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

export type AutoArchiveRuleRow = typeof mailAutoArchiveRules.$inferSelect;
type AutoArchiveLogRow = typeof mailAutoArchiveLog.$inferSelect;
type AutoArchiveRunRow = typeof mailAutoArchiveRuns.$inferSelect;

export function autoArchiveFingerprint(
  rule: Pick<
    AutoArchiveRuleRow,
    "accountEmail" | "prompt" | "senders" | "matchMode"
  >,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        accountEmail: rule.accountEmail.toLowerCase(),
        prompt: rule.prompt,
        senders: [...rule.senders].sort(),
        matchMode: rule.matchMode,
      }),
    )
    .digest("hex");
}

// A rule may archive only while it is on and its stored definition is the one
// the owner previewed.
export function autoArchiveInstructions(
  rule: Pick<AutoArchiveRuleRow, "prompt" | "exclusions">,
): string {
  return matchInstructions(rule.prompt, rule.exclusions);
}

export function autoArchiveDecisionKey(rule: AutoArchiveRuleRow): string {
  const fingerprint = autoArchiveFingerprint(rule);
  if (rule.exclusions.length === 0) return fingerprint;
  return createHash("sha256")
    .update(JSON.stringify([fingerprint, rule.exclusions]))
    .digest("hex");
}

export function autoArchiveRuleVersion(rule: AutoArchiveRuleRow): string {
  return autoArchiveDecisionKey(rule).slice(0, 16);
}

export function isAutoArchiveRuleApproved(rule: AutoArchiveRuleRow): boolean {
  return (
    rule.enabled && rule.previewedFingerprint === autoArchiveFingerprint(rule)
  );
}

function runSummary(row: AutoArchiveRunRow): AutoArchiveRunSummary {
  return {
    id: row.id,
    trigger: row.trigger,
    status: row.status,
    scanned: row.scanned,
    archived: row.archived,
    kept: row.kept,
    unclear: row.unclear,
    failed: row.failed,
    deferred: row.deferred,
    errorCode: row.errorCode,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
  };
}

function ruleView(
  row: AutoArchiveRuleRow,
  lastRun: AutoArchiveRunRow | undefined,
): AutoArchiveRuleView {
  const hasCounts =
    row.previewScanned !== null &&
    row.previewArchive !== null &&
    row.previewKeep !== null &&
    row.previewUnclear !== null;
  return {
    id: row.id,
    version: autoArchiveRuleVersion(row),
    accountEmail: row.accountEmail,
    name: row.name,
    prompt: row.prompt,
    senders: row.senders,
    matchMode: row.matchMode,
    exclusions: row.exclusions,
    enabled: row.enabled,
    scheduleIntervalMinutes: AUTO_ARCHIVE_INTERVAL_MS / 60_000,
    previewCurrent: row.previewedFingerprint === autoArchiveFingerprint(row),
    previewedAt: row.previewedAt,
    previewCounts: hasCounts
      ? {
          scanned: row.previewScanned!,
          archive: row.previewArchive!,
          keep: row.previewKeep!,
          unclear: row.previewUnclear!,
        }
      : null,
    lastRun: lastRun ? runSummary(lastRun) : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listAutoArchiveRules(
  ownerEmail: string,
  accountEmail: string,
): Promise<AutoArchiveRuleView[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(mailAutoArchiveRules)
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.accountEmail, accountEmail),
      ),
    )
    .orderBy(asc(mailAutoArchiveRules.createdAt))
    .limit(AUTO_ARCHIVE_MAX_RULES);
  if (rows.length === 0) return [];
  const runs = await db
    .selectDistinctOn([mailAutoArchiveRuns.ruleId])
    .from(mailAutoArchiveRuns)
    .where(
      and(
        eq(mailAutoArchiveRuns.ownerEmail, ownerEmail),
        inArray(
          mailAutoArchiveRuns.ruleId,
          rows.map(({ id }) => id),
        ),
      ),
    )
    .orderBy(mailAutoArchiveRuns.ruleId, desc(mailAutoArchiveRuns.startedAt));
  const lastRuns = new Map(runs.map((run) => [run.ruleId, run]));
  return rows.map((row) => ruleView(row, lastRuns.get(row.id)));
}

export async function getAutoArchiveRule(
  ownerEmail: string,
  id: string,
): Promise<AutoArchiveRuleRow | undefined> {
  const [row] = await getDb()
    .select()
    .from(mailAutoArchiveRules)
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.id, id),
      ),
    );
  return row;
}

export async function viewAutoArchiveRule(
  ownerEmail: string,
  row: AutoArchiveRuleRow,
): Promise<AutoArchiveRuleView> {
  const [lastRun] = await getDb()
    .select()
    .from(mailAutoArchiveRuns)
    .where(
      and(
        eq(mailAutoArchiveRuns.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRuns.ruleId, row.id),
      ),
    )
    .orderBy(desc(mailAutoArchiveRuns.startedAt))
    .limit(1);
  return ruleView(row, lastRun);
}

export async function countAutoArchiveRules(
  ownerEmail: string,
  accountEmail: string,
): Promise<number> {
  const [row] = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(mailAutoArchiveRules)
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.accountEmail, accountEmail),
      ),
    );
  return row?.count ?? 0;
}

export async function createAutoArchiveRule(input: {
  ownerEmail: string;
  orgId: string | null;
  accountEmail: string;
  definition: AutoArchiveRuleDefinition;
}): Promise<AutoArchiveRuleRow> {
  const now = Date.now();
  const [row] = await getDb()
    .insert(mailAutoArchiveRules)
    .values({
      id: randomUUID(),
      ownerEmail: input.ownerEmail,
      orgId: input.orgId,
      accountEmail: input.accountEmail,
      ...input.definition,
      enabled: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return row!;
}

// Any change to what a rule catches voids its preview, so the rule also turns
// off: it cannot keep running on a definition nobody has seen results for.
export async function updateAutoArchiveRule(
  ownerEmail: string,
  rule: AutoArchiveRuleRow,
  patch: AutoArchiveRulePatch,
): Promise<AutoArchiveRuleRow> {
  return getDb().transaction(async (db) => {
    const [current] = await db
      .select()
      .from(mailAutoArchiveRules)
      .where(
        and(
          eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
          eq(mailAutoArchiveRules.id, rule.id),
        ),
      )
      .for("update");
    if (!current)
      fail("That Auto Archive rule no longer exists.", {
        errorCode: "rule_not_found",
        statusCode: 404,
      });
    const next = {
      ...current,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.prompt !== undefined ? { prompt: patch.prompt } : {}),
      ...(patch.senders !== undefined ? { senders: patch.senders } : {}),
      ...(patch.matchMode !== undefined ? { matchMode: patch.matchMode } : {}),
    };
    const changed =
      autoArchiveFingerprint(next) !== autoArchiveFingerprint(current);
    const [row] = await db
      .update(mailAutoArchiveRules)
      .set({
        ...patch,
        ...(changed
          ? { enabled: false, nextRunAt: null, scanCursor: null }
          : {}),
        updatedAt: Date.now(),
      })
      .where(
        and(
          eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
          eq(mailAutoArchiveRules.id, current.id),
        ),
      )
      .returning();
    return row!;
  });
}

export async function addAutoArchiveExclusions(
  ownerEmail: string,
  ruleId: string,
  added: readonly MailMatchExclusion[],
): Promise<boolean> {
  return getDb().transaction(async (db) => {
    const scope = and(
      eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
      eq(mailAutoArchiveRules.id, ruleId),
    );
    const [current] = await db
      .select({ exclusions: mailAutoArchiveRules.exclusions })
      .from(mailAutoArchiveRules)
      .where(scope)
      .for("update");
    if (!current) return false;
    await db
      .update(mailAutoArchiveRules)
      .set({
        exclusions: addMailMatchExclusions(current.exclusions, added),
        updatedAt: Date.now(),
      })
      .where(scope);
    return true;
  });
}

export async function clearAutoArchiveExclusions(
  ownerEmail: string,
  ruleId: string,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRules)
    .set({ exclusions: [], updatedAt: Date.now() })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.id, ruleId),
      ),
    );
}

export async function readLatestMirrorMessageIds(
  ownerEmail: string,
  accountEmail: string,
  threadIds: string[],
): Promise<Map<string, string>> {
  if (threadIds.length === 0) return new Map();
  const rows = await getDb()
    .selectDistinctOn([mailThreadMessages.threadId], {
      threadId: mailThreadMessages.threadId,
      messageId: mailThreadMessages.messageId,
    })
    .from(mailThreadMessages)
    .where(
      and(
        eq(mailThreadMessages.ownerEmail, ownerEmail),
        eq(mailThreadMessages.accountEmail, accountEmail),
        inArray(mailThreadMessages.threadId, threadIds),
      ),
    )
    .orderBy(mailThreadMessages.threadId, desc(mailThreadMessages.date));
  return new Map(rows.map((row) => [row.threadId, row.messageId]));
}

export async function deleteAutoArchiveRule(
  ownerEmail: string,
  id: string,
): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(mailAutoArchiveRules)
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.id, id),
      ),
    )
    .returning({ id: mailAutoArchiveRules.id });
  await db
    .delete(mailAutoArchiveDecisions)
    .where(
      and(
        eq(mailAutoArchiveDecisions.ownerEmail, ownerEmail),
        eq(mailAutoArchiveDecisions.ruleId, id),
      ),
    );
  await db
    .delete(mailAutoArchiveAiFailures)
    .where(
      and(
        eq(mailAutoArchiveAiFailures.ownerEmail, ownerEmail),
        eq(mailAutoArchiveAiFailures.ruleId, id),
      ),
    );
  return deleted.length > 0;
}

export async function recordAutoArchivePreview(
  ownerEmail: string,
  rule: AutoArchiveRuleRow,
  counts: AutoArchiveCounts,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRules)
    .set({
      previewedFingerprint: autoArchiveFingerprint(rule),
      previewedAt: Date.now(),
      previewScanned: counts.scanned,
      previewArchive: counts.archive,
      previewKeep: counts.keep,
      previewUnclear: counts.unclear,
    })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
      ),
    );
}

// Turning on is one conditional update: the stored definition must still be
// the one that was previewed, so an edit that lands between the read and this
// write cannot be switched on unseen.
export async function setAutoArchiveRuleEnabled(
  ownerEmail: string,
  rule: AutoArchiveRuleRow,
  enabled: boolean,
): Promise<AutoArchiveRuleRow | undefined> {
  const now = Date.now();
  const [row] = await getDb()
    .update(mailAutoArchiveRules)
    .set({ enabled, nextRunAt: enabled ? now : null, updatedAt: now })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
        ...(enabled
          ? [
              eq(
                mailAutoArchiveRules.previewedFingerprint,
                autoArchiveFingerprint(rule),
              ),
              eq(mailAutoArchiveRules.accountEmail, rule.accountEmail),
              eq(mailAutoArchiveRules.prompt, rule.prompt),
              eq(mailAutoArchiveRules.matchMode, rule.matchMode),
              sql`${mailAutoArchiveRules.senders} = ${JSON.stringify(rule.senders)}::jsonb`,
            ]
          : []),
      ),
    )
    .returning();
  return row;
}

export async function setAutoArchiveApprovalCard(
  rule: AutoArchiveRuleRow,
  approvalCard: AutoArchiveApprovalCard | null,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRules)
    .set({ approvalCard })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, rule.ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
      ),
    );
}

export async function enableAutoArchiveRuleFromCard(
  rule: AutoArchiveRuleRow,
  counts: AutoArchiveCounts,
  nextRunAt: number,
  card?: AutoArchiveApprovalCard,
): Promise<AutoArchiveRuleRow | undefined> {
  const now = Date.now();
  const [row] = await getDb()
    .update(mailAutoArchiveRules)
    .set({
      enabled: true,
      nextRunAt,
      updatedAt: now,
      approvalCard: null,
      previewedFingerprint: autoArchiveFingerprint(rule),
      previewedAt: now,
      previewScanned: counts.scanned,
      previewArchive: counts.archive,
      previewKeep: counts.keep,
      previewUnclear: counts.unclear,
    })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, rule.ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
        card
          ? sql`${mailAutoArchiveRules.approvalCard} = ${JSON.stringify(card)}::jsonb`
          : and(
              eq(mailAutoArchiveRules.enabled, false),
              eq(mailAutoArchiveRules.updatedAt, rule.updatedAt),
            ),
        eq(mailAutoArchiveRules.accountEmail, rule.accountEmail),
        eq(mailAutoArchiveRules.prompt, rule.prompt),
        eq(mailAutoArchiveRules.matchMode, rule.matchMode),
        sql`${mailAutoArchiveRules.senders} = ${JSON.stringify(rule.senders)}::jsonb`,
        sql`${mailAutoArchiveRules.exclusions} = ${JSON.stringify(rule.exclusions)}::jsonb`,
      ),
    )
    .returning();
  return row;
}

export async function setAutoArchiveScanCursor(
  rule: AutoArchiveRuleRow,
  scanCursor: string | null,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRules)
    .set({ scanCursor })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, rule.ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
      ),
    );
}

export async function listDueAutoArchiveRules(
  now: number,
  limit: number,
): Promise<AutoArchiveRuleRow[]> {
  return getDb()
    .select()
    .from(mailAutoArchiveRules)
    .where(
      and(
        eq(mailAutoArchiveRules.enabled, true),
        lte(mailAutoArchiveRules.nextRunAt, now),
        or(
          isNull(mailAutoArchiveRules.claimExpiresAt),
          lt(mailAutoArchiveRules.claimExpiresAt, now),
        ),
      ),
    )
    .orderBy(asc(mailAutoArchiveRules.nextRunAt))
    .limit(limit);
}

export async function claimAutoArchiveRule(
  rule: AutoArchiveRuleRow,
): Promise<string | undefined> {
  const now = Date.now();
  const claimId = randomUUID();
  const [row] = await getDb()
    .update(mailAutoArchiveRules)
    .set({ claimId, claimExpiresAt: now + CLAIM_LEASE_MS })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, rule.ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
        eq(mailAutoArchiveRules.enabled, true),
        or(
          isNull(mailAutoArchiveRules.claimExpiresAt),
          lt(mailAutoArchiveRules.claimExpiresAt, now),
        ),
      ),
    )
    .returning({ id: mailAutoArchiveRules.id });
  return row ? claimId : undefined;
}

export async function releaseAutoArchiveRule(
  rule: AutoArchiveRuleRow,
  claimId: string,
  nextRunAt: number,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRules)
    .set({
      claimId: null,
      claimExpiresAt: null,
      nextRunAt: sql`CASE WHEN ${mailAutoArchiveRules.enabled} THEN ${nextRunAt}::bigint ELSE NULL END`,
    })
    .where(
      and(
        eq(mailAutoArchiveRules.ownerEmail, rule.ownerEmail),
        eq(mailAutoArchiveRules.id, rule.id),
        eq(mailAutoArchiveRules.claimId, claimId),
      ),
    );
}

export async function startAutoArchiveRun(
  rule: AutoArchiveRuleRow,
  trigger: "schedule" | "manual",
): Promise<string> {
  const id = randomUUID();
  await getDb().insert(mailAutoArchiveRuns).values({
    id,
    ownerEmail: rule.ownerEmail,
    accountEmail: rule.accountEmail,
    ruleId: rule.id,
    trigger,
    status: "running",
    startedAt: Date.now(),
  });
  return id;
}

export async function finishAutoArchiveRun(
  runId: string,
  result: {
    status: Exclude<AutoArchiveRunStatus, "running">;
    scanned: number;
    archived: number;
    kept: number;
    unclear: number;
    failed: number;
    deferred?: number;
    errorCode: string | null;
  },
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveRuns)
    .set({ ...result, finishedAt: Date.now() })
    .where(eq(mailAutoArchiveRuns.id, runId));
}

export type AutoArchiveCachedDecision = {
  verdict: "archive" | "keep";
  reason: AutoArchiveReason;
  decidedBy: AutoArchiveDecider;
};

export async function readAutoArchiveDecisions(
  ownerEmail: string,
  ruleId: string,
  fingerprint: string,
  threadIds: string[],
): Promise<Map<string, AutoArchiveCachedDecision>> {
  if (threadIds.length === 0) return new Map();
  const rows = await getDb()
    .select()
    .from(mailAutoArchiveDecisions)
    .where(
      and(
        eq(mailAutoArchiveDecisions.ownerEmail, ownerEmail),
        eq(mailAutoArchiveDecisions.ruleId, ruleId),
        eq(mailAutoArchiveDecisions.fingerprint, fingerprint),
        inArray(mailAutoArchiveDecisions.threadId, threadIds),
      ),
    );
  return new Map(
    rows.map((row) => [
      `${row.threadId}:${row.historyId}`,
      {
        verdict: row.verdict,
        reason: autoArchiveReasonSchema.parse(row.reason),
        decidedBy: autoArchiveDeciderSchema.parse(row.decidedBy),
      },
    ]),
  );
}

export async function saveAutoArchiveDecision(input: {
  ownerEmail: string;
  ruleId: string;
  fingerprint: string;
  threadId: string;
  historyId: string;
  decision: AutoArchiveCachedDecision;
  provider?: string;
  model?: string;
}): Promise<void> {
  await getDb()
    .insert(mailAutoArchiveDecisions)
    .values({
      ownerEmail: input.ownerEmail,
      ruleId: input.ruleId,
      fingerprint: input.fingerprint,
      threadId: input.threadId,
      historyId: input.historyId,
      ...input.decision,
      provider: input.provider ?? null,
      model: input.model ?? null,
      decidedAt: Date.now(),
    })
    .onConflictDoNothing();
}

// A thread whose AI read keeps failing waits longer each time, so it cannot
// spend the run's AI budget while older mail goes unevaluated.
export async function readAutoArchiveAiBackoffs(
  ownerEmail: string,
  ruleId: string,
  fingerprint: string,
  threadIds: string[],
  now: number,
): Promise<Set<string>> {
  if (threadIds.length === 0) return new Set();
  const rows = await getDb()
    .select({
      threadId: mailAutoArchiveAiFailures.threadId,
      historyId: mailAutoArchiveAiFailures.historyId,
    })
    .from(mailAutoArchiveAiFailures)
    .where(
      and(
        eq(mailAutoArchiveAiFailures.ownerEmail, ownerEmail),
        eq(mailAutoArchiveAiFailures.ruleId, ruleId),
        eq(mailAutoArchiveAiFailures.fingerprint, fingerprint),
        inArray(mailAutoArchiveAiFailures.threadId, threadIds),
        gt(mailAutoArchiveAiFailures.retryAfter, now),
      ),
    );
  return new Set(rows.map((row) => `${row.threadId}:${row.historyId}`));
}

export async function recordAutoArchiveAiFailure(input: {
  ownerEmail: string;
  ruleId: string;
  fingerprint: string;
  threadId: string;
  historyId: string;
}): Promise<void> {
  const now = Date.now();
  await getDb()
    .insert(mailAutoArchiveAiFailures)
    .values({
      ...input,
      failures: 1,
      retryAfter: now + AI_FAILURE_BACKOFF_MS,
    })
    .onConflictDoUpdate({
      target: [
        mailAutoArchiveAiFailures.ownerEmail,
        mailAutoArchiveAiFailures.ruleId,
        mailAutoArchiveAiFailures.fingerprint,
        mailAutoArchiveAiFailures.threadId,
        mailAutoArchiveAiFailures.historyId,
      ],
      set: {
        failures: sql`LEAST(${mailAutoArchiveAiFailures.failures} + 1, ${AI_FAILURE_COUNT_MAX})`,
        // The exponent is clamped before the multiplication: past 2^10 the
        // delay is already the daily maximum, and a larger power overflows bigint.
        retryAfter: sql`${now}::bigint + LEAST(${AI_FAILURE_BACKOFF_MAX_MS}::bigint, ${AI_FAILURE_BACKOFF_MS}::bigint * power(2, LEAST(${mailAutoArchiveAiFailures.failures}, ${AI_FAILURE_EXPONENT_MAX}))::bigint)`,
      },
    });
}

export async function readHandledAutoArchiveThreads(
  ownerEmail: string,
  ruleId: string,
  threadIds: string[],
): Promise<Set<string>> {
  if (threadIds.length === 0) return new Set();
  const rows = await getDb()
    .select({
      threadId: mailAutoArchiveLog.threadId,
      latestMessageId: mailAutoArchiveLog.latestMessageId,
      status: mailAutoArchiveLog.status,
    })
    .from(mailAutoArchiveLog)
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.ruleId, ruleId),
        inArray(mailAutoArchiveLog.threadId, threadIds),
      ),
    );
  return new Set(
    rows
      .filter(({ status }) => status !== "failed")
      .map(({ threadId, latestMessageId }) => `${threadId}:${latestMessageId}`),
  );
}

export type AutoArchiveLogInsert = {
  threadId: string;
  latestMessageId: string;
  clientMutationId: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  reason: AutoArchiveReason;
  decidedBy: AutoArchiveDecider;
};

export async function insertPendingAutoArchiveLog(
  rule: AutoArchiveRuleRow,
  runId: string,
  entries: AutoArchiveLogInsert[],
  options: { again?: boolean } = {},
): Promise<AutoArchiveLogInsert[]> {
  if (entries.length === 0) return [];
  const now = Date.now();
  const rows = await getDb()
    .insert(mailAutoArchiveLog)
    .values(
      entries.map((entry) => ({
        id: randomUUID(),
        ownerEmail: rule.ownerEmail,
        accountEmail: rule.accountEmail,
        orgId: rule.orgId,
        ruleId: rule.id,
        ruleName: rule.name,
        runId,
        status: "pending" as const,
        createdAt: now,
        ...entry,
      })),
    )
    .onConflictDoUpdate({
      target: [
        mailAutoArchiveLog.ownerEmail,
        mailAutoArchiveLog.ruleId,
        mailAutoArchiveLog.threadId,
        mailAutoArchiveLog.latestMessageId,
      ],
      set: {
        status: "pending",
        runId,
        clientMutationId: sql`excluded.client_mutation_id`,
        errorCode: null,
        undoneAt: null,
        createdAt: now,
      },
      where: options.again
        ? notInArray(mailAutoArchiveLog.status, ["pending", "undoing"])
        : eq(mailAutoArchiveLog.status, "failed"),
    })
    .returning({
      threadId: mailAutoArchiveLog.threadId,
      clientMutationId: mailAutoArchiveLog.clientMutationId,
    });
  const claimed = new Set(rows.map(({ threadId }) => threadId));
  return entries.filter((entry) => claimed.has(entry.threadId));
}

export async function setAutoArchiveLogStatus(
  ownerEmail: string,
  clientMutationId: string,
  status: AutoArchiveLogStatus,
  errorCode: string | null = null,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveLog)
    .set({
      status,
      errorCode,
      nextRetryAt: null,
      ...(status === "undone" ? { undoneAt: Date.now() } : {}),
    })
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.clientMutationId, clientMutationId),
      ),
    );
}

function logEntry(row: AutoArchiveLogRow): AutoArchiveLogEntry {
  return {
    id: row.id,
    ruleId: row.ruleId,
    ruleName: row.ruleName,
    threadId: row.threadId,
    subject: row.subject,
    fromName: row.fromName,
    fromEmail: row.fromEmail,
    reason: autoArchiveReasonSchema.parse(row.reason),
    decidedBy: autoArchiveDeciderSchema.parse(row.decidedBy),
    status: row.status,
    errorCode: row.errorCode,
    createdAt: row.createdAt,
    undoneAt: row.undoneAt,
  };
}

function encodeLogCursor(row: { createdAt: number; id: string }): string {
  return Buffer.from(JSON.stringify([row.createdAt, row.id])).toString(
    "base64url",
  );
}

function decodeLogCursor(cursor: string): { createdAt: number; id: string } {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      typeof parsed[0] === "number" &&
      Number.isSafeInteger(parsed[0]) &&
      typeof parsed[1] === "string"
    )
      return { createdAt: parsed[0], id: parsed[1] };
  } catch {
    // Fall through to the typed refusal below.
  }
  return fail("That activity cursor is not valid.", {
    errorCode: "invalid_cursor",
    statusCode: 400,
  });
}

export async function listAutoArchiveLogPage(
  ownerEmail: string,
  accountEmail: string,
  cursor?: string,
  pageSize = LOG_PAGE_SIZE,
): Promise<{ entries: AutoArchiveLogEntry[]; nextCursor: string | null }> {
  const after = cursor ? decodeLogCursor(cursor) : null;
  const rows = await getDb()
    .select()
    .from(mailAutoArchiveLog)
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.accountEmail, accountEmail),
        ne(mailAutoArchiveLog.fromEmail, ""),
        ...(after
          ? [
              or(
                lt(mailAutoArchiveLog.createdAt, after.createdAt),
                and(
                  eq(mailAutoArchiveLog.createdAt, after.createdAt),
                  gt(mailAutoArchiveLog.id, after.id),
                ),
              ),
            ]
          : []),
      ),
    )
    .orderBy(desc(mailAutoArchiveLog.createdAt), asc(mailAutoArchiveLog.id))
    .limit(pageSize + 1);
  const page = rows.slice(0, pageSize);
  const last = page[page.length - 1];
  return {
    entries: page.map(logEntry),
    nextCursor: rows.length > pageSize && last ? encodeLogCursor(last) : null,
  };
}

export async function listAutoArchiveLog(
  ownerEmail: string,
  accountEmail: string,
): Promise<AutoArchiveLogEntry[]> {
  return (await listAutoArchiveLogPage(ownerEmail, accountEmail)).entries;
}

// A log row belongs to the organization it was written under; a retry in
// another organization's connection context must never pick it up.
const logOrgMatches = (orgId: string | null) =>
  orgId === null
    ? isNull(mailAutoArchiveLog.orgId)
    : eq(mailAutoArchiveLog.orgId, orgId);

export type AutoArchiveUnsettledWrite = {
  clientMutationId: string;
  status: "pending" | "undoing";
  nextRetryAt: number | null;
};

export async function listUnsettledAutoArchiveWrites(
  ownerEmail: string,
  accountEmail: string,
  orgId: string | null,
): Promise<AutoArchiveUnsettledWrite[]> {
  const rows = await getDb()
    .selectDistinct({
      clientMutationId: mailAutoArchiveLog.clientMutationId,
      status: mailAutoArchiveLog.status,
      nextRetryAt: mailAutoArchiveLog.nextRetryAt,
    })
    .from(mailAutoArchiveLog)
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.accountEmail, accountEmail),
        logOrgMatches(orgId),
        inArray(mailAutoArchiveLog.status, ["pending", "undoing"]),
      ),
    )
    .limit(LOG_PAGE_SIZE);
  return rows.flatMap(({ clientMutationId, status, nextRetryAt }) =>
    clientMutationId && (status === "pending" || status === "undoing")
      ? [{ clientMutationId, status, nextRetryAt }]
      : [],
  );
}

// Authorization or a missing connection blocks a write: the row stays pending,
// says why, and is not tried again until `retryAt`.
export async function markAutoArchiveWriteBlocked(
  ownerEmail: string,
  clientMutationId: string,
  errorCode: string,
  retryAt: number,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveLog)
    .set({ errorCode, nextRetryAt: retryAt })
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        eq(mailAutoArchiveLog.clientMutationId, clientMutationId),
        inArray(mailAutoArchiveLog.status, ["pending", "undoing"]),
      ),
    );
}

export async function listAccountsWithUnsettledAutoArchiveWrites(
  now: number,
  limit: number,
): Promise<
  Array<{ ownerEmail: string; accountEmail: string; orgId: string | null }>
> {
  return getDb()
    .select({
      ownerEmail: mailAutoArchiveLog.ownerEmail,
      accountEmail: mailAutoArchiveLog.accountEmail,
      orgId: mailAutoArchiveLog.orgId,
    })
    .from(mailAutoArchiveLog)
    .where(
      and(
        inArray(mailAutoArchiveLog.status, ["pending", "undoing"]),
        or(
          isNull(mailAutoArchiveLog.nextRetryAt),
          lte(mailAutoArchiveLog.nextRetryAt, now),
        ),
      ),
    )
    .groupBy(
      mailAutoArchiveLog.ownerEmail,
      mailAutoArchiveLog.accountEmail,
      mailAutoArchiveLog.orgId,
    )
    .orderBy(asc(sql`min(${mailAutoArchiveLog.createdAt})`))
    .limit(limit);
}

export type AutoArchiveUndoTarget =
  | string[]
  | { accountEmail: string; threadIds: string[] };

export async function listUndoableAutoArchiveLog(
  ownerEmail: string,
  target: AutoArchiveUndoTarget,
): Promise<AutoArchiveLogRow[]> {
  return getDb()
    .select()
    .from(mailAutoArchiveLog)
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        ...(Array.isArray(target)
          ? [inArray(mailAutoArchiveLog.id, target)]
          : [
              eq(mailAutoArchiveLog.accountEmail, target.accountEmail),
              inArray(mailAutoArchiveLog.threadId, target.threadIds),
            ]),
        inArray(mailAutoArchiveLog.status, ["archived", "undo_failed"]),
      ),
    );
}

export async function markAutoArchiveLogUndoing(
  ownerEmail: string,
  ids: string[],
  clientMutationId: string,
): Promise<void> {
  await getDb()
    .update(mailAutoArchiveLog)
    .set({ status: "undoing", clientMutationId, errorCode: null })
    .where(
      and(
        eq(mailAutoArchiveLog.ownerEmail, ownerEmail),
        inArray(mailAutoArchiveLog.id, ids),
      ),
    );
}

// The row outlives its sender and subject because it is also the marker that
// stops a rule re-archiving a thread the user restored.
export const AUTO_ARCHIVE_SCRUBBED_LOG = {
  subject: "",
  fromName: "",
  fromEmail: "",
} as const;

export async function pruneAutoArchiveHistory(now: number): Promise<void> {
  const db = getDb();
  await db
    .delete(mailAutoArchiveDecisions)
    .where(lt(mailAutoArchiveDecisions.decidedAt, now - DECISION_RETENTION_MS));
  await db
    .delete(mailAutoArchiveAiFailures)
    .where(
      lt(mailAutoArchiveAiFailures.retryAfter, now - DECISION_RETENTION_MS),
    );
  await db
    .delete(mailAutoArchiveRuns)
    .where(lt(mailAutoArchiveRuns.startedAt, now - RUN_RETENTION_MS));
  await db
    .update(mailAutoArchiveLog)
    .set(AUTO_ARCHIVE_SCRUBBED_LOG)
    .where(
      and(
        lt(mailAutoArchiveLog.createdAt, now - LOG_METADATA_RETENTION_MS),
        ne(mailAutoArchiveLog.fromEmail, ""),
      ),
    );
  await db
    .delete(mailAutoArchiveLog)
    .where(lt(mailAutoArchiveLog.createdAt, now - LOG_MARKER_RETENTION_MS));
}
