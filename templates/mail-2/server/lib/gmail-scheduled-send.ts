import { randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { and, asc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";

import {
  GmailSendMessageSchema,
  type GmailSendOperation,
} from "../../shared/gmail-outbox.js";
import { getDb } from "../db/index.js";
import { mailScheduledSends } from "../db/schema.js";
import {
  GmailReadError,
  requireMail2GmailWriteConnection,
} from "./gmail-connection.js";
import { getGmailDraft } from "./gmail-draft-list.js";
import { deleteGmailDraft, saveGmailDraft } from "./gmail-drafts.js";
import { sendGmailMessageForeground } from "./gmail-outbox.js";

/** A scheduled send further out than this is almost certainly a typo. */
export const MAX_SCHEDULE_AHEAD_MS = 366 * 24 * 60 * 60_000;
const CLAIM_MS = 2 * 60_000;
const RETRY_DELAY_MS = 45_000;
const MAX_RETRY_DELAY_MS = 15 * 60_000;
const MAX_SEND_ATTEMPTS = 5;
const MAX_DUE_PER_RUN = 5;

const DEFERRED_CODES: ReadonlySet<string> = new Set([
  "gmail_background_deferred",
  "gmail_paused",
]);

/** Failures that say nothing about the message: the send is tried again later. */
const RETRYABLE_CODES: ReadonlySet<string> = new Set([
  "gmail_rate_limited",
  "gmail_background_deferred",
  "gmail_paused",
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_connection_lookup_failed",
  "gmail_outbox_unavailable",
]);

export type ScheduledGmailSend = {
  id: string;
  accountEmail: string;
  draftId: string;
  subject: string;
  recipients: string[];
  sendAt: string;
  status: "queued" | "processing" | "failed";
  errorCode?: string;
};

type ScheduledRow = typeof mailScheduledSends.$inferSelect;

function toPublic(row: ScheduledRow): ScheduledGmailSend {
  return {
    id: row.id,
    accountEmail: row.accountEmail,
    draftId: row.draftId,
    subject: row.subject,
    recipients: row.recipients,
    sendAt: new Date(row.sendAt).toISOString(),
    status: row.status === "failed" ? "failed" : (row.status as "queued"),
    ...(row.lastErrorCode ? { errorCode: row.lastErrorCode } : {}),
  };
}

function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

type ScheduleMessage = Omit<
  GmailSendOperation,
  "type" | "captureReminderBaseline"
>;

/**
 * Hold a send until `sendAt`. The message becomes a Gmail draft and only the
 * draft id is stored here, so the body never reaches SQL. Retrying the same
 * `clientMutationId` returns the existing row.
 */
export async function scheduleGmailSend(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  sendAt: number;
  message?: ScheduleMessage;
  draftId?: string;
  now?: number;
}): Promise<{ scheduled: ScheduledGmailSend; deduplicated: boolean }> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const now = input.now ?? Date.now();
  if (!Number.isFinite(input.sendAt) || input.sendAt <= now)
    throw new GmailReadError(
      "That send time has already passed. Choose a later time.",
      "gmail_request_rejected",
      422,
    );
  if (input.sendAt - now > MAX_SCHEDULE_AHEAD_MS)
    throw new GmailReadError(
      "Pick a time within the next year.",
      "gmail_request_rejected",
      422,
    );
  const connection = await requireMail2GmailWriteConnection(
    ownerEmail,
    accountEmail,
  );
  const findExisting = async () =>
    (
      await getDb()
        .select()
        .from(mailScheduledSends)
        .where(
          and(
            eq(mailScheduledSends.ownerEmail, ownerEmail),
            eq(mailScheduledSends.accountEmail, accountEmail),
            eq(mailScheduledSends.clientMutationId, input.clientMutationId),
          ),
        )
        .limit(1)
    )[0];
  const existing = await findExisting();
  if (existing) {
    if (existing.connectionId !== connection.id)
      throw new GmailReadError(
        "The selected Gmail connection changed.",
        "gmail_connection_changed",
        409,
      );
    if (existing.status === "cancelled" || existing.status === "failed")
      throw new GmailReadError(
        "This scheduled send is no longer pending.",
        "gmail_request_rejected",
        409,
      );
    if (existing.status === "queued" && existing.sendAt !== input.sendAt) {
      const [moved] = await getDb()
        .update(mailScheduledSends)
        .set({ sendAt: input.sendAt, updatedAt: now })
        .where(
          and(
            eq(mailScheduledSends.id, existing.id),
            eq(mailScheduledSends.status, "queued"),
          ),
        )
        .returning();
      if (moved) return { scheduled: toPublic(moved), deduplicated: true };
    }
    return { scheduled: toPublic(existing), deduplicated: true };
  }

  let draftId = input.draftId;
  let subject: string;
  let recipients: string[];
  if (draftId) {
    const draft = await getGmailDraft({ ownerEmail, accountEmail, draftId });
    if (draft.to.length + draft.cc.length + draft.bcc.length === 0)
      throw new GmailReadError(
        "This draft has no recipients. Add one before scheduling it.",
        "gmail_request_rejected",
        422,
      );
    subject = draft.subject;
    recipients = [...draft.to, ...draft.cc, ...draft.bcc];
  } else if (input.message) {
    const message = GmailSendMessageSchema.parse(input.message);
    const saved = await saveGmailDraft({
      ownerEmail,
      accountEmail,
      to: message.to,
      cc: message.cc,
      bcc: message.bcc,
      subject: message.subject,
      bodyText: message.bodyText,
      ...(message.bodyHtml !== undefined ? { bodyHtml: message.bodyHtml } : {}),
      ...(message.attachments ? { attachments: message.attachments } : {}),
      ...(message.threadId ? { threadId: message.threadId } : {}),
      ...(message.inReplyToRfc822Id
        ? { inReplyToRfc822Id: message.inReplyToRfc822Id }
        : {}),
      ...(message.references ? { references: message.references } : {}),
    });
    draftId = saved.draftId;
    subject = message.subject;
    recipients = [...message.to, ...message.cc, ...message.bcc];
  } else {
    throw new GmailReadError(
      "A message or a draft id is required.",
      "gmail_request_rejected",
      400,
    );
  }

  const [inserted] = await getDb()
    .insert(mailScheduledSends)
    .values({
      id: randomUUID(),
      ownerEmail,
      accountEmail,
      connectionId: connection.id,
      clientMutationId: input.clientMutationId,
      draftId,
      subject: subject.slice(0, 998),
      recipients: recipients.slice(0, 300),
      sendAt: input.sendAt,
      status: "queued",
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning();
  if (!inserted) {
    const winner = await findExisting();
    if (winner) {
      if (!input.draftId)
        await deleteGmailDraft({ ownerEmail, accountEmail, draftId }).catch(
          () => undefined,
        );
      return { scheduled: toPublic(winner), deduplicated: true };
    }
    throw new GmailReadError(
      "The scheduled send could not be saved. Try again shortly.",
      "gmail_outbox_unavailable",
      503,
    );
  }
  return { scheduled: toPublic(inserted), deduplicated: false };
}

const SCHEDULED_PAGE_SIZE = 200;

function encodeScheduledCursor(row: { sendAt: number; id: string }): string {
  return Buffer.from(JSON.stringify([row.sendAt, row.id])).toString(
    "base64url",
  );
}

function decodeScheduledCursor(cursor: string): {
  sendAt: number;
  id: string;
} {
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
      return { sendAt: parsed[0], id: parsed[1] };
  } catch {
    // Fall through to the typed refusal below.
  }
  return fail("That scheduled-sends cursor is not valid.", {
    errorCode: "invalid_cursor",
    statusCode: 400,
  });
}

export async function listScheduledGmailSendsPage(input: {
  ownerEmail: string;
  accountEmail?: string;
  cursor?: string;
  pageSize?: number;
}): Promise<{ items: ScheduledGmailSend[]; nextCursor: string | null }> {
  const pageSize = input.pageSize ?? SCHEDULED_PAGE_SIZE;
  const after = input.cursor ? decodeScheduledCursor(input.cursor) : null;
  const rows = await getDb()
    .select()
    .from(mailScheduledSends)
    .where(
      and(
        eq(mailScheduledSends.ownerEmail, normalizedEmail(input.ownerEmail)),
        ...(input.accountEmail
          ? [
              eq(
                mailScheduledSends.accountEmail,
                normalizedEmail(input.accountEmail),
              ),
            ]
          : []),
        inArray(mailScheduledSends.status, ["queued", "processing", "failed"]),
        ...(after
          ? [
              or(
                gt(mailScheduledSends.sendAt, after.sendAt),
                and(
                  eq(mailScheduledSends.sendAt, after.sendAt),
                  gt(mailScheduledSends.id, after.id),
                ),
              ),
            ]
          : []),
      ),
    )
    .orderBy(asc(mailScheduledSends.sendAt), asc(mailScheduledSends.id))
    .limit(pageSize + 1);
  const page = rows.slice(0, pageSize);
  const last = page[page.length - 1];
  return {
    items: page.map(toPublic),
    nextCursor:
      rows.length > pageSize && last ? encodeScheduledCursor(last) : null,
  };
}

export async function listScheduledGmailSends(input: {
  ownerEmail: string;
  accountEmail?: string;
}): Promise<ScheduledGmailSend[]> {
  return (await listScheduledGmailSendsPage(input)).items;
}

/**
 * Unschedule: the draft stays in Gmail Drafts and is never sent. A send that is
 * already going out cannot be cancelled.
 */
export async function cancelScheduledGmailSend(input: {
  ownerEmail: string;
  id: string;
  now?: number;
}): Promise<{ id: string; draftId: string; accountEmail: string }> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const [cancelled] = await getDb()
    .update(mailScheduledSends)
    .set({ status: "cancelled", updatedAt: input.now ?? Date.now() })
    .where(
      and(
        eq(mailScheduledSends.id, input.id),
        eq(mailScheduledSends.ownerEmail, ownerEmail),
        inArray(mailScheduledSends.status, ["queued", "failed"]),
      ),
    )
    .returning();
  if (cancelled)
    return {
      id: cancelled.id,
      draftId: cancelled.draftId,
      accountEmail: cancelled.accountEmail,
    };
  const [current] = await getDb()
    .select({ status: mailScheduledSends.status })
    .from(mailScheduledSends)
    .where(
      and(
        eq(mailScheduledSends.id, input.id),
        eq(mailScheduledSends.ownerEmail, ownerEmail),
      ),
    )
    .limit(1);
  if (!current)
    throw new GmailReadError(
      "This scheduled send no longer exists.",
      "gmail_resource_not_found",
      404,
    );
  throw new GmailReadError(
    current.status === "processing"
      ? "This message is already being sent."
      : "This scheduled send is no longer pending.",
    "gmail_outbox_unavailable",
    409,
  );
}

// A queued row may carry a retry time in `claim_expires_at`; a processing row
// is only retaken once its claim has lapsed.
function dueState(now: number) {
  return and(
    inArray(mailScheduledSends.status, ["queued", "processing"]),
    or(
      isNull(mailScheduledSends.claimExpiresAt),
      lte(mailScheduledSends.claimExpiresAt, now),
    ),
  );
}

export async function listDueScheduledSendOwners(
  input: { now?: number; limit?: number } = {},
): Promise<string[]> {
  const now = input.now ?? Date.now();
  const rows = await getDb()
    .selectDistinct({ ownerEmail: mailScheduledSends.ownerEmail })
    .from(mailScheduledSends)
    .where(and(lte(mailScheduledSends.sendAt, now), dueState(now)))
    .limit(input.limit ?? 10);
  return rows.map((row) => row.ownerEmail);
}

async function claimDue(
  row: ScheduledRow,
  now: number,
): Promise<ScheduledRow | undefined> {
  const claimId = randomUUID();
  const [claimed] = await getDb()
    .update(mailScheduledSends)
    .set({
      status: "processing",
      claimId,
      claimExpiresAt: now + CLAIM_MS,
      updatedAt: now,
    })
    .where(
      and(
        eq(mailScheduledSends.id, row.id),
        eq(mailScheduledSends.updatedAt, row.updatedAt),
        lte(mailScheduledSends.sendAt, now),
        dueState(now),
      ),
    )
    .returning();
  return claimed;
}

async function renewScheduledClaim(
  row: ScheduledRow,
  now: number,
): Promise<boolean> {
  if (!row.claimId) return false;
  const [renewed] = await getDb()
    .update(mailScheduledSends)
    .set({ claimExpiresAt: now + CLAIM_MS, updatedAt: now })
    .where(
      and(
        eq(mailScheduledSends.id, row.id),
        eq(mailScheduledSends.status, "processing"),
        eq(mailScheduledSends.claimId, row.claimId),
        gt(mailScheduledSends.claimExpiresAt, now),
      ),
    )
    .returning({ id: mailScheduledSends.id });
  return Boolean(renewed);
}

async function settle(
  row: ScheduledRow,
  patch: Partial<typeof mailScheduledSends.$inferInsert>,
): Promise<void> {
  await getDb()
    .update(mailScheduledSends)
    .set({ claimId: null, claimExpiresAt: null, ...patch })
    .where(
      and(
        eq(mailScheduledSends.id, row.id),
        eq(mailScheduledSends.status, "processing"),
        row.claimId === null
          ? isNull(mailScheduledSends.claimId)
          : eq(mailScheduledSends.claimId, row.claimId),
      ),
    );
}

export type DueScheduledSendResult = {
  id: string;
  status: "completed" | "retry" | "failed";
  errorCode?: string;
};

/**
 * Send what is due. The send goes through `sendGmailMessageForeground`, which
 * refuses while Gmail is paused for this caller: a browser-triggered call runs
 * under the interactive scope and passes the foreground-only pause, a sweep does
 * not and leaves the row queued for the next trigger. The send id is the row id,
 * so a retry after a crash can never send twice.
 */
export async function sendDueScheduledGmailSends(
  input: {
    ownerEmail?: string;
    now?: number;
    limit?: number;
    signal?: AbortSignal;
  } = {},
): Promise<DueScheduledSendResult[]> {
  const now = input.now ?? Date.now();
  const due = await getDb()
    .select()
    .from(mailScheduledSends)
    .where(
      and(
        lte(mailScheduledSends.sendAt, now),
        dueState(now),
        ...(input.ownerEmail
          ? [
              eq(
                mailScheduledSends.ownerEmail,
                normalizedEmail(input.ownerEmail),
              ),
            ]
          : []),
      ),
    )
    .orderBy(asc(mailScheduledSends.sendAt), asc(mailScheduledSends.id))
    .limit(input.limit ?? MAX_DUE_PER_RUN);
  const results: DueScheduledSendResult[] = [];
  for (const candidate of due) {
    if (input.signal?.aborted) break;
    const row = await claimDue(candidate, now);
    if (!row) continue;
    try {
      const draft = await getGmailDraft({
        ownerEmail: row.ownerEmail,
        accountEmail: row.accountEmail,
        draftId: row.draftId,
        includeAttachmentData: true,
      });
      if (draft.to.length + draft.cc.length + draft.bcc.length === 0)
        throw new GmailReadError(
          "This draft has no recipients.",
          "gmail_request_rejected",
          422,
        );
      if (
        draft.hasAttachments &&
        (!draft.preservationSupported || !draft.attachments)
      )
        throw new GmailReadError(
          "This draft's attachments cannot be sent from here.",
          "gmail_draft_attachment_unsupported",
          422,
        );
      if (!(await renewScheduledClaim(row, input.now ?? Date.now()))) continue;
      const sent = await sendGmailMessageForeground({
        ownerEmail: row.ownerEmail,
        accountEmail: row.accountEmail,
        clientMutationId: row.id,
        message: {
          to: draft.to,
          cc: draft.cc,
          bcc: draft.bcc,
          subject: draft.subject,
          bodyText: draft.bodyText,
          ...(draft.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
          ...(draft.attachments ? { attachments: draft.attachments } : {}),
          expectedDraft: { id: draft.draftId, messageId: draft.messageId },
          ...(draft.threading
            ? {
                threadId: draft.threading.threadId,
                inReplyToRfc822Id: draft.threading.inReplyToRfc822Id,
                references: draft.threading.references,
              }
            : {}),
        },
      });
      await settle(row, {
        status: "completed",
        lastErrorCode: null,
        ...(sent.result?.sentMessageId
          ? { sentMessageId: sent.result.sentMessageId }
          : {}),
        updatedAt: Date.now(),
      });
      try {
        await deleteGmailDraft({
          ownerEmail: row.ownerEmail,
          accountEmail: row.accountEmail,
          draftId: draft.draftId,
          expectedMessageId: draft.messageId,
        });
      } catch {
        // The mail is out; a lingering draft is harmless and not a failure.
      }
      results.push({ id: row.id, status: "completed" });
    } catch (error) {
      const errorCode =
        (error as { errorCode?: string }).errorCode ?? "gmail_send_failed";
      const providerRetryAfterMs =
        error instanceof GmailReadError &&
        typeof error.retryAfterMs === "number" &&
        Number.isFinite(error.retryAfterMs) &&
        error.retryAfterMs > 0
          ? Math.min(error.retryAfterMs, MAX_RETRY_DELAY_MS)
          : 0;
      const retryDelayMs =
        providerRetryAfterMs > 0 ? providerRetryAfterMs : RETRY_DELAY_MS;
      const deferred = DEFERRED_CODES.has(errorCode);
      const attempts = deferred ? row.attemptCount : row.attemptCount + 1;
      if (
        deferred ||
        (RETRYABLE_CODES.has(errorCode) && attempts < MAX_SEND_ATTEMPTS)
      ) {
        await settle(row, {
          status: "queued",
          attemptCount: attempts,
          lastErrorCode: errorCode,
          claimExpiresAt: Date.now() + retryDelayMs,
          updatedAt: Date.now(),
        });
        results.push({ id: row.id, status: "retry", errorCode });
      } else {
        await settle(row, {
          status: "failed",
          attemptCount: attempts,
          lastErrorCode: errorCode,
          updatedAt: Date.now(),
        });
        results.push({ id: row.id, status: "failed", errorCode });
      }
    }
  }
  return results;
}
