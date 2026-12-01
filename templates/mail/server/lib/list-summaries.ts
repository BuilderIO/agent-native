import { runWithRequestContext } from "@agent-native/core/server";
import {
  and,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type {
  EmailMessage,
  ListSummariesStatus,
  UserSettings,
} from "../../shared/types.js";
import { getDb, schema } from "../db/index.js";
import { resolveTextAutomationModelSettings } from "./automation-model.js";
import { gmailGetThread } from "./google-api.js";
import { getClientsWithErrors, gmailToEmailMessage } from "./google-auth.js";
import { summarizeThread } from "./thread-summary.js";

const LOOKBACK_MS = 24 * 60 * 60_000;
const CLAIM_MS = 2 * 60_000;
const RETRY_DELAYS_MS = [10 * 60_000, 60 * 60_000];
const MAX_ATTEMPTS = 3;
const OWNERS_PER_PASS = 10;
const THREADS_PER_OWNER = 4;
const THREADS_PER_PASS = 12;
const MIN_TIME_FOR_BATCH_MS = 35_000;
const SUMMARY_TIME_MS = 25_000;
const LINE_LOOKUP_CHUNK = 200;

export type ListSummariesState = {
  status: ListSummariesStatus;
  blocked?: "no_ai_model";
};

export type ListSummaryPassResult = {
  owners: number;
  blockedOwners: number;
  summarized: number;
  failed: number;
  stoppedEarly: boolean;
};

type PassContext = { deadlineAt: number; signal?: AbortSignal };

type Candidate = {
  id: string;
  accountEmail: string;
  threadId: string;
  latestMessageId: string;
};

const settingsTable = schema.mailListSummarySettings;
const threads = schema.mailInboxThreads;
const summaries = schema.mailThreadSummaries;

function normalizeOwner(ownerEmail: string): string {
  return ownerEmail.trim().toLowerCase();
}

async function hasTextModel(ownerEmail: string): Promise<boolean> {
  const model = await resolveTextAutomationModelSettings(ownerEmail);
  return Boolean(model.engine || model.model);
}

async function readState(ownerEmail: string): Promise<ListSummariesState> {
  const [row = null] = await getDb()
    .select({
      enabled: settingsTable.enabled,
      blockedReason: settingsTable.blockedReason,
    })
    .from(settingsTable)
    .where(eq(settingsTable.ownerEmail, normalizeOwner(ownerEmail)))
    .limit(1);
  if (!row) return { status: "unasked" };
  if (row.enabled !== 1) return { status: "off" };
  return row.blockedReason
    ? { status: "on", blocked: row.blockedReason }
    : { status: "on" };
}

export async function readListSummaries(
  ownerEmail: string,
): Promise<ListSummariesState> {
  const state = await readState(ownerEmail);
  if (!state.blocked || !(await hasTextModel(ownerEmail))) return state;
  await setBlocked(normalizeOwner(ownerEmail), null);
  return { status: state.status };
}

export function listSummariesSettings(
  state: ListSummariesState,
): Pick<UserSettings, "listSummaries" | "listSummariesBlocked"> {
  return state.blocked
    ? { listSummaries: state.status, listSummariesBlocked: state.blocked }
    : { listSummaries: state.status };
}

export async function writeListSummaries(
  ownerEmail: string,
  enabled: boolean,
): Promise<ListSummariesState> {
  const blockedReason =
    enabled && !(await hasTextModel(ownerEmail)) ? "no_ai_model" : null;
  const now = Date.now();
  await getDb()
    .insert(settingsTable)
    .values({
      ownerEmail: normalizeOwner(ownerEmail),
      enabled: enabled ? 1 : 0,
      enabledAt: enabled ? now : null,
      blockedReason,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: settingsTable.ownerEmail,
      set: {
        enabled: enabled ? 1 : 0,
        enabledAt: enabled
          ? sql`CASE WHEN ${settingsTable.enabled} = 1 THEN ${settingsTable.enabledAt} ELSE ${now} END`
          : sql`${settingsTable.enabledAt}`,
        blockedReason,
        updatedAt: now,
      },
    });
  if (!enabled) return { status: "off" };
  return blockedReason
    ? { status: "on", blocked: blockedReason }
    : { status: "on" };
}

function lineKey(
  accountEmail: string,
  threadId: string,
  messageId: string,
): string {
  return `${accountEmail.toLowerCase()}\n${threadId}\n${messageId}`;
}

async function readListSummaryLines(
  ownerEmail: string,
  items: readonly InboxThreadItem[],
): Promise<Map<string, string>> {
  const owner = normalizeOwner(ownerEmail);
  const lines = new Map<string, string>();
  for (let start = 0; start < items.length; start += LINE_LOOKUP_CHUNK) {
    const chunk = items.slice(start, start + LINE_LOOKUP_CHUNK);
    const rows = await getDb()
      .select({
        accountEmail: summaries.accountEmail,
        threadId: summaries.threadId,
        lastMessageId: summaries.lastMessageId,
        line: summaries.line,
      })
      .from(summaries)
      .where(
        and(
          eq(summaries.ownerEmail, owner),
          inArray(summaries.threadId, [
            ...new Set(chunk.map((item) => item.threadId)),
          ]),
          inArray(summaries.lastMessageId, [
            ...new Set(chunk.map((item) => item.id)),
          ]),
        ),
      )
      .limit(chunk.length * 4);
    for (const row of rows) {
      lines.set(
        lineKey(row.accountEmail, row.threadId, row.lastMessageId),
        row.line,
      );
    }
  }
  return lines;
}

export async function addListSummaryLines<
  T extends {
    items: InboxThreadItem[];
    tabPreviews?: Record<string, InboxThreadItem[]>;
  },
>(ownerEmail: string, result: T): Promise<T> {
  const state = await readState(ownerEmail);
  if (state.status !== "on") return result;
  const previews = result.tabPreviews ?? {};
  const lines = await readListSummaryLines(ownerEmail, [
    ...result.items,
    ...Object.values(previews).flat(),
  ]);
  if (lines.size === 0) return result;
  const withLine = (item: InboxThreadItem): InboxThreadItem => {
    const line = item.accountEmail
      ? lines.get(lineKey(item.accountEmail, item.threadId, item.id))
      : undefined;
    return line ? { ...item, summaryLine: line } : item;
  };
  return {
    ...result,
    items: result.items.map(withLine),
    ...(result.tabPreviews
      ? {
          tabPreviews: Object.fromEntries(
            Object.entries(previews).map(([id, list]) => [
              id,
              list.map(withLine),
            ]),
          ),
        }
      : {}),
  };
}

function claimable(now: number) {
  return or(
    isNull(threads.summaryAttemptMessageId),
    ne(threads.summaryAttemptMessageId, threads.latestMessageId),
    and(
      lt(sql`COALESCE(${threads.summaryAttempts}, 0)`, MAX_ATTEMPTS),
      lte(sql`COALESCE(${threads.summaryRetryAt}, 0)`, now),
    ),
  );
}

async function readCandidates(
  owner: string,
  enabledAt: number,
  limit: number,
): Promise<Candidate[]> {
  const now = Date.now();
  const rows = await getDb()
    .select({
      id: threads.id,
      accountEmail: threads.accountEmail,
      threadId: threads.threadId,
      latestMessageId: threads.latestMessageId,
    })
    .from(threads)
    .leftJoin(
      summaries,
      and(
        eq(summaries.ownerEmail, threads.ownerEmail),
        eq(summaries.accountEmail, threads.accountEmail),
        eq(summaries.threadId, threads.threadId),
      ),
    )
    .where(
      and(
        eq(threads.ownerEmail, owner),
        eq(threads.inInbox, 1),
        gte(threads.latestDate, enabledAt - LOOKBACK_MS),
        isNotNull(threads.latestMessageId),
        or(
          isNull(summaries.id),
          ne(summaries.lastMessageId, threads.latestMessageId),
        ),
        claimable(now),
      ),
    )
    .orderBy(desc(threads.latestDate))
    .limit(limit);
  return rows.flatMap((row) =>
    row.latestMessageId
      ? [{ ...row, latestMessageId: row.latestMessageId }]
      : [],
  );
}

async function claim(candidate: Candidate): Promise<number | null> {
  const now = Date.now();
  const [row = null] = await getDb()
    .update(threads)
    .set({
      summaryAttemptMessageId: candidate.latestMessageId,
      summaryAttempts: sql`CASE WHEN ${threads.summaryAttemptMessageId} = ${candidate.latestMessageId} THEN COALESCE(${threads.summaryAttempts}, 0) + 1 ELSE 1 END`,
      summaryRetryAt: now + CLAIM_MS,
    })
    .where(
      and(
        eq(threads.id, candidate.id),
        eq(threads.latestMessageId, candidate.latestMessageId),
        claimable(now),
        exists(
          getDb()
            .select({ one: sql`1` })
            .from(settingsTable)
            .where(
              and(
                eq(settingsTable.ownerEmail, threads.ownerEmail),
                eq(settingsTable.enabled, 1),
              ),
            ),
        ),
        notExists(
          getDb()
            .select({ one: sql`1` })
            .from(summaries)
            .where(
              and(
                eq(summaries.ownerEmail, threads.ownerEmail),
                eq(summaries.accountEmail, threads.accountEmail),
                eq(summaries.threadId, threads.threadId),
                eq(summaries.lastMessageId, candidate.latestMessageId),
              ),
            ),
        ),
      ),
    )
    .returning({ attempts: threads.summaryAttempts });
  return row?.attempts ?? null;
}

type Settlement = "clear" | "release" | "skip" | "retry";

async function settleClaim(
  candidate: Candidate,
  attempts: number,
  settlement: Settlement,
): Promise<void> {
  const retryDelay =
    attempts <= RETRY_DELAYS_MS.length
      ? RETRY_DELAYS_MS[attempts - 1]
      : undefined;
  const set =
    settlement === "clear"
      ? { summaryRetryAt: null }
      : settlement === "release"
        ? { summaryAttempts: attempts - 1, summaryRetryAt: null }
        : settlement === "skip" || retryDelay === undefined
          ? { summaryAttempts: MAX_ATTEMPTS, summaryRetryAt: null }
          : { summaryRetryAt: Date.now() + retryDelay };
  await getDb()
    .update(threads)
    .set(set)
    .where(
      and(
        eq(threads.id, candidate.id),
        eq(threads.summaryAttemptMessageId, candidate.latestMessageId),
        eq(threads.summaryAttempts, attempts),
      ),
    );
}

async function setBlocked(
  owner: string,
  blockedReason: "no_ai_model" | null,
): Promise<void> {
  await getDb()
    .update(settingsTable)
    .set({ blockedReason, updatedAt: Date.now() })
    .where(
      and(
        eq(settingsTable.ownerEmail, owner),
        eq(settingsTable.enabled, 1),
        blockedReason
          ? isNull(settingsTable.blockedReason)
          : isNotNull(settingsTable.blockedReason),
      ),
    );
}

type ThreadOutcome = "summarized" | "failed" | "no_ai_model" | "skipped";

function receivedAt(message: Record<string, unknown>): string | null {
  const internalDate = Number(message.internalDate);
  return Number.isFinite(internalDate) && internalDate > 0
    ? new Date(internalDate).toISOString()
    : null;
}

async function summarizeCandidate(
  owner: string,
  candidate: Candidate,
  attempts: number,
  accessToken: string | undefined,
  context: PassContext,
): Promise<ThreadOutcome> {
  if (!accessToken) {
    console.warn(
      `[list-summaries] ${candidate.accountEmail} has no usable Google token.`,
    );
    await settleClaim(candidate, attempts, "retry");
    return "failed";
  }
  try {
    const thread = await gmailGetThread(
      accessToken,
      candidate.threadId,
      "full",
      undefined,
      "backfill",
      context.signal,
    );
    if (!Array.isArray(thread.messages)) {
      throw new Error("Gmail returned the thread without its messages.");
    }
    const messages: EmailMessage[] = thread.messages.map(
      (message: Record<string, unknown>) => {
        const email = gmailToEmailMessage(
          { ...message, _accountEmail: candidate.accountEmail },
          candidate.accountEmail,
        );
        const date = receivedAt(message);
        return date ? { ...email, date } : email;
      },
    );
    if (messages.length === 0) {
      await settleClaim(candidate, attempts, "skip");
      return "skipped";
    }
    if (!messages.some((message) => message.labelIds.includes("INBOX"))) {
      await settleClaim(candidate, attempts, "clear");
      return "skipped";
    }
    const dispatch = { withdrawn: false };
    const outcome = await summarizeThread({
      ownerEmail: owner,
      accountEmail: candidate.accountEmail,
      threadId: candidate.threadId,
      messages,
      ...(context.signal ? { signal: context.signal } : {}),
      beforeModelDispatch: async (start) => {
        if (
          Date.now() + SUMMARY_TIME_MS > context.deadlineAt ||
          (await readState(owner)).status !== "on"
        ) {
          dispatch.withdrawn = true;
          return { started: false };
        }
        return { started: true, value: start() };
      },
    });
    if (dispatch.withdrawn) {
      await settleClaim(candidate, attempts, "release");
      return "skipped";
    }
    if (outcome.ok) {
      await settleClaim(candidate, attempts, "clear");
      return "summarized";
    }
    if (outcome.code === "nothing_to_summarize") {
      await settleClaim(candidate, attempts, "skip");
      return "skipped";
    }
    await settleClaim(candidate, attempts, "retry");
    if (outcome.code === "no_ai_model") return "no_ai_model";
    console.warn(
      `[list-summaries] ${candidate.threadId} failed (${outcome.code}): ${outcome.message}`,
    );
    return "failed";
  } catch (error) {
    if (context.signal?.aborted) throw error;
    console.warn(`[list-summaries] ${candidate.threadId} failed:`, error);
    await settleClaim(candidate, attempts, "retry");
    return "failed";
  }
}

async function summarizeOwner(
  owner: string,
  enabledAt: number,
  limit: number,
  context: PassContext,
): Promise<{ outcomes: ThreadOutcome[]; blocked: boolean }> {
  if (!(await hasTextModel(owner))) {
    await setBlocked(owner, "no_ai_model");
    return { outcomes: [], blocked: true };
  }
  await setBlocked(owner, null);
  const candidates = await readCandidates(owner, enabledAt, limit);
  const claimed: Array<{ candidate: Candidate; attempts: number }> = [];
  for (const candidate of candidates) {
    const attempts = await claim(candidate);
    if (attempts !== null) claimed.push({ candidate, attempts });
  }
  if (claimed.length === 0) return { outcomes: [], blocked: false };
  const accounts = [
    ...new Set(claimed.map(({ candidate }) => candidate.accountEmail)),
  ];
  const { clients, errors } = await getClientsWithErrors(owner, accounts);
  for (const error of errors) {
    console.warn(
      `[list-summaries] Google account ${error.email} is unavailable: ${error.error}`,
    );
  }
  const tokenFor = (accountEmail: string) =>
    clients.find((client) => client.email.toLowerCase() === accountEmail)
      ?.accessToken;
  const outcomes = await Promise.all(
    claimed.map(({ candidate, attempts }) =>
      summarizeCandidate(
        owner,
        candidate,
        attempts,
        tokenFor(candidate.accountEmail),
        context,
      ),
    ),
  );
  const blocked = outcomes.includes("no_ai_model");
  if (blocked) await setBlocked(owner, "no_ai_model");
  return { outcomes, blocked };
}

export async function runListSummaryPass(
  context: PassContext,
): Promise<ListSummaryPassResult> {
  const result: ListSummaryPassResult = {
    owners: 0,
    blockedOwners: 0,
    summarized: 0,
    failed: 0,
    stoppedEarly: false,
  };
  const owners = await getDb()
    .select({
      ownerEmail: settingsTable.ownerEmail,
      enabledAt: settingsTable.enabledAt,
    })
    .from(settingsTable)
    .where(
      and(eq(settingsTable.enabled, 1), isNotNull(settingsTable.enabledAt)),
    )
    .orderBy(sql`COALESCE(${settingsTable.lastPassAt}, 0)`)
    .limit(OWNERS_PER_PASS);
  let budget = THREADS_PER_PASS;
  for (const { ownerEmail, enabledAt } of owners) {
    if (budget <= 0) break;
    if (enabledAt === null) continue;
    if (
      context.signal?.aborted ||
      Date.now() + MIN_TIME_FOR_BATCH_MS > context.deadlineAt
    ) {
      result.stoppedEarly = true;
      break;
    }
    await getDb()
      .update(settingsTable)
      .set({ lastPassAt: Date.now() })
      .where(eq(settingsTable.ownerEmail, ownerEmail));
    const owned = await runWithRequestContext({ userEmail: ownerEmail }, () =>
      summarizeOwner(
        ownerEmail,
        enabledAt,
        Math.min(THREADS_PER_OWNER, budget),
        context,
      ),
    );
    result.owners += 1;
    if (owned.blocked) result.blockedOwners += 1;
    result.summarized += owned.outcomes.filter(
      (o) => o === "summarized",
    ).length;
    result.failed += owned.outcomes.filter((o) => o === "failed").length;
    budget -= owned.outcomes.length;
  }
  return result;
}
