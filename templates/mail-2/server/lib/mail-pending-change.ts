import { randomUUID } from "node:crypto";

import { fail, type ActionRunContext } from "@agent-native/core/action";
import {
  getCurrentRequestBrowserTabId,
  resolveCurrentRequestStateTab,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import {
  getRequestOrgId,
  getRequestUserEmail,
  isIntegrationCallerRequest,
  recordChange,
} from "@agent-native/core/server";
import { and, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";

import { MAIL_MULTI_SELECTION_APP_STATE_KEY } from "../../shared/mail-multi-selection.js";
import type {
  ArchiveReviewOutcome,
  ArchiveReviewStatus,
  MailPendingChange,
} from "../../shared/mail-pending-change.js";
import { getDb } from "../db/index.js";
import { mailPendingChanges as pending } from "../db/schema.js";
import { ensureMail2Database } from "./mail2-database.js";

const archiveOutcomePayload = {
  kind: "archive",
  accountEmail: "",
  threadIds: [],
} satisfies MailPendingChange;

export const MAIL_PENDING_CHANGE_QUERY = "list-mail-pending-changes";
const TTL_MS = 30 * 60 * 1000;
const draftKey = (accountEmail: string, draftId: string) =>
  JSON.stringify([accountEmail.toLowerCase(), draftId]);

export function isMailChat(context?: ActionRunContext): boolean {
  return (
    context?.caller === "tool" &&
    !context.automation &&
    !context.networkProtocol &&
    Boolean(getCurrentRequestBrowserTabId()) &&
    context.threadId?.split(":", 1)[0] !== "realtime" &&
    !isIntegrationCallerRequest()
  );
}

function ownerScope() {
  const ownerEmail = getRequestUserEmail()?.trim().toLowerCase();
  if (!ownerEmail) {
    fail("Sign in to review Mail changes.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  return { ownerEmail, orgId: getRequestOrgId() ?? "" };
}

function scopeFilter(scope: ReturnType<typeof ownerScope>) {
  return and(
    eq(pending.ownerEmail, scope.ownerEmail),
    eq(pending.orgId, scope.orgId),
  );
}

export async function stageMailChange(
  threadId: string | undefined,
  payload: MailPendingChange,
) {
  const { tabId } = await resolveCurrentRequestStateTab();
  if (!threadId || !tabId) {
    fail("Open Mail to review this change.", {
      errorCode: "mail_review_tab_required",
      statusCode: 409,
    });
  }
  await ensureMail2Database();
  const scope = ownerScope();
  const now = Date.now();
  const id = randomUUID();
  const db = getDb();
  await db
    .delete(pending)
    .where(
      and(
        eq(pending.ownerEmail, scope.ownerEmail),
        lte(pending.expiresAt, now),
        isNull(pending.archiveOutcome),
      ),
    );
  const [row] = await db
    .insert(pending)
    .values({
      ...scope,
      id,
      threadId,
      tabId,
      payload,
      ...(payload.kind === "send"
        ? { draftKey: draftKey(payload.accountEmail, payload.draftId) }
        : {}),
      expiresAt: now + TTL_MS,
    })
    .onConflictDoNothing()
    .returning({ id: pending.id });
  if (!row) {
    fail("There is already a change awaiting review in this chat.", {
      errorCode: "mail_change_already_pending",
      statusCode: 409,
    });
  }
  if (payload.kind === "archive") {
    await writeAppStateForCurrentTab(MAIL_MULTI_SELECTION_APP_STATE_KEY, {
      threadIds: payload.threadIds,
      source: "agent",
      requestId: id,
    });
  }
  notifyPendingChange(scope.ownerEmail);
  return row.id;
}

export async function readMailChanges(threadId?: string) {
  const { tabId } = await resolveCurrentRequestStateTab();
  if (!tabId) return [];
  await ensureMail2Database();
  return getDb()
    .select({ id: pending.id, payload: pending.payload })
    .from(pending)
    .where(
      and(
        scopeFilter(ownerScope()),
        eq(pending.tabId, tabId),
        isNull(pending.claimedBy),
        threadId === undefined ? undefined : eq(pending.threadId, threadId),
        gt(pending.expiresAt, Date.now()),
      ),
    )
    .limit(threadId ? 1 : 20);
}

export async function claimMailChange(
  id: string,
  decision: "approve" | "dismiss",
  threadId?: string,
) {
  const { tabId } = await resolveCurrentRequestStateTab();
  if (!tabId) return null;
  await ensureMail2Database();
  const scope = ownerScope();
  const filter = and(
    scopeFilter(scope),
    eq(pending.id, id),
    eq(pending.tabId, tabId),
    isNull(pending.claimedBy),
    threadId === undefined
      ? isNull(pending.draftKey)
      : eq(pending.threadId, threadId),
    gt(pending.expiresAt, Date.now()),
  );
  const db = getDb();
  const isArchive = sql`${pending.payload}->>'kind' = 'archive'`;
  if (decision === "dismiss") {
    const [archive] = await db
      .update(pending)
      .set({
        claimedBy: id,
        archiveOutcome: "declined",
        payload: archiveOutcomePayload,
      })
      .where(and(filter, isArchive))
      .returning({ payload: pending.payload });
    if (archive) {
      notifyPendingChange(scope.ownerEmail);
      return archive.payload;
    }
  }
  const [row] =
    decision === "dismiss"
      ? await db
          .delete(pending)
          .where(and(filter, sql`NOT (${isArchive})`))
          .returning({ payload: pending.payload })
      : await db
          .update(pending)
          .set({ claimedBy: id })
          .where(filter)
          .returning({ payload: pending.payload });
  if (row) notifyPendingChange(scope.ownerEmail);
  return row?.payload ?? null;
}

export async function reopenDraftReview(
  id: string,
  accountEmail: string,
  draftId: string,
) {
  const scope = ownerScope();
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .delete(pending)
      .where(
        and(
          scopeFilter(scope),
          eq(pending.id, id),
          eq(pending.claimedBy, id),
          eq(pending.draftKey, draftKey(accountEmail, draftId)),
          gt(pending.expiresAt, Date.now()),
        ),
      )
      .returning();
    if (row) {
      await tx
        .insert(pending)
        .values({ ...row, id: randomUUID(), claimedBy: null })
        .onConflictDoNothing();
    }
  });
  notifyPendingChange(scope.ownerEmail);
}

export async function readArchiveReviewStatus(
  id: string,
): Promise<ArchiveReviewStatus> {
  const { tabId } = await resolveCurrentRequestStateTab();
  const scope = ownerScope();
  await ensureMail2Database();
  const [row] = await getDb()
    .select({
      outcome: pending.archiveOutcome,
      claimedBy: pending.claimedBy,
      expiresAt: pending.expiresAt,
    })
    .from(pending)
    .where(
      and(
        scopeFilter(scope),
        eq(pending.id, id),
        sql`${pending.payload}->>'kind' = 'archive'`,
        or(
          tabId ? eq(pending.tabId, tabId) : undefined,
          isNotNull(pending.archiveOutcome),
        ),
      ),
    )
    .limit(1);
  if (row?.outcome) return row.outcome;
  if (!row || row.expiresAt <= Date.now()) return "expired";
  return row.claimedBy ? "processing" : "pending";
}

export async function recordArchiveReviewOutcome(
  id: string,
  outcome: ArchiveReviewOutcome,
) {
  const scope = ownerScope();
  const [saved] = await getDb()
    .update(pending)
    .set({ archiveOutcome: outcome, payload: archiveOutcomePayload })
    .where(
      and(scopeFilter(scope), eq(pending.id, id), eq(pending.claimedBy, id)),
    )
    .returning({ id: pending.id });
  if (!saved)
    fail("Mail could not save the archive outcome.", {
      errorCode: "archive_outcome_unavailable",
      statusCode: 409,
    });
  notifyPendingChange(scope.ownerEmail);
}

export async function claimStagedDraftSend(input: {
  ownerEmail: string;
  accountEmail: string;
  draftId: string;
  mutationId: string;
}) {
  const filter = and(
    eq(pending.ownerEmail, input.ownerEmail.toLowerCase()),
    eq(pending.draftKey, draftKey(input.accountEmail, input.draftId)),
    gt(pending.expiresAt, Date.now()),
  );
  const db = getDb();
  const [claimed] = await db
    .update(pending)
    .set({ claimedBy: input.mutationId })
    .where(
      and(
        filter,
        or(isNull(pending.claimedBy), eq(pending.claimedBy, input.mutationId)),
      ),
    )
    .returning({ id: pending.id });
  if (claimed) {
    notifyPendingChange(input.ownerEmail);
    return;
  }
  const [other] = await db
    .select({ id: pending.id })
    .from(pending)
    .where(filter)
    .limit(1);
  if (other) {
    fail("This draft is already sending. Check Sent before trying again.", {
      errorCode: "gmail_send_in_progress",
      statusCode: 409,
    });
  }
}

function notifyPendingChange(owner: string): void {
  recordChange({
    source: "action",
    type: "change",
    key: MAIL_PENDING_CHANGE_QUERY,
    owner,
  });
}
