import { fail } from "@agent-native/core/action";
import { getDecisionsStatus } from "@agent-native/core/decisions";

import type {
  AutoArchiveCounts,
  AutoArchivePreviewRow,
  AutoArchiveReason,
} from "../../shared/mail-auto-archive.js";
import {
  AUTO_ARCHIVE_CARD_THREADS,
  AUTO_ARCHIVE_PREVIEW_THREADS,
} from "../../shared/mail-auto-archive.js";
import { GmailReadError } from "./gmail-connection.js";
import { MAX_FLUSH_BATCH } from "./gmail-outbox.js";
import {
  autoArchivePromptIsStandard,
  checkAutoArchiveThread,
  type AutoArchiveThread,
} from "./mail-auto-archive-classify.js";
import {
  decideAutoArchiveThread,
  type AutoArchiveAiDecider,
} from "./mail-auto-archive-decide.js";
import {
  createAutoArchiveMailbox,
  newAutoArchiveMutationId,
  type AutoArchiveMailbox,
  type AutoArchiveThreadStub,
  type AutoArchiveWriteStatus,
} from "./mail-auto-archive-mailbox.js";
import {
  addAutoArchiveExclusions,
  autoArchiveDecisionKey,
  autoArchiveFingerprint,
  autoArchiveInstructions,
  finishAutoArchiveRun,
  getAutoArchiveRule,
  insertPendingAutoArchiveLog,
  isAutoArchiveRuleApproved,
  listUndoableAutoArchiveLog,
  listUnsettledAutoArchiveWrites,
  markAutoArchiveLogUndoing,
  markAutoArchiveWriteBlocked,
  readAutoArchiveAiBackoffs,
  readAutoArchiveDecisions,
  readHandledAutoArchiveThreads,
  recordAutoArchiveAiFailure,
  saveAutoArchiveDecision,
  setAutoArchiveLogStatus,
  setAutoArchiveScanCursor,
  startAutoArchiveRun,
  type AutoArchiveCachedDecision,
  type AutoArchiveRuleRow,
  type AutoArchiveUndoTarget,
} from "./mail-auto-archive-store.js";

export { AUTO_ARCHIVE_INTERVAL_MS } from "../../shared/mail-auto-archive.js";
export const AUTO_ARCHIVE_FAILURE_RETRY_MS = 15 * 60 * 1000;
const RUN_THREAD_LIMIT = 50;
const RUN_AI_LIMIT = 20;
const READ_CONCURRENCY = 5;
const AI_CONCURRENCY = 10;
// Automatic writes share the outbox with the owner's own archives and sends, so
// one run queues no more than one flush batch.
const RUN_WRITE_LIMIT = MAX_FLUSH_BATCH;
const BLOCKED_RETRY_MS = 15 * 60 * 1000;
// Codes that say the whole account, not one thread, cannot be written to now.
const ACCOUNT_STOP_CODES = new Set([
  "gmail_rate_limited",
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_write_scope_required",
  "gmail_reconnect_required",
  "gmail_connection_required",
  "gmail_connection_unavailable",
  "gmail_connection_changed",
]);

export type AutoArchiveDeps = {
  mailbox?: AutoArchiveMailbox;
  decider?: AutoArchiveAiDecider;
  signal?: AbortSignal;
  deadlineAt?: number;
};

function interrupted(deps: AutoArchiveDeps): boolean {
  return (
    deps.signal?.aborted === true ||
    (deps.deadlineAt !== undefined && Date.now() >= deps.deadlineAt)
  );
}

export type EvaluatedThread = AutoArchivePreviewRow & {
  latestMessageId: string;
  historyId: string;
  errorCode?: string;
};

type Evaluation = {
  rows: EvaluatedThread[];
  counts: AutoArchiveCounts;
  hasMore: boolean;
};

function errorCodeOf(error: unknown): string {
  return error instanceof GmailReadError ? error.errorCode : "unexpected_error";
}

function latestInboxMessage(thread: AutoArchiveThread) {
  const inbox = thread.messages.filter((message) =>
    message.labelIds.includes("INBOX"),
  );
  return inbox.at(-1) ?? thread.messages.at(-1)!;
}

function rowFor(
  thread: AutoArchiveThread,
  verdict: AutoArchivePreviewRow["verdict"],
  reason: AutoArchiveReason,
  decidedBy: AutoArchivePreviewRow["decidedBy"],
): EvaluatedThread {
  const latest = latestInboxMessage(thread);
  return {
    threadId: thread.threadId,
    latestMessageId: thread.messages.at(-1)!.id,
    historyId: thread.historyId,
    subject: latest.subject,
    fromName: latest.fromName,
    fromEmail: latest.fromEmail,
    verdict,
    reason,
    decidedBy,
  };
}

async function mapInBatches<T, R>(
  items: readonly T[],
  size: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    results.push(
      ...(await Promise.all(items.slice(start, start + size).map(run))),
    );
  }
  return results;
}

async function evaluateRule(
  rule: AutoArchiveRuleRow,
  options: {
    mailbox: AutoArchiveMailbox;
    decider: AutoArchiveAiDecider;
    stubs: AutoArchiveThreadStub[];
    hasMore: boolean;
    aiLimit: number;
    skipCachedKeeps: boolean;
    backOffAiFailures: boolean;
    includeHandled?: boolean;
    signal?: AbortSignal;
  },
): Promise<Evaluation> {
  const { mailbox, decider, signal, stubs, hasMore } = options;
  const fingerprint = autoArchiveDecisionKey(rule);
  const instructions = autoArchiveInstructions(rule);
  const excluded = new Set(rule.exclusions.map(({ threadId }) => threadId));
  const threadIds = stubs.map(({ threadId }) => threadId);
  const cached = await readAutoArchiveDecisions(
    rule.ownerEmail,
    rule.id,
    fingerprint,
    threadIds,
  );
  const handled = await readHandledAutoArchiveThreads(
    rule.ownerEmail,
    rule.id,
    threadIds,
  );
  const aiBackoffs = options.backOffAiFailures
    ? await readAutoArchiveAiBackoffs(
        rule.ownerEmail,
        rule.id,
        fingerprint,
        threadIds,
        Date.now(),
      )
    : new Set<string>();
  // A verdict holds only for the version it was made on. The listing's version
  // can lag the fetched thread, so the fetched one decides what counts.
  const cachedFor = (threadId: string, historyId: string) =>
    cached.get(`${threadId}:${historyId}`);
  const skipped = options.skipCachedKeeps
    ? stubs.filter(
        (stub) => cachedFor(stub.threadId, stub.historyId)?.verdict === "keep",
      )
    : [];
  const toRead = stubs.filter((stub) => !skipped.includes(stub));

  const reads = await mapInBatches(toRead, READ_CONCURRENCY, async (stub) => {
    try {
      return { stub, thread: await mailbox.readThread(stub.threadId) };
    } catch (error) {
      return { stub, errorCode: errorCodeOf(error) };
    }
  });

  const cache = (
    thread: AutoArchiveThread,
    decision: AutoArchiveCachedDecision,
    model?: { provider: string; model: string },
  ) =>
    saveAutoArchiveDecision({
      ownerEmail: rule.ownerEmail,
      ruleId: rule.id,
      fingerprint,
      threadId: thread.threadId,
      historyId: thread.historyId,
      decision,
      ...model,
    });

  const rows: EvaluatedThread[] = [];
  const askAi: Array<{ index: number; thread: AutoArchiveThread }> = [];
  for (const { stub, thread, errorCode } of reads) {
    signal?.throwIfAborted();
    if (!thread) {
      rows.push({
        threadId: stub.threadId,
        latestMessageId: "",
        historyId: stub.historyId,
        subject: "",
        fromName: "",
        fromEmail: "",
        verdict: "unclear",
        reason: "unreadable",
        decidedBy: "safety",
        errorCode,
      });
      continue;
    }
    const check = checkAutoArchiveThread(thread, {
      senders: rule.senders,
      matchMode: rule.matchMode,
      prompt: instructions,
    });
    if (check.outcome === "out_of_scope") continue;
    if (check.outcome === "keep") {
      rows.push(rowFor(thread, "keep", check.reason, check.decidedBy));
      await cache(thread, {
        verdict: "keep",
        reason: check.reason,
        decidedBy: check.decidedBy,
      });
      continue;
    }
    if (
      excluded.has(thread.threadId) ||
      (!options.includeHandled &&
        handled.has(`${thread.threadId}:${thread.messages.at(-1)?.id}`))
    ) {
      rows.push(rowFor(thread, "keep", "already_handled", "safety"));
      continue;
    }
    if (check.outcome === "archive") {
      rows.push(rowFor(thread, "archive", check.reason, check.decidedBy));
      continue;
    }
    const prior = cachedFor(thread.threadId, thread.historyId);
    if (prior) {
      rows.push(rowFor(thread, prior.verdict, prior.reason, prior.decidedBy));
      continue;
    }
    if (aiBackoffs.has(`${thread.threadId}:${thread.historyId}`)) {
      rows.push(rowFor(thread, "unclear", "ai_failed", "safety"));
      continue;
    }
    if (askAi.length >= options.aiLimit) {
      rows.push(rowFor(thread, "unclear", "ai_limit", "safety"));
      continue;
    }
    askAi.push({ index: rows.length, thread });
    rows.push(rowFor(thread, "unclear", "ai_failed", "safety"));
  }

  await mapInBatches(askAi, AI_CONCURRENCY, async ({ index, thread }) => {
    signal?.throwIfAborted();
    const decision = await decider({
      ownerEmail: rule.ownerEmail,
      prompt: instructions,
      thread,
      ...(signal !== undefined ? { signal } : {}),
    }).catch(() => ({ status: "failed" as const }));
    if (decision.status === "ok") {
      const verdict = decision.archive ? "archive" : "keep";
      const reason = decision.archive ? "ai_match" : "ai_keep";
      rows[index] = rowFor(thread, verdict, reason, "ai");
      await cache(
        thread,
        { verdict, reason, decidedBy: "ai" },
        { provider: decision.provider, model: decision.model },
      );
      return;
    }
    if (decision.status === "not_configured") {
      rows[index] = rowFor(thread, "unclear", "ai_not_configured", "safety");
      return;
    }
    await recordAutoArchiveAiFailure({
      ownerEmail: rule.ownerEmail,
      ruleId: rule.id,
      fingerprint,
      threadId: thread.threadId,
      historyId: thread.historyId,
    });
  });

  const count = (verdict: AutoArchivePreviewRow["verdict"]) =>
    rows.filter((row) => row.verdict === verdict).length;
  return {
    rows,
    hasMore,
    counts: {
      scanned: stubs.length,
      archive: count("archive"),
      keep: count("keep") + skipped.length,
      unclear: count("unclear"),
    },
  };
}

function presentRow(row: EvaluatedThread): AutoArchivePreviewRow {
  const {
    latestMessageId: _latest,
    historyId: _history,
    errorCode: _error,
    ...visible
  } = row;
  return visible;
}

// A preview with no in-scope messages never exercises the decision provider.
// Standard automated rules can still archive from headers alone.
export async function requireAutoArchiveSupport(rule: AutoArchiveRuleRow) {
  if (
    rule.matchMode === "automated" &&
    autoArchivePromptIsStandard(autoArchiveInstructions(rule), rule.senders)
  )
    return;

  const status = await getDecisionsStatus(rule.ownerEmail, {
    signal: AbortSignal.timeout(2_000),
  }).catch(() => undefined);
  const providers = status?.providers.filter(({ provider }) =>
    status.providerOrder.includes(provider),
  );
  if (providers?.some(({ status }) => status === "ready")) return;

  if (!providers || providers.some(({ status }) => status === "unknown")) {
    fail("Mail couldn't verify AI access for this rule. Try again.", {
      errorCode: "auto_archive_check_failed",
      statusCode: 503,
    });
  }
  fail(
    "This rule needs AI to identify matching emails. Set up AI for Mail before turning it on.",
    { errorCode: "auto_archive_ai_not_configured", statusCode: 409 },
  );
}

export async function evaluateAutoArchiveCard(
  rule: AutoArchiveRuleRow,
  deps: AutoArchiveDeps = {},
): Promise<{
  matches: EvaluatedThread[];
  counts: AutoArchiveCounts;
  hasMore: boolean;
}> {
  await requireAutoArchiveSupport(rule);
  const mailbox =
    deps.mailbox ??
    createAutoArchiveMailbox(rule.ownerEmail, rule.accountEmail);
  const { threads, hasMore } = await mailbox.listInbox({
    senders: rule.senders,
    limit: AUTO_ARCHIVE_CARD_THREADS,
  });
  const { rows, counts } = await evaluateRule(rule, {
    mailbox,
    decider: deps.decider ?? decideAutoArchiveThread,
    stubs: threads,
    hasMore,
    aiLimit: AUTO_ARCHIVE_CARD_THREADS,
    skipCachedKeeps: false,
    backOffAiFailures: false,
    includeHandled: true,
  });
  if (counts.unclear > 0 && counts.archive === 0) {
    fail("Mail could not check which emails this rule matches.", {
      errorCode: "auto_archive_check_failed",
      statusCode: 503,
    });
  }
  return {
    matches: rows.filter((row) => row.verdict === "archive"),
    counts,
    hasMore,
  };
}

export async function archiveApprovedMatches(
  rule: AutoArchiveRuleRow,
  matches: readonly EvaluatedThread[],
  counts: AutoArchiveCounts,
  deps: AutoArchiveDeps = {},
): Promise<{ archived: string[]; pending: number; failed: number }> {
  const mailbox =
    deps.mailbox ??
    createAutoArchiveMailbox(rule.ownerEmail, rule.accountEmail);
  const fingerprint = autoArchiveFingerprint(rule);
  const runId = await startAutoArchiveRun(rule, "manual");
  const archiveOne = async (
    row: EvaluatedThread,
  ): Promise<AutoArchiveWriteStatus> => {
    const clientMutationId = newAutoArchiveMutationId();
    const [claimed] = await insertPendingAutoArchiveLog(
      rule,
      runId,
      [
        {
          threadId: row.threadId,
          latestMessageId: row.latestMessageId,
          clientMutationId,
          subject: row.subject,
          fromName: row.fromName,
          fromEmail: row.fromEmail,
          reason: row.reason,
          decidedBy: row.decidedBy,
        },
      ],
      { again: true },
    );
    if (!claimed) return { status: "pending" };
    const result = await mailbox
      .archive(row.threadId, clientMutationId, {
        ruleId: rule.id,
        fingerprint,
        historyId: row.historyId,
      })
      .catch(
        (error): AutoArchiveWriteStatus => ({
          status: "failed",
          errorCode: errorCodeOf(error),
        }),
      );
    if (result.status === "blocked") {
      await markAutoArchiveWriteBlocked(
        rule.ownerEmail,
        clientMutationId,
        result.errorCode,
        Date.now() + BLOCKED_RETRY_MS,
      );
    }
    await settleWrite(rule.ownerEmail, clientMutationId, "archive", result);
    return result;
  };
  const archiveLatest = async (
    row: EvaluatedThread,
  ): Promise<AutoArchiveWriteStatus | undefined> => {
    const first = await archiveOne(row);
    if (
      first.status !== "failed" ||
      first.errorCode !== "auto_archive_thread_changed"
    )
      return first;
    const { rows } = await evaluateRule(rule, {
      mailbox,
      decider: deps.decider ?? decideAutoArchiveThread,
      stubs: [{ threadId: row.threadId, historyId: row.historyId }],
      hasMore: false,
      aiLimit: 1,
      skipCachedKeeps: false,
      backOffAiFailures: false,
      includeHandled: true,
    });
    const latest = rows[0];
    if (latest?.verdict === "archive") return archiveOne(latest);
    return latest?.verdict === "unclear" ? first : undefined;
  };
  const archived: string[] = [];
  let pending = 0;
  let failed = 0;
  let errorCode: string | null = null;
  const archiveRow = async (row: EvaluatedThread) => {
    const result = await archiveLatest(row).catch(
      (error): AutoArchiveWriteStatus => ({
        status: "failed",
        errorCode: errorCodeOf(error),
      }),
    );
    if (result?.status === "completed") archived.push(row.threadId);
    else if (result?.status === "failed") {
      failed += 1;
      errorCode ??= result.errorCode;
    } else if (result) pending += 1;
  };
  const [first, ...rest] = matches;
  if (first) await archiveRow(first);
  await mapInBatches(rest, READ_CONCURRENCY, archiveRow);
  await finishAutoArchiveRun(runId, {
    status:
      failed > 0 && archived.length === 0
        ? "failed"
        : failed + pending + counts.unclear > 0
          ? "partial"
          : "ok",
    scanned: counts.scanned,
    archived: archived.length,
    kept: counts.keep,
    unclear: counts.unclear,
    failed,
    errorCode,
  });
  return { archived, pending, failed };
}

export async function previewAutoArchiveRule(
  rule: AutoArchiveRuleRow,
  deps: AutoArchiveDeps = {},
): Promise<{
  rows: AutoArchivePreviewRow[];
  counts: AutoArchiveCounts;
  hasMore: boolean;
}> {
  const mailbox =
    deps.mailbox ??
    createAutoArchiveMailbox(rule.ownerEmail, rule.accountEmail);
  const { threads, hasMore } = await mailbox.listInbox({
    senders: rule.senders,
    limit: AUTO_ARCHIVE_PREVIEW_THREADS,
  });
  const evaluation = await evaluateRule(rule, {
    mailbox,
    decider: deps.decider ?? decideAutoArchiveThread,
    stubs: threads,
    hasMore,
    aiLimit: AUTO_ARCHIVE_PREVIEW_THREADS,
    skipCachedKeeps: false,
    backOffAiFailures: false,
    ...(deps.signal !== undefined ? { signal: deps.signal } : {}),
  });
  return {
    rows: evaluation.rows.map(presentRow),
    counts: evaluation.counts,
    hasMore: evaluation.hasMore,
  };
}

async function settleWrite(
  ownerEmail: string,
  clientMutationId: string,
  kind: "archive" | "undo",
  result: AutoArchiveWriteStatus,
): Promise<void> {
  if (result.status === "pending" || result.status === "blocked") return;
  if (result.status === "completed") {
    await setAutoArchiveLogStatus(
      ownerEmail,
      clientMutationId,
      kind === "archive" ? "archived" : "undone",
    );
    return;
  }
  await setAutoArchiveLogStatus(
    ownerEmail,
    clientMutationId,
    kind === "archive" ? "failed" : "undo_failed",
    result.errorCode,
  );
}

export type AutoArchiveReconcileSummary = {
  pending: number;
  stoppedBy: string | null;
};

function blockedStatus(error: unknown): AutoArchiveWriteStatus {
  if (error instanceof GmailReadError) {
    return { status: "blocked", errorCode: error.errorCode };
  }
  throw error;
}

/**
 * Settles writes that finished and, unless `retry` is false, tries the ones
 * still waiting. Finished writes need only read access. A write that cannot be
 * tried is marked blocked with its reason and left alone until its retry time,
 * and the first account-wide limit ends the retries for this call.
 */
export async function reconcileAutoArchiveWrites(
  ownerEmail: string,
  accountEmail: string,
  orgId: string | null,
  deps: AutoArchiveDeps & { retry?: boolean } = {},
): Promise<AutoArchiveReconcileSummary> {
  const unsettled = await listUnsettledAutoArchiveWrites(
    ownerEmail,
    accountEmail,
    orgId,
  );
  const summary: AutoArchiveReconcileSummary = { pending: 0, stoppedBy: null };
  if (unsettled.length === 0) return summary;
  const mailbox =
    deps.mailbox ?? createAutoArchiveMailbox(ownerEmail, accountEmail);
  let retries = 0;
  for (const { clientMutationId, status, nextRetryAt } of unsettled) {
    if (interrupted(deps)) {
      summary.stoppedBy ??= "run_interrupted";
      break;
    }
    const due = nextRetryAt === null || nextRetryAt <= Date.now();
    const mayRetry =
      deps.retry !== false &&
      due &&
      summary.stoppedBy === null &&
      retries < RUN_WRITE_LIMIT;
    if (mayRetry) retries += 1;
    const result = await (
      mayRetry
        ? mailbox.retryWrite(clientMutationId)
        : mailbox.writeStatus(clientMutationId)
    ).catch(blockedStatus);
    if (result.status === "blocked") {
      await markAutoArchiveWriteBlocked(
        ownerEmail,
        clientMutationId,
        result.errorCode,
        Date.now() + BLOCKED_RETRY_MS,
      );
      summary.stoppedBy ??= result.errorCode;
    }
    if (
      result.status === "pending" &&
      result.errorCode &&
      ACCOUNT_STOP_CODES.has(result.errorCode)
    ) {
      summary.stoppedBy ??= result.errorCode;
    }
    if (result.status === "pending" || result.status === "blocked") {
      summary.pending += 1;
    }
    await settleWrite(
      ownerEmail,
      clientMutationId,
      status === "pending" ? "archive" : "undo",
      result,
    );
  }
  return summary;
}

function runErrorCode(rows: readonly EvaluatedThread[]): string | null {
  const unclear = rows.find((row) => row.verdict === "unclear");
  if (!unclear) return null;
  return unclear.errorCode ?? unclear.reason;
}

// The first page is rescanned every run so new mail is seen quickly; one more
// page, resumed from where the last run stopped, keeps threads the rule kept
// from hiding older mail behind them.
async function listRunThreads(
  rule: AutoArchiveRuleRow,
  mailbox: AutoArchiveMailbox,
): Promise<{
  stubs: AutoArchiveThreadStub[];
  hasMore: boolean;
  nextCursor: string | null;
}> {
  const first = await mailbox.listInbox({
    senders: rule.senders,
    limit: RUN_THREAD_LIMIT,
  });
  const resumeAt = first.hasMore
    ? (rule.scanCursor ?? first.nextPageToken)
    : undefined;
  if (!resumeAt) {
    return { stubs: first.threads, hasMore: first.hasMore, nextCursor: null };
  }
  const next = await mailbox.listInbox({
    senders: rule.senders,
    limit: RUN_THREAD_LIMIT,
    pageToken: resumeAt,
  });
  const seen = new Set(first.threads.map(({ threadId }) => threadId));
  return {
    stubs: [
      ...first.threads,
      ...next.threads.filter(({ threadId }) => !seen.has(threadId)),
    ],
    hasMore: next.hasMore,
    nextCursor: next.nextPageToken ?? null,
  };
}

export async function runAutoArchiveRule(
  rule: AutoArchiveRuleRow,
  trigger: "schedule" | "manual",
  deps: AutoArchiveDeps = {},
): Promise<{ runId: string; ok: boolean }> {
  const runId = await startAutoArchiveRun(rule, trigger);
  const finishFailed = async (errorCode: string, scanned = 0, kept = 0) => {
    await finishAutoArchiveRun(runId, {
      status: "failed",
      scanned,
      archived: 0,
      kept,
      unclear: 0,
      failed: 0,
      errorCode,
    });
    return { runId, ok: false };
  };
  // A rule archives only as the owner previewed and turned it on; the row is
  // read again here because the one handed in may be stale.
  const approvedRule = async (): Promise<AutoArchiveRuleRow | string> => {
    const current = await getAutoArchiveRule(rule.ownerEmail, rule.id);
    if (!current?.enabled) return "rule_changed";
    if (autoArchiveDecisionKey(current) !== autoArchiveDecisionKey(rule)) {
      return "rule_changed";
    }
    return isAutoArchiveRuleApproved(current) ? current : "rule_not_previewed";
  };
  const approvedAtStart = await approvedRule();
  if (typeof approvedAtStart === "string") return finishFailed(approvedAtStart);

  const mailbox =
    deps.mailbox ??
    createAutoArchiveMailbox(rule.ownerEmail, rule.accountEmail);
  let listing: Awaited<ReturnType<typeof listRunThreads>>;
  let settled: AutoArchiveReconcileSummary;
  try {
    settled = await reconcileAutoArchiveWrites(
      rule.ownerEmail,
      rule.accountEmail,
      rule.orgId,
      {
        mailbox,
        ...(deps.signal !== undefined ? { signal: deps.signal } : {}),
        ...(deps.deadlineAt !== undefined
          ? { deadlineAt: deps.deadlineAt }
          : {}),
      },
    );
    listing = await listRunThreads(approvedAtStart, mailbox);
  } catch (error) {
    // A page token that no longer works would otherwise fail every run.
    await setAutoArchiveScanCursor(rule, null);
    return finishFailed(errorCodeOf(error));
  }
  const { nextCursor } = listing;
  let evaluation: Evaluation;
  try {
    evaluation = await evaluateRule(rule, {
      mailbox,
      decider: deps.decider ?? decideAutoArchiveThread,
      stubs: listing.stubs,
      hasMore: listing.hasMore,
      aiLimit: RUN_AI_LIMIT,
      skipCachedKeeps: true,
      backOffAiFailures: true,
      ...(deps.signal !== undefined ? { signal: deps.signal } : {}),
    });
  } catch (error) {
    return finishFailed(errorCodeOf(error));
  }

  const { rows, counts } = evaluation;
  const approvedNow = await approvedRule();
  if (typeof approvedNow === "string") {
    return finishFailed(approvedNow, counts.scanned, counts.scanned);
  }

  const fingerprint = autoArchiveFingerprint(rule);
  const matches = rows.filter((row) => row.verdict === "archive");
  let archived = 0;
  let failed = 0;
  let writeErrorCode: string | null = null;
  // Why this run stopped writing early, when it did. A backlog of unfinished
  // writes holds new ones back so the owner's own archives and sends are not
  // queued behind a large automatic batch.
  let heldBy: string | null =
    settled.stoppedBy ??
    (settled.pending >= RUN_WRITE_LIMIT ? "write_backlog" : null);
  let written = 0;
  let reached = 0;
  try {
    for (const row of matches) {
      if (heldBy) break;
      if (interrupted(deps)) {
        heldBy = "run_interrupted";
        break;
      }
      if (written >= RUN_WRITE_LIMIT) {
        heldBy = "write_limit";
        break;
      }
      reached += 1;
      const clientMutationId = newAutoArchiveMutationId();
      const [claimed] = await insertPendingAutoArchiveLog(rule, runId, [
        {
          threadId: row.threadId,
          latestMessageId: row.latestMessageId,
          clientMutationId,
          subject: row.subject,
          fromName: row.fromName,
          fromEmail: row.fromEmail,
          reason: row.reason,
          decidedBy: row.decidedBy,
        },
      ]);
      if (!claimed) continue;
      written += 1;
      const result = await mailbox
        .archive(row.threadId, clientMutationId, {
          ruleId: rule.id,
          fingerprint,
          historyId: row.historyId,
        })
        .catch(
          (error): AutoArchiveWriteStatus => ({
            status: "failed",
            errorCode: errorCodeOf(error),
          }),
        );
      if (result.status === "blocked") {
        await markAutoArchiveWriteBlocked(
          rule.ownerEmail,
          clientMutationId,
          result.errorCode,
          Date.now() + BLOCKED_RETRY_MS,
        );
      }
      await settleWrite(rule.ownerEmail, clientMutationId, "archive", result);
      if (result.status === "completed") archived += 1;
      if (result.status === "failed") {
        failed += 1;
        writeErrorCode ??= result.errorCode;
      }
      const stopCode =
        result.status === "blocked" ||
        result.status === "failed" ||
        result.status === "pending"
          ? result.errorCode
          : undefined;
      if (
        result.status === "blocked" ||
        (stopCode && ACCOUNT_STOP_CODES.has(stopCode))
      ) {
        heldBy = stopCode ?? "write_blocked";
      }
    }
  } catch (error) {
    return finishFailed(errorCodeOf(error), counts.scanned, counts.scanned);
  }

  // Matches this run never got to are deferred, not done. The scan position
  // stays where it was so the next run sees them again.
  const deferred = matches.length - reached;
  if (deferred === 0) await setAutoArchiveScanCursor(rule, nextCursor);
  const errorCode = writeErrorCode ?? heldBy ?? runErrorCode(rows);
  await finishAutoArchiveRun(runId, {
    status:
      failed > 0 && archived === 0
        ? "failed"
        : failed > 0 || counts.unclear > 0 || heldBy
          ? "partial"
          : "ok",
    scanned: counts.scanned,
    archived,
    kept: counts.keep,
    unclear: counts.unclear,
    failed,
    deferred,
    errorCode,
  });
  return { runId, ok: failed === 0 && heldBy === null };
}

export async function undoAutoArchive(
  ownerEmail: string,
  target: AutoArchiveUndoTarget,
  options: AutoArchiveDeps & { exclude?: boolean; feedback?: string } = {},
): Promise<{
  undone: number;
  pending: number;
  failed: number;
  updatedRuleIds?: string[];
}> {
  const { exclude = false, feedback, ...deps } = options;
  const rows = await listUndoableAutoArchiveLog(ownerEmail, target);
  const byAccount = new Map<string, typeof rows>();
  for (const row of rows) {
    byAccount.set(row.accountEmail, [
      ...(byAccount.get(row.accountEmail) ?? []),
      row,
    ]);
  }
  const totals = { undone: 0, pending: 0, failed: 0 };
  const restored: typeof rows = [];
  for (const [accountEmail, accountRows] of byAccount) {
    const mailbox =
      deps.mailbox ?? createAutoArchiveMailbox(ownerEmail, accountEmail);
    const clientMutationId = newAutoArchiveMutationId();
    await markAutoArchiveLogUndoing(
      ownerEmail,
      accountRows.map(({ id }) => id),
      clientMutationId,
    );
    const threadIds = [...new Set(accountRows.map((row) => row.threadId))];
    const result = await mailbox.restore(threadIds, clientMutationId).catch(
      (error): AutoArchiveWriteStatus => ({
        status: "failed",
        errorCode: errorCodeOf(error),
      }),
    );
    await settleWrite(ownerEmail, clientMutationId, "undo", result);
    if (result.status === "completed") totals.undone += accountRows.length;
    if (result.status === "pending" || result.status === "blocked")
      totals.pending += accountRows.length;
    if (result.status === "failed") totals.failed += accountRows.length;
    else restored.push(...accountRows);
  }
  if (!exclude) return totals;
  const updatedRuleIds: string[] = [];
  for (const ruleId of new Set(restored.map((row) => row.ruleId))) {
    const updated = await addAutoArchiveExclusions(
      ownerEmail,
      ruleId,
      restored
        .filter((row) => row.ruleId === ruleId)
        .map((row) => ({
          threadId: row.threadId,
          from: row.fromName
            ? `${row.fromName} <${row.fromEmail}>`
            : row.fromEmail,
          subject: row.subject,
          ...(feedback ? { note: feedback } : {}),
        })),
    );
    if (updated) updatedRuleIds.push(ruleId);
  }
  return { ...totals, updatedRuleIds };
}
