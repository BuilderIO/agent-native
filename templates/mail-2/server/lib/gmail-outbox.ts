import { createHash, randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { isProviderInteractiveScope } from "@agent-native/core/provider-api";
import {
  getRequestContext,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";
import {
  AGENT_NATIVE_LIFECYCLE_EVENTS,
  trackLifecycleEvent,
} from "@agent-native/core/tracking";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import {
  MAX_GMAIL_THREADS_PER_OPERATION,
  GmailOutboxOperationSchema,
  THREAD_WRITE_CONCURRENCY,
  partitionSnoozeThreadIds,
  setLabelFolderDelta,
} from "../../shared/gmail-outbox.js";
import type {
  GmailOutboxOperation,
  GmailOutboxStatus,
  GmailSendOperation,
} from "../../shared/gmail-outbox.js";
import type { MailFailedWriteGroup } from "../../shared/mail-sync-state.js";
import { resolveReminderUnreadLabel } from "../../shared/reminder-label.js";
import { getDb } from "../db/index.js";
import { mailGmailOutbox, mailInboxThreads } from "../db/schema.js";
import {
  GmailReadError,
  GmailSendRejection,
  invalidGmailPayload,
  invalidGmailResponse,
  requestGmailJson,
  requireMail2GmailReadConnection,
  requireMail2GmailWriteConnection,
  type GmailConnection,
} from "./gmail-connection.js";
import { removeDurableDraft } from "./gmail-draft-metadata-cache.js";
import type { GmailInboxThreadMetadata } from "./gmail-inbox.js";
import { listGmailLabelsWithIdentity } from "./gmail-labels.js";
import { createGmailRawMessage } from "./gmail-message.js";
import {
  MIN_COALESCED_BATCH_THREADS,
  MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS,
  coalescePlainLabelWrites,
  isBulkInboxRestore,
  plainLabelWrite,
  type CoalescedWrites,
} from "./gmail-outbox-batch.js";
import {
  applyMirrorLabelDelta,
  readMirrorThreadMessages,
  readMirrorThreadMessagesBatch,
} from "./gmail-outbox-thread-state.js";
import { gmailQuotaUnits } from "./gmail-quota-units.js";
import { listGmailSendAsForConnection } from "./gmail-send-as.js";
import { deleteDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import {
  autoArchiveFingerprint,
  getAutoArchiveRule,
  isAutoArchiveRuleApproved,
} from "./mail-auto-archive-store.js";
import { claimStagedDraftSend } from "./mail-pending-change.js";
import { postgresErrorCode } from "./mail2-database.js";

export const MAX_FLUSH_BATCH = 20;
const RESOLVE_FAILED_WRITES_LIMIT = 200;
const FAST_RETRY_ATTEMPTS = 12;
const MAX_ROW_AGE_MS = 24 * 3_600_000;
// A claim lease longer than the foreground cleanup wait (30 s) leaves a stuck
// send blocking a later set-label past the deadline. 25 s aligns with the 25 s
// background sync interval and stays under the 30 s cleanup window.
const CLAIM_LEASE_MS = 25 * 1000;
const OutboxThreadIdsSchema = z
  .array(z.string().min(1).max(256))
  .min(1)
  .max(MAX_GMAIL_THREADS_PER_OPERATION)
  .refine((ids) => new Set(ids).size === ids.length);

// An automatic archive queued by Auto Archive. It is rechecked right before the
// provider write, so a rule that was turned off or edited, or a thread that
// moved on, drops the write instead of applying a stale decision.
const AutoArchiveGuardSchema = z.object({
  ruleId: z.string().min(1),
  fingerprint: z.string().min(1),
  historyId: z.string().min(1),
});
export type AutoArchiveOutboxGuard = z.infer<typeof AutoArchiveGuardSchema>;

type OutboxRow = typeof mailGmailOutbox.$inferSelect;
type PublicOutboxStatus = GmailOutboxStatus | "not_found";
type OutboxScope = { ownerEmail: string; accountEmail: string };

async function lockOutboxScope(
  db: ReturnType<typeof getDb>,
  scope: OutboxScope,
) {
  await db.execute(sql`select pg_advisory_xact_lock(
    hashtext(${`mail2-outbox:${scope.ownerEmail}`}), hashtext(${scope.accountEmail})
  )`);
}

function validOutboxThreadIds(payload: ReturnType<typeof sql>) {
  return sql`case when jsonb_typeof(${payload}->'threadIds') = 'array' then
    jsonb_array_length(${payload}->'threadIds') between 1 and ${MAX_GMAIL_THREADS_PER_OPERATION}
    and not exists (
      select 1 from jsonb_array_elements(${payload}->'threadIds') as element(value)
      where jsonb_typeof(element.value) <> 'string'
        or length(element.value #>> '{}') not between 1 and 256
    )
    and (select count(*) = count(distinct element.value)
      from jsonb_array_elements(${payload}->'threadIds') as element(value))
    else false end`;
}

function noEarlierOverlappingOperation(db: ReturnType<typeof getDb>) {
  // Old rows can share timestamps; ID makes their order deterministic. New
  // rows get distinct timestamps under the same lock used by claimRow.
  const earlier = alias(mailGmailOutbox, "earlier_mail_operation");
  const earlierPayload = sql`${earlier.payload}`;
  const currentPayload = sql`${mailGmailOutbox.payload}`;
  const safeCurrentIds = sql`case when jsonb_typeof(${currentPayload}->'threadIds') = 'array'
    then ${currentPayload}->'threadIds' else '[]'::jsonb end`;
  return notExists(
    db
      .select({ id: earlier.id })
      .from(earlier)
      .where(
        and(
          eq(earlier.ownerEmail, mailGmailOutbox.ownerEmail),
          eq(earlier.accountEmail, mailGmailOutbox.accountEmail),
          eq(earlier.connectionId, mailGmailOutbox.connectionId),
          inArray(earlier.status, ["queued", "processing"]),
          ne(earlier.operationType, "send"),
          sql`not (${earlier.operationType} = 'snooze' and coalesce(${earlierPayload}->>'phase', '') = 'restore')`,
          or(
            lt(earlier.createdAt, mailGmailOutbox.createdAt),
            and(
              eq(earlier.createdAt, mailGmailOutbox.createdAt),
              lt(earlier.id, mailGmailOutbox.id),
            ),
          ),
          or(
            // An unreadable predecessor may overlap any thread in this account.
            sql`not (${validOutboxThreadIds(earlierPayload)})`,
            sql`exists (select 1 from jsonb_array_elements_text(${safeCurrentIds}) as thread(id)
          where ${earlierPayload}->'threadIds' @> jsonb_build_array(thread.id))`,
          ),
        ),
      ),
  );
}

/**
 * When a caller flushes an explicit set of mutations, an earlier non-send row
 * that overlaps the same thread can block the requested row through
 * readyForOrderedClaim forever, because the UI only ever flushes its own local
 * ids. Collect that earlier overlapping runnable prefix so the requested row can
 * be processed in the same ordered pass. `blocked` is true when an overlapping
 * earlier row is not runnable yet (backing off or holding a live claim), in which
 * case the caller must keep the ordered-claim gate.
 */
async function collectEarlierOverlappingIds(
  scope: OutboxScope,
  connectionId: string,
  requestedIds: readonly string[],
): Promise<{ ids: string[]; blocked: boolean }> {
  const idSet = new Set(requestedIds);
  const threadIds = new Set<string>();
  const threadIdsOf = (payload: unknown): string[] | null => {
    const list = (payload as { threadIds?: unknown } | null)?.threadIds;
    return Array.isArray(list)
      ? list.filter((id): id is string => typeof id === "string")
      : null;
  };
  const requested = await getDb()
    .select({
      payload: mailGmailOutbox.payload,
      createdAt: mailGmailOutbox.createdAt,
      id: mailGmailOutbox.id,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        inArray(mailGmailOutbox.clientMutationId, [...requestedIds]),
      ),
    );
  for (const row of requested)
    for (const id of threadIdsOf(row.payload) ?? []) threadIds.add(id);
  if (threadIds.size === 0) return { ids: [...idSet], blocked: false };
  // Only rows strictly earlier than the requested prefix may be pulled forward;
  // a later overlapping row must never be processed by another mutation's flush.
  const [cutoff] = [...requested].sort(
    (left, right) =>
      left.createdAt - right.createdAt ||
      (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
  );
  if (!cutoff) return { ids: [...idSet], blocked: false };
  const earlier = await getDb()
    .select({
      clientMutationId: mailGmailOutbox.clientMutationId,
      status: mailGmailOutbox.status,
      nextAttemptAt: mailGmailOutbox.nextAttemptAt,
      claimExpiresAt: mailGmailOutbox.claimExpiresAt,
      payload: mailGmailOutbox.payload,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.connectionId, connectionId),
        inArray(mailGmailOutbox.status, ["queued", "processing"]),
        ne(mailGmailOutbox.operationType, "send"),
        or(
          lt(mailGmailOutbox.createdAt, cutoff.createdAt),
          and(
            eq(mailGmailOutbox.createdAt, cutoff.createdAt),
            lt(mailGmailOutbox.id, cutoff.id),
          ),
        ),
      ),
    )
    .orderBy(asc(mailGmailOutbox.createdAt), asc(mailGmailOutbox.id))
    .limit(MAX_FLUSH_BATCH);
  const now = Date.now();
  let blocked = false;
  for (const row of earlier) {
    if (idSet.has(row.clientMutationId)) {
      for (const id of threadIdsOf(row.payload) ?? []) threadIds.add(id);
      continue;
    }
    const list = threadIdsOf(row.payload);
    if (list && !list.some((id) => threadIds.has(id))) continue;
    const due = row.status === "queued" && row.nextAttemptAt <= now;
    const expired =
      row.status === "processing" && (row.claimExpiresAt ?? 0) <= now;
    if (!due && !expired) {
      blocked = true;
      break;
    }
    idSet.add(row.clientMutationId);
    for (const id of list ?? []) threadIds.add(id);
  }
  return { ids: [...idSet], blocked };
}

function readyForOrderedClaim(db: ReturnType<typeof getDb>) {
  return or(
    eq(mailGmailOutbox.operationType, "send"),
    eq(mailGmailOutbox.status, "scheduled"),
    sql`not (${validOutboxThreadIds(sql`${mailGmailOutbox.payload}`)})`,
    noEarlierOverlappingOperation(db),
  );
}

export type EnqueueGmailOutboxResult = {
  outboxId: string;
  clientMutationId: string;
  status: GmailOutboxStatus;
  deduplicated: boolean;
  queuedAt: number;
  errorCode?: string;
  foregroundSend?: true;
};

export type GmailOutboxStatusResult = {
  items: Array<{
    clientMutationId: string;
    status: PublicOutboxStatus;
    attemptCount: number;
    nextAttemptAt?: number;
    lastErrorCode?: string;
    sentMessageId?: string;
  }>;
};

export type FlushGmailOutboxResult = {
  processed: number;
  /**
   * Requested rows that were not runnable, each with the earlier operation holding the queue. Kept
   * beside `results` so a caller can tell "not started yet" from "silently dropped" without changing
   * what `results` means.
   */
  blocked?: Array<{ clientMutationId: string; blockedBy: string | null }>;
  results: Array<{
    outboxId: string;
    clientMutationId: string;
    status:
      | "completed"
      | "scheduled"
      | "retrying"
      | "failed"
      | "uncertain"
      | "cancelled";
    nextAttemptAt?: number;
    errorCode?: string;
    sentThreadId?: string;
    sentMessageId?: string;
    preSendMessageIds?: string[];
  }>;
};

function outboxError(
  message: string,
  errorCode:
    | "gmail_outbox_idempotency_conflict"
    | "gmail_connection_changed"
    | "gmail_outbox_payload_expired"
    | "gmail_outbox_unavailable"
    | "auto_archive_rule_changed"
    | "auto_archive_thread_changed"
    | "gmail_archive_not_applied"
    | "gmail_archive_confirmation_unavailable"
    | "gmail_unread_not_applied",
  statusCode: number,
): GmailReadError {
  return new GmailReadError(message, errorCode, statusCode);
}

class ReminderContentionError extends GmailReadError {
  constructor(message: string) {
    super(message, "gmail_outbox_unavailable", 503);
  }
}

function checkedEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw outboxError(
      "The Gmail outbox is unavailable for this account.",
      "gmail_outbox_unavailable",
      400,
    );
  }
  return email;
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function payloadHash(operation: GmailOutboxOperation): string | null {
  if (operation.type === "send") return null;
  return createHash("sha256").update(canonicalJson(operation)).digest("hex");
}

function findDuplicateConflict(
  existing: OutboxRow,
  operation: GmailOutboxOperation,
  hash: string | null,
): boolean {
  if (existing.operationType !== operation.type) return true;
  if (operation.type === "send") return false;
  return existing.requestSha256 !== hash;
}

// Also serves as the requeue generation. Every lifecycle update advances it so
// a failed -> queued -> failed cycle cannot recreate a stale caller's fence,
// even when the clock repeats or moves backwards. Inserts use wall-clock time.
function nextOutboxUpdateAt(now = Date.now()) {
  return sql`greatest(${mailGmailOutbox.updatedAt} + 1, ${now})`;
}

async function findMutation(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
}): Promise<OutboxRow | undefined> {
  const rows = await getDb()
    .select()
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, input.ownerEmail),
        eq(mailGmailOutbox.accountEmail, input.accountEmail),
        eq(mailGmailOutbox.clientMutationId, input.clientMutationId),
      ),
    )
    .limit(1);
  return rows[0];
}

function enqueueResult(
  row: OutboxRow,
  deduplicated: boolean,
): EnqueueGmailOutboxResult {
  return {
    outboxId: row.id,
    clientMutationId: row.clientMutationId,
    status: row.status,
    deduplicated,
    queuedAt: row.createdAt,
    ...(row.foregroundSend ? { foregroundSend: true as const } : {}),
    ...(row.lastErrorCode ? { errorCode: row.lastErrorCode } : {}),
  };
}

// The mirror is what every paused or cached list is served from, and a sync only
// rewrites it from Gmail. A change that takes a conversation out of the inbox must
// leave the mirror in the same transaction as the queued row, or a reload before
// Gmail applies it lists the conversation again.
function removesFromInbox(operation: GmailOutboxOperation): boolean {
  switch (operation.type) {
    case "archive":
      return true;
    case "snooze":
      return operation.markDone !== false;
    case "set-label":
      return (
        (operation.change === "add" && operation.moveInbox === true) ||
        (operation.labelId === "INBOX" && operation.change === "remove")
      );
    case "move-label":
      return (
        operation.removeLabelIds.includes("INBOX") &&
        !operation.addLabelIds.includes("INBOX")
      );
    default:
      return false;
  }
}

function restoresToInbox(operation: GmailOutboxOperation): boolean {
  switch (operation.type) {
    case "set-label":
      return operation.labelId === "INBOX" && operation.change === "add";
    case "unsnooze":
      return operation.moveToInbox === true;
    case "move-label":
      return operation.addLabelIds.includes("INBOX");
    default:
      return false;
  }
}

/**
 * Threads with a queued or in-flight write that removes them from the inbox.
 * `settledSince` also counts a removal that completed at or after that time: a
 * Gmail read begun before the write landed still shows the thread in the inbox,
 * and checking only open rows lets that stale read win once the row completes.
 */
export async function pendingInboxRemovalThreadIds(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
  settledSince?: number;
  executor?: Pick<ReturnType<typeof getDb>, "select">;
}): Promise<Set<string>> {
  const rows = await (input.executor ?? getDb())
    .select({ payload: mailGmailOutbox.payload })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, input.ownerEmail),
        eq(mailGmailOutbox.accountEmail, input.accountEmail),
        input.settledSince === undefined
          ? inArray(mailGmailOutbox.status, ["queued", "processing"])
          : or(
              inArray(mailGmailOutbox.status, ["queued", "processing"]),
              and(
                eq(mailGmailOutbox.status, "completed"),
                gte(mailGmailOutbox.updatedAt, input.settledSince),
              ),
            ),
        ne(mailGmailOutbox.operationType, "send"),
      ),
    )
    .orderBy(
      asc(mailGmailOutbox.createdAt),
      asc(mailGmailOutbox.updatedAt),
      asc(mailGmailOutbox.id),
    );
  const wanted = new Set(input.threadIds);
  const pending = new Set<string>();
  for (const { payload } of rows) {
    const { autoArchiveGuard: _guard, ...fields } = payload ?? {};
    const operation = GmailOutboxOperationSchema.safeParse(fields);
    if (!operation.success) {
      throw outboxError(
        "A queued Gmail operation is unreadable.",
        "gmail_outbox_unavailable",
        500,
      );
    }
    if (operation.data.type === "send") continue;
    if (removesFromInbox(operation.data)) {
      for (const threadId of operation.data.threadIds)
        if (wanted.has(threadId)) pending.add(threadId);
    } else if (restoresToInbox(operation.data)) {
      for (const threadId of operation.data.threadIds)
        if (wanted.has(threadId)) pending.delete(threadId);
    }
  }
  return pending;
}

export async function enqueueGmailOutbox(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  expectedConnectionId?: string;
  operation: GmailOutboxOperation;
  autoArchiveGuard?: AutoArchiveOutboxGuard;
  foregroundSend?: boolean;
}): Promise<EnqueueGmailOutboxResult> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const connection = await (
    input.expectedConnectionId
      ? requireMail2GmailWriteConnection
      : requireMail2GmailReadConnection
  )(ownerEmail, accountEmail);
  if (
    input.expectedConnectionId &&
    input.expectedConnectionId !== connection.id
  )
    throw outboxError(
      "The selected Gmail connection changed.",
      "gmail_connection_changed",
      409,
    );
  if (
    input.operation.type === "snooze" &&
    input.operation.replyRule === "if-no-reply" &&
    input.operation.threadIds.length !== 1
  ) {
    throw outboxError(
      "Conditional reminders require one thread.",
      "gmail_outbox_unavailable",
      400,
    );
  }
  if (
    input.operation.type === "snooze" &&
    input.operation.baselineMessageIds &&
    (input.operation.threadIds.length !== 1 ||
      input.operation.replyRule !== "if-no-reply" ||
      input.operation.markDone !== false)
  ) {
    throw outboxError(
      "The reminder baseline is invalid.",
      "gmail_outbox_unavailable",
      400,
    );
  }
  const requestSha256 = payloadHash(input.operation);
  const mutation = {
    ownerEmail,
    accountEmail,
    clientMutationId: input.clientMutationId,
  };
  const existing = await findMutation(mutation);
  if (existing) {
    if (existing.connectionId !== connection.id)
      throw outboxError(
        "The selected Gmail connection changed.",
        "gmail_connection_changed",
        409,
      );
    if (findDuplicateConflict(existing, input.operation, requestSha256)) {
      throw outboxError(
        "This client mutation id was already used for a different operation.",
        "gmail_outbox_idempotency_conflict",
        409,
      );
    }
    // A FAILED row is not the idempotent answer to a retry. A caller that
    // retries after a refusal used to be told "deduplicated" and handed the
    // cached failure, so the retry never happened. Triage writes (archive,
    // read, star, label, snooze) are idempotent, so any failed one is
    // re-attempted on the same id, including after the retry cap. A failed
    // send is never re-queued: the provider may have received it.
    const requeueable =
      existing.status === "failed" && existing.operationType !== "send";
    if (requeueable) {
      // Use the same lifecycle compare-and-set as claims: a stale reader must
      // never reset a row another request has already requeued or dispatched.
      const [requeued] = await getDb()
        .update(mailGmailOutbox)
        .set({
          status: "queued",
          attemptCount: 0,
          nextAttemptAt: 0,
          lastErrorCode: null,
          updatedAt: nextOutboxUpdateAt(),
        })
        .where(
          and(
            eq(mailGmailOutbox.id, existing.id),
            eq(mailGmailOutbox.ownerEmail, ownerEmail),
            eq(mailGmailOutbox.accountEmail, accountEmail),
            eq(mailGmailOutbox.connectionId, connection.id),
            eq(mailGmailOutbox.status, existing.status),
            existing.lastErrorCode === null
              ? isNull(mailGmailOutbox.lastErrorCode)
              : eq(mailGmailOutbox.lastErrorCode, existing.lastErrorCode),
            eq(mailGmailOutbox.updatedAt, existing.updatedAt),
          ),
        )
        .returning();
      if (!requeued)
        throw outboxError(
          "This outbox operation was already requeued or resolved.",
          "gmail_outbox_unavailable",
          409,
        );
      return enqueueResult(requeued, false);
    }
    return enqueueResult(existing, true);
  }

  if (
    input.autoArchiveGuard &&
    (input.operation.type !== "archive" ||
      input.operation.threadIds.length !== 1)
  ) {
    throw outboxError(
      "An automatic archive guard applies to one archived thread.",
      "gmail_outbox_unavailable",
      400,
    );
  }
  let payload: Record<string, unknown> | null =
    input.operation.type === "send"
      ? null
      : {
          ...input.operation,
          ...(input.autoArchiveGuard
            ? { autoArchiveGuard: input.autoArchiveGuard }
            : {}),
        };
  if (
    input.operation.type === "snooze" &&
    input.operation.replyRule !== undefined
  ) {
    const snoozeOp = input.operation;
    const baseline: Array<[string, string[]]> = [];
    const archive: Array<[string, string[]]> = [];
    const SNOOZE_BASELINE_CONCURRENCY = 4;
    for (
      let i = 0;
      i < snoozeOp.threadIds.length;
      i += SNOOZE_BASELINE_CONCURRENCY
    ) {
      const batch = snoozeOp.threadIds.slice(
        i,
        i + SNOOZE_BASELINE_CONCURRENCY,
      );
      const batchEntries = await Promise.all(
        batch.map(async (threadId) => {
          const messages = await readThreadMessageIdsMirrorFirst(
            connection,
            { ownerEmail, accountEmail },
            threadId,
          );
          const currentIds = messages.map((message) => message.id);
          const currentIdSet = new Set(currentIds);
          if (
            snoozeOp.baselineMessageIds &&
            snoozeOp.baselineMessageIds.some((id) => !currentIdSet.has(id))
          ) {
            throw outboxError(
              "The reminder baseline is unavailable.",
              "gmail_outbox_unavailable",
              502,
            );
          }
          return {
            baselineEntry: [
              threadId,
              snoozeOp.baselineMessageIds ?? currentIds,
            ] as [string, string[]],
            archiveEntry: [
              threadId,
              messages
                .filter((message) => !message.labelIds?.includes("DRAFT"))
                .map((message) => message.id),
            ] as [string, string[]],
          };
        }),
      );
      for (const entry of batchEntries) {
        baseline.push(entry.baselineEntry);
        archive.push(entry.archiveEntry);
      }
    }
    payload = {
      ...snoozeOp,
      replyBaseline: Object.fromEntries(baseline),
      archiveMessageIds: Object.fromEntries(archive),
    };
  }

  const now = Date.now();
  // The same operation for the same conversation, queued twice (a second press of the same key, or a
  // client retry with a fresh mutation id), leaves two rows for one write. They then wait behind each
  // other, and the earlier one's retry backoff keeps the later one from ever being claimed, so the
  // archive never runs and the row comes back. The newest request for a still-queued duplicate
  // supersedes the older one instead of queueing behind it.
  try {
    const inserted = await getDb().transaction(
      async (db) => {
        await lockOutboxScope(db, { ownerEmail, accountEmail });
        if (requestSha256) {
          // Only a row nobody has started can be superseded; one already being written keeps its claim.
          await db
            .update(mailGmailOutbox)
            .set({
              status: "cancelled",
              lastErrorCode: "gmail_outbox_superseded",
              updatedAt: nextOutboxUpdateAt(now),
            })
            .where(
              and(
                eq(mailGmailOutbox.ownerEmail, ownerEmail),
                eq(mailGmailOutbox.accountEmail, accountEmail),
                eq(mailGmailOutbox.connectionId, connection.id),
                eq(mailGmailOutbox.requestSha256, requestSha256),
                eq(mailGmailOutbox.status, "queued"),
              ),
            );
        }
        const [latest] = await db
          .select({ createdAt: mailGmailOutbox.createdAt })
          .from(mailGmailOutbox)
          .where(
            and(
              eq(mailGmailOutbox.ownerEmail, ownerEmail),
              eq(mailGmailOutbox.accountEmail, accountEmail),
            ),
          )
          .orderBy(desc(mailGmailOutbox.createdAt))
          .limit(1);
        const createdAt = Math.max(now, (latest?.createdAt ?? now - 1) + 1);
        const rows = await db
          .insert(mailGmailOutbox)
          .values({
            id: randomUUID(),
            ownerEmail,
            accountEmail,
            connectionId: connection.id,
            clientMutationId: input.clientMutationId,
            requestSha256,
            operationType: input.operation.type,
            foregroundSend: input.foregroundSend === true,
            payload,
            status: "queued",
            attemptCount: 0,
            nextAttemptAt: now,
            createdAt,
            updatedAt: now,
          })
          .onConflictDoNothing()
          .returning();
        if (
          rows[0] &&
          removesFromInbox(input.operation) &&
          "threadIds" in input.operation
        ) {
          await db
            .update(mailInboxThreads)
            .set({
              inInbox: false,
              labelIds: sql`coalesce((select jsonb_agg(label) from jsonb_array_elements_text(${mailInboxThreads.labelIds}) as label where label <> 'INBOX'), '[]'::jsonb)`,
              updatedAt: now,
            })
            .where(
              and(
                eq(mailInboxThreads.ownerEmail, ownerEmail),
                eq(mailInboxThreads.accountEmail, accountEmail),
                inArray(mailInboxThreads.threadId, input.operation.threadIds),
              ),
            );
        } else if (
          rows[0] &&
          restoresToInbox(input.operation) &&
          "threadIds" in input.operation
        ) {
          await db
            .update(mailInboxThreads)
            .set({
              inInbox: true,
              labelIds: sql`case when ${mailInboxThreads.labelIds} @> '["INBOX"]'::jsonb then ${mailInboxThreads.labelIds} else ${mailInboxThreads.labelIds} || '["INBOX"]'::jsonb end`,
              updatedAt: now,
            })
            .where(
              and(
                eq(mailInboxThreads.ownerEmail, ownerEmail),
                eq(mailInboxThreads.accountEmail, accountEmail),
                inArray(mailInboxThreads.threadId, input.operation.threadIds),
              ),
            );
        }
        return rows;
      },
      { isolationLevel: "read committed" },
    );
    if (inserted[0]) return enqueueResult(inserted[0], false);
  } catch (error) {
    console.error("[mail2] Gmail outbox insert failed", {
      operationType: input.operation.type,
      postgresCode: postgresErrorCode(error),
    });
    throw outboxError(
      "The Gmail operation could not be queued. Try again shortly.",
      "gmail_outbox_unavailable",
      503,
    );
  }

  const raced = await findMutation(mutation);
  if (!raced) {
    throw outboxError(
      "The Gmail operation could not be queued. Try again shortly.",
      "gmail_outbox_unavailable",
      503,
    );
  }
  if (raced.connectionId !== connection.id)
    throw outboxError(
      "The selected Gmail connection changed.",
      "gmail_connection_changed",
      409,
    );
  if (findDuplicateConflict(raced, input.operation, requestSha256)) {
    throw outboxError(
      "This client mutation id was already used for a different operation.",
      "gmail_outbox_idempotency_conflict",
      409,
    );
  }
  return enqueueResult(raced, true);
}

/** Writes not yet in Gmail and writes that failed, for the sync status. */
export async function countGmailOutboxWrites(input: {
  ownerEmail: string;
  accountEmail: string;
}): Promise<{ pending: number; failed: number }> {
  const rows = await getDb()
    .select({
      status: mailGmailOutbox.status,
      operationType: mailGmailOutbox.operationType,
      count: sql<number>`count(*)::int`,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, checkedEmail(input.ownerEmail)),
        eq(mailGmailOutbox.accountEmail, checkedEmail(input.accountEmail)),
        inArray(mailGmailOutbox.status, [
          "queued",
          "processing",
          "failed",
          "uncertain",
        ]),
      ),
    )
    .groupBy(mailGmailOutbox.status, mailGmailOutbox.operationType);
  let pending = 0;
  let failed = 0;
  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (row.status === "queued" || row.status === "processing")
      pending += count;
    // A refused send already told the sender "not sent" and kept the draft;
    // counting it here too would hold the failed-writes notice up forever.
    else if (row.status === "failed" && row.operationType === "send") continue;
    else failed += count;
  }
  return { pending, failed };
}

export async function listFailedGmailOutboxWriteGroups(input: {
  ownerEmail: string;
  accountEmail: string;
}): Promise<MailFailedWriteGroup[]> {
  const rows = await getDb()
    .select({
      kind: mailGmailOutbox.operationType,
      status: mailGmailOutbox.status,
      count: sql<number>`count(*)::int`,
      oldestAt: sql<number>`min(${mailGmailOutbox.createdAt})`,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, checkedEmail(input.ownerEmail)),
        eq(mailGmailOutbox.accountEmail, checkedEmail(input.accountEmail)),
        inArray(mailGmailOutbox.status, ["failed", "uncertain"]),
      ),
    )
    .groupBy(mailGmailOutbox.operationType, mailGmailOutbox.status);
  const groups = new Map<string, MailFailedWriteGroup>();
  for (const row of rows) {
    if (row.status === "failed" && row.kind === "send") continue;
    const uncertain = row.kind === "send";
    const key = row.kind;
    const oldestAt = Number(row.oldestAt);
    const existing = groups.get(key);
    groups.set(key, {
      kind: row.kind,
      count: (existing?.count ?? 0) + (Number(row.count) || 0),
      oldestAt: Math.min(existing?.oldestAt ?? oldestAt, oldestAt),
      uncertain,
    });
  }
  return [...groups.values()].sort((a, b) => a.kind.localeCompare(b.kind));
}

/**
 * Retires or re-attempts the failed non-send writes `countGmailOutboxWrites` reports as failed.
 * A failed send is never touched: the provider may have received it.
 */
export async function resolveFailedGmailOutboxWrites(input: {
  ownerEmail: string;
  accountEmail: string;
  mode: "retry" | "dismiss";
}): Promise<{
  mode: "retry" | "dismiss";
  affected: number;
  results?: FlushGmailOutboxResult["results"];
}> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const rows = await getDb()
    .select()
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        inArray(mailGmailOutbox.status, ["failed", "uncertain"]),
        input.mode === "retry"
          ? ne(mailGmailOutbox.operationType, "send")
          : or(
              ne(mailGmailOutbox.operationType, "send"),
              eq(mailGmailOutbox.status, "uncertain"),
            ),
      ),
    )
    .orderBy(asc(mailGmailOutbox.createdAt))
    .limit(RESOLVE_FAILED_WRITES_LIMIT);
  const changed =
    input.mode === "dismiss"
      ? {
          status: "cancelled" as const,
          lastErrorCode: "gmail_outbox_dismissed",
        }
      : {
          status: "queued" as const,
          // Not 0: the flush below first retires never-attempted queued rows
          // older than an hour, which would turn this retry into a dismiss.
          attemptCount: 1,
          nextAttemptAt: 0,
          lastErrorCode: null,
        };
  const updated: Array<typeof mailGmailOutbox.$inferSelect> = [];
  const RESOLVE_BATCH_SIZE = 6;
  for (let i = 0; i < rows.length; i += RESOLVE_BATCH_SIZE) {
    const batch = rows.slice(i, i + RESOLVE_BATCH_SIZE);
    const settled = await Promise.all(
      batch.map(async (row) => {
        const [next] = await getDb()
          .update(mailGmailOutbox)
          .set({ ...changed, updatedAt: nextOutboxUpdateAt() })
          .where(
            and(
              eq(mailGmailOutbox.id, row.id),
              eq(mailGmailOutbox.ownerEmail, ownerEmail),
              eq(mailGmailOutbox.accountEmail, accountEmail),
              eq(mailGmailOutbox.status, row.status),
              row.lastErrorCode === null
                ? isNull(mailGmailOutbox.lastErrorCode)
                : eq(mailGmailOutbox.lastErrorCode, row.lastErrorCode),
              eq(mailGmailOutbox.updatedAt, row.updatedAt),
            ),
          )
          .returning();
        return next;
      }),
    );
    for (const next of settled) {
      if (next) updated.push(next);
    }
  }
  if (input.mode === "dismiss" || updated.length === 0)
    return { mode: input.mode, affected: updated.length };
  const flushed = await flushGmailOutbox({
    ownerEmail,
    accountEmail,
    clientMutationIds: updated.map((row) => row.clientMutationId),
  });
  return { mode: "retry", affected: updated.length, results: flushed.results };
}

export type GmailOutboxOperationRow = {
  id: string;
  clientMutationId: string;
  kind: string;
  threadIds: string[];
  status: GmailOutboxStatus;
  attemptCount: number;
  createdAt: number;
  nextAttemptAt: number;
  claimExpiresAt: number | null;
  lastErrorCode: string | null;
};

/**
 * The account's pending operations, oldest first. A conversation whose writes never run has to be
 * diagnosable from outside: the rows themselves say which one holds the ordered claim. Metadata only -
 * operation kind, threads, status, attempt count, times and the error code - never payload content.
 */
export async function listGmailOutboxOperations(input: {
  ownerEmail: string;
  accountEmail: string;
  limit?: number;
  statuses?: readonly GmailOutboxStatus[];
}): Promise<GmailOutboxOperationRow[]> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const statuses = [...(input.statuses ?? ["queued", "processing"])];
  const rows = await getDb()
    .select({
      id: mailGmailOutbox.id,
      clientMutationId: mailGmailOutbox.clientMutationId,
      operationType: mailGmailOutbox.operationType,
      status: mailGmailOutbox.status,
      attemptCount: mailGmailOutbox.attemptCount,
      createdAt: mailGmailOutbox.createdAt,
      nextAttemptAt: mailGmailOutbox.nextAttemptAt,
      claimExpiresAt: mailGmailOutbox.claimExpiresAt,
      lastErrorCode: mailGmailOutbox.lastErrorCode,
      payload: mailGmailOutbox.payload,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        inArray(mailGmailOutbox.status, statuses),
      ),
    )
    .orderBy(asc(mailGmailOutbox.createdAt))
    .limit(Math.min(Math.max(input.limit ?? 50, 1), 200));
  return rows.map((row) => {
    const threadIds = (row.payload as { threadIds?: unknown } | null)
      ?.threadIds;
    return {
      id: row.id,
      clientMutationId: row.clientMutationId,
      kind: row.operationType,
      threadIds: Array.isArray(threadIds)
        ? threadIds.filter(
            (threadId): threadId is string => typeof threadId === "string",
          )
        : [],
      status: row.status,
      attemptCount: row.attemptCount,
      createdAt: row.createdAt,
      nextAttemptAt: row.nextAttemptAt,
      claimExpiresAt: row.claimExpiresAt ?? null,
      lastErrorCode: row.lastErrorCode ?? null,
    };
  });
}

function outboxSendMessageId(id: string): string {
  return `<mail.${id}@agent-native.invalid>`;
}

async function confirmSentMessage(
  connection: GmailConnection,
  messageId: string,
): Promise<string | undefined> {
  const list = invalidGmailPayload(
    z.object({
      messages: z
        .array(z.object({ id: z.string().min(1).max(256) }))
        .max(2)
        .optional(),
      nextPageToken: z.string().optional(),
    }),
    await requestGmailJson(
      connection,
      "/users/me/messages",
      {
        q: `rfc822msgid:${messageId}`,
        labelIds: "SENT",
        maxResults: 2,
        includeSpamTrash: true,
        fields: "messages(id),nextPageToken",
      },
      16 * 1024,
    ),
  );
  if (list.nextPageToken || list.messages?.length !== 1) return;
  const id = list.messages[0]!.id;
  const message = invalidGmailPayload(
    z.object({
      id: z.string(),
      labelIds: z.array(z.string()).optional(),
      payload: z
        .object({
          headers: z
            .array(
              z.object({
                name: z.string(),
                value: z.string(),
              }),
            )
            .max(4),
        })
        .optional(),
    }),
    await requestGmailJson(
      connection,
      `/users/me/messages/${encodeURIComponent(id)}`,
      {
        format: "metadata",
        metadataHeaders: "Message-ID",
        fields: "id,labelIds,payload(headers)",
      },
      16 * 1024,
    ),
  );
  const headers = message.payload?.headers.filter(
    (h) => h.name.toLowerCase() === "message-id",
  );
  if (
    message.id === id &&
    message.labelIds?.includes("SENT") &&
    headers?.length === 1 &&
    headers[0]!.value.trim() === messageId
  )
    return id;
}

export async function getGmailOutboxStatus(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationIds: string[];
  /** Also return the newest pending rows for the account, metadata only (no payload content). */
  recentPendingLimit?: number;
}): Promise<
  GmailOutboxStatusResult & {
    recentPending?: Array<{
      clientMutationId: string;
      operationType: string;
      status: GmailOutboxStatus;
      attemptCount: number;
      nextAttemptAt: number;
      threadIds: string[];
    }>;
  }
> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const uniqueIds = [...new Set(input.clientMutationIds)];
  const recentPending =
    input.recentPendingLimit === undefined
      ? undefined
      : (
          await listGmailOutboxOperations({
            ownerEmail,
            accountEmail,
            limit: input.recentPendingLimit,
          })
        ).map((row) => ({
          clientMutationId: row.clientMutationId,
          operationType: row.kind,
          status: row.status,
          attemptCount: row.attemptCount,
          nextAttemptAt: row.nextAttemptAt,
          threadIds: row.threadIds,
        }));
  if (uniqueIds.length === 0)
    return recentPending ? { items: [], recentPending } : { items: [] };
  const rows = await getDb()
    .select({
      id: mailGmailOutbox.id,
      connectionId: mailGmailOutbox.connectionId,
      operationType: mailGmailOutbox.operationType,
      clientMutationId: mailGmailOutbox.clientMutationId,
      status: mailGmailOutbox.status,
      attemptCount: mailGmailOutbox.attemptCount,
      nextAttemptAt: mailGmailOutbox.nextAttemptAt,
      lastErrorCode: mailGmailOutbox.lastErrorCode,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        inArray(mailGmailOutbox.clientMutationId, uniqueIds),
      ),
    );
  const confirmations = new Map<string, string>();
  for (const row of rows) {
    const messageId = outboxSendMessageId(row.id);
    // Attempts sent before this header was introduced have no match and stay
    // uncertain. An empty search never authorizes sending another message.
    if (
      row.status !== "uncertain" ||
      row.operationType !== "send" ||
      row.connectionId !== connection.id
    )
      continue;
    const sentId = await confirmSentMessage(connection, messageId);
    if (sentId) confirmations.set(row.clientMutationId, sentId);
  }
  const byId = new Map(rows.map((row) => [row.clientMutationId, row]));
  return {
    ...(recentPending ? { recentPending } : {}),
    items: input.clientMutationIds.map((clientMutationId) => {
      const row = byId.get(clientMutationId);
      return row
        ? {
            clientMutationId,
            status: confirmations.has(clientMutationId)
              ? "completed"
              : row.status,
            attemptCount: row.attemptCount,
            nextAttemptAt: row.nextAttemptAt,
            ...(confirmations.has(clientMutationId)
              ? { sentMessageId: confirmations.get(clientMutationId)! }
              : row.lastErrorCode
                ? { lastErrorCode: row.lastErrorCode }
                : {}),
          }
        : { clientMutationId, status: "not_found", attemptCount: 0 };
    }),
  };
}

export async function getScheduledGmailReminders(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: string[];
  replyRules?: Map<string, "if-no-reply" | "regardless">;
}): Promise<Map<string, string>> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const threadIds = [...new Set(input.threadIds)].filter(
    (threadId) => typeof threadId === "string" && threadId.length > 0,
  );
  if (threadIds.length === 0) return new Map();

  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const containsThread = or(
    ...threadIds.map(
      (threadId) =>
        sql`${mailGmailOutbox.payload}->'threadIds' @> ${JSON.stringify([threadId])}::jsonb`,
    ),
  );
  if (!containsThread) return new Map();

  const rows = await getDb()
    .select({
      status: mailGmailOutbox.status,
      payload: mailGmailOutbox.payload,
      nextAttemptAt: mailGmailOutbox.nextAttemptAt,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        eq(mailGmailOutbox.connectionId, connection.id),
        eq(mailGmailOutbox.operationType, "snooze"),
        // A reminder just set is queued or processing until its restore row is
        // scheduled; reading only "scheduled" hides it from a list fetched in
        // that window (a search opened right after setting a reminder).
        inArray(mailGmailOutbox.status, ["queued", "processing", "scheduled"]),
        containsThread,
      ),
    );

  const requestedThreadIds = new Set(threadIds);
  const reminders = new Map<string, string>();
  const pendingThreads = new Set<string>();
  for (const row of rows) {
    const payload = row.payload;
    const pending = row.status !== "scheduled";
    if (
      !payload ||
      payload.type !== "snooze" ||
      (!pending && payload.phase !== "restore") ||
      !Array.isArray(payload.threadIds)
    ) {
      continue;
    }
    const requested =
      typeof payload.until === "string" ? Date.parse(payload.until) : NaN;
    const scheduledAt = new Date(
      Number.isFinite(requested) ? requested : row.nextAttemptAt,
    ).toISOString();
    for (const threadId of payload.threadIds) {
      if (typeof threadId !== "string" || !requestedThreadIds.has(threadId)) {
        continue;
      }
      // A pending write is newer than the scheduled wake it replaces.
      const existing = reminders.get(threadId);
      const existingPending = pendingThreads.has(threadId);
      if (
        !existing ||
        (pending && !existingPending) ||
        (pending === existingPending &&
          Date.parse(existing) < Date.parse(scheduledAt))
      ) {
        reminders.set(threadId, scheduledAt);
        input.replyRules?.set(
          threadId,
          payload.replyRule === "if-no-reply" ? "if-no-reply" : "regardless",
        );
        if (pending) pendingThreads.add(threadId);
      }
    }
  }
  return reminders;
}

export async function listScheduledGmailReminders(input: {
  ownerEmail: string;
  accountEmail: string;
  snoozedOnly?: boolean;
}): Promise<Array<{ threadId: string; scheduledAt: string }>> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const rows = await getDb()
    .select({
      status: mailGmailOutbox.status,
      payload: mailGmailOutbox.payload,
      nextAttemptAt: mailGmailOutbox.nextAttemptAt,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        eq(mailGmailOutbox.connectionId, connection.id),
        eq(mailGmailOutbox.operationType, "snooze"),
        input.snoozedOnly
          ? inArray(mailGmailOutbox.status, [
              "queued",
              "processing",
              "scheduled",
            ])
          : eq(mailGmailOutbox.status, "scheduled"),
      ),
    );
  const reminders = new Map<
    string,
    { scheduledAt: string; pending: boolean; removesFromInbox: boolean }
  >();
  for (const row of rows) {
    const payload = row.payload;
    const pending = row.status !== "scheduled";
    if (
      !payload ||
      payload.type !== "snooze" ||
      (!pending && payload.phase !== "restore") ||
      !Array.isArray(payload.threadIds)
    )
      continue;
    const requested =
      typeof payload.until === "string" ? Date.parse(payload.until) : NaN;
    const scheduledAt = new Date(
      Number.isFinite(requested) ? requested : row.nextAttemptAt,
    ).toISOString();
    for (const threadId of payload.threadIds) {
      if (typeof threadId !== "string" || !threadId) continue;
      const prior = reminders.get(threadId);
      if (
        !prior ||
        (pending && !prior.pending) ||
        (pending === prior.pending && prior.scheduledAt < scheduledAt)
      ) {
        reminders.set(threadId, {
          scheduledAt,
          pending,
          removesFromInbox: payload.markDone !== false,
        });
      }
    }
  }
  return [...reminders]
    .filter(([, reminder]) => !input.snoozedOnly || reminder.removesFromInbox)
    .map(([threadId, { scheduledAt }]) => ({ threadId, scheduledAt }))
    .sort(
      (left, right) =>
        (left.scheduledAt < right.scheduledAt
          ? -1
          : left.scheduledAt > right.scheduledAt
            ? 1
            : 0) ||
        (left.threadId < right.threadId
          ? -1
          : left.threadId > right.threadId
            ? 1
            : 0),
    );
}

/**
 * Runs one write per thread with up to THREAD_WRITE_CONCURRENCY in flight.
 * The mirror keeps no per-thread message ids, so these use threads.modify
 * (one call per thread, the same count batchModify would need after a lookup).
 * Gmail 429s surface as gmail_rate_limited and the outbox retries the row with
 * backoff; every write here is idempotent, so a retry repeats them safely.
 */
async function runThreadWrites(
  threadIds: readonly string[],
  write: (threadId: string) => Promise<void>,
): Promise<void> {
  const pending = [...threadIds];
  let failure: { error: unknown } | undefined;
  const worker = async () => {
    for (
      let next = pending.shift();
      next !== undefined && !failure;
      next = pending.shift()
    ) {
      try {
        await write(next);
      } catch (error) {
        if (isGmailNotFound(error)) continue;
        failure ??= { error };
      }
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(THREAD_WRITE_CONCURRENCY, pending.length) },
      worker,
    ),
  );
  if (failure) throw failure.error;
}

async function modifyThread(
  connection: GmailConnection,
  threadId: string,
  addLabelIds: string[],
  removeLabelIds: string[],
  { confirmLabels = false }: { confirmLabels?: boolean } = {},
): Promise<unknown> {
  // An archive needs Gmail's own post-write labels to know the change landed, so it asks for labels
  // only; every other caller keeps the plain call.
  const query = confirmLabels
    ? { fields: "id,historyId,messages(labelIds)" }
    : {};
  return requestGmailJson(
    connection,
    `/users/me/threads/${encodeURIComponent(threadId)}/modify`,
    query,
    confirmLabels ? 128 * 1024 : 32 * 1024,
    {
      method: "POST",
      body: {
        ...(addLabelIds.length ? { addLabelIds } : {}),
        ...(removeLabelIds.length ? { removeLabelIds } : {}),
      },
    },
  );
}

/**
 * Gmail's own labels for the conversation after a write. `true` means a message still carries INBOX,
 * so the archive did not land; `null` means the answer carried no labels to judge.
 */
function threadStillInInbox(
  response: unknown,
  threadId: string,
): boolean | null {
  const parsed = z
    .object({
      id: z.string(),
      messages: z
        .array(
          z.object({
            labelIds: z.array(z.string()),
          }),
        )
        .optional(),
    })
    .passthrough()
    .safeParse(response);
  if (!parsed.success || parsed.data.id !== threadId) return null;
  const messages = parsed.data.messages ?? [];
  if (!messages.length) return null;
  return messages.some((message) => message.labelIds.includes("INBOX"));
}

async function readThreadMessageIds(
  connection: GmailConnection,
  threadId: string,
) {
  const response = await requestGmailJson(
    connection,
    `/users/me/threads/${encodeURIComponent(threadId)}`,
    { format: "minimal", fields: "id,messages(id,labelIds)" },
    12 * 1024 * 1024,
  );
  const thread = invalidGmailPayload(
    z.object({
      id: z.string(),
      messages: z
        .array(
          z.object({
            id: z.string().min(1),
            labelIds: z.array(z.string()).optional(),
          }),
        )
        .min(1),
    }),
    response,
  );
  if (thread.id !== threadId)
    throw outboxError(
      "The Gmail thread is invalid.",
      "gmail_outbox_unavailable",
      502,
    );
  return thread.messages;
}

async function readThreadMessageIdsMirrorFirst(
  connection: GmailConnection,
  scope: OutboxScope,
  threadId: string,
): Promise<Awaited<ReturnType<typeof readThreadMessageIds>>> {
  const mirrored = await readMirrorThreadMessages({
    ownerEmail: scope.ownerEmail,
    accountEmail: scope.accountEmail,
    threadId,
  });
  if (mirrored)
    return mirrored.map((message) => ({
      id: message.id,
      labelIds: message.labelIds,
    }));
  return readThreadMessageIds(connection, threadId);
}

function newestMirrorMessageId(
  messages: readonly { id: string; date: number }[],
): string | undefined {
  let newest: { id: string; date: number } | undefined;
  for (const message of messages)
    if (!newest || message.date >= newest.date) newest = message;
  return newest?.id;
}

async function readNewestThreadMessageId(
  connection: GmailConnection,
  threadId: string,
): Promise<string> {
  const response = await requestGmailJson(
    connection,
    `/users/me/threads/${encodeURIComponent(threadId)}`,
    { format: "minimal", fields: "id,messages(id,internalDate)" },
    12 * 1024 * 1024,
  );
  const thread = invalidGmailPayload(
    z.object({
      id: z.string(),
      messages: z
        .array(
          z.object({
            id: z.string().min(1),
            internalDate: z.string().optional(),
          }),
        )
        .min(1),
    }),
    response,
  );
  if (thread.id !== threadId)
    throw outboxError(
      "The Gmail thread is invalid.",
      "gmail_outbox_unavailable",
      502,
    );
  let newest = thread.messages[0]!;
  let newestAt = Number(newest.internalDate ?? 0);
  for (const message of thread.messages) {
    const at = Number(message.internalDate ?? 0);
    if (Number.isFinite(at) && at >= newestAt) {
      newest = message;
      newestAt = at;
    }
  }
  if (!newest.id)
    throw outboxError(
      "The Gmail thread is invalid.",
      "gmail_outbox_unavailable",
      502,
    );
  return newest.id;
}

// Gmail built-in labels this app already addresses directly. A move may only
// name one of these or a label from the live owner catalog; anything else is
// rejected instead of being coerced into another operation.
const GMAIL_MOVE_BUILT_IN_LABEL_IDS = [
  "INBOX",
  "SPAM",
  "TRASH",
  "STARRED",
  "UNREAD",
  "IMPORTANT",
  "SENT",
  "DRAFT",
  "CHAT",
  "CATEGORY_PERSONAL",
  "CATEGORY_SOCIAL",
  "CATEGORY_PROMOTIONS",
  "CATEGORY_UPDATES",
  "CATEGORY_FORUMS",
] as const;

async function assertKnownMoveLabelIds(
  connection: GmailConnection,
  scope: OutboxScope,
  labelIds: readonly string[],
): Promise<void> {
  if (!labelIds.length) return;
  const { labels } = await listGmailLabelsWithIdentity(connection, scope);
  const known = new Set<string>(GMAIL_MOVE_BUILT_IN_LABEL_IDS);
  for (const label of labels) known.add(label.id);
  if (labelIds.some((labelId) => !known.has(labelId))) {
    throw outboxError(
      "The move destination label is not available.",
      "gmail_outbox_unavailable",
      400,
    );
  }
}

async function batchModifyMessageLabels(
  connection: GmailConnection,
  messageIds: readonly string[],
  labels: { addLabelIds?: string[]; removeLabelIds?: string[] },
  beforeWrite: () => Promise<void>,
): Promise<void> {
  for (
    let index = 0;
    index < messageIds.length;
    index += MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS
  ) {
    await beforeWrite();
    await requestGmailJson(
      connection,
      "/users/me/messages/batchModify",
      {},
      32 * 1024,
      {
        method: "POST",
        body: {
          ids: messageIds.slice(
            index,
            index + MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS,
          ),
          ...labels,
        },
      },
    );
  }
}

function isGmailNotFound(error: unknown): boolean {
  return (
    error instanceof GmailReadError &&
    (error.statusCode === 404 || error.errorCode === "gmail_resource_not_found")
  );
}

function isRetryable(error: unknown): boolean {
  return (
    error instanceof ReminderContentionError ||
    (error instanceof GmailReadError &&
      [
        "gmail_rate_limited",
        "gmail_provider_unavailable",
        "gmail_network_error",
        "gmail_response_truncated",
        "gmail_archive_not_applied",
        "gmail_archive_confirmation_unavailable",
        "gmail_unread_not_applied",
        "gmail_inbox_restore_not_applied",
      ].includes(error.errorCode))
  );
}

function safeErrorCode(error: unknown): string {
  return error instanceof GmailReadError
    ? error.errorCode
    : "gmail_outbox_unavailable";
}

const RETRY_BASE_MS = 1_000;
const RETRY_CAP_MS = 120_000;
const SLOW_RETRY_CAP_MS = 15 * 60_000;

export function outboxRetryDelayMs(
  attemptCount: number,
  random: () => number = Math.random,
): number {
  const baseDelay =
    attemptCount > FAST_RETRY_ATTEMPTS
      ? Math.min(
          SLOW_RETRY_CAP_MS,
          RETRY_CAP_MS * 2 ** Math.min(10, attemptCount - FAST_RETRY_ATTEMPTS),
        )
      : Math.min(RETRY_CAP_MS, RETRY_BASE_MS * 2 ** Math.max(1, attemptCount));
  const jitter = 0.75 + Math.min(1, Math.max(0, random())) * 0.5;
  return Math.round(baseDelay * jitter);
}

function retryAt(attemptCount: number): number {
  return Date.now() + outboxRetryDelayMs(attemptCount);
}

async function updateClaim(input: {
  scope: OutboxScope;
  row: OutboxRow;
  patch: Partial<typeof mailGmailOutbox.$inferInsert>;
  db?: ReturnType<typeof getDb>;
}): Promise<boolean> {
  const now = Date.now();
  const updated = await (input.db ?? getDb())
    .update(mailGmailOutbox)
    .set({
      ...input.patch,
      claimId: null,
      claimExpiresAt: null,
      updatedAt: nextOutboxUpdateAt(now),
    })
    .where(
      and(
        eq(mailGmailOutbox.id, input.row.id),
        eq(mailGmailOutbox.ownerEmail, input.scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, input.scope.accountEmail),
        eq(mailGmailOutbox.status, "processing"),
        eq(mailGmailOutbox.claimId, input.row.claimId!),
        gt(mailGmailOutbox.claimExpiresAt, now),
      ),
    )
    .returning({ id: mailGmailOutbox.id });
  if (
    updated.length > 0 &&
    input.patch.status === "completed" &&
    (input.row.operationType === "send" ||
      input.row.operationType === "archive")
  ) {
    trackLifecycleEvent(
      AGENT_NATIVE_LIFECYCLE_EVENTS.coreActionCompleted,
      {
        app_name: "mail-2",
        action_name:
          input.row.operationType === "send" ? "mail_sent" : "mail_archived",
      },
      { userId: input.scope.ownerEmail },
    );
  }
  return updated.length > 0;
}

async function recoverExpiredClaims(
  scope: OutboxScope,
  clientMutationIds?: readonly string[],
): Promise<FlushGmailOutboxResult["results"]> {
  if (clientMutationIds?.length === 0) return [];
  const now = Date.now();
  const rows = await getDb()
    .select()
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.status, "processing"),
        lte(mailGmailOutbox.claimExpiresAt, now),
        ...(clientMutationIds === undefined
          ? []
          : [
              inArray(mailGmailOutbox.clientMutationId, [...clientMutationIds]),
            ]),
      ),
    )
    .limit(MAX_FLUSH_BATCH);
  const results: FlushGmailOutboxResult["results"] = [];
  const RECOVER_BATCH_SIZE = 6;
  for (let i = 0; i < rows.length; i += RECOVER_BATCH_SIZE) {
    const batch = rows.slice(i, i + RECOVER_BATCH_SIZE);
    const settled = await Promise.all(
      batch.map(async (row) => {
        const uncertain =
          row.operationType === "send" && row.sendStartedAt !== null;
        const phase = (row.payload as { phase?: string } | null)?.phase;
        const status = uncertain
          ? "uncertain"
          : row.operationType === "snooze" && phase === "restore"
            ? "scheduled"
            : "queued";
        const errorCode = uncertain
          ? "gmail_send_result_uncertain"
          : "gmail_outbox_lease_expired";
        const updated = await getDb()
          .update(mailGmailOutbox)
          .set({
            status,
            nextAttemptAt:
              row.operationType === "snooze" && phase === "restore"
                ? row.nextAttemptAt
                : now,
            lastErrorCode: errorCode,
            claimId: null,
            claimExpiresAt: null,
            sendStartedAt: null,
            updatedAt: nextOutboxUpdateAt(now),
          })
          .where(
            and(
              eq(mailGmailOutbox.id, row.id),
              eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
              eq(mailGmailOutbox.accountEmail, scope.accountEmail),
              eq(mailGmailOutbox.status, "processing"),
              eq(mailGmailOutbox.claimId, row.claimId!),
              lte(mailGmailOutbox.claimExpiresAt, now),
            ),
          )
          .returning({ id: mailGmailOutbox.id });
        if (uncertain && updated.length) {
          return {
            outboxId: row.id,
            clientMutationId: row.clientMutationId,
            status: "uncertain" as const,
            errorCode,
          };
        }
        return null;
      }),
    );
    for (const entry of settled) {
      if (entry) results.push(entry);
    }
  }
  return results;
}

async function claimRow(
  scope: OutboxScope,
  candidate: OutboxRow,
): Promise<OutboxRow | undefined> {
  return getDb().transaction(
    async (db) => {
      await lockOutboxScope(db, scope);
      const now = Date.now();
      const [current] = await db
        .select()
        .from(mailGmailOutbox)
        .where(
          and(
            eq(mailGmailOutbox.id, candidate.id),
            eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
            eq(mailGmailOutbox.accountEmail, scope.accountEmail),
            inArray(mailGmailOutbox.status, ["queued", "scheduled"]),
            lte(mailGmailOutbox.nextAttemptAt, now),
            readyForOrderedClaim(db),
          ),
        )
        .limit(1);
      if (!current) return;
      if (
        current.operationType !== "send" &&
        !OutboxThreadIdsSchema.safeParse(current.payload?.threadIds).success
      ) {
        await db
          .update(mailGmailOutbox)
          .set({
            status: "failed",
            lastErrorCode: "gmail_outbox_unavailable",
            updatedAt: nextOutboxUpdateAt(now),
          })
          .where(
            and(
              eq(mailGmailOutbox.id, current.id),
              eq(mailGmailOutbox.status, current.status),
            ),
          );
        return;
      }
      const [row] = await db
        .update(mailGmailOutbox)
        .set({
          status: "processing",
          claimId: randomUUID(),
          claimExpiresAt: now + CLAIM_LEASE_MS,
          attemptCount: current.attemptCount + 1,
          updatedAt: nextOutboxUpdateAt(now),
        })
        .where(
          and(
            eq(mailGmailOutbox.id, current.id),
            eq(mailGmailOutbox.status, current.status),
            lte(mailGmailOutbox.nextAttemptAt, now),
          ),
        )
        .returning();
      return row;
    },
    { isolationLevel: "read committed" },
  );
}

async function cancelScheduledSnoozes(
  scope: OutboxScope,
  threadIds: string[],
  db: ReturnType<typeof getDb> = getDb(),
  allowContention = false,
): Promise<void> {
  const containsThread = or(
    ...threadIds.map(
      (threadId) =>
        sql`${mailGmailOutbox.payload}->'threadIds' @> ${JSON.stringify([threadId])}::jsonb`,
    ),
  );
  if (!containsThread) return;

  const rows = await db
    .select()
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.operationType, "snooze"),
        eq(mailGmailOutbox.status, "scheduled"),
        containsThread,
      ),
    );

  for (const row of rows) {
    const payload = row.payload;
    if (
      !payload ||
      payload.type !== "snooze" ||
      payload.phase !== "restore" ||
      !Array.isArray(payload.threadIds) ||
      !payload.threadIds.every(
        (threadId): threadId is string => typeof threadId === "string",
      )
    ) {
      continue;
    }

    const partition = partitionSnoozeThreadIds(payload.threadIds, threadIds);
    if (partition.cancelledThreadIds.length === 0) continue;

    const cancelled = partition.remainingThreadIds.length === 0;
    const updated = await db
      .update(mailGmailOutbox)
      .set({
        status: cancelled ? "cancelled" : "scheduled",
        payload: cancelled
          ? payload
          : { ...payload, threadIds: partition.remainingThreadIds },
        claimId: null,
        claimExpiresAt: null,
        lastErrorCode: null,
        updatedAt: nextOutboxUpdateAt(),
      })
      .where(
        and(
          eq(mailGmailOutbox.id, row.id),
          eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
          eq(mailGmailOutbox.accountEmail, scope.accountEmail),
          eq(mailGmailOutbox.status, "scheduled"),
          eq(mailGmailOutbox.payload, payload),
        ),
      )
      .returning({ id: mailGmailOutbox.id });
    if (!updated.length && !allowContention)
      throw new ReminderContentionError(
        "Reminder changed during cancellation; retry.",
      );
  }
}

// Reconciliation is best-effort only for concurrent claims, never for database errors.
// Return only ids whose scheduled/queued work is definitively gone.
export async function cancelTrashedGmailReminders(
  input: OutboxScope & { threadIds: string[] },
): Promise<string[]> {
  const scope = {
    ownerEmail: checkedEmail(input.ownerEmail),
    accountEmail: checkedEmail(input.accountEmail),
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    await cancelScheduledSnoozes(scope, input.threadIds, getDb(), true);
  }
  const containsThread = or(
    ...input.threadIds.map(
      (threadId) =>
        sql`${mailGmailOutbox.payload}->'threadIds' @> ${JSON.stringify([threadId])}::jsonb`,
    ),
  );
  if (!containsThread) return [];
  const pending = await getDb()
    .select({ payload: mailGmailOutbox.payload })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.operationType, "snooze"),
        inArray(mailGmailOutbox.status, ["queued", "scheduled", "processing"]),
        containsThread,
      ),
    );
  return input.threadIds.filter(
    (id) =>
      !pending.some(
        (row) =>
          Array.isArray(row.payload?.threadIds) &&
          row.payload.threadIds.includes(id),
      ),
  );
}

type SnoozeReservation = { row: OutboxRow; claimId: string };
async function reserveSnoozesForDiscard(
  scope: OutboxScope,
  connectionId: string,
  threadIds: string[],
): Promise<SnoozeReservation[]> {
  const containsThread = or(
    ...threadIds.map(
      (threadId) =>
        sql`${mailGmailOutbox.payload}->'threadIds' @> ${JSON.stringify([threadId])}::jsonb`,
    ),
  );
  if (!containsThread) return [];
  return await getDb().transaction(async (db) => {
    const rows = await db
      .select()
      .from(mailGmailOutbox)
      .where(
        and(
          eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
          eq(mailGmailOutbox.accountEmail, scope.accountEmail),
          eq(mailGmailOutbox.connectionId, connectionId),
          eq(mailGmailOutbox.operationType, "snooze"),
          inArray(mailGmailOutbox.status, [
            "queued",
            "scheduled",
            "processing",
          ]),
          containsThread,
        ),
      )
      .orderBy(asc(mailGmailOutbox.id))
      .for("update");
    if (rows.some((row) => row.status === "processing"))
      throw new ReminderContentionError(
        "Reminder is processing; retry the move.",
      );
    if (!rows.length) return [];
    const claimId = randomUUID();
    const rowIds = rows.map((row) => row.id);
    await db
      .update(mailGmailOutbox)
      .set({
        status: "processing",
        claimId,
        claimExpiresAt: Date.now() + CLAIM_LEASE_MS,
        updatedAt: nextOutboxUpdateAt(),
      })
      .where(inArray(mailGmailOutbox.id, rowIds));
    return rows.map((row) => ({ row, claimId }));
  });
}

async function finishDiscardReservations(
  scope: OutboxScope,
  reservations: SnoozeReservation[],
  succeeded: string[],
): Promise<void> {
  if (!reservations.length) return;
  await getDb().transaction(async (db) => {
    const reservedIds = reservations.map(({ row }) => row.id);
    const currentRows = await db
      .select()
      .from(mailGmailOutbox)
      .where(
        and(
          inArray(mailGmailOutbox.id, reservedIds),
          eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
          eq(mailGmailOutbox.accountEmail, scope.accountEmail),
          eq(mailGmailOutbox.status, "processing"),
        ),
      )
      .orderBy(asc(mailGmailOutbox.id))
      .for("update");
    const currentById = new Map(currentRows.map((row) => [row.id, row]));
    const cancelledByClaim = new Map<string, string[]>();
    const partialUpdates: Array<{
      id: string;
      claimId: string;
      status: OutboxRow["status"];
      payload: Record<string, unknown>;
    }> = [];
    for (const { row, claimId } of reservations) {
      const current = currentById.get(row.id);
      if (!current || current.claimId !== claimId)
        throw new ReminderContentionError("Reminder reservation expired.");
      const payload = current.payload;
      if (
        !payload ||
        payload.type !== "snooze" ||
        !Array.isArray(payload.threadIds) ||
        !payload.threadIds.every((id): id is string => typeof id === "string")
      )
        throw outboxError(
          "The reminder payload is invalid.",
          "gmail_outbox_unavailable",
          502,
        );
      const { remainingThreadIds } = partitionSnoozeThreadIds(
        payload.threadIds,
        payload.replyRule === "if-no-reply" && payload.replyObserved === true
          ? payload.threadIds
          : succeeded,
      );
      if (remainingThreadIds.length) {
        partialUpdates.push({
          id: row.id,
          claimId,
          status: row.status,
          payload: { ...payload, threadIds: remainingThreadIds },
        });
      } else {
        const group = cancelledByClaim.get(claimId) ?? [];
        group.push(row.id);
        cancelledByClaim.set(claimId, group);
      }
    }
    const cancelUpdates = [...cancelledByClaim.entries()].map(
      async ([claimId, ids]) => {
        const updated = await db
          .update(mailGmailOutbox)
          .set({
            status: "cancelled",
            claimId: null,
            claimExpiresAt: null,
            updatedAt: nextOutboxUpdateAt(),
          })
          .where(
            and(
              inArray(mailGmailOutbox.id, ids),
              eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
              eq(mailGmailOutbox.accountEmail, scope.accountEmail),
              eq(mailGmailOutbox.status, "processing"),
              eq(mailGmailOutbox.claimId, claimId),
            ),
          )
          .returning({ id: mailGmailOutbox.id });
        if (updated.length !== ids.length)
          throw new ReminderContentionError("Reminder reservation expired.");
      },
    );
    const remainingUpdates = partialUpdates.map(async (item) => {
      const updated = await db
        .update(mailGmailOutbox)
        .set({
          status: item.status,
          payload: item.payload,
          claimId: null,
          claimExpiresAt: null,
          updatedAt: nextOutboxUpdateAt(),
        })
        .where(
          and(
            eq(mailGmailOutbox.id, item.id),
            eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
            eq(mailGmailOutbox.accountEmail, scope.accountEmail),
            eq(mailGmailOutbox.status, "processing"),
            eq(mailGmailOutbox.claimId, item.claimId),
          ),
        )
        .returning({ id: mailGmailOutbox.id });
      if (!updated.length)
        throw new ReminderContentionError("Reminder reservation expired.");
    });
    await Promise.all([...cancelUpdates, ...remainingUpdates]);
  });
}

export async function cancelRepliedGmailReminders(input: {
  ownerEmail: string;
  accountEmail: string;
  connectionId: string;
  messages: Array<{
    id?: string | undefined;
    threadId: string;
    labelIds?: string[] | undefined;
  }>;
}): Promise<void> {
  const messages = input.messages.filter(
    (message) =>
      message.id &&
      message.labelIds &&
      !message.labelIds.includes("SENT") &&
      !message.labelIds.includes("DRAFT"),
  );
  const threadIds = [...new Set(messages.map((message) => message.threadId))];
  if (!threadIds.length) return;
  const containsThread = or(
    ...threadIds.map(
      (threadId) =>
        sql`${mailGmailOutbox.payload}->'threadIds' @> ${JSON.stringify([threadId])}::jsonb`,
    ),
  );
  const rows = await getDb()
    .select()
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, input.ownerEmail),
        eq(mailGmailOutbox.accountEmail, input.accountEmail),
        eq(mailGmailOutbox.connectionId, input.connectionId),
        eq(mailGmailOutbox.operationType, "snooze"),
        inArray(mailGmailOutbox.status, ["queued", "processing", "scheduled"]),
        containsThread,
      ),
    );
  const pendingUpdates: Array<{
    id: string;
    previousStatus: OutboxRow["status"];
    previousPayload: Record<string, unknown>;
    nextStatus: OutboxRow["status"];
    nextPayload: Record<string, unknown>;
  }> = [];
  for (const row of rows) {
    const payload = row.payload;
    if (
      !payload ||
      payload.type !== "snooze" ||
      payload.replyRule !== "if-no-reply" ||
      (row.status === "scheduled" && payload.phase !== "restore")
    )
      continue;
    const parsed = z
      .object({
        threadIds: z.array(z.string()),
        replyBaseline: z.record(z.string(), z.array(z.string())),
      })
      .safeParse(payload);
    if (!parsed.success) continue;
    const replied = parsed.data.threadIds.filter((threadId) => {
      const baseline = parsed.data.replyBaseline[threadId];
      return (
        baseline &&
        messages.some(
          (message) =>
            message.threadId === threadId &&
            message.id &&
            !baseline.includes(message.id),
        )
      );
    });
    const { remainingThreadIds } = partitionSnoozeThreadIds(
      parsed.data.threadIds,
      replied,
    );
    if (remainingThreadIds.length === parsed.data.threadIds.length) continue;
    const processing = row.status === "processing";
    const cancelled = remainingThreadIds.length === 0;
    pendingUpdates.push({
      id: row.id,
      previousStatus: row.status,
      previousPayload: payload,
      nextStatus: processing
        ? "processing"
        : cancelled
          ? "cancelled"
          : row.status,
      nextPayload: processing
        ? { ...payload, replyObserved: true }
        : cancelled
          ? payload
          : { ...payload, threadIds: remainingThreadIds },
    });
  }
  const RECONCILE_BATCH_SIZE = 4;
  for (let i = 0; i < pendingUpdates.length; i += RECONCILE_BATCH_SIZE) {
    const chunk = pendingUpdates.slice(i, i + RECONCILE_BATCH_SIZE);
    await Promise.all(
      chunk.map(async (item) => {
        const updated = await getDb()
          .update(mailGmailOutbox)
          .set({
            status: item.nextStatus,
            payload: item.nextPayload,
            updatedAt: nextOutboxUpdateAt(),
          })
          .where(
            and(
              eq(mailGmailOutbox.id, item.id),
              eq(mailGmailOutbox.status, item.previousStatus),
              eq(mailGmailOutbox.payload, item.previousPayload),
            ),
          )
          .returning({ id: mailGmailOutbox.id });
        if (!updated.length)
          throw outboxError(
            "Reminder changed during reply reconciliation.",
            "gmail_outbox_unavailable",
            503,
          );
      }),
    );
  }
}

async function markSendStarted(
  scope: OutboxScope,
  row: OutboxRow,
): Promise<boolean> {
  const now = Date.now();
  const updated = await getDb()
    .update(mailGmailOutbox)
    .set({
      sendStartedAt: now,
      claimExpiresAt: now + CLAIM_LEASE_MS,
      updatedAt: nextOutboxUpdateAt(now),
    })
    .where(
      and(
        eq(mailGmailOutbox.id, row.id),
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.status, "processing"),
        eq(mailGmailOutbox.claimId, row.claimId!),
        gt(mailGmailOutbox.claimExpiresAt, now),
      ),
    )
    .returning({ id: mailGmailOutbox.id });
  return updated.length > 0;
}

async function renewClaimBeforeWrite(scope: OutboxScope, row: OutboxRow) {
  const claimId = row.claimId;
  if (!claimId)
    throw outboxError(
      "The Gmail operation has no processing lease.",
      "gmail_outbox_unavailable",
      503,
    );
  const now = Date.now();
  const updated = await getDb()
    .update(mailGmailOutbox)
    .set({
      claimExpiresAt: now + CLAIM_LEASE_MS,
      updatedAt: nextOutboxUpdateAt(now),
    })
    .where(
      and(
        eq(mailGmailOutbox.id, row.id),
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.status, "processing"),
        eq(mailGmailOutbox.claimId, claimId),
        gt(mailGmailOutbox.claimExpiresAt, now),
      ),
    )
    .returning({ id: mailGmailOutbox.id });
  if (!updated.length)
    throw outboxError(
      "The Gmail operation lost its processing lease.",
      "gmail_outbox_unavailable",
      503,
    );
}

/**
 * Keeps a claimed row's lease alive while one operation runs.
 *
 * Renewal before each write is enough only when a single write fits inside
 * CLAIM_LEASE_MS; a provider call slower than the lease left the row expired
 * between writes, so the next guarded renewal was refused and the operation
 * could not finish its remaining writes. The heartbeat renews on a timer
 * instead, and a lease that lapsed because another worker took the row still
 * fails the guard, so a stale worker cannot write on.
 */
function startClaimHeartbeat(scope: OutboxScope, row: OutboxRow): () => void {
  const interval = Math.max(1_000, Math.floor(CLAIM_LEASE_MS / 3));
  const timer = setInterval(() => {
    void renewClaimBeforeWrite(scope, row).catch(() => {
      // Losing the lease surfaces on the next write's own renewal.
    });
  }, interval);
  (timer as unknown as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}

// A retry may follow a write whose response was lost: Gmail applied the label
// change and moved the thread's version on, so the guard would reject the very
// write that already landed. `mayHaveRun` marks that case; the thread then
// counts as archived once it no longer has INBOX.
async function checkAutoArchiveGuard(
  connection: GmailConnection,
  scope: OutboxScope,
  threadId: string,
  guard: AutoArchiveOutboxGuard,
  mayHaveRun: boolean,
): Promise<"apply" | "already-applied"> {
  const rule = await getAutoArchiveRule(scope.ownerEmail, guard.ruleId);
  const ruleApproved =
    !!rule &&
    isAutoArchiveRuleApproved(rule) &&
    autoArchiveFingerprint(rule) === guard.fingerprint;
  if (!ruleApproved && !mayHaveRun) {
    throw outboxError(
      "The Auto Archive rule changed before this thread was archived.",
      "auto_archive_rule_changed",
      409,
    );
  }
  const current = invalidGmailPayload(
    z.object({
      id: z.string(),
      historyId: z.string().min(1),
      messages: z
        .array(z.object({ labelIds: z.array(z.string()).optional() }))
        .optional(),
    }),
    await requestGmailJson(
      connection,
      `/users/me/threads/${encodeURIComponent(threadId)}`,
      mayHaveRun
        ? { format: "minimal", fields: "id,historyId,messages(labelIds)" }
        : { format: "minimal", fields: "id,historyId" },
      mayHaveRun ? 256 * 1024 : 32 * 1024,
    ),
  );
  if (mayHaveRun && threadStillInInbox(current, threadId) === false) {
    return "already-applied";
  }
  if (!ruleApproved) {
    throw outboxError(
      "The Auto Archive rule changed before this thread was archived.",
      "auto_archive_rule_changed",
      409,
    );
  }
  if (current.id !== threadId || current.historyId !== guard.historyId) {
    throw outboxError(
      "The thread changed before it was archived.",
      "auto_archive_thread_changed",
      409,
    );
  }
  return "apply";
}

async function readInboxRestoreThreads(
  connection: GmailConnection,
  threadIds: readonly string[],
  confirm = false,
): Promise<GmailInboxThreadMetadata[]> {
  if (threadIds.length === 0) return [];
  const { getGmailInboxThreadMetadataBatch } = await import("./gmail-inbox.js");
  const { SYNC_THREAD_READ_OPTIONS, isCacheableSyncThreadRead } =
    await import("./mail-cache-sync.js");
  const results = await getGmailInboxThreadMetadataBatch(
    connection,
    threadIds,
    confirm ? SYNC_THREAD_READ_OPTIONS : undefined,
  );
  return results.flatMap(({ metadata, error }) => {
    if (error && isGmailNotFound(error)) return [];
    if (error) throw error;
    if (!metadata) throw invalidGmailResponse();
    if (
      confirm &&
      (!metadata.inInbox || !isCacheableSyncThreadRead(metadata))
    ) {
      throw new GmailReadError(
        "Gmail has not confirmed the inbox restore.",
        "gmail_inbox_restore_not_applied",
        502,
      );
    }
    return [metadata];
  });
}

async function restoreBulkInboxThreads(
  connection: GmailConnection,
  scope: OutboxScope,
  threadIds: readonly string[],
  beforeWrite: () => Promise<void>,
) {
  const threads = await readInboxRestoreThreads(connection, threadIds);
  const messageIds = new Set(
    threads.flatMap(({ messages }) =>
      messages
        .filter(({ labelIds }) => !labelIds?.includes("INBOX"))
        .map(({ id }) => id),
    ),
  );
  await batchModifyMessageLabels(
    connection,
    [...messageIds],
    { addLabelIds: ["INBOX"] },
    beforeWrite,
  );

  const readStartedAt = Date.now();
  const restored = await readInboxRestoreThreads(
    connection,
    threads.map(({ item }) => item.threadId),
    true,
  );
  await beforeWrite();
  for (const { item } of restored) {
    await deleteDurableThreadMetadata({ ...scope, threadId: item.threadId });
  }
  const { storeThreadMetadataBatch } = await import("./gmail-sync.js");
  await storeThreadMetadataBatch(
    { ...scope, inboxRestore: true },
    restored,
    readStartedAt,
  );
}

async function applyOperation(input: {
  connection: GmailConnection;
  row: OutboxRow;
  scope: OutboxScope;
  sendOperation?: GmailSendOperation;
  foregroundSend?: boolean;
  batch?: { done: ReadonlySet<string>; failure?: Error };
  onSendStarted: () => void;
  onSendThread: (threadId: string) => void;
  // `baseline` is undefined when no reminder baseline was captured and an
  // empty array when capture was requested but the thread had no messages yet.
  onSendMetadata: (messageId: string, baseline: string[] | undefined) => void;
}): Promise<"completed" | "scheduled" | "cancelled" | "cancelled-finalized"> {
  const operation =
    input.row.operationType === "send" && input.row.payload === null
      ? ({ type: "send" } as const)
      : (input.row.payload as
          | (GmailOutboxOperation & {
              phase?: "restore";
              replyBaseline?: Record<string, string[]>;
              archiveMessageIds?: Record<string, string[]>;
            })
          | null);
  if (!operation || operation.type !== input.row.operationType) {
    throw outboxError(
      "The Gmail outbox operation is invalid.",
      "gmail_outbox_unavailable",
      502,
    );
  }
  if (input.batch?.failure) throw input.batch.failure;
  const batchWrote = (threadId: string) =>
    input.batch?.done.has(threadId) ?? false;
  const beforeImmediateWrite = () =>
    operation.type === "snooze" && operation.phase === "restore"
      ? Promise.resolve()
      : renewClaimBeforeWrite(input.scope, input.row);
  switch (operation.type) {
    case "archive": {
      const rawGuard = (input.row.payload as { autoArchiveGuard?: unknown })
        .autoArchiveGuard;
      const guard =
        rawGuard === undefined
          ? undefined
          : AutoArchiveGuardSchema.safeParse(rawGuard);
      if (guard && !guard.success) {
        throw outboxError(
          "The automatic archive guard is invalid.",
          "gmail_outbox_unavailable",
          502,
        );
      }
      const settleArchived = async (threadId: string) => {
        await applyMirrorLabelDelta({
          ...input.scope,
          threadId,
          removeLabelIds: ["INBOX"],
          ...(operation.labelId ? { addLabelIds: [operation.labelId] } : {}),
        });
        await deleteDurableThreadMetadata({
          ownerEmail: input.scope.ownerEmail,
          accountEmail: input.scope.accountEmail,
          threadId,
        });
      };
      await runThreadWrites(operation.threadIds, async (threadId) => {
        if (batchWrote(threadId)) {
          await settleArchived(threadId);
          return;
        }
        if (
          guard?.success &&
          (await checkAutoArchiveGuard(
            input.connection,
            input.scope,
            threadId,
            guard.data,
            input.row.attemptCount > 1,
          )) === "already-applied"
        ) {
          await settleArchived(threadId);
          return;
        }
        await beforeImmediateWrite();
        const written = await modifyThread(
          input.connection,
          threadId,
          operation.labelId ? [operation.labelId] : [],
          ["INBOX"],
          {
            confirmLabels: true,
          },
        );
        // A write Gmail accepted but did not apply is not a completed archive: the thread would come
        // back on the next page and the reader would watch the row pop back in. Gmail answers the
        // modify with the thread's own labels, so success is only reported once they show it left
        // the inbox. Only status and outcome are logged, never message content.
        const stillInInbox = threadStillInInbox(written, threadId);
        if (stillInInbox === null)
          throw outboxError(
            "Gmail did not provide enough information to confirm the archive.",
            "gmail_archive_confirmation_unavailable",
            502,
          );
        if (stillInInbox === true) {
          // Status and reason only; never message content.
          console.warn({
            event: "mail_archive_verify",
            applied: false,
            writeStatus: 200,
            reason: "gmail_archive_not_applied",
          });
          throw outboxError(
            "Gmail did not apply the archive. The conversation is still in the inbox.",
            "gmail_archive_not_applied",
            502,
          );
        }
        await settleArchived(threadId);
      });
      return "completed";
    }
    case "set-unread": {
      let reminderMessageIds: string[] = [];
      if (
        !operation.unread &&
        (operation.reminderUnread || operation.readMessageIds)
      ) {
        if (operation.readMessageIds && operation.threadIds.length !== 1) {
          throw outboxError(
            "The read messages are invalid.",
            "gmail_outbox_unavailable",
            400,
          );
        }
        if (operation.reminderUnread) {
          const { labelId } = operation.reminderUnread;
          const { labels } = await listGmailLabelsWithIdentity(
            input.connection,
            input.scope,
          );
          if (resolveReminderUnreadLabel(labels)?.id !== labelId) {
            throw outboxError(
              "The reminder label is invalid.",
              "gmail_outbox_unavailable",
              400,
            );
          }
        }
        const messages = new Map<string, string[]>();
        const needed = [
          ...(operation.reminderUnread?.messageIds ?? []),
          ...(operation.readMessageIds ?? []),
        ];
        const THREAD_READ_CONCURRENCY = 4;
        for (
          let i = 0;
          i < operation.threadIds.length;
          i += THREAD_READ_CONCURRENCY
        ) {
          const batch = operation.threadIds.slice(
            i,
            i + THREAD_READ_CONCURRENCY,
          );
          const batchMessages = await Promise.all(
            batch.map(async (threadId) => {
              const mirrored = await readMirrorThreadMessages({
                ownerEmail: input.scope.ownerEmail,
                accountEmail: input.scope.accountEmail,
                threadId,
              });
              if (
                mirrored &&
                needed.every((id) =>
                  mirrored.some((message) => message.id === id),
                )
              ) {
                return mirrored.map(
                  (message) => [message.id, message.labelIds] as const,
                );
              }
              const response = await requestGmailJson(
                input.connection,
                `/users/me/threads/${encodeURIComponent(threadId)}`,
                { format: "minimal", fields: "id,messages(id,labelIds)" },
                12 * 1024 * 1024,
              );
              const thread = invalidGmailPayload(
                z.object({
                  id: z.string(),
                  messages: z.array(
                    z.object({
                      id: z.string(),
                      labelIds: z.array(z.string()).optional(),
                    }),
                  ),
                }),
                response,
              );
              if (thread.id !== threadId)
                throw outboxError(
                  "The Gmail thread is invalid.",
                  "gmail_outbox_unavailable",
                  502,
                );
              return thread.messages.map(
                (message) => [message.id, message.labelIds ?? []] as const,
              );
            }),
          );
          for (const entries of batchMessages) {
            for (const [id, labelIds] of entries) messages.set(id, labelIds);
          }
        }
        const messageIds = operation.reminderUnread?.messageIds ?? [];
        if (
          [...messageIds, ...(operation.readMessageIds ?? [])].some(
            (id) => !messages.has(id),
          )
        ) {
          throw outboxError(
            "The reminder messages are invalid.",
            "gmail_outbox_unavailable",
            400,
          );
        }
        reminderMessageIds = messageIds.filter((id) =>
          messages.get(id)!.includes(operation.reminderUnread!.labelId),
        );
      }
      if (!operation.unread && operation.readMessageIds) {
        const [singleMessageId] = operation.readMessageIds;
        if (operation.readMessageIds.length === 1 && singleMessageId) {
          await beforeImmediateWrite();
          await requestGmailJson(
            input.connection,
            `/users/me/messages/${encodeURIComponent(singleMessageId)}/modify`,
            {},
            32 * 1024,
            {
              method: "POST",
              body: {
                removeLabelIds: ["UNREAD"],
              },
            },
          );
        } else {
          for (let i = 0; i < operation.readMessageIds.length; i += 1000) {
            await beforeImmediateWrite();
            await requestGmailJson(
              input.connection,
              "/users/me/messages/batchModify",
              {},
              32 * 1024,
              {
                method: "POST",
                body: {
                  ids: operation.readMessageIds.slice(i, i + 1000),
                  removeLabelIds: ["UNREAD"],
                },
              },
            );
          }
        }
        for (const threadId of operation.threadIds.slice(0, 1))
          await applyMirrorLabelDelta({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
            removeLabelIds: ["UNREAD"],
            messageIds: operation.readMessageIds,
          });
      } else {
        const mirroredByThread = operation.unread
          ? await readMirrorThreadMessagesBatch({
              ownerEmail: input.scope.ownerEmail,
              accountEmail: input.scope.accountEmail,
              threadIds: operation.threadIds,
            })
          : null;
        for (const threadId of operation.threadIds) {
          if (!operation.unread && batchWrote(threadId)) {
            await applyMirrorLabelDelta({
              ownerEmail: input.scope.ownerEmail,
              accountEmail: input.scope.accountEmail,
              threadId,
              removeLabelIds: ["UNREAD"],
            });
            continue;
          }
          await beforeImmediateWrite();
          if (operation.unread) {
            const mirrored = mirroredByThread?.get(threadId) ?? null;
            const messageId =
              (mirrored && newestMirrorMessageId(mirrored)) ||
              (await readNewestThreadMessageId(input.connection, threadId));
            await requestGmailJson(
              input.connection,
              `/users/me/messages/${encodeURIComponent(messageId)}/modify`,
              {},
              32 * 1024,
              {
                method: "POST",
                body: { addLabelIds: ["UNREAD"] },
              },
            );
            // A write Gmail accepted but did not apply is not a completed unread: the conversation
            // would come back read and the transcript would open fully expanded. Confirm on the
            // message's own labels before reporting success.
            const confirmed = await requestGmailJson(
              input.connection,
              `/users/me/messages/${encodeURIComponent(messageId)}`,
              { format: "minimal", fields: "id,labelIds" },
              32 * 1024,
            );
            const labels = z
              .object({
                id: z.string(),
                labelIds: z.array(z.string()).optional(),
              })
              .passthrough()
              .safeParse(confirmed);
            if (
              labels.success &&
              labels.data.id === messageId &&
              labels.data.labelIds !== undefined &&
              !labels.data.labelIds.includes("UNREAD")
            ) {
              // Status and reason only; never message content.
              console.warn({
                event: "mail_unread_verify",
                applied: false,
                writeStatus: 200,
                reason: "gmail_unread_not_applied",
              });
              throw outboxError(
                "Gmail did not mark the conversation unread. Try again.",
                "gmail_unread_not_applied",
                502,
              );
            }
            await applyMirrorLabelDelta({
              ownerEmail: input.scope.ownerEmail,
              accountEmail: input.scope.accountEmail,
              threadId,
              addLabelIds: ["UNREAD"],
              messageIds: [messageId],
            });
            continue;
          }
          await modifyThread(input.connection, threadId, [], ["UNREAD"]);
          await applyMirrorLabelDelta({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
            removeLabelIds: ["UNREAD"],
          });
        }
      }
      if (
        !operation.unread &&
        operation.reminderUnread &&
        reminderMessageIds.length
      ) {
        for (let i = 0; i < reminderMessageIds.length; i += 1000) {
          await beforeImmediateWrite();
          await requestGmailJson(
            input.connection,
            "/users/me/messages/batchModify",
            {},
            32 * 1024,
            {
              method: "POST",
              body: {
                ids: reminderMessageIds.slice(i, i + 1000),
                removeLabelIds: [operation.reminderUnread.labelId],
              },
            },
          );
        }
      }
      for (const threadId of operation.threadIds)
        await deleteDurableThreadMetadata({
          ownerEmail: input.scope.ownerEmail,
          accountEmail: input.scope.accountEmail,
          threadId,
        });
      return "completed";
    }
    case "set-starred":
      await runThreadWrites(operation.threadIds, async (threadId) => {
        const addLabelIds = operation.starred ? ["STARRED"] : [];
        const removeLabelIds = operation.starred ? [] : ["STARRED"];
        if (!batchWrote(threadId)) {
          await beforeImmediateWrite();
          await modifyThread(
            input.connection,
            threadId,
            addLabelIds,
            removeLabelIds,
          );
        }
        await applyMirrorLabelDelta({
          ...input.scope,
          threadId,
          addLabelIds,
          removeLabelIds,
        });
        await deleteDurableThreadMetadata({
          ownerEmail: input.scope.ownerEmail,
          accountEmail: input.scope.accountEmail,
          threadId,
        });
      });
      return "completed";
    case "set-label": {
      if (isBulkInboxRestore(operation)) {
        await restoreBulkInboxThreads(
          input.connection,
          input.scope,
          operation.threadIds,
          beforeImmediateWrite,
        );
        return "completed";
      }
      const discard =
        operation.change === "add" &&
        ["TRASH", "SPAM"].includes(operation.labelId);
      const reservations = discard
        ? await reserveSnoozesForDiscard(
            input.scope,
            input.connection.id,
            operation.threadIds,
          )
        : [];
      const succeeded: string[] = [];
      try {
        await runThreadWrites(operation.threadIds, async (threadId) => {
          const { addLabelIds, removeLabelIds } =
            setLabelFolderDelta(operation);
          if (!batchWrote(threadId)) {
            await beforeImmediateWrite();
            await modifyThread(
              input.connection,
              threadId,
              addLabelIds,
              removeLabelIds,
            );
          }
          await applyMirrorLabelDelta({
            ...input.scope,
            threadId,
            addLabelIds,
            removeLabelIds,
          });
          await deleteDurableThreadMetadata({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
          });
          succeeded.push(threadId);
        });
      } finally {
        await finishDiscardReservations(input.scope, reservations, succeeded);
      }
      return "completed";
    }
    case "move-label": {
      // Fail closed before any write: every id must be a Gmail built-in label
      // or belong to this owner connection's live label catalog.
      await assertKnownMoveLabelIds(input.connection, input.scope, [
        ...operation.addLabelIds,
        ...operation.removeLabelIds,
      ]);
      await runThreadWrites(operation.threadIds, async (threadId) => {
        // Phase 1: read ids and label ids only (never message bodies).
        const messages = await readThreadMessageIdsMirrorFirst(
          input.connection,
          input.scope,
          threadId,
        );
        // Phase 2: REMOVE from the messages that actually carry a removed id.
        if (operation.removeLabelIds.length) {
          const idsToClear = messages
            .filter((message) =>
              operation.removeLabelIds.some((labelId) =>
                message.labelIds?.includes(labelId),
              ),
            )
            .map((message) => message.id);
          if (idsToClear.length) {
            await batchModifyMessageLabels(
              input.connection,
              idsToClear,
              { removeLabelIds: operation.removeLabelIds },
              beforeImmediateWrite,
            );
            await applyMirrorLabelDelta({
              ...input.scope,
              threadId,
              removeLabelIds: operation.removeLabelIds,
              messageIds: idsToClear,
            });
          }
        }
        // Phase 3: ADD to the whole thread, add-only. Overlap is preserved on
        // purpose: this is the last write, so the destination ends up present.
        if (operation.addLabelIds.length) {
          await beforeImmediateWrite();
          await modifyThread(
            input.connection,
            threadId,
            [...operation.addLabelIds],
            [],
          );
          await applyMirrorLabelDelta({
            ...input.scope,
            threadId,
            addLabelIds: operation.addLabelIds,
          });
        }
      });
      return "completed";
    }
    case "snooze": {
      const until = Date.parse(operation.until);
      if (!Number.isFinite(until)) {
        throw outboxError(
          "The snooze time is invalid.",
          "gmail_outbox_unavailable",
          400,
        );
      }
      const hasReply = async (
        threadId: string,
        currentMessages?: Awaited<ReturnType<typeof readThreadMessageIds>>,
      ) => {
        const baseline = z
          .array(z.string())
          .safeParse(operation.replyBaseline?.[threadId]);
        if (!baseline.success)
          throw outboxError(
            "The reminder baseline is unavailable.",
            "gmail_outbox_unavailable",
            502,
          );
        const known = new Set(baseline.data);
        const messages =
          currentMessages ??
          (await readThreadMessageIds(input.connection, threadId));
        return messages.some(
          (message) =>
            !known.has(message.id) &&
            !message.labelIds?.includes("SENT") &&
            !message.labelIds?.includes("DRAFT"),
        );
      };
      const replyWasObserved = async () => {
        const [current] = await getDb()
          .select({ payload: mailGmailOutbox.payload })
          .from(mailGmailOutbox)
          .where(
            and(
              eq(mailGmailOutbox.id, input.row.id),
              eq(mailGmailOutbox.ownerEmail, input.scope.ownerEmail),
              eq(mailGmailOutbox.accountEmail, input.scope.accountEmail),
              eq(mailGmailOutbox.status, "processing"),
              eq(mailGmailOutbox.claimId, input.row.claimId!),
              gt(mailGmailOutbox.claimExpiresAt, Date.now()),
            ),
          );
        if (!current?.payload)
          throw outboxError(
            "The Gmail operation lost its processing lease.",
            "gmail_outbox_unavailable",
            503,
          );
        return current.payload.replyObserved === true;
      };
      const modifySnapshot = async (
        threadId: string,
        add: boolean,
        eligibleIds?: Set<string>,
      ) => {
        const ids = z
          .array(z.string().min(1))
          .safeParse(operation.archiveMessageIds?.[threadId]);
        if (!ids.success)
          throw outboxError(
            "The reminder message snapshot is unavailable.",
            "gmail_outbox_unavailable",
            502,
          );
        const selectedIds = eligibleIds
          ? ids.data.filter((id) => eligibleIds.has(id))
          : ids.data;
        for (let start = 0; start < selectedIds.length; start += 1000) {
          await beforeImmediateWrite();
          await requestGmailJson(
            input.connection,
            "/users/me/messages/batchModify",
            {},
            32 * 1024,
            {
              method: "POST",
              body: {
                ids: selectedIds.slice(start, start + 1000),
                ...(add
                  ? { addLabelIds: ["INBOX"] }
                  : { removeLabelIds: ["INBOX"] }),
              },
            },
          );
        }
      };
      if (operation.phase === "restore") {
        let restored = false;
        for (const threadId of operation.threadIds) {
          const messages = await readThreadMessageIds(
            input.connection,
            threadId,
          );
          const eligible = messages.filter(
            (message) =>
              !message.labelIds?.some(
                (label) =>
                  label === "TRASH" || label === "SPAM" || label === "DRAFT",
              ),
          );
          if (!eligible.length) continue;
          if (
            operation.replyRule === "if-no-reply" &&
            ((await replyWasObserved()) || (await hasReply(threadId, messages)))
          )
            return "cancelled";
          if (
            operation.replyRule === "if-no-reply" &&
            (await replyWasObserved())
          )
            return "cancelled";
          const mixed = eligible.length !== messages.length;
          if (operation.replyRule)
            await modifySnapshot(
              threadId,
              true,
              new Set(eligible.map((message) => message.id)),
            );
          else if (!mixed)
            await modifyThread(input.connection, threadId, ["INBOX"], []);
          else
            for (let start = 0; start < eligible.length; start += 1000) {
              await requestGmailJson(
                input.connection,
                "/users/me/messages/batchModify",
                {},
                32 * 1024,
                {
                  method: "POST",
                  body: {
                    ids: eligible
                      .slice(start, start + 1000)
                      .map((message) => message.id),
                    addLabelIds: ["INBOX"],
                  },
                },
              );
            }
          await deleteDurableThreadMetadata({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
          });
          restored = true;
          if (
            operation.replyRule === "if-no-reply" &&
            (await replyWasObserved())
          )
            return "cancelled";
        }
        return restored ? "completed" : "cancelled";
      }
      if (until <= Date.now()) return "completed";
      const candidates: string[] = [];
      const currentMessages = new Map<
        string,
        Awaited<ReturnType<typeof readThreadMessageIds>>
      >();
      for (const threadId of operation.threadIds) {
        const messages = await readThreadMessageIdsMirrorFirst(
          input.connection,
          input.scope,
          threadId,
        );
        currentMessages.set(threadId, messages);
        if (
          messages.some(
            (message) =>
              !message.labelIds?.some(
                (label) =>
                  label === "TRASH" || label === "SPAM" || label === "DRAFT",
              ),
          )
        )
          candidates.push(threadId);
      }
      if (!candidates.length) return "cancelled";
      const firstThreadId = candidates[0];
      if (
        operation.replyRule === "if-no-reply" &&
        firstThreadId !== undefined &&
        (await hasReply(firstThreadId, currentMessages.get(firstThreadId)))
      ) {
        await cancelScheduledSnoozes(input.scope, candidates);
        return "cancelled";
      }
      if (operation.markDone !== false) {
        for (const threadId of candidates) {
          if (operation.replyRule) await modifySnapshot(threadId, false);
          else {
            await beforeImmediateWrite();
            await modifyThread(input.connection, threadId, [], ["INBOX"]);
          }
          await deleteDurableThreadMetadata({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
          });
        }
      }
      return await getDb().transaction(async (db) => {
        const [current] = await db
          .select({ payload: mailGmailOutbox.payload })
          .from(mailGmailOutbox)
          .where(
            and(
              eq(mailGmailOutbox.id, input.row.id),
              eq(mailGmailOutbox.ownerEmail, input.scope.ownerEmail),
              eq(mailGmailOutbox.accountEmail, input.scope.accountEmail),
              eq(mailGmailOutbox.status, "processing"),
              eq(mailGmailOutbox.claimId, input.row.claimId!),
            ),
          )
          .for("update");
        if (!current?.payload)
          throw outboxError(
            "The Gmail operation lost its processing lease.",
            "gmail_outbox_unavailable",
            503,
          );
        const status =
          operation.replyRule === "if-no-reply" &&
          current.payload.replyObserved === true
            ? "cancelled"
            : "scheduled";
        await cancelScheduledSnoozes(input.scope, candidates, db);
        const saved = await updateClaim({
          scope: input.scope,
          row: input.row,
          db,
          patch: {
            status,
            payload:
              status === "scheduled"
                ? {
                    ...current.payload,
                    threadIds: candidates,
                    phase: "restore",
                  }
                : current.payload,
            nextAttemptAt: until,
            lastErrorCode: null,
          },
        });
        if (!saved) {
          throw outboxError(
            "The Gmail operation lost its processing lease.",
            "gmail_outbox_unavailable",
            503,
          );
        }
        return status === "cancelled" ? "cancelled-finalized" : "scheduled";
      });
    }
    case "unsnooze":
      if (operation.moveToInbox) {
        for (const threadId of operation.threadIds) {
          await beforeImmediateWrite();
          await modifyThread(input.connection, threadId, ["INBOX"], []);
          await deleteDurableThreadMetadata({
            ownerEmail: input.scope.ownerEmail,
            accountEmail: input.scope.accountEmail,
            threadId,
          });
        }
      }
      await cancelScheduledSnoozes(input.scope, operation.threadIds);
      return "completed";
    case "send": {
      if (!input.sendOperation) {
        throw outboxError(
          "The browser send payload has expired. Re-create the send request.",
          "gmail_outbox_payload_expired",
          410,
        );
      }
      if (input.sendOperation.expectedDraft) {
        const expected = input.sendOperation.expectedDraft;
        // Sending consumes the draft, so only its own cached row predates the send.
        await removeDurableDraft({
          ownerEmail: input.scope.ownerEmail,
          accountEmail: input.scope.accountEmail,
          draftId: expected.id,
        });
        const draft = invalidGmailPayload(
          z
            .object({
              id: z.string(),
              message: z.object({ id: z.string() }).passthrough(),
            })
            .passthrough(),
          await requestGmailJson(
            input.connection,
            `/users/me/drafts/${encodeURIComponent(expected.id)}`,
            { format: "metadata", fields: "id,message(id)" },
            16 * 1024,
          ),
        );
        if (draft.id !== expected.id || draft.message.id !== expected.messageId)
          throw new GmailReadError(
            "This draft changed elsewhere. Reopen it before sending.",
            "gmail_draft_conflict",
            409,
          );
      }
      if (input.sendOperation.from) {
        const sender = input.sendOperation.from.toLowerCase();
        const aliases = await listGmailSendAsForConnection(input.connection);
        if (
          !aliases.some(
            (alias) => alias.active && alias.email.toLowerCase() === sender,
          )
        )
          throw new GmailReadError(
            "This sender address is not available for the connected account.",
            "gmail_sender_unavailable",
            422,
          );
      }
      const preSendMessageIds =
        input.sendOperation.captureReminderBaseline &&
        input.sendOperation.threadId
          ? (
              await readThreadMessageIdsMirrorFirst(
                input.connection,
                input.scope,
                input.sendOperation.threadId,
              )
            ).map((message) => message.id)
          : [];
      if (input.sendOperation.expectedDraft) {
        await claimStagedDraftSend({
          ...input.scope,
          draftId: input.sendOperation.expectedDraft.id,
          mutationId: input.row.clientMutationId,
        });
      }
      const started = await markSendStarted(input.scope, input.row);
      if (!started) {
        throw outboxError(
          "The Gmail operation lost its processing lease.",
          "gmail_outbox_unavailable",
          503,
        );
      }
      input.onSendStarted();
      const sendOperation = input.sendOperation;
      const dispatch = () =>
        requestGmailJson(
          input.connection,
          "/users/me/messages/send",
          {},
          32 * 1024,
          {
            method: "POST",
            body: {
              raw: createGmailRawMessage(
                sendOperation,
                outboxSendMessageId(input.row.id),
              ),
              ...(sendOperation.threadId
                ? { threadId: sendOperation.threadId }
                : {}),
            },
          },
        );
      const result =
        input.foregroundSend || isProviderInteractiveScope(true)
          ? await dispatch()
          : await runWithRequestContext(
              {
                ...getRequestContext(),
                run: { ...getRequestContext()?.run, isBackgroundWorker: true },
              },
              dispatch,
            );
      if (
        !result ||
        typeof result !== "object" ||
        typeof (result as Record<string, unknown>).id !== "string"
      ) {
        throw outboxError(
          "Gmail may have received this message, but did not confirm it.",
          "gmail_outbox_unavailable",
          502,
        );
      }
      const threadId = (result as Record<string, unknown>).threadId;
      if (
        typeof threadId === "string" &&
        threadId.length > 0 &&
        threadId.length <= 256
      )
        input.onSendThread(threadId);
      const messageId = (result as Record<string, unknown>).id;
      if (
        typeof messageId === "string" &&
        messageId.length > 0 &&
        messageId.length <= 256
      )
        input.onSendMetadata(
          messageId,
          input.sendOperation.captureReminderBaseline
            ? preSendMessageIds
            : undefined,
        );
      return "completed";
    }
  }
}

async function cancelCandidate(
  scope: OutboxScope,
  row: OutboxRow,
  errorCode: string,
): Promise<boolean> {
  const now = Date.now();
  const updated = await getDb()
    .update(mailGmailOutbox)
    .set({
      status: "cancelled",
      claimId: null,
      claimExpiresAt: null,
      lastErrorCode: errorCode,
      updatedAt: nextOutboxUpdateAt(now),
    })
    .where(
      and(
        eq(mailGmailOutbox.id, row.id),
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        eq(mailGmailOutbox.status, row.status),
        inArray(mailGmailOutbox.status, ["queued", "scheduled"]),
        or(
          isNull(mailGmailOutbox.claimId),
          lte(mailGmailOutbox.claimExpiresAt, now),
        ),
      ),
    )
    .returning({ id: mailGmailOutbox.id });
  return updated.length > 0;
}

/**
 * Rows nothing is tracking any more. The browser flushes only the mutation ids it still holds, so an
 * operation queued by a closed tab, an older session or a past deploy never runs again; it just blocks
 * later writes for the same conversation through the ordered claim. Anything never attempted and older
 * than the horizon is retired instead of being kept forever.
 */
const STALE_QUEUED_ROW_MS = 60 * 60 * 1000;

async function retireStaleQueuedRows(
  scope: OutboxScope,
  connectionId: string,
): Promise<void> {
  const cutoff = Date.now() - STALE_QUEUED_ROW_MS;
  try {
    await getDb()
      .update(mailGmailOutbox)
      .set({
        status: "cancelled",
        lastErrorCode: "gmail_outbox_expired",
        updatedAt: nextOutboxUpdateAt(),
      })
      .where(
        and(
          eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
          eq(mailGmailOutbox.accountEmail, scope.accountEmail),
          eq(mailGmailOutbox.connectionId, connectionId),
          eq(mailGmailOutbox.status, "queued"),
          eq(mailGmailOutbox.attemptCount, 0),
          or(
            isNull(mailGmailOutbox.lastErrorCode),
            ne(mailGmailOutbox.lastErrorCode, "gmail_background_deferred"),
          ),
          lt(mailGmailOutbox.createdAt, cutoff),
        ),
      );
  } catch (error) {
    // Cleanup must never fail a flush that could otherwise succeed.
    console.warn({
      event: "mail_outbox_retire_stale_failed",
      reason: postgresErrorCode(error) ?? "unknown",
    });
  }
}

/**
 * Requested rows that never became candidates, each with the earlier operation holding it. A blocked
 * request used to come back as nothing at all, so the caller could not tell a write that had not
 * started yet from one that was silently dropped.
 */
async function findBlockedRequests(
  scope: OutboxScope,
  requestedIds: readonly string[],
  results: readonly FlushGmailOutboxResult["results"][number][],
): Promise<Array<{ clientMutationId: string; blockedBy: string | null }>> {
  const answered = new Set(results.map((item) => item.clientMutationId));
  const missing = [...new Set(requestedIds)].filter((id) => !answered.has(id));
  if (!missing.length) return [];
  const pending = await getDb()
    .select({
      clientMutationId: mailGmailOutbox.clientMutationId,
      status: mailGmailOutbox.status,
      createdAt: mailGmailOutbox.createdAt,
      id: mailGmailOutbox.id,
      payload: mailGmailOutbox.payload,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
        eq(mailGmailOutbox.accountEmail, scope.accountEmail),
        inArray(mailGmailOutbox.status, ["queued", "processing"]),
      ),
    )
    .orderBy(asc(mailGmailOutbox.createdAt));
  const threadsOf = (payload: unknown): string[] => {
    const list = (payload as { threadIds?: unknown } | null)?.threadIds;
    return Array.isArray(list)
      ? list.filter((id): id is string => typeof id === "string")
      : [];
  };
  const blocked: Array<{ clientMutationId: string; blockedBy: string | null }> =
    [];
  for (const clientMutationId of missing) {
    const row = pending.find(
      (item) => item.clientMutationId === clientMutationId,
    );
    // A row another worker is writing is not waiting on anything; only a still-queued one is blocked.
    if (!row || row.status !== "queued") continue;
    const threads = threadsOf(row.payload);
    const blocker = pending.find(
      (item) =>
        item.clientMutationId !== clientMutationId &&
        (item.createdAt < row.createdAt ||
          (item.createdAt === row.createdAt && item.id < row.id)) &&
        (threadsOf(item.payload).length === 0 ||
          threadsOf(item.payload).some((id) => threads.includes(id))),
    );
    blocked.push({
      clientMutationId,
      blockedBy: blocker?.clientMutationId ?? null,
    });
  }
  return blocked;
}

export async function flushGmailOutbox(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationIds?: string[];
  clientSendMutationIds?: string[];
  clientSendOperations?: Array<{
    clientMutationId: string;
    operation: GmailSendOperation;
  }>;
}): Promise<FlushGmailOutboxResult> {
  const ownerEmail = checkedEmail(input.ownerEmail);
  const accountEmail = checkedEmail(input.accountEmail);
  const scope = { ownerEmail, accountEmail };
  const logEmptyFlush = (stage: "no_runnable_rows" | "no_committed_result") => {
    if (!input.clientMutationIds?.length) return;
    try {
      console.info({
        event: "mail_outbox_flush_empty",
        stage,
        requestedCount: Math.min(
          input.clientMutationIds.length,
          MAX_FLUSH_BATCH,
        ),
      });
    } catch {
      // Diagnostics must not change outbox behavior.
    }
  };
  const sendOperations = new Map(
    (input.clientSendOperations ?? []).map(
      ({ clientMutationId, operation }) => [clientMutationId, operation],
    ),
  );
  if (sendOperations.size !== (input.clientSendOperations ?? []).length) {
    throw outboxError(
      "A send operation was provided more than once.",
      "gmail_outbox_unavailable",
      400,
    );
  }
  const clientSendMutationIds = [...new Set(input.clientSendMutationIds ?? [])];
  if (
    clientSendMutationIds.length !==
      (input.clientSendMutationIds ?? []).length ||
    [...sendOperations.keys()].some((id) => !clientSendMutationIds.includes(id))
  ) {
    throw outboxError(
      "The send reconciliation list is invalid.",
      "gmail_outbox_unavailable",
      400,
    );
  }

  const readConnection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  if (clientSendMutationIds.length) {
    const foregroundMarkers = await getDb()
      .select({ id: mailGmailOutbox.id })
      .from(mailGmailOutbox)
      .where(
        and(
          eq(mailGmailOutbox.ownerEmail, ownerEmail),
          eq(mailGmailOutbox.accountEmail, accountEmail),
          eq(mailGmailOutbox.foregroundSend, true),
          inArray(mailGmailOutbox.clientMutationId, clientSendMutationIds),
        ),
      )
      .limit(1);
    // A Send action owns its marker end to end; a flush never dispatches it.
    if (foregroundMarkers.length)
      throw outboxError(
        "This message is already being sent.",
        "gmail_outbox_unavailable",
        409,
      );
  }
  const requestedIds = input.clientMutationIds;
  let flushIds = requestedIds;
  let bypassOrderedClaim = false;
  // A flush started on a conversation forwards earlier queued changes to it:
  // a change the browser no longer tracks (a mark-read from opening it) would
  // otherwise hold the ordered claim, and every later archive there would stay
  // queued until the row goes stale an hour later.
  if (requestedIds !== undefined && requestedIds.length > 0) {
    const closure = await collectEarlierOverlappingIds(
      scope,
      readConnection.id,
      requestedIds,
    );
    if (closure.ids.length > requestedIds.length && !closure.blocked) {
      flushIds = closure.ids;
      bypassOrderedClaim = true;
    }
  }
  if (bypassOrderedClaim && flushIds) {
    const forwardedIds = flushIds.filter(
      (id) => !(requestedIds ?? []).includes(id),
    );
    if (forwardedIds.length) {
      try {
        console.info({
          event: "mail_outbox_flush_forwarded",
          forwardedIds,
          requestedIds: [...(requestedIds ?? [])],
        });
      } catch {
        // Diagnostics must not change outbox behavior.
      }
    }
  }
  // A row that has never been attempted and is hours old is stale intent: the app only ever flushes the
  // ids it still holds locally, so a row nothing tracks can sit queued forever - and the ordered claim
  // then refuses every later write for the same conversation. Retire those before selecting, so they
  // stop blocking. A row that was attempted keeps its retry history and is left alone.
  await retireStaleQueuedRows(scope, readConnection.id);
  // A requested row that never becomes a candidate is invisible to the caller: it just stays queued
  // and the row comes back without a reason. Say plainly which earlier operation is holding it.
  const results = await recoverExpiredClaims(scope, flushIds);
  const reported = () =>
    requestedIds === undefined
      ? results
      : results.filter((item) => requestedIds.includes(item.clientMutationId));
  const candidateConditions = [
    eq(mailGmailOutbox.ownerEmail, ownerEmail),
    eq(mailGmailOutbox.accountEmail, accountEmail),
    inArray(mailGmailOutbox.status, ["queued", "scheduled"]),
    lte(mailGmailOutbox.nextAttemptAt, Date.now()),
    ...(bypassOrderedClaim ? [] : [readyForOrderedClaim(getDb())]),
    ...(flushIds === undefined
      ? []
      : [inArray(mailGmailOutbox.clientMutationId, flushIds)]),
    clientSendMutationIds.length
      ? or(
          ne(mailGmailOutbox.operationType, "send"),
          inArray(mailGmailOutbox.clientMutationId, clientSendMutationIds),
        )!
      : ne(mailGmailOutbox.operationType, "send"),
  ];
  const candidates = await getDb()
    .select()
    .from(mailGmailOutbox)
    .where(and(...candidateConditions))
    .orderBy(asc(mailGmailOutbox.createdAt), asc(mailGmailOutbox.id))
    .limit(MAX_FLUSH_BATCH);

  const runnable: OutboxRow[] = [];
  for (const candidate of candidates) {
    if (candidate.connectionId !== readConnection.id) {
      if (await cancelCandidate(scope, candidate, "gmail_connection_changed")) {
        results.push({
          outboxId: candidate.id,
          clientMutationId: candidate.clientMutationId,
          status: "cancelled",
          errorCode: "gmail_connection_changed",
        });
      }
      continue;
    }
    if (
      candidate.operationType === "send" &&
      clientSendMutationIds.includes(candidate.clientMutationId) &&
      !sendOperations.has(candidate.clientMutationId)
    ) {
      if (
        await cancelCandidate(scope, candidate, "gmail_client_payload_expired")
      ) {
        results.push({
          outboxId: candidate.id,
          clientMutationId: candidate.clientMutationId,
          status: "cancelled",
          errorCode: "gmail_client_payload_expired",
        });
      }
      continue;
    }
    runnable.push(candidate);
  }

  if (runnable.length === 0) {
    const empty = reported();
    if (empty.length === 0) logEmptyFlush("no_runnable_rows");
    const blocked = requestedIds
      ? await findBlockedRequests(scope, requestedIds, empty)
      : [];
    return {
      processed: empty.length,
      results: empty,
      ...(blocked.length ? { blocked } : {}),
    };
  }

  const connection = await requireMail2GmailWriteConnection(
    ownerEmail,
    accountEmail,
  );
  if (connection.id !== readConnection.id) {
    throw outboxError(
      "The selected Gmail connection changed while processing the outbox.",
      "gmail_outbox_unavailable",
      409,
    );
  }

  const preClaimed = new Map<
    string,
    { row: OutboxRow; stopHeartbeat: () => void }
  >();
  const coalesced: CoalescedWrites = {
    done: new Map(),
    failure: new Map(),
    calls: 0,
    messageIds: 0,
  };
  if (!bypassOrderedClaim) {
    const plain: Array<{
      id: string;
      write: NonNullable<ReturnType<typeof plainLabelWrite>>;
    }> = [];
    for (const candidate of runnable) {
      const write = plainLabelWrite(candidate.operationType, candidate.payload);
      if (!write) continue;
      const row = await claimRow(scope, candidate);
      if (!row) continue;
      preClaimed.set(candidate.id, {
        row,
        stopHeartbeat: startClaimHeartbeat(scope, row),
      });
      plain.push({ id: candidate.id, write });
    }
    const batchable =
      plain.reduce((sum, { write }) => sum + write.threadIds.length, 0) >=
      MIN_COALESCED_BATCH_THREADS;
    const outcome = await coalescePlainLabelWrites({
      rows: batchable ? plain : [],
      readMirror: (threadId) =>
        readMirrorThreadMessages({ ...scope, threadId }),
      send: async (rowIds, body) => {
        await Promise.all(
          rowIds.map((id) => {
            const claimed = preClaimed.get(id);
            return claimed
              ? renewClaimBeforeWrite(scope, claimed.row)
              : Promise.resolve();
          }),
        );
        await requestGmailJson(
          connection,
          "/users/me/messages/batchModify",
          {},
          32 * 1024,
          { method: "POST", body },
        );
      },
    }).catch((error: unknown) => {
      const failure = error instanceof Error ? error : new Error(String(error));
      for (const { id } of plain) coalesced.failure.set(id, failure);
      return coalesced;
    });
    for (const [id, threads] of outcome.done) coalesced.done.set(id, threads);
    for (const [id, error] of outcome.failure) coalesced.failure.set(id, error);
    coalesced.calls = outcome.calls;
    coalesced.messageIds = outcome.messageIds;
    if (coalesced.calls > 0) {
      console.info({
        event: "mail_outbox_coalesced",
        rows: coalesced.done.size,
        threads: [...coalesced.done.values()].reduce(
          (sum, threads) => sum + threads.size,
          0,
        ),
        messageIds: coalesced.messageIds,
        gmailCalls: coalesced.calls,
        quotaUnits: coalesced.calls * gmailQuotaUnits("messages.batchModify"),
      });
    }
  }

  for (const candidate of runnable) {
    const pre = preClaimed.get(candidate.id);
    const row = pre?.row ?? (await claimRow(scope, candidate));
    if (!row) continue;
    const stopHeartbeat = pre?.stopHeartbeat ?? startClaimHeartbeat(scope, row);
    let sendStarted = false;
    let sentThreadId: string | undefined;
    let sendMetadata:
      | { sentMessageId: string; preSendMessageIds?: string[] }
      | undefined;
    try {
      const sendOperation = sendOperations.get(row.clientMutationId);
      const coalescedFailure = coalesced.failure.get(row.id);
      const status = await applyOperation({
        connection,
        row,
        scope,
        ...(sendOperation !== undefined ? { sendOperation } : {}),
        batch: {
          done: coalesced.done.get(row.id) ?? new Set<string>(),
          ...(coalescedFailure ? { failure: coalescedFailure } : {}),
        },
        onSendStarted: () => {
          sendStarted = true;
        },
        onSendThread: (threadId) => {
          sentThreadId = threadId;
        },
        onSendMetadata: (sentMessageId, preSendMessageIds) => {
          sendMetadata = {
            sentMessageId,
            ...(preSendMessageIds !== undefined ? { preSendMessageIds } : {}),
          };
        },
      });
      if (status === "cancelled-finalized") {
        results.push({
          outboxId: row.id,
          clientMutationId: row.clientMutationId,
          status: "cancelled",
        });
        continue;
      }
      if (row.operationType === "snooze" && status === "scheduled") {
        results.push({
          outboxId: row.id,
          clientMutationId: row.clientMutationId,
          status: "scheduled",
          nextAttemptAt: Date.parse((row.payload as { until: string }).until),
        });
        continue;
      }
      let finalStatus = status;
      const payload = row.payload as {
        type?: string;
        phase?: string;
        replyRule?: string;
      } | null;
      const committed =
        status === "completed" &&
        payload?.type === "snooze" &&
        payload.phase === "restore" &&
        payload.replyRule === "if-no-reply"
          ? await getDb().transaction(async (db) => {
              const [current] = await db
                .select({ payload: mailGmailOutbox.payload })
                .from(mailGmailOutbox)
                .where(
                  and(
                    eq(mailGmailOutbox.id, row.id),
                    eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
                    eq(mailGmailOutbox.accountEmail, scope.accountEmail),
                    eq(mailGmailOutbox.status, "processing"),
                    eq(mailGmailOutbox.claimId, row.claimId!),
                  ),
                )
                .for("update");
              if (!current?.payload) return false;
              if (current.payload.replyObserved === true)
                finalStatus = "cancelled";
              return updateClaim({
                scope,
                row,
                db,
                patch: {
                  status: finalStatus,
                  lastErrorCode: null,
                  sendStartedAt: null,
                },
              });
            })
          : await updateClaim({
              scope,
              row,
              patch: { status, lastErrorCode: null, sendStartedAt: null },
            });
      if (!committed) continue;
      results.push({
        outboxId: row.id,
        clientMutationId: row.clientMutationId,
        status: finalStatus,
        ...(sentThreadId ? { sentThreadId } : {}),
        ...(sendMetadata ? { sentMessageId: sendMetadata.sentMessageId } : {}),
        ...(sendMetadata?.preSendMessageIds !== undefined
          ? { preSendMessageIds: sendMetadata.preSendMessageIds }
          : {}),
      });
    } catch (error) {
      const errorCode = safeErrorCode(error);
      // A pause refuses before any request leaves, like a background
      // deferral: hold the write for resume instead of failing it.
      const deferred =
        error instanceof GmailReadError &&
        (error.errorCode === "gmail_background_deferred" ||
          error.errorCode === "gmail_paused");
      if (
        row.operationType === "send" &&
        sendStarted &&
        !deferred &&
        !(error instanceof GmailSendRejection)
      ) {
        const committed = await updateClaim({
          scope,
          row,
          patch: {
            status: "uncertain",
            lastErrorCode: "gmail_send_result_uncertain",
            sendStartedAt: null,
          },
        });
        if (!committed) continue;
        results.push({
          outboxId: row.id,
          clientMutationId: row.clientMutationId,
          status: "uncertain",
          errorCode: "gmail_send_result_uncertain",
        });
        continue;
      }

      const restoringSnooze =
        row.operationType === "snooze" && row.payload?.phase === "restore";
      let retryStartedAt = row.createdAt;
      if (restoringSnooze && typeof row.payload?.until === "string") {
        const wakeAt = Date.parse(row.payload.until);
        if (wakeAt > retryStartedAt) retryStartedAt = wakeAt;
      }
      const retryable =
        deferred ||
        (!(error instanceof GmailSendRejection) &&
          isRetryable(error) &&
          (row.operationType === "send"
            ? row.attemptCount < FAST_RETRY_ATTEMPTS
            : Date.now() - retryStartedAt < MAX_ROW_AGE_MS));
      const providerDelay =
        error instanceof GmailReadError &&
        typeof error.retryAfterMs === "number" &&
        error.retryAfterMs > 0
          ? Math.min(error.retryAfterMs, MAX_PROVIDER_RETRY_DELAY_MS)
          : 0;
      const nextAttemptAt = deferred
        ? Date.now() + (error.retryAfterMs ?? 60_000)
        : retryable
          ? Math.max(retryAt(row.attemptCount), Date.now() + providerDelay)
          : undefined;
      const refused =
        row.attemptCount <= 1 &&
        (errorCode === "auto_archive_rule_changed" ||
          errorCode === "auto_archive_thread_changed")
          ? "cancelled"
          : "failed";
      const status = retryable
        ? restoringSnooze
          ? "scheduled"
          : "queued"
        : refused;
      const committed = await updateClaim({
        scope,
        row,
        patch: {
          status,
          ...(deferred ? { attemptCount: row.attemptCount - 1 } : {}),
          ...(nextAttemptAt ? { nextAttemptAt } : {}),
          lastErrorCode: errorCode,
          sendStartedAt: null,
        },
      });
      if (!committed) continue;
      results.push({
        outboxId: row.id,
        clientMutationId: row.clientMutationId,
        status: retryable ? "retrying" : refused,
        ...(nextAttemptAt ? { nextAttemptAt } : {}),
        errorCode,
      });
    } finally {
      stopHeartbeat();
    }
  }

  const finalResults = reported();
  if (finalResults.length === 0) logEmptyFlush("no_committed_result");
  const blocked = requestedIds
    ? await findBlockedRequests(scope, requestedIds, finalResults)
    : [];
  return {
    processed: finalResults.length,
    results: finalResults,
    ...(blocked.length ? { blocked } : {}),
  };
}

const MAX_DUE_MAILBOXES_PER_SWEEP = 10;
/** Mailboxes flushed at once by the retry sweep; each mailbox stays ordered. */
export const OUTBOX_SWEEP_WORKERS = 4;
/** Longest provider Retry-After the queue honours before its own backoff resumes. */
const MAX_PROVIDER_RETRY_DELAY_MS = 15 * 60_000;

/**
 * Retries queued changes whose backoff has elapsed, without a person touching
 * the conversation. Sends are never swept (they flush only with the client's
 * payload), and a row that may already have reached Gmail stays `uncertain`.
 * Rows are claimed through the same compare-and-set path as a foreground flush.
 * Up to `OUTBOX_SWEEP_WORKERS` mailboxes flush in parallel; rows within one
 * mailbox keep their ordered claim.
 */
export async function flushDueGmailOutbox(input: {
  runAs: <T>(ownerEmail: string, work: () => Promise<T>) => Promise<T>;
  signal?: AbortSignal;
  limit?: number;
}): Promise<{ processed: number; exhausted: number }> {
  const summary = { processed: 0, exhausted: 0 };
  const now = Date.now();
  const exhausted = await getDb()
    .update(mailGmailOutbox)
    .set({
      status: "failed",
      lastErrorCode: "gmail_outbox_retries_exhausted",
      updatedAt: nextOutboxUpdateAt(now),
    })
    .where(
      and(
        eq(mailGmailOutbox.status, "queued"),
        ne(mailGmailOutbox.operationType, "send"),
        lte(mailGmailOutbox.createdAt, now - MAX_ROW_AGE_MS),
        lte(mailGmailOutbox.nextAttemptAt, now),
      ),
    )
    .returning({ id: mailGmailOutbox.id });
  summary.exhausted = exhausted.length;
  const mailboxes = await getDb()
    .selectDistinct({
      ownerEmail: mailGmailOutbox.ownerEmail,
      accountEmail: mailGmailOutbox.accountEmail,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        ne(mailGmailOutbox.operationType, "send"),
        or(
          and(
            inArray(mailGmailOutbox.status, ["queued", "scheduled"]),
            lte(mailGmailOutbox.nextAttemptAt, now),
          ),
          and(
            eq(mailGmailOutbox.status, "processing"),
            lte(mailGmailOutbox.claimExpiresAt, now),
          ),
        ),
      ),
    )
    .limit(input.limit ?? MAX_DUE_MAILBOXES_PER_SWEEP);
  const failures: unknown[] = [];
  const pending = [...mailboxes];
  const worker = async () => {
    for (
      let next = pending.shift();
      next && !input.signal?.aborted;
      next = pending.shift()
    ) {
      const { ownerEmail, accountEmail } = next;
      try {
        const result = await input.runAs(ownerEmail, () =>
          flushGmailOutbox({ ownerEmail, accountEmail }),
        );
        summary.processed += result.processed;
      } catch (error) {
        failures.push(error);
      }
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(OUTBOX_SWEEP_WORKERS, pending.length) },
      worker,
    ),
  );
  if (failures.length > 0) {
    // The aggregate alone hid which mailboxes failed and why, so every sweep
    // logged the same opaque line. Name each failure by its typed code only (no
    // addresses), so the cause of a stuck queue is readable from the log.
    const codes = failures.map((error) =>
      error instanceof GmailReadError
        ? error.errorCode
        : error instanceof Error
          ? error.name
          : "unknown",
    );
    console.error("[mail2] Gmail outbox retry sweep failures", {
      mailboxes: mailboxes.length,
      failed: failures.length,
      codes,
    });
    throw new AggregateError(
      failures,
      `Gmail outbox retry sweep incomplete (${failures.length}/${mailboxes.length} mailboxes: ${[...new Set(codes)].join(", ")})`,
    );
  }
  return summary;
}

const FOREGROUND_SEND_RETRYABLE_CODES: ReadonlySet<string> = new Set([
  "gmail_background_deferred",
  "gmail_paused",
  "gmail_rate_limited",
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_connection_lookup_failed",
  "gmail_outbox_unavailable",
]);

/** One current Send action owns one marker; the dispatcher never receives its payload. */
export async function sendGmailMessageForeground(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  message: Omit<GmailSendOperation, "type" | "captureReminderBaseline">;
  captureReminderBaseline?: boolean;
}) {
  const scope = {
    ownerEmail: checkedEmail(input.ownerEmail),
    accountEmail: checkedEmail(input.accountEmail),
  };
  const connection = await requireMail2GmailWriteConnection(
    scope.ownerEmail,
    scope.accountEmail,
  );
  const queued = await enqueueGmailOutbox({
    ...scope,
    clientMutationId: input.clientMutationId,
    expectedConnectionId: connection.id,
    operation: { type: "send" },
    foregroundSend: true,
  });
  if (queued.deduplicated)
    await recoverExpiredClaims(scope, [input.clientMutationId]);
  const existing = await findMutation({
    ...scope,
    clientMutationId: input.clientMutationId,
  });
  if (!existing)
    throw outboxError(
      "The Gmail send status could not be confirmed.",
      "gmail_outbox_unavailable",
      503,
    );
  let targetRow = existing;
  if (queued.deduplicated) {
    if (existing.status === "completed")
      return {
        ...queued,
        status: "completed" as const,
        result: {
          outboxId: queued.outboxId,
          clientMutationId: input.clientMutationId,
          status: "completed" as const,
          sentThreadId: undefined,
          sentMessageId: undefined,
          preSendMessageIds: undefined,
        },
      };
    if (
      existing.status === "failed" &&
      existing.sendStartedAt === null &&
      existing.lastErrorCode !== null &&
      FOREGROUND_SEND_RETRYABLE_CODES.has(existing.lastErrorCode)
    ) {
      const now = Date.now();
      const [requeued] = await getDb()
        .update(mailGmailOutbox)
        .set({
          status: "queued",
          nextAttemptAt: now,
          claimId: null,
          claimExpiresAt: null,
          lastErrorCode: null,
          updatedAt: nextOutboxUpdateAt(now),
        })
        .where(
          and(
            eq(mailGmailOutbox.id, existing.id),
            eq(mailGmailOutbox.ownerEmail, scope.ownerEmail),
            eq(mailGmailOutbox.accountEmail, scope.accountEmail),
            eq(mailGmailOutbox.status, "failed"),
            isNull(mailGmailOutbox.sendStartedAt),
          ),
        )
        .returning();
      if (requeued) {
        targetRow = requeued;
      } else {
        fail("The Gmail send status could not be confirmed.", {
          errorCode: existing.lastErrorCode,
          statusCode:
            existing.lastErrorCode === "gmail_rate_limited" ? 429 : 409,
        });
      }
    } else {
      fail("The Gmail send status could not be confirmed.", {
        errorCode:
          existing.status === "uncertain"
            ? "gmail_send_result_uncertain"
            : ["queued", "processing", "scheduled"].includes(existing.status)
              ? "gmail_send_in_progress"
              : (existing.lastErrorCode ?? "gmail_outbox_unavailable"),
        statusCode: existing.lastErrorCode === "gmail_rate_limited" ? 429 : 409,
      });
    }
  }
  const row = await claimRow(scope, targetRow);
  if (!row) {
    await cancelCandidate(scope, targetRow, "gmail_outbox_unavailable");
    throw outboxError(
      "The Gmail send status could not be confirmed.",
      "gmail_outbox_unavailable",
      409,
    );
  }
  const stopHeartbeat = startClaimHeartbeat(scope, row);
  let sendStarted = false;
  let sentThreadId: string | undefined;
  let sentMessageId: string | undefined;
  let preSendMessageIds: string[] | undefined;
  try {
    await applyOperation({
      connection,
      row,
      scope,
      sendOperation: {
        type: "send",
        ...input.message,
        ...(input.captureReminderBaseline
          ? { captureReminderBaseline: true }
          : {}),
      },
      foregroundSend: true,
      onSendStarted: () => {
        sendStarted = true;
      },
      onSendThread: (id) => {
        sentThreadId = id;
      },
      onSendMetadata: (id, baseline) => {
        sentMessageId = id;
        preSendMessageIds = baseline;
      },
    });
    if (
      !(await updateClaim({
        scope,
        row,
        patch: {
          status: "completed",
          lastErrorCode: null,
          sendStartedAt: null,
        },
      }))
    )
      fail("The Gmail send status could not be confirmed.", {
        errorCode: "gmail_send_result_uncertain",
        statusCode: 409,
      });
    return {
      ...queued,
      status: "completed" as const,
      result: {
        outboxId: row.id,
        clientMutationId: input.clientMutationId,
        status: "completed" as const,
        sentThreadId,
        sentMessageId,
        preSendMessageIds,
      },
    };
  } catch (error) {
    // Gmail can refuse with a 429 before it accepts the message.
    const refused =
      error instanceof GmailReadError &&
      (error.errorCode === "gmail_rate_limited" ||
        error.errorCode === "gmail_background_deferred" ||
        error.errorCode === "gmail_paused");
    const uncertain =
      sendStarted && !refused && !(error instanceof GmailSendRejection);
    await updateClaim({
      scope,
      row,
      patch: {
        status: uncertain ? "uncertain" : "failed",
        lastErrorCode: uncertain
          ? "gmail_send_result_uncertain"
          : safeErrorCode(error),
        sendStartedAt: null,
      },
    });
    if (uncertain)
      fail("The Gmail send status could not be confirmed.", {
        errorCode: "gmail_send_result_uncertain",
        statusCode: 409,
      });
    throw error;
  } finally {
    stopHeartbeat();
  }
}
