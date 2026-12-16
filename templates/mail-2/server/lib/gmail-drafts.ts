import { isLocalDatabase } from "@agent-native/core/db";
import { sql } from "drizzle-orm";
import { z } from "zod";

import { normalizeDraftSnippetText } from "../../shared/draft-snippet-preview.js";
import type { GmailAttachmentSchema } from "../../shared/gmail-outbox.js";
import { replyAllRecipients } from "../../shared/reply-recipients.js";
import { getDb } from "../db/index.js";
import { rememberDraftWriteConnection } from "./draft-write-connection.js";
import { gmailAttachmentFingerprint } from "./gmail-attachment-fingerprint.js";
import {
  type GmailConnection,
  GmailReadError,
  invalidGmailPayload,
  requestGmailJson,
  requireMail2GmailWriteConnection,
} from "./gmail-connection.js";
import { gmailDraftDate } from "./gmail-draft-date.js";
import { getGmailDraft } from "./gmail-draft-list.js";
import {
  advanceDraftListRevision,
  type DraftCacheTransaction,
  removeDurableDraft,
  upsertSavedDurableDraft,
} from "./gmail-draft-metadata-cache.js";
import { getGmailThread } from "./gmail-inbox.js";
import { createGmailRawMessage } from "./gmail-message.js";
import { deleteDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";

function draftCacheFailure(result?: { draftId?: string }) {
  return new GmailReadError(
    result?.draftId
      ? `Gmail saved draft ${result.draftId}, but the local cache could not be updated. Reopen the draft before retrying.`
      : result
        ? "Gmail may have changed the draft, but the local cache could not be updated. Check Gmail before retrying."
        : "The local Gmail cache is temporarily unavailable. Try again shortly.",
    "gmail_cache_unavailable",
    503,
  );
}

async function updateDraftCache(
  operation: () => Promise<unknown>,
  result?: { draftId?: string },
) {
  try {
    await operation();
  } catch (cause) {
    console.error("[mail-draft-snapshot] update-failed", cause);
    throw draftCacheFailure(result);
  }
}

async function invalidateDraftSnapshot(
  input: { ownerEmail: string; accountEmail: string },
  result?: { draftId?: string },
  tx?: DraftCacheTransaction,
) {
  await updateDraftCache(
    () => advanceDraftListRevision(input, true, tx),
    result,
  );
}

const DraftResponseSchema = z
  .object({
    id: z.string().min(1),
    message: z
      .object({
        id: z.string().min(1).optional(),
        threadId: z.string().min(1).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

function isMissingGmailResource(error: unknown): boolean {
  return (
    error instanceof GmailReadError &&
    error.errorCode === "gmail_resource_not_found"
  );
}

const CLIENT_CREATE_ID_HEADER = "X-Mail-Client-Create-Id";
const CLIENT_CREATE_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const CREATE_RETRY_SCAN_LIMIT = 25;

const DraftListSchema = z
  .object({
    drafts: z
      .array(
        z.object({
          id: z.string().min(1),
          message: z.object({ id: z.string().min(1) }).optional(),
        }),
      )
      .max(CREATE_RETRY_SCAN_LIMIT)
      .optional(),
    nextPageToken: z.string().optional(),
  })
  .passthrough();

const DraftMarkerSchema = z
  .object({
    id: z.string().min(1),
    message: z
      .object({
        id: z.string().min(1).optional(),
        threadId: z.string().min(1).optional(),
        payload: z
          .object({
            headers: z
              .array(z.object({ name: z.string(), value: z.string() }))
              .optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const DRAFT_MARKER_SCAN_CONCURRENCY = 3;

function unconfirmedDraftSave() {
  return new GmailReadError(
    "Mail could not confirm whether the earlier draft save landed. Try again.",
    "gmail_draft_conflict",
    409,
  );
}

async function findDraftByClientCreateId(
  connection: Awaited<ReturnType<typeof requireMail2GmailWriteConnection>>,
  clientCreateId: string,
  mode: "retry" | "discard",
) {
  let match: z.infer<typeof DraftMarkerSchema> | undefined;
  let pageToken: string | undefined;
  const visited = new Set<string>();
  for (;;) {
    const list = invalidGmailPayload(
      DraftListSchema,
      await requestGmailJson(
        connection,
        "/users/me/drafts",
        {
          maxResults: CREATE_RETRY_SCAN_LIMIT,
          ...(pageToken ? { pageToken } : {}),
        },
        32 * 1024,
      ),
    );
    const refs = list.drafts ?? [];
    for (
      let index = 0;
      index < refs.length;
      index += DRAFT_MARKER_SCAN_CONCURRENCY
    ) {
      const chunk = refs.slice(index, index + DRAFT_MARKER_SCAN_CONCURRENCY);
      const fetched = await Promise.all(
        chunk.map(async (reference) =>
          invalidGmailPayload(
            DraftMarkerSchema,
            await requestGmailJson(
              connection,
              `/users/me/drafts/${encodeURIComponent(reference.id)}`,
              { format: "metadata", metadataHeaders: CLIENT_CREATE_ID_HEADER },
              32 * 1024,
            ),
          ),
        ),
      );
      for (const [offset, draft] of fetched.entries()) {
        const markers = draft.message?.payload?.headers?.filter(
          (header) =>
            header.name.toLowerCase() === CLIENT_CREATE_ID_HEADER.toLowerCase(),
        );
        if (mode === "retry") {
          if (markers?.[0]?.value.trim() === clientCreateId) return draft;
          continue;
        }
        // A destructive operation needs one stable match across *all* pages.
        if (!markers?.some((header) => header.value.trim() === clientCreateId))
          continue;
        const ref = chunk[offset];
        if (
          match ||
          markers.length !== 1 ||
          ref?.id !== draft.id ||
          !draft.message?.id ||
          ref.message?.id !== draft.message.id
        )
          throw unconfirmedDraftSave();
        match = draft;
      }
    }
    if (!list.nextPageToken) return match;
    if (visited.has(list.nextPageToken)) throw unconfirmedDraftSave();
    visited.add(list.nextPageToken);
    pageToken = list.nextPageToken;
  }
}

export async function discardPendingMailDraft(input: {
  ownerEmail: string;
  accountEmail: string;
  clientCreateId: string;
  threadId?: string;
}) {
  const connection = await requireMail2GmailWriteConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  const draft = await findDraftByClientCreateId(
    connection,
    input.clientCreateId,
    "discard",
  );
  if (
    !draft?.message?.id ||
    (input.threadId && draft.message.threadId !== input.threadId)
  )
    throw unconfirmedDraftSave();
  const result = await deleteGmailDraft({
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail,
    connection,
    draftId: draft.id,
    expectedMessageId: draft.message.id,
  });
  return { ...result, messageId: draft.message.id };
}

export type SaveGmailDraftInput = {
  ownerEmail: string;
  accountEmail: string;
  draftId?: string;
  to: string[];
  // Omitted on an update keeps the saved draft's list; drafts.update replaces
  // the whole message, so a blank default would erase recipients.
  cc?: string[];
  bcc?: string[];
  from?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  attachments?: z.infer<typeof GmailAttachmentSchema>[];
  expectedAttachmentFingerprint?: string;
  expectedMessageId?: string;
  threadId?: string;
  inReplyToRfc822Id?: string;
  references?: string;
  clientCreateId?: string;
  createRetry?: boolean;
  // A create that names a thread but no recipients: address it to whoever a
  // reply to that thread's last message goes to (the reply composer's rule).
  deriveReplyRecipients?: boolean;
  connection?: GmailConnection;
};

// Same headers read-mail-thread's replyHint carries, so a reply drafted from a
// bare thread id threads in Gmail exactly like one drafted from the composer.
async function readThreadReplyHeaders(
  input: SaveGmailDraftInput,
  threadId: string,
) {
  const thread = await getGmailThread({
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail,
    threadId,
  });
  const last = thread.messages[thread.messages.length - 1];
  if (!last?.messageId)
    throw new GmailReadError(
      "This conversation has no message to reply to.",
      "gmail_draft_threading_unavailable",
      409,
    );
  return {
    inReplyToRfc822Id: last.messageId,
    references: [last.references, last.messageId]
      .filter(Boolean)
      .join(" ")
      .trim(),
    replyTo:
      input.deriveReplyRecipients && input.to.length === 0
        ? replyAllRecipients(last, input.accountEmail).to
        : [],
  };
}

const processState = globalThis as typeof globalThis & {
  mail2LocalDraftUpdates?: Map<string, Promise<unknown>>;
};
const localDraftUpdates = (processState.mail2LocalDraftUpdates ??= new Map());

export async function saveGmailDraft(input: SaveGmailDraftInput) {
  if (!input.draftId) return saveGmailDraftUnlocked(input);
  const connection =
    input.connection ??
    (await requireMail2GmailWriteConnection(
      input.ownerEmail,
      input.accountEmail,
    ));
  if (isLocalDatabase()) {
    const key = JSON.stringify([
      input.ownerEmail.trim().toLowerCase(),
      input.accountEmail.trim().toLowerCase(),
      input.draftId,
    ]);
    const previous = localDraftUpdates.get(key) ?? Promise.resolve();
    const save = () => saveGmailDraftUnlocked({ ...input, connection });
    const update = previous.then(save, save);
    localDraftUpdates.set(key, update);
    try {
      return await update;
    } finally {
      if (localDraftUpdates.get(key) === update) localDraftUpdates.delete(key);
    }
  }
  return getDb().transaction(async (db) => {
    await db.execute(sql`select pg_advisory_xact_lock(
      hashtext(${`mail2-gmail-draft:${input.ownerEmail.trim().toLowerCase()}`}),
      hashtext(${`${input.accountEmail.trim().toLowerCase()}:${input.draftId}`})
    )`);
    return saveGmailDraftUnlocked({ ...input, connection }, db);
  });
}

async function saveGmailDraftUnlocked(
  input: SaveGmailDraftInput,
  tx?: DraftCacheTransaction,
) {
  const connection =
    input.connection ??
    (await requireMail2GmailWriteConnection(
      input.ownerEmail,
      input.accountEmail,
    ));
  if (
    input.clientCreateId !== undefined &&
    !CLIENT_CREATE_ID_PATTERN.test(input.clientCreateId)
  )
    throw new GmailReadError(
      "Invalid draft create id.",
      "gmail_request_rejected",
      400,
    );
  let draftId = input.draftId;
  let derivedTo: string[] | undefined;
  let adopted = false;
  if (!draftId && input.clientCreateId && input.createRetry) {
    const landed = await findDraftByClientCreateId(
      connection,
      input.clientCreateId,
      "retry",
    );
    if (landed) {
      draftId = landed.id;
      adopted = true;
    }
  }
  if (draftId) {
    const existing = await getGmailDraft({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      draftId,
      includeAttachmentData: true,
    });
    input = {
      ...input,
      cc: input.cc ?? existing.cc,
      bcc: input.bcc ?? existing.bcc,
    };
    if (
      input.expectedMessageId &&
      input.expectedMessageId !== existing.messageId
    ) {
      throw new GmailReadError(
        "This draft changed elsewhere. Reopen it before saving.",
        "gmail_draft_conflict",
        409,
      );
    }
    const verifiedUnavailableAttachment =
      existing.attachmentDataUnavailable &&
      Boolean(input.expectedMessageId && input.expectedAttachmentFingerprint) &&
      Array.isArray(input.attachments);
    if (
      (existing.preservationSupported === false &&
        !verifiedUnavailableAttachment) ||
      (existing.hasAttachments &&
        !verifiedUnavailableAttachment &&
        (!existing.attachmentFingerprint ||
          existing.attachmentFingerprint !==
            (adopted
              ? existing.attachmentFingerprint
              : input.expectedAttachmentFingerprint)))
    ) {
      throw new GmailReadError(
        "This draft contains content that Mail cannot safely preserve.",
        "gmail_draft_attachment_unsupported",
        409,
      );
    }
    if (
      !input.inReplyToRfc822Id &&
      !input.references &&
      existing.threading &&
      (!input.threadId || input.threadId === existing.threading.threadId)
    ) {
      input = {
        ...input,
        threadId: existing.threading.threadId,
        inReplyToRfc822Id: existing.threading.inReplyToRfc822Id,
        references: existing.threading.references,
      };
    }
    if (
      existing.threadId &&
      !existing.isStandalone &&
      (!existing.threading ||
        input.threadId !== existing.threading.threadId ||
        input.inReplyToRfc822Id !== existing.threading.inReplyToRfc822Id ||
        input.references !== existing.threading.references)
    ) {
      throw new GmailReadError(
        "This threaded draft's original reply headers are unavailable.",
        "gmail_draft_threading_unavailable",
        409,
      );
    }
    if (
      (!existing.threadId || existing.isStandalone) &&
      (input.threadId || input.inReplyToRfc822Id || input.references)
    ) {
      throw new GmailReadError(
        "A new thread cannot be added while updating this draft.",
        "gmail_draft_threading_unavailable",
        409,
      );
    }
  } else if (
    input.threadId &&
    ((!input.inReplyToRfc822Id && !input.references) ||
      (input.deriveReplyRecipients && input.to.length === 0))
  ) {
    const { replyTo, ...headers } = await readThreadReplyHeaders(
      input,
      input.threadId,
    );
    const deriveTo = input.deriveReplyRecipients && input.to.length === 0;
    input = {
      ...input,
      ...(!input.inReplyToRfc822Id && !input.references ? headers : {}),
      ...(deriveTo ? { to: replyTo } : {}),
    };
    if (deriveTo) derivedTo = replyTo;
  }
  const baseRaw = createGmailRawMessage({
    type: "send",
    to: input.to,
    cc: input.cc ?? [],
    bcc: input.bcc ?? [],
    ...(input.from ? { from: input.from } : {}),
    subject: input.subject,
    bodyText: input.bodyText,
    ...(input.bodyHtml !== undefined ? { bodyHtml: input.bodyHtml } : {}),
    ...(input.attachments ? { attachments: input.attachments } : {}),
    ...(input.threadId ? { threadId: input.threadId } : {}),
    ...(input.inReplyToRfc822Id
      ? { inReplyToRfc822Id: input.inReplyToRfc822Id }
      : {}),
    ...(input.references ? { references: input.references } : {}),
  });
  const raw = input.clientCreateId
    ? Buffer.from(
        `${CLIENT_CREATE_ID_HEADER}: ${input.clientCreateId}\r\n` +
          Buffer.from(baseRaw, "base64url").toString("utf8"),
        "utf8",
      ).toString("base64url")
    : baseRaw;
  await invalidateDraftSnapshot(input, undefined, tx);
  let response: unknown;
  let providerDraftId: string | undefined;
  try {
    response = await requestGmailJson(
      connection,
      draftId
        ? `/users/me/drafts/${encodeURIComponent(draftId)}`
        : "/users/me/drafts",
      {},
      32 * 1024,
      {
        method: draftId ? "PUT" : "POST",
        body: {
          message: {
            raw,
            ...(input.threadId ? { threadId: input.threadId } : {}),
          },
        },
      },
    );
    const parsed = DraftResponseSchema.safeParse(response);
    if (parsed.success) providerDraftId = parsed.data.id;
  } finally {
    await invalidateDraftSnapshot(
      input,
      providerDraftId ? { draftId: providerDraftId } : {},
      tx,
    );
  }
  const draft = invalidGmailPayload(DraftResponseSchema, response);
  if (draft.message?.id) {
    const threadId = draft.message.threadId ?? input.threadId;
    const messageId = draft.message.id;
    await updateDraftCache(
      () =>
        upsertSavedDurableDraft({
          ownerEmail: input.ownerEmail,
          accountEmail: input.accountEmail,
          row: {
            draftId: draft.id,
            messageId,
            ...(threadId ? { threadId } : {}),
            from: input.from ?? input.accountEmail,
            to: input.to.join(", "),
            subject: input.subject,
            snippet: normalizeDraftSnippetText(input.bodyText.slice(0, 200)),
            date:
              gmailDraftDate(draft.message?.internalDate) ??
              new Date().toISOString(),
          },
          ...(tx ? { tx } : {}),
        }),
      { draftId: draft.id },
    );
  } else {
    await updateDraftCache(
      () =>
        removeDurableDraft({
          ...input,
          draftId: draft.id,
          ...(tx ? { tx } : {}),
        }),
      {
        draftId: draft.id,
      },
    );
  }
  const result = {
    draftId: draft.id,
    ...(derivedTo ? { to: derivedTo } : {}),
    ...(draft.message?.id ? { messageId: draft.message.id } : {}),
    ...(input.attachments
      ? { attachmentFingerprint: gmailAttachmentFingerprint(input.attachments) }
      : {}),
    ...(draft.message?.threadId ? { threadId: draft.message.threadId } : {}),
  };
  rememberDraftWriteConnection(result, connection);
  return result;
}

export async function deleteGmailDraft(input: {
  ownerEmail: string;
  accountEmail: string;
  draftId: string;
  expectedMessageId?: string;
  connection?: GmailConnection;
}): Promise<{ draftId: string; outcome: "deleted" | "not_found" }> {
  const connection =
    input.connection ??
    (await requireMail2GmailWriteConnection(
      input.ownerEmail,
      input.accountEmail,
    ));
  let threadId: string | undefined;
  if (input.expectedMessageId) {
    let existing: Awaited<ReturnType<typeof getGmailDraft>>;
    try {
      existing = await getGmailDraft({
        ownerEmail: input.ownerEmail,
        accountEmail: input.accountEmail,
        draftId: input.draftId,
      });
    } catch (error) {
      if (isMissingGmailResource(error)) {
        await updateDraftCache(() => removeDurableDraft(input), {});
        return { draftId: input.draftId, outcome: "not_found" };
      }
      throw error;
    }
    threadId = existing.threadId;
    if (existing.messageId !== input.expectedMessageId) {
      throw new GmailReadError(
        "This draft changed elsewhere. Reopen it before deleting.",
        "gmail_draft_conflict",
        409,
      );
    }
  }
  await invalidateDraftSnapshot(input);
  try {
    try {
      await requestGmailJson(
        connection,
        `/users/me/drafts/${encodeURIComponent(input.draftId)}`,
        {},
        32 * 1024,
        { method: "DELETE" },
      );
    } catch (error) {
      if (!isMissingGmailResource(error)) throw error;
      await updateDraftCache(() => removeDurableDraft(input), {});
      return { draftId: input.draftId, outcome: "not_found" };
    }
  } finally {
    await invalidateDraftSnapshot(input, {});
  }
  await updateDraftCache(() => removeDurableDraft(input), {});
  // Search hits are served from the durable thread cache without a provider
  // read, and Gmail's search ids lag a delete: drop the draft's thread row so
  // the next search re-reads it (a missing thread is dropped as a 404).
  if (threadId)
    await deleteDurableThreadMetadata({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      threadId,
    });
  return { draftId: input.draftId, outcome: "deleted" };
}
