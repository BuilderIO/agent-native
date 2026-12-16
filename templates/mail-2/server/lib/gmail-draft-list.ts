import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";

import { normalizeDraftSnippetText } from "../../shared/draft-snippet-preview.js";
import { GmailAttachmentsSchema } from "../../shared/gmail-outbox.js";
import {
  isValidRecipientAddress,
  normalizeRecipientAddress,
} from "../../shared/mail-recipient.js";
import { getDb } from "../db/index.js";
import { mailThreadMessages } from "../db/schema.js";
import { gmailAttachmentFingerprint } from "./gmail-attachment-fingerprint.js";
import { isBase64Url } from "./gmail-base64url.js";
import {
  type GmailConnection,
  GMAIL_ATTACHMENT_RESPONSE_BYTES,
  GmailReadError,
  invalidGmailPayload,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";
import { gmailDraftDate } from "./gmail-draft-date.js";
import {
  advanceDraftListRevision,
  publishDraftListSnapshot,
  readDraftListRevision,
  readDraftListSnapshot,
  readDurableDraftList,
  readDurableDraftMetadata,
  writeDurableDraftMetadata,
} from "./gmail-draft-metadata-cache.js";
import { getScheduledGmailReminders } from "./gmail-outbox.js";
import { readMailMirrorSyncedAt } from "./gmail-sync.js";
import { decodeGmailSnippet } from "./inbox-text.js";
import { isProviderUnavailableError } from "./mail-read-backoff.js";
import { isMirrorFresh } from "./mail-read-freshness.js";
const MAX_DRAFTS = 25;
const DRAFT_GET_CONCURRENCY = 5;
const MAX_METADATA_BYTES = 16 * 1024;
const MAX_DRAFT_BYTES = 4 * 1024 * 1024;

const DraftReferenceSchema = z
  .object({
    id: z.string().min(1),
    message: z
      .object({
        id: z.string().min(1),
        threadId: z.string().min(1).optional(),
      })
      .passthrough(),
  })
  .passthrough();

const DraftListResponseSchema = z
  .object({
    drafts: z.array(DraftReferenceSchema).max(MAX_DRAFTS).optional(),
    nextPageToken: z.string().min(1).max(6000).optional(),
    resultSizeEstimate: z.number().int().nonnegative().optional(),
  })
  .passthrough();

const HeaderSchema = z
  .object({
    name: z.string(),
    value: z.string(),
  })
  .passthrough();

const MetadataMessageSchema = z
  .object({
    id: z.string().min(1),
    threadId: z.string().min(1).optional(),
    internalDate: z.union([z.string(), z.number()]).optional(),
    snippet: z.string().optional(),
    labelIds: z.array(z.string()).optional(),
    payload: z
      .object({ headers: z.array(HeaderSchema).optional() })
      .passthrough()
      .optional(),
  })
  .passthrough();

const MetadataDraftSchema = z
  .object({ id: z.string().min(1), message: MetadataMessageSchema })
  .passthrough();

interface GmailMimePart {
  mimeType?: string | undefined;
  filename?: string | undefined;
  headers?: Array<{ name: string; value: string }> | undefined;
  body?:
    | {
        data?: string | undefined;
        attachmentId?: string | undefined;
        size?: number | undefined;
      }
    | undefined;
  parts?: GmailMimePart[] | undefined;
}

const GmailMimePartSchema: z.ZodType<GmailMimePart> = z.lazy(() =>
  z
    .object({
      mimeType: z.string().optional(),
      filename: z.string().optional(),
      headers: z.array(HeaderSchema).optional(),
      body: z
        .object({
          data: z.string().optional(),
          attachmentId: z.string().optional(),
          size: z.number().int().nonnegative().optional(),
        })
        .passthrough()
        .optional(),
      parts: z.array(GmailMimePartSchema).optional(),
    })
    .passthrough(),
);

const FullDraftResponseSchema = z
  .object({
    id: z.string().min(1),
    message: z
      .object({
        id: z.string().min(1),
        threadId: z.string().min(1).optional(),
        internalDate: z.union([z.string(), z.number()]).optional(),
        payload: GmailMimePartSchema,
      })
      .passthrough(),
  })
  .passthrough();

export interface GmailDraftListItem {
  draftId: string;
  messageId: string;
  threadId?: string;
  from: string;
  to: string;
  subject: string;
  snippet: string;
  date?: string;
  labelIds?: string[] | undefined;
  reminderAt?: string | undefined;
}

function headerValue(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string,
): string {
  return (
    headers?.find((header) => header.name.toLowerCase() === name)?.value ?? ""
  ).trim();
}

function partDisposition(part: GmailMimePart): string {
  return headerValue(part.headers, "content-disposition")
    .split(";")[0]!
    .trim()
    .toLowerCase();
}

async function listDraftMetadata(
  connection: Awaited<ReturnType<typeof requireMail2GmailReadConnection>>,
  ownerEmail: string,
  accountEmail: string,
  references: z.infer<typeof DraftReferenceSchema>[],
  revision: number,
  startedAt: number,
): Promise<{
  drafts: GmailDraftListItem[];
  partialError?: { errorCode: string; details?: GmailReadError["details"] };
  nextPageNotBefore?: number;
}> {
  // A drafts page lists up to 25 ids and then calls one GetDraft per id. Every
  // refresh repeated those 25 provider reads — the per-item GetDraft fan-out the
  // Gmail call-volume audit measured after a publish. Reuse a draft's cached
  // metadata when its own id and message id are unchanged; a save replaces the
  // message id, so a changed id is a miss.
  let cached: Awaited<ReturnType<typeof readDurableDraftMetadata>>;
  try {
    cached = await readDurableDraftMetadata({
      ownerEmail,
      accountEmail,
      draftIds: references.map((reference) => reference.id),
    });
  } catch {
    throw draftCacheUnavailable();
  }
  const rowsById = new Map<string, GmailDraftListItem>();
  const misses: z.infer<typeof DraftReferenceSchema>[] = [];
  for (const reference of references) {
    const hit = cached.get(reference.id);
    if (
      hit &&
      hit.messageId === reference.message.id &&
      (hit.labelIds === undefined || hit.labelIds.length > 0)
    ) {
      rowsById.set(reference.id, hit);
      continue;
    }
    misses.push(reference);
  }
  let partialError:
    | { errorCode: string; details?: GmailReadError["details"] }
    | undefined;
  const fetched: GmailDraftListItem[] = [];
  const fetchOne = async (
    reference: z.infer<typeof DraftReferenceSchema>,
  ): Promise<GmailDraftListItem | undefined> => {
    try {
      const response = await requestGmailJson(
        connection,
        "/users/me/drafts/" + encodeURIComponent(reference.id),
        { format: "metadata" },
        MAX_METADATA_BYTES,
      );
      const metadata = invalidGmailPayload(MetadataDraftSchema, response);
      if (metadata.id !== reference.id) {
        throw new GmailReadError(
          "Gmail returned a draft that did not match the requested item.",
          "gmail_invalid_response",
          502,
        );
      }
      const draft = metadata.message;
      const headers = draft.payload?.headers;
      const threadId =
        draft.threadId ??
        (draft.id === reference.message.id
          ? reference.message.threadId
          : undefined);
      const date = gmailDraftDate(draft.internalDate);
      const row: GmailDraftListItem = {
        draftId: reference.id,
        messageId: draft.id,
        ...(threadId ? { threadId } : {}),
        from: headerValue(headers, "from"),
        to: headerValue(headers, "to"),
        subject: displaySubject(headerValue(headers, "subject")),
        snippet: normalizeDraftSnippetText(
          decodeGmailSnippet(draft.snippet ?? ""),
        ),
        ...(date ? { date } : {}),
        ...(draft.labelIds?.length ? { labelIds: draft.labelIds } : {}),
      };
      return row;
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      if (error.errorCode === "gmail_resource_not_found") return undefined;
      throw error;
    }
  };
  // Bounded concurrency; a refusal stops later batches, and rows fetched in the
  // same batch are kept so a retry reads only what is still missing.
  for (
    let i = 0;
    i < misses.length && !partialError;
    i += DRAFT_GET_CONCURRENCY
  ) {
    const settled = await Promise.allSettled(
      misses.slice(i, i + DRAFT_GET_CONCURRENCY).map(fetchOne),
    );
    for (const result of settled) {
      if (result.status === "fulfilled") {
        if (result.value) {
          rowsById.set(result.value.draftId, result.value);
          fetched.push(result.value);
        }
        continue;
      }
      const error = result.reason;
      if (!(error instanceof GmailReadError)) throw error;
      if (error.errorCode === "gmail_invalid_response" && rowsById.size === 0)
        throw error;
      partialError ??= {
        errorCode: error.errorCode,
        ...(error.details ? { details: error.details } : {}),
      };
    }
  }
  if (fetched.length > 0) {
    try {
      await writeDurableDraftMetadata({
        ownerEmail,
        accountEmail,
        rows: fetched,
        revision,
        startedAt,
      });
    } catch {
      console.warn("[mail-draft-metadata] cache-write-failed");
    }
  }
  return {
    drafts: references
      .map((reference) => rowsById.get(reference.id))
      .filter((row): row is GmailDraftListItem => row !== undefined),
    ...(partialError ? { partialError } : {}),
  };
}

/**
 * Present only when the rows are not the whole page Gmail described: `partial`
 * hydration stopped on a refusal (resume at nextPageNotBefore), `stale` rows
 * came from the local store. A malformed Gmail page throws instead.
 */
export type GmailDraftListIncomplete =
  | { kind: "partial"; errorCode: string; returned: number; expected: number }
  | { kind: "stale"; errorCode: string };

const DEFAULT_PARTIAL_RETRY_MS = 5000;
const MIN_RETRY_DELAY_MS = 1000;

function retryDelayMs(details: GmailReadError["details"] | undefined): number {
  const seconds = details?.retryAfterSeconds;
  if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) {
    return Math.max(MIN_RETRY_DELAY_MS, Math.ceil(seconds * 1000));
  }
  return DEFAULT_PARTIAL_RETRY_MS;
}

function staleDraftPage(
  error: GmailReadError,
  drafts: GmailDraftListItem[],
  since: number | null,
): GmailDraftListPage {
  return {
    drafts,
    source: "cache",
    incomplete: { kind: "stale", errorCode: error.errorCode },
    stale: { code: error.errorCode, since },
    nextPageNotBefore: Date.now() + retryDelayMs(error.details),
  };
}

export interface GmailDraftListPage {
  drafts: GmailDraftListItem[];
  incomplete?: GmailDraftListIncomplete;
  partialError?: { errorCode: string; details?: GmailReadError["details"] };
  nextPageNotBefore?: number;
  nextPageToken?: string;
  resultSizeEstimate?: number;
  /** Set when the page came from the local store instead of Gmail. */
  source?: "cache";
  stale?: { code: string; since: number | null };
}

// One in-process list per account page: a concurrent caller joins the running
// one instead of repeating its per-draft GetDraft reads.
interface InflightDraftList {
  page?: Promise<GmailDraftListPage>;
  revision?: number;
}
const inflightDraftLists = new Map<string, InflightDraftList>();

interface DraftListInput {
  ownerEmail: string;
  accountEmail: string;
  pageToken?: string;
  query?: string;
}

async function attachDraftReminders(
  input: DraftListInput,
  drafts: GmailDraftListItem[],
): Promise<GmailDraftListItem[]> {
  const threadIds = drafts
    .map((draft) => draft.threadId)
    .filter((threadId): threadId is string => Boolean(threadId));
  if (threadIds.length === 0) return drafts;
  try {
    const reminders = await getScheduledGmailReminders({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      threadIds,
    });
    if (reminders.size === 0) return drafts;
    return drafts.map((draft) => {
      const reminderAt = draft.threadId
        ? reminders.get(draft.threadId)
        : undefined;
      return reminderAt ? { ...draft, reminderAt } : draft;
    });
  } catch {
    return drafts;
  }
}

export async function listGmailDrafts(
  input: DraftListInput,
): Promise<GmailDraftListPage> {
  const key = JSON.stringify([
    input.ownerEmail.trim().toLowerCase(),
    input.accountEmail.trim().toLowerCase(),
    input.pageToken ?? null,
    input.query ?? null,
  ]);
  const running = inflightDraftLists.get(key);
  if (running?.page) {
    let current: number | null;
    try {
      current = await readDraftListRevision(input);
    } catch (cause) {
      console.error("[mail-draft-snapshot] revision-read-failed", cause);
      throw draftCacheUnavailable();
    }
    if (
      (running.revision === undefined || running.revision === current) &&
      inflightDraftLists.get(key) === running
    )
      return running.page;
  }
  const entry: InflightDraftList = {};
  const page = listGmailDraftsOnce(input, (revision) => {
    entry.revision = revision;
  })
    .then(async (result) => ({
      ...result,
      drafts: await attachDraftReminders(input, result.drafts),
    }))
    .finally(() => {
      if (inflightDraftLists.get(key) === entry) inflightDraftLists.delete(key);
    });
  entry.page = page;
  inflightDraftLists.set(key, entry);
  return page;
}

function draftCacheUnavailable() {
  return new GmailReadError(
    "The local Gmail cache is temporarily unavailable. Try again shortly.",
    "gmail_cache_unavailable",
    503,
  );
}

async function listGmailDraftsOnce(
  input: DraftListInput,
  observeRevision: (revision: number) => void,
): Promise<GmailDraftListPage> {
  const startedAt = Date.now();
  let snapshot: Awaited<ReturnType<typeof readDraftListSnapshot>> = null;
  let revision: number | null = null;
  const canUseSnapshot =
    input.pageToken === undefined && input.query === undefined;
  if (canUseSnapshot) {
    try {
      snapshot = await readDraftListSnapshot(input);
      if (snapshot) observeRevision(snapshot.revision);
      if (
        snapshot &&
        isMirrorFresh(snapshot.completedAt) &&
        snapshot.drafts.every(
          (draft) => draft.labelIds === undefined || draft.labelIds.length > 0,
        )
      ) {
        return { drafts: snapshot.drafts };
      }
    } catch (cause) {
      console.error("[mail-draft-snapshot] read-failed", cause);
      throw draftCacheUnavailable();
    }
  }
  try {
    revision = await advanceDraftListRevision(input, false);
    observeRevision(revision);
  } catch (cause) {
    console.error("[mail-draft-snapshot] revision-failed", cause);
    throw draftCacheUnavailable();
  }
  let connection: Awaited<ReturnType<typeof requireMail2GmailReadConnection>>;
  let response: unknown;
  try {
    connection = await requireMail2GmailReadConnection(
      input.ownerEmail,
      input.accountEmail,
    );
    response = await requestGmailJson(
      connection,
      "/users/me/drafts",
      {
        maxResults: MAX_DRAFTS,
        ...(input.pageToken ? { pageToken: input.pageToken } : {}),
        ...(input.query ? { q: input.query } : {}),
      },
      MAX_METADATA_BYTES,
    );
  } catch (error) {
    // Paused or rate-limited reads slow down instead of failing: the cached
    // rows answer the first page, marked so no caller reads them as live. A
    // later page has no cache cursor, and an empty cache proves nothing, so
    // both keep the typed refusal.
    if (!isProviderUnavailableError(error) || !canUseSnapshot) throw error;
    if (snapshot)
      return staleDraftPage(error, snapshot.drafts, snapshot.completedAt);
    const cached = await readDurableDraftList({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      limit: MAX_DRAFTS,
    });
    if (cached.length === 0) throw error;
    return staleDraftPage(
      error,
      cached,
      (await readMailMirrorSyncedAt(input.ownerEmail, input.accountEmail)) ??
        null,
    );
  }
  const page = invalidGmailPayload(DraftListResponseSchema, response);
  const result = await listDraftMetadata(
    connection,
    input.ownerEmail,
    input.accountEmail,
    page.drafts ?? [],
    revision,
    startedAt,
  );
  // A first page that is the whole mailbox's drafts, fully hydrated, is the
  // proof a later warm read needs: the cache then equals the list exactly.
  if (
    canUseSnapshot &&
    !page.nextPageToken &&
    !result.partialError &&
    result.drafts.length === (page.drafts ?? []).length
  ) {
    if (revision !== null)
      await publishDraftListSnapshot({
        ownerEmail: input.ownerEmail,
        accountEmail: input.accountEmail,
        rows: result.drafts,
        revision,
      });
  }
  const expected = (page.drafts ?? []).length;
  const retryMs = retryDelayMs(result.partialError?.details);
  return {
    ...result,
    ...(result.partialError
      ? {
          incomplete: {
            kind: "partial" as const,
            errorCode: result.partialError.errorCode,
            returned: result.drafts.length,
            expected,
          },
          nextPageNotBefore: Date.now() + retryMs,
        }
      : {}),
    ...(page.nextPageToken ? { nextPageToken: page.nextPageToken } : {}),
    ...(page.resultSizeEstimate !== undefined
      ? { resultSizeEstimate: page.resultSizeEstimate }
      : {}),
  };
}

function decodeText(bytes: Buffer, charset: string): string {
  const normalized = charset.toLowerCase();
  if (normalized === "iso-8859-1" || normalized === "latin1")
    return bytes.toString("latin1");
  if (normalized === "us-ascii" || normalized === "ascii") {
    if (bytes.some((byte) => byte > 0x7f)) throw new Error("Invalid ASCII.");
    return bytes.toString("ascii");
  }
  if (!["utf-8", "utf8", "windows-1252"].includes(normalized))
    throw new Error("Unsupported charset.");
  return new TextDecoder(normalized, { fatal: true, ignoreBOM: true }).decode(
    bytes,
  );
}

function decodeSubject(value: string): string {
  const unfolded = value.replace(/\r\n[ \t]+/g, " ");
  const words = /=\?([^?\s]+)\?([bq])\?([^?\s]+)\?=/gi;
  let result = "";
  let end = 0;
  let previousEncoded = false;
  try {
    for (const match of unfolded.matchAll(words)) {
      const start = match.index!;
      const after = start + match[0].length;
      if (
        (start > 0 && !/[ \t]/.test(unfolded[start - 1]!)) ||
        (after < unfolded.length && !/[ \t]/.test(unfolded[after]!))
      )
        continue;
      const between = unfolded.slice(end, match.index);
      if (!previousEncoded || !/^[ \t]*$/.test(between)) result += between;
      const encoded = match[3]!;
      let bytes: Buffer;
      if (match[2]!.toLowerCase() === "b") {
        if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
          throw new Error("Invalid encoded subject.");
        bytes = Buffer.from(encoded, "base64");
        if (bytes.toString("base64") !== encoded)
          throw new Error("Invalid encoded subject.");
      } else {
        const octets: number[] = [];
        for (let index = 0; index < encoded.length; index++) {
          const character = encoded[index]!;
          if (character === "=") {
            const hex = encoded.slice(index + 1, index + 3);
            if (!/^[0-9a-f]{2}$/i.test(hex))
              throw new Error("Invalid encoded subject.");
            octets.push(Number.parseInt(hex, 16));
            index += 2;
          } else {
            const code = character === "_" ? 32 : character.charCodeAt(0);
            if (code < 32 || code > 126)
              throw new Error("Invalid encoded subject.");
            octets.push(code);
          }
        }
        bytes = Buffer.from(octets);
      }
      result += decodeText(bytes, match[1]!);
      end = after;
      previousEncoded = true;
    }
    result += unfolded.slice(end);
    if (/[\x00-\x1f\x7f]/.test(result.replace(/\t/g, "")))
      throw new Error("Invalid subject.");
    return result;
  } catch {
    throw new GmailReadError(
      "Gmail returned a draft with an unreadable subject.",
      "gmail_invalid_response",
      502,
    );
  }
}

function displaySubject(value: string): string {
  try {
    return decodeSubject(value);
  } catch {
    return value;
  }
}

function decodeBodyPart(
  part: GmailMimePart,
  mimeType: "text/plain" | "text/html",
): string | undefined {
  if (
    part.filename ||
    partDisposition(part) === "attachment" ||
    headerValue(part.headers, "content-id")
  )
    return undefined;
  const data = part.body?.data;
  if (part.mimeType?.toLowerCase() === mimeType && data !== undefined) {
    if (!isBase64Url(data)) {
      throw new GmailReadError(
        "Gmail returned a draft with an unreadable body.",
        "gmail_message_body_unavailable",
        502,
      );
    }
    const bytes = Buffer.from(data, "base64url");
    const contentType = headerValue(part.headers, "content-type");
    const charsetMatch =
      /(?:^|;)\s*charset\s*=\s*(?:"([^"]*)"|([^;\s]+))/i.exec(contentType);
    const charset = (
      charsetMatch?.[1] ??
      charsetMatch?.[2] ??
      "utf-8"
    ).toLowerCase();
    try {
      if (/;\s*charset\s*=/i.test(contentType) && !charsetMatch)
        throw new Error("Invalid charset.");
      return decodeText(bytes, charset);
    } catch {
      throw new GmailReadError(
        "Gmail returned a draft with an unreadable body.",
        "gmail_message_body_unavailable",
        502,
      );
    }
  }
  for (const child of part.parts ?? []) {
    const body = decodeBodyPart(child, mimeType);
    if (body !== undefined) return body;
  }
  return undefined;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?>|<\/p\s*>|<\/div\s*>|<\/li\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function draftBodyText(payload: GmailMimePart): string {
  const plainText = decodeBodyPart(payload, "text/plain");
  if (plainText !== undefined) return plainText;
  const html = decodeBodyPart(payload, "text/html");
  return html === undefined ? "" : htmlToText(html);
}

function hasAttachments(part: GmailMimePart): boolean {
  return Boolean(
    part.filename?.trim() ||
    partDisposition(part) === "attachment" ||
    headerValue(part.headers, "content-id") ||
    part.body?.attachmentId ||
    part.parts?.some(hasAttachments),
  );
}

// The composer saves rich bodies as multipart/alternative with an
// independent text/plain sibling, and reopening edits the sanitised HTML, so
// that shape is editable. A lone or attached HTML part is not.
function isEditableHtmlAlternative(
  item: GmailMimePart,
  parent: GmailMimePart | undefined,
): boolean {
  return Boolean(
    parent?.mimeType?.toLowerCase() === "multipart/alternative" &&
    !item.filename &&
    partDisposition(item) !== "attachment" &&
    parent.parts?.some((sibling) => {
      const type = sibling.mimeType?.toLowerCase();
      return type === "text/plain" && !sibling.filename;
    }),
  );
}

function collectFileParts(part: GmailMimePart): {
  files: GmailMimePart[];
  supported: boolean;
} {
  const files: GmailMimePart[] = [];
  let supported = true;
  const visit = (item: GmailMimePart, parent?: GmailMimePart) => {
    const disposition = partDisposition(item);
    const contentId = headerValue(item.headers, "content-id");
    if (item.filename) {
      if (disposition === "inline" || contentId) supported = false;
      else files.push(item);
      return;
    } else if (
      disposition === "attachment" ||
      contentId ||
      item.body?.attachmentId ||
      (item.mimeType?.toLowerCase() === "text/html" &&
        !isEditableHtmlAlternative(item, parent)) ||
      (item.mimeType &&
        item.mimeType.toLowerCase() !== "text/html" &&
        !item.mimeType.toLowerCase().startsWith("multipart/") &&
        item.mimeType.toLowerCase() !== "text/plain")
    ) {
      supported = false;
    }
    for (const child of item.parts ?? []) visit(child, item);
  };
  visit(part);
  return { files, supported };
}

function recipientEmails(value: string): string[] {
  if (!value.trim()) return [];
  const unfolded = value.replace(/\r\n[ \t]+/g, " ");
  const parts: string[] = [];
  let quoted = false;
  let escaped = false;
  let start = 0;
  for (let index = 0; index < unfolded.length; index++) {
    const character = unfolded[index];
    if (escaped) escaped = false;
    else if (quoted && character === "\\") escaped = true;
    else if (character === '"') quoted = !quoted;
    else if (character === "," && !quoted) {
      parts.push(unfolded.slice(start, index).trim());
      start = index + 1;
    }
  }
  parts.push(unfolded.slice(start).trim());
  const addresses = parts.map((part) => {
    const angle = /^(?:(?:"(?:\\.|[^"\\])*"|[^"<>,]*)\s*)?<([^<>]+)>$/.exec(
      part,
    );
    return (angle?.[1] ?? part).trim();
  });
  if (
    quoted ||
    escaped ||
    addresses.length > 100 ||
    addresses.some((address) => !isValidRecipientAddress(address))
  )
    throw new GmailReadError(
      "Gmail returned a draft with an unreadable recipient.",
      "gmail_invalid_response",
      502,
    );
  return addresses;
}

// Standalone-draft detection reads the synced mailbox store, never Gmail: a
// thread is standalone unless the store holds a message other than the draft.
async function storeHasOtherThreadMessage(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  messageId: string;
}): Promise<boolean> {
  const rows = await getDb()
    .select({ messageId: mailThreadMessages.messageId })
    .from(mailThreadMessages)
    .where(
      and(
        eq(
          mailThreadMessages.ownerEmail,
          input.ownerEmail.trim().toLowerCase(),
        ),
        eq(
          mailThreadMessages.accountEmail,
          input.accountEmail.trim().toLowerCase(),
        ),
        eq(mailThreadMessages.threadId, input.threadId),
        ne(mailThreadMessages.messageId, input.messageId),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function getGmailDraft(input: {
  ownerEmail: string;
  accountEmail: string;
  draftId: string;
  includeAttachmentData?: boolean;
  metadataOnly?: boolean;
  connection?: GmailConnection;
}) {
  const connection =
    input.connection ??
    (await requireMail2GmailReadConnection(
      input.ownerEmail,
      input.accountEmail,
    ));
  if (input.metadataOnly) {
    const response = await requestGmailJson(
      connection,
      "/users/me/drafts/" + encodeURIComponent(input.draftId),
      { format: "metadata" },
      MAX_METADATA_BYTES,
    );
    const draft = invalidGmailPayload(MetadataDraftSchema, response);
    if (draft.id !== input.draftId)
      throw new GmailReadError(
        "Gmail returned a draft that did not match the requested item.",
        "gmail_invalid_response",
        502,
      );
    const headers = draft.message.payload?.headers;
    const date = gmailDraftDate(draft.message.internalDate);
    return {
      draftId: draft.id,
      messageId: draft.message.id,
      ...(draft.message.threadId ? { threadId: draft.message.threadId } : {}),
      to: recipientEmails(
        (headers ?? [])
          .filter((header) => header.name.toLowerCase() === "to")
          .map((header) => header.value)
          .join(", "),
      ),
      cc: recipientEmails(
        (headers ?? [])
          .filter((header) => header.name.toLowerCase() === "cc")
          .map((header) => header.value)
          .join(", "),
      ),
      bcc: recipientEmails(
        (headers ?? [])
          .filter((header) => header.name.toLowerCase() === "bcc")
          .map((header) => header.value)
          .join(", "),
      ),
      subject: decodeSubject(headerValue(headers, "subject")),
      bodyText: "",
      hasAttachments: false,
      preservationSupported: true,
      ...(date ? { date } : {}),
    };
  }
  const response = await requestGmailJson(
    connection,
    "/users/me/drafts/" + encodeURIComponent(input.draftId),
    { format: "full" },
    input.includeAttachmentData
      ? GMAIL_ATTACHMENT_RESPONSE_BYTES
      : MAX_DRAFT_BYTES,
  );
  const draft = invalidGmailPayload(FullDraftResponseSchema, response);
  if (draft.id !== input.draftId)
    throw new GmailReadError(
      "Gmail returned a draft that did not match the requested item.",
      "gmail_invalid_response",
      502,
    );
  const headers = (
    draft.message.payload as GmailMimePart & {
      headers?: Array<{ name: string; value: string }>;
    }
  ).headers;
  const from = normalizeRecipientAddress(
    headerValue(headers, "from"),
  ).toLowerCase();
  const date = gmailDraftDate(draft.message.internalDate);
  const references = headerValue(headers, "references");
  const referenceIds = references.split(/[ \t]+/).filter(Boolean);
  const inReplyToRfc822Id =
    headerValue(headers, "in-reply-to") ||
    referenceIds[referenceIds.length - 1] ||
    "";
  const threadingReferences =
    inReplyToRfc822Id && !referenceIds.includes(inReplyToRfc822Id)
      ? [...referenceIds, inReplyToRfc822Id].join(" ")
      : references;
  let isStandalone: boolean | undefined;
  if (
    input.includeAttachmentData &&
    draft.message.threadId &&
    !inReplyToRfc822Id
  ) {
    isStandalone = !(await storeHasOtherThreadMessage({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      threadId: draft.message.threadId,
      messageId: draft.message.id,
    }));
  }
  const parts = collectFileParts(draft.message.payload);
  let preservationSupported = parts.supported;
  let attachmentDataUnavailable = false;
  let attachments: z.infer<typeof GmailAttachmentsSchema> | undefined;
  if (input.includeAttachmentData && parts.supported) {
    const ATTACHMENT_CONCURRENCY = 3;
    const files: Array<{ filename: string; mimeType: string; data: string }> =
      [];
    for (
      let offset = 0;
      offset < parts.files.length && preservationSupported;
      offset += ATTACHMENT_CONCURRENCY
    ) {
      const batch = parts.files.slice(offset, offset + ATTACHMENT_CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map(async (part) => {
          let data = part.body?.data;
          if (data === undefined && part.body?.attachmentId) {
            let response: { data: string; size?: number | undefined };
            try {
              response = invalidGmailPayload(
                z
                  .object({
                    data: z.string(),
                    size: z.number().int().nonnegative().optional(),
                  })
                  .passthrough(),
                await requestGmailJson(
                  connection,
                  `/users/me/messages/${encodeURIComponent(draft.message.id)}/attachments/${encodeURIComponent(part.body.attachmentId)}`,
                  {},
                  GMAIL_ATTACHMENT_RESPONSE_BYTES,
                ),
              );
            } catch (error) {
              if (
                !(error instanceof GmailReadError) ||
                error.errorCode !== "gmail_response_truncated"
              )
                throw error;
              return { truncated: true as const };
            }
            data = response.data;
          }
          if (data === undefined && part.body?.size === 0) data = "";
          if (data === undefined || !isBase64Url(data))
            throw new GmailReadError(
              "Gmail returned an unreadable attachment.",
              "gmail_invalid_response",
              502,
            );
          const bytes = Buffer.from(data, "base64url");
          if (part.body?.size !== undefined && bytes.length !== part.body.size)
            throw new GmailReadError(
              "Gmail returned an incomplete attachment.",
              "gmail_invalid_response",
              502,
            );
          return {
            truncated: false as const,
            file: {
              filename: part.filename ?? "",
              mimeType: part.mimeType ?? "application/octet-stream",
              data: bytes.toString("base64"),
            },
          };
        }),
      );
      for (const item of batchResults) {
        if (item.truncated) {
          preservationSupported = false;
          attachmentDataUnavailable = true;
          break;
        }
        files.push(item.file);
      }
    }
    if (preservationSupported)
      attachments = invalidGmailPayload(GmailAttachmentsSchema, files);
  }
  const bodyHtml = decodeBodyPart(draft.message.payload, "text/html");
  return {
    draftId: draft.id,
    messageId: draft.message.id,
    ...(draft.message.threadId ? { threadId: draft.message.threadId } : {}),
    ...(draft.message.threadId && inReplyToRfc822Id
      ? {
          threading: {
            threadId: draft.message.threadId,
            inReplyToRfc822Id,
            references: threadingReferences,
          },
        }
      : {}),
    to: recipientEmails(
      (headers ?? [])
        .filter((header) => header.name.toLowerCase() === "to")
        .map((header) => header.value)
        .join(", "),
    ),
    cc: recipientEmails(
      (headers ?? [])
        .filter((header) => header.name.toLowerCase() === "cc")
        .map((header) => header.value)
        .join(", "),
    ),
    bcc: recipientEmails(
      (headers ?? [])
        .filter((header) => header.name.toLowerCase() === "bcc")
        .map((header) => header.value)
        .join(", "),
    ),
    ...(isValidRecipientAddress(from) &&
    from !== input.accountEmail.toLowerCase()
      ? { from }
      : {}),
    subject: decodeSubject(headerValue(headers, "subject")),
    bodyText: draftBodyText(draft.message.payload),
    ...(bodyHtml !== undefined ? { bodyHtml } : {}),
    hasAttachments: hasAttachments(draft.message.payload),
    preservationSupported,
    ...(attachmentDataUnavailable ? { attachmentDataUnavailable } : {}),
    ...(isStandalone !== undefined ? { isStandalone } : {}),
    ...(attachments
      ? {
          attachments,
          attachmentFingerprint: gmailAttachmentFingerprint(attachments),
        }
      : {}),
    ...(date ? { date } : {}),
  };
}
