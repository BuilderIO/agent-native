import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import {
  fail,
  isActionContractError,
  isAgentConnectionRequiredError,
  type ActionRunContext,
} from "@agent-native/core/action";
import { navigateAfterWrite } from "@agent-native/core/application-state";
import { runWithProviderDispatchTracking } from "@agent-native/core/provider-api/provider-budget";
import {
  ProviderWriteRejectedError,
  type ProviderWriteProgress,
} from "@agent-native/core/provider-api/write-queue";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestRunContext,
} from "@agent-native/core/server/request-context";
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { z } from "zod";

import type {
  CalendarAgentDraft,
  CalendarDraftReview,
  CalendarDraftReviewRef,
  CalendarDraftWrite,
} from "../shared/calendar-agent-draft.js";
import { EVENT_TITLE_CONFLICT_CODE } from "../shared/event-title.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";

const drafts = schema.calendarAgentDrafts;
const lifetimeMs = 15 * 60 * 1000;
const immediateSaveConsentLifetimeMs = 5 * 60 * 1000;
const immediateSaveConsentThreads = new Map<string, number>();
const immediateSaveRequest =
  /\b(?:save|apply|commit)\b[^.!?\n]{0,80}\b(?:now|immediately|right away|straight away)\b/i;
const immediateApplyChangesRequest =
  /\bmake\s+(?:the\s+|these\s+|those\s+|each\s+|every\s+|all\s+(?:the\s+)?)(?:change|changes|edit|edits|update|updates)\b[^.!?\n]{0,40}\b(?:now|immediately|right away|straight away)\b/i;
const immediateSaveWithoutConfirmation =
  /\b(?:save|apply|commit)\b[^.!?\n]{0,80}\bwithout\b[^.!?\n]{0,40}\b(?:ask|asking|confirm|confirming|confirmation|approval|approving|review|reviewing)\b/i;
const defersImmediateSave =
  /\b(?:don'?t|do not|never|before|after|once|when|if|unless|until|hold|hold off|wait)\b[^.!?\n]{0,40}\b(?:save|apply|commit|make)\b/i;
const asksAboutImmediateSave =
  /\b(?:should|could|would|can|may|might|shall|do|does|did)\s+(?:i|we|you|it|they|he|she)\b[^.!?\n]{0,40}\b(?:save|apply|commit|make)\b/i;
const requiresApprovalAfterImmediateSave =
  /\b(?:save|apply|commit|make)\b[^.!?\n]{0,80}\b(?:ask\w*|approv\w*|confirm\w*|review\w*|permission|sign-?off|green-?light|authoriz\w*|consent|check\s+with|wait\w*|pending|subject\s+to|need\w*\s+(?:my|to|your)|require\w*\s+(?:my|approval)|unless|until|if\s+(?:i|we)\b)\b/i;
const withoutImmediateSaveConfirmation =
  /\bwithout\b(?:(?!\b(?:and|but|then|so|yet)\b)[^.!?\n,;]){0,60}\b(?:ask\w*|approv\w*|confirm\w*|review\w*|permission)\b(?:(?!\b(?:and|but|then|so|yet)\b)[^.!?\n,;]){0,60}/gi;

function immediateSaveRequiresApproval(text: string) {
  return requiresApprovalAfterImmediateSave.test(
    text.replace(withoutImmediateSaveConfirmation, " "),
  );
}

export function noteCalendarImmediateSaveConsent(
  threadId: string,
  message: string,
): boolean {
  const now = Date.now();
  for (const [id, expiresAt] of immediateSaveConsentThreads) {
    if (expiresAt <= now) immediateSaveConsentThreads.delete(id);
  }
  const text = message.trim();
  const consented =
    text.length > 0 &&
    // Approval of a specific draft never authorizes an unrelated direct edit.
    !/\bdrafts?\b/i.test(text) &&
    !defersImmediateSave.test(text) &&
    !asksAboutImmediateSave.test(text) &&
    !immediateSaveRequiresApproval(text) &&
    (immediateSaveRequest.test(text) ||
      immediateApplyChangesRequest.test(text) ||
      immediateSaveWithoutConfirmation.test(text));
  if (consented) {
    immediateSaveConsentThreads.set(
      threadId,
      now + immediateSaveConsentLifetimeMs,
    );
  } else {
    immediateSaveConsentThreads.delete(threadId);
  }
  return consented;
}

export function calendarHasImmediateSaveConsent(threadId?: string): boolean {
  const id = threadId ?? getRequestRunContext()?.threadId;
  if (!id) return false;
  const expiresAt = immediateSaveConsentThreads.get(id);
  if (expiresAt === undefined) return false;
  if (expiresAt <= Date.now()) {
    immediateSaveConsentThreads.delete(id);
    return false;
  }
  return true;
}

export type StoredCalendarDraftWrite = CalendarDraftWrite & {
  review?: { draft: CalendarAgentDraft; summary: string };
  retry?: { firstId: string; rejectedId: string };
};

type DraftAttempt = {
  action: CalendarDraftWrite["action"];
  writes: number;
  retry: StoredCalendarDraftWrite["retry"];
  progress?: ProviderWriteProgress;
};
const approvedWrite = new AsyncLocalStorage<DraftAttempt>();
const approvedReplies = new WeakMap<
  NonNullable<ReturnType<typeof getRequestRunContext>>,
  { threadId: string; ids: string[] }
>();

export function calendarWriteUsesDraft(
  action: CalendarDraftWrite["action"],
  ctx?: ActionRunContext,
): boolean {
  return (
    ctx?.caller === "tool" &&
    Boolean(getRequestRunContext()?.threadId) &&
    approvedWrite.getStore()?.action !== action
  );
}

export function calendarDraftRetry() {
  return approvedWrite.getStore()?.retry;
}

export function recordCalendarDraftProgress(progress: ProviderWriteProgress) {
  const attempt = approvedWrite.getStore();
  if (attempt) attempt.progress = progress;
}

function canRetryDraft(attempt: DraftAttempt, error: unknown) {
  const { progress, writes } = attempt;
  if (!progress) return writes === 0 && rejectedBeforeWrite(error);
  return (
    progress.status === "failed" &&
    progress.attempts === 1 &&
    writes <= 1 &&
    (progress.reason === "google_calendar_request_rejected" ||
      progress.reason === "google_calendar_permission_denied" ||
      progress.reason === "google_calendar_event_conflict")
  );
}

function rejectedBeforeWrite(error: unknown) {
  if (error instanceof ProviderWriteRejectedError) return true;
  if (isAgentConnectionRequiredError(error)) return true;
  if (!isActionContractError(error) || error.committed !== false) return false;
  return [
    "calendar_input_invalid",
    "calendar_provider_unsupported",
    "calendar_conflict_confirmation_required",
    "calendar_batch_event_unreadable",
    "calendar_approval_notice_unavailable",
    "calendar_cannot_move_others_meeting",
    "calendar_read_only",
    "calendar_not_found",
    "calendar_event_not_found",
    "calendar_event_conflict",
    EVENT_TITLE_CONFLICT_CODE,
    "google_calendar_permission_denied",
    "google_calendar_connection_unavailable",
    "google_calendar_series_move_requires_scope",
  ].includes(error.errorCode);
}

function draftOwner(ownerEmail: string) {
  return and(
    eq(drafts.ownerEmail, ownerEmail),
    eq(drafts.orgId, getRequestOrgId() ?? ""),
  );
}

export async function stageCalendarDraft({
  ownerEmail,
  write,
  preview,
  summary,
  message,
  ctx,
}: {
  ownerEmail: string;
  write: CalendarDraftWrite;
  preview: CalendarAgentDraft;
  summary: string;
  message: string;
  ctx: ActionRunContext;
}) {
  const threadId = getRequestRunContext()?.threadId;
  if (!threadId) {
    fail("Open Calendar chat to review this change.", {
      errorCode: "calendar_draft_thread_required",
      statusCode: 409,
    });
  }
  await ensureCalendarStudioDatabase();
  const db = getDb();
  const id = randomUUID();
  const now = Date.now();
  await db
    .delete(drafts)
    .where(and(draftOwner(ownerEmail), lte(drafts.expiresAt, now)));
  await db.insert(drafts).values({
    id,
    ownerEmail,
    orgId: getRequestOrgId() ?? "",
    threadId,
    expiresAt: now + lifetimeMs,
    write: { ...write, review: { draft: preview, summary } },
  });
  try {
    const navigation = await navigateAfterWrite(
      { draftReview: { reviewId: id, threadId } },
      { ctx, navigationMode: "reveal" },
    );
    if (navigation.navigated) {
      await db
        .update(drafts)
        .set({ chatEligible: true })
        .where(and(draftOwner(ownerEmail), eq(drafts.id, id)));
      return { drafted: true as const, reviewId: id, message };
    }
  } catch (error) {
    await db
      .delete(drafts)
      .where(and(draftOwner(ownerEmail), eq(drafts.id, id)));
    throw error;
  }
  await db.delete(drafts).where(and(draftOwner(ownerEmail), eq(drafts.id, id)));
  fail("Open the Calendar grid to review this change.", {
    errorCode: "calendar_draft_navigation_required",
    statusCode: 409,
  });
}

function draftReviewScope(ownerEmail: string, review: CalendarDraftReviewRef) {
  return and(
    draftOwner(ownerEmail),
    eq(drafts.id, review.reviewId),
    eq(drafts.threadId, review.threadId),
    gt(drafts.expiresAt, Date.now()),
  );
}

export async function readCalendarDraftReview(
  ownerEmail: string,
  review: CalendarDraftReviewRef,
): Promise<CalendarDraftReview | null> {
  const [row] = await getDb()
    .select({ write: drafts.write })
    .from(drafts)
    .where(draftReviewScope(ownerEmail, review))
    .limit(1);
  if (!row?.write.review) return null;
  const { action, args, review: snapshot } = row.write;
  return { ...review, ...snapshot, operations: [{ action, args }] };
}

const bareDraftApproval =
  /^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|alright|please do|do it|go ahead|apply|save(?: it| them| the drafts?)?|confirm(?:ed)?|approve[d]?|yes,? please|yes,? i approve|yes,? save(?: it| them)?|i approve)[.!]?$/i;
// A qualifier or another sentence can change the target or defer consent.
// Accept complete replies only. A restatement must also match the staged writes.
const singleDraftApproval =
  /^(?:yes,? )?(?:save|apply|confirm|approve) this draft(?: now)?[.!]?$/i;
const locationApproval =
  /^yes,? save this draft and apply the location (?:update|change)s? to (?:all )?([a-z]+|[1-9]\d?) (?:listed )?events[.!]?$/i;
const approvalCounts =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );

const updateTarget = z.strictObject({
  eventId: z.string(),
  expectedTitles: z.array(z.string()).optional(),
  sendUpdates: z.enum(["none", "all", "externalOnly"]).optional(),
});

const titleChange = updateTarget.extend({ title: z.string() });
const singleTitleChange = titleChange.extend({
  operation: z.literal("update"),
  clientMutationId: z.string().optional(),
});

const batchTitleChanges = z.strictObject({
  operation: z.literal("update"),
  clientMutationId: z.string().optional(),
  sendUpdates: z.enum(["none", "all", "externalOnly"]).optional(),
  updates: z.array(titleChange).min(1),
});

const batchLocationChanges = batchTitleChanges.extend({
  updates: z.array(updateTarget.extend({ location: z.string() })).min(1),
});

function matchesLocationBatch(write: CalendarDraftWrite, count: number) {
  if (write.action !== "manage-event") return false;
  const batch = batchLocationChanges.safeParse(write.args);
  if (!batch.success || batch.data.updates.length !== count) return false;
  return (
    new Set(batch.data.updates.map(({ eventId }) => eventId)).size === count
  );
}

function countTitleChanges(write: CalendarDraftWrite): number {
  if (write.action !== "manage-event") return 0;
  const batch = batchTitleChanges.safeParse(write.args);
  if (batch.success) return batch.data.updates.length;
  return singleTitleChange.safeParse(write.args).success ? 1 : 0;
}

export async function prepareCalendarDraftApproval(
  ownerEmail: string,
  threadId: string,
  message: string,
) {
  const run = getRequestRunContext();
  if (!run) return false;
  await ensureCalendarStudioDatabase();
  const eligible = and(
    draftOwner(ownerEmail),
    eq(drafts.threadId, threadId),
    eq(drafts.chatEligible, true),
    gt(drafts.expiresAt, Date.now()),
  );
  const text = message.trim();
  const locationReply = locationApproval.exec(text);
  const countedReply =
    /^yes,? save (?:all |those |the )?([a-z]+|[1-9]\d?) (drafts?|title changes?)(?: now)?[.!]?$/i.exec(
      text,
    );
  const countWord = singleDraftApproval.test(text)
    ? "one"
    : (locationReply ?? countedReply)?.[1]?.toLowerCase();
  const expectedCount = countWord
    ? approvalCounts.includes(countWord)
      ? approvalCounts.indexOf(countWord)
      : Number(countWord)
    : undefined;
  const pending = await getDb()
    .select({ id: drafts.id, write: drafts.write })
    .from(drafts)
    .where(eligible)
    .orderBy(drafts.expiresAt, drafts.id)
    .limit(21);
  const hasCountedApproval = Boolean(expectedCount && expectedCount <= 20);
  if (!bareDraftApproval.test(text) && !hasCountedApproval) {
    if (pending.length > 0) {
      await getDb().update(drafts).set({ chatEligible: false }).where(eligible);
    }
    return false;
  }
  if (pending.length === 0 || pending.length > 20) return false;
  if (locationReply) {
    const [draft] = pending;
    if (
      !expectedCount ||
      !draft ||
      pending.length !== 1 ||
      !matchesLocationBatch(draft.write, expectedCount)
    )
      return false;
  } else if (expectedCount !== undefined) {
    const titleOnly = countedReply?.[2]?.toLowerCase().startsWith("title ");
    const titleCounts = titleOnly
      ? pending.map(({ write }) => countTitleChanges(write))
      : [];
    const actualCount = titleOnly
      ? titleCounts.reduce((sum, count) => sum + count, 0)
      : pending.length;
    if (titleCounts.includes(0) || actualCount !== expectedCount) return false;
  }
  approvedReplies.set(run, { threadId, ids: pending.map(({ id }) => id) });
  return true;
}

export async function consumeCalendarDrafts(
  ownerEmail: string,
  ctx: ActionRunContext,
  input: {
    reviewId?: string | undefined;
    threadId?: string | undefined;
    discard?: boolean | undefined;
  },
  commit: (write: CalendarDraftWrite) => Promise<unknown>,
) {
  const run = getRequestRunContext();
  const approval = run && approvedReplies.get(run);
  const ui =
    ctx.caller === "frontend" &&
    getRequestContext()?.provenUiRequest &&
    input.reviewId &&
    input.threadId
      ? { reviewId: input.reviewId, threadId: input.threadId }
      : undefined;
  const chat =
    ctx.caller === "tool" &&
    !input.reviewId &&
    !input.threadId &&
    !input.discard
      ? approval
      : undefined;
  if (!ui && !chat) {
    fail(
      "Say yes in the original Calendar chat or use Save in the event editor.",
      {
        errorCode: "calendar_draft_confirmation_required",
        statusCode: 403,
      },
    );
  }
  await ensureCalendarStudioDatabase();
  const claimed = await getDb()
    .delete(drafts)
    .where(
      and(
        draftOwner(ownerEmail),
        gt(drafts.expiresAt, Date.now()),
        ui
          ? draftReviewScope(ownerEmail, ui)
          : and(
              eq(drafts.threadId, chat!.threadId),
              eq(drafts.chatEligible, true),
              inArray(drafts.id, chat!.ids),
            ),
      ),
    )
    .returning();
  if (input.discard) return { discarded: claimed.length > 0 };
  if (claimed.length === 0) {
    fail("This Calendar draft has already been handled or has expired.", {
      errorCode: "calendar_draft_unavailable",
      statusCode: 409,
    });
  }
  const results = [];
  for (const row of claimed.sort((a, b) => a.expiresAt - b.expiresAt)) {
    const attempt: DraftAttempt = {
      action: row.write.action,
      retry: row.write.retry,
      writes: 0,
    };
    try {
      const result = await approvedWrite.run(attempt, () =>
        runWithProviderDispatchTracking(attempt, () => commit(row.write)),
      );
      results.push({ ok: true as const, result });
    } catch (error) {
      if (row.expiresAt > Date.now() && canRetryDraft(attempt, error)) {
        if (attempt.progress) {
          row.write.retry = {
            firstId: attempt.retry?.firstId ?? attempt.progress.id,
            rejectedId: attempt.progress.id,
          };
        }
        if (chat && run) approvedReplies.delete(run);
        await getDb().insert(drafts).values(row);
      }
      results.push({
        ok: false as const,
        message:
          error instanceof Error
            ? error.message
            : "Calendar could not apply this draft.",
      });
    }
  }
  if (chat && results.every((result) => result.ok)) {
    await navigateAfterWrite(
      { closedDraftIds: claimed.map(({ id }) => id) },
      { ctx, navigationMode: "reveal" },
    );
  }
  return { results };
}
