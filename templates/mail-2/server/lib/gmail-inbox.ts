import { createHash } from "node:crypto";

import { getCredentialContext } from "@agent-native/core/server";
import { z } from "zod";

import { resolvedAttachmentName } from "../../shared/attachment-name.js";
import type {
  InboxConnectionAccount,
  InboxSplitId,
  InboxThreadItem,
  InboxThreadSender,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import {
  distinctInboxSenders,
  INBOX_SPLITS,
  isDefaultInboxSplitId,
  isInboxSplitId,
  parseDraftRecipientList,
} from "../../shared/inbox-threads.js";
import type { MailAutomation } from "../../shared/mail-automation.js";
import {
  expandImportantLabelTokens,
  classifyThreadWithIdentity,
  importantIdentity,
  importantIdentityAddresses,
  importantIdentityAddressesForAliases,
  importantIdentityForAliases,
  isImportantThreadWithIdentity,
  type ImportantIdentity,
} from "../../shared/mail-important-split.js";
import {
  parseProviderMailQuery,
  type MailLocalQueryNode,
} from "../../shared/mail-local-model.js";
import {
  isSystemReminderSender,
  isTriggeredReminderIdHeaderName,
  isTriggeredReminderLastMessageIdHeaderName,
  mailSplitEvidenceFromHeaders,
  type MailSplitEvidence,
} from "../../shared/mail-message-eligibility.js";
import { compareThreadOrder } from "../../shared/mail-thread-order.js";
import {
  decodeCharsetBytes,
  extractCharsetFromContentType,
  extractMimeFilename,
} from "../../shared/mime-encoding.js";
import { GMAIL_HTML_READ_VERSION } from "../../shared/thread-detail.js";
import type {
  InboxThreadDetailResult,
  InboxThreadMessage,
  InboxMessageAttachment,
} from "../../shared/thread-detail.js";
import { type GmailBudgetLane } from "./gmail-budget.js";
import {
  GMAIL_BATCH_MAX_THREADS,
  GmailReadError,
  invalidGmailPayload,
  invalidGmailResponse,
  hasMail2GmailWriteGrant,
  listMail2GmailConnections as listGmailConnections,
  parseGmailConnection,
  requestGmailJson as requestJson,
  requestGmailBatch,
  requireMail2GmailReadConnection,
  type GmailConnection,
  type Mail2GmailConnection,
} from "./gmail-connection.js";
import { listGmailSendAsForConnection } from "./gmail-send-as.js";
import { getGmailSyncMetadata, syncGmailInbox } from "./gmail-sync.js";
import {
  readDurableThreadMetadata,
  writeDurableThreadDeleted,
  type DurableThreadMetadata,
} from "./gmail-thread-metadata-cache.js";
import { decodeGmailSnippet, decodeHtmlApostrophes } from "./inbox-text.js";
import {
  readMirrorInboxItems,
  searchCachedInboxItems,
} from "./mail-chat-list.js";
import { readExcludedSplitLabels } from "./mail-excluded-split-labels.js";
import { listCachedInboxPage } from "./mail-inbox-store.js";
import { startInitialMailboxSync } from "./mail-initial-sync.js";
import {
  isProviderUnavailableError,
  mailPauseMessage,
  mailReadBackoff,
  noteMailReadFailure,
} from "./mail-read-backoff.js";
import { parseSenderHeader } from "./sender-header.js";
import { deriveMail2HeaderSignals } from "./triage-header-rules.js";

export { GmailReadError } from "./gmail-connection.js";
export type { GmailReadErrorCode } from "./gmail-connection.js";

function searchIncludesDiscardedMail(query: string): boolean {
  const hasScope = (
    node: MailLocalQueryNode | null,
    negated = false,
  ): boolean => {
    if (!node) return false;
    if (node.kind === "not") return hasScope(node.child, !negated);
    if (node.kind === "term")
      return (
        !negated &&
        /^(?:in:(?:spam|trash|anywhere|"(?:spam|trash|anywhere)")|(?:label|l):(?:spam|trash|"(?:spam|trash)"))$/i.test(
          node.value,
        )
      );
    return node.children.some((child) => hasScope(child, negated));
  };
  try {
    return hasScope(parseProviderMailQuery(query));
  } catch {
    // Gmail accepts search syntax beyond the local parser; still send it unchanged.
    return false;
  }
}

const MAX_THREADS = 25;
const MAX_SEARCH_HYDRATIONS = 20;
const MAX_SEARCH_CURSOR_LENGTH = 8192;
const SEARCH_CURSOR_VERSION = "g1";
const MAX_THREAD_METADATA_BYTES = 256 * 1024;
const MAX_SEARCH_HEADER_VALUE_CHARS = 2048;
const MAX_THREAD_BODY_BYTES = 4 * 1024 * 1024;
const MAX_THREAD_BODY_TEXT_CHARS = 100_000;
const MAX_THREAD_BODY_HTML_CHARS = 1_000_000;

const ThreadListSchema = z
  .object({
    resultSizeEstimate: z.number().int().nonnegative(),
    nextPageToken: z.string().min(1).max(6000).optional(),
    threads: z
      .array(z.object({ id: z.string().min(1) }).strict())
      .max(MAX_THREADS)
      .optional(),
  })
  .strict();

const SearchMessageListSchema = z
  .object({
    resultSizeEstimate: z.number().int().nonnegative(),
    nextPageToken: z.string().min(1).max(6000).optional(),
    messages: z
      .array(
        z
          .object({
            id: z.string().min(1),
            threadId: z.string().min(1),
          })
          .strict(),
      )
      .max(MAX_SEARCH_HYDRATIONS)
      .optional(),
  })
  .strict();

const GmailHeaderSchema = z
  .object({
    name: z.string(),
    value: z.string(),
  })
  .strict();

const ThreadMessageSchema = z
  .object({
    id: z.string().min(1),
    labelIds: z.array(z.string()).optional(),
    internalDate: z.union([z.string(), z.number()]),
    sizeEstimate: z.number().int().nonnegative().optional(),
    snippet: z.string().optional(),
    payload: z
      .object({
        headers: z.array(GmailHeaderSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ThreadGetSchema = z
  .object({
    id: z.string().min(1),
    historyId: z.string().optional(),
    messages: z.array(ThreadMessageSchema).min(1),
  })
  .strict();

interface GmailFullPayload {
  partId?: string | undefined;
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
  parts?: GmailFullPayload[] | undefined;
}

const GmailFullPayloadSchema: z.ZodType<GmailFullPayload> = z.lazy(() =>
  z
    .object({
      partId: z.string().optional(),
      mimeType: z.string().optional(),
      filename: z.string().optional(),
      headers: z.array(GmailHeaderSchema).optional(),
      body: z
        .object({
          data: z.string().optional(),
          attachmentId: z.string().min(1).optional(),
          size: z.number().int().nonnegative().optional(),
        })
        .strict()
        .optional(),
      parts: z.array(GmailFullPayloadSchema).optional(),
    })
    .strict(),
);

const FullMessageSchema = z
  .object({
    id: z.string().min(1),
    internalDate: z.union([z.string(), z.number()]),
    labelIds: z.array(z.string()).optional(),
    payload: GmailFullPayloadSchema,
  })
  .strict();

const FullThreadSchema = z
  .object({
    id: z.string().min(1),
    messages: z.array(FullMessageSchema).min(1),
  })
  .strict();

const MinimalThreadSchema = z
  .object({
    id: z.string().min(1),
    messages: z
      .array(z.object({ id: z.string().min(1) }).strict())
      .min(1)
      .max(1_000),
  })
  .strict();

const FullThreadMessageSchema = FullMessageSchema.extend({
  threadId: z.string().min(1),
}).strict();

type GmailMessage = z.infer<typeof ThreadMessageSchema>;

export interface GmailInboxThreadMetadata {
  splitId: InboxSplitId;
  item: InboxThreadItem;
  firstMessageSubject?: string;
  messages: Array<{
    id: string;
    from: string;
    fromEmail: string;
    sender?: { name: string | null; email: string } | null;
    rawFrom: string | null;
    triggeredReminderId?: string;
    triggeredReminderLastMessageId?: string;
    splitEvidence?: MailSplitEvidence;
    to: string;
    toEmails: string[];
    ccEmails: string[];
    bccEmails?: string[];
    recipientContacts?: Array<{ name: string | null; email: string }>;
    date: string;
    labelIds: string[] | null;
  }>;
  historyId?: string;
  latestMessageId: string;
  inInbox: boolean;
  isImportant: boolean;
  isAutomated: boolean;
  classification?: MailAutomation;
  sortSender?: string;
  sortBulk?: boolean;
  sortCalendar?: boolean;
}

function listQuery(splitId: InboxSplitId, searchQuery?: string): string {
  if (!isInboxSplitId(splitId)) throw invalidGmailResponse();
  return [
    "in:inbox",
    ...(searchQuery?.trim() ? [searchQuery.trim()] : []),
  ].join(" ");
}

function gmailLabelForSplit(splitId: InboxSplitId): string | null {
  return splitId === "inbox" || isDefaultInboxSplitId(splitId) ? null : splitId;
}

function searchQueryFingerprint(
  searchQuery: string,
  accountEmail: string,
  splitId: InboxSplitId,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        searchQuery,
        accountEmail.toLowerCase(),
        gmailLabelForSplit(splitId),
      ]),
    )
    .digest("hex");
}

function invalidSearchCursor(): GmailReadError {
  return new GmailReadError(
    "The Gmail search cursor is invalid or no longer matches this search.",
    "gmail_invalid_cursor",
    400,
  );
}

function encodeSearchCursor(
  searchQuery: string,
  pageToken: string,
  accountEmail: string,
  splitId: InboxSplitId,
): string {
  const encodedPageToken = Buffer.from(pageToken, "utf8").toString("base64url");
  const cursor = `${SEARCH_CURSOR_VERSION}.${searchQueryFingerprint(searchQuery, accountEmail, splitId)}.${encodedPageToken}`;
  if (cursor.length > MAX_SEARCH_CURSOR_LENGTH) {
    throw new GmailReadError(
      "Gmail returned a search cursor that exceeds the supported limit.",
      "gmail_invalid_response",
      502,
    );
  }
  return cursor;
}

function decodeSearchCursor(
  cursor: string,
  searchQuery: string,
  accountEmail: string,
  splitId: InboxSplitId,
): string {
  if (cursor.length > MAX_SEARCH_CURSOR_LENGTH) throw invalidSearchCursor();
  const [version, queryHash, encodedPageToken, ...extra] = cursor.split(".");
  if (
    version !== SEARCH_CURSOR_VERSION ||
    !queryHash ||
    !/^[a-f0-9]{64}$/.test(queryHash) ||
    queryHash !== searchQueryFingerprint(searchQuery, accountEmail, splitId) ||
    !encodedPageToken ||
    !/^[A-Za-z0-9_-]+$/.test(encodedPageToken) ||
    extra.length > 0
  ) {
    throw invalidSearchCursor();
  }

  const pageToken = Buffer.from(encodedPageToken, "base64url").toString("utf8");
  if (
    !pageToken ||
    Buffer.from(pageToken, "utf8").toString("base64url") !== encodedPageToken
  ) {
    throw invalidSearchCursor();
  }
  return pageToken;
}

async function listThreads(
  connection: GmailConnection,
  query: string,
  maxResults: number,
  includeRows: boolean,
  options: {
    labelIds?: string[];
    pageToken?: string;
    includeNextPageToken?: boolean;
  } = {},
) {
  const json = await requestJson(connection, "/users/me/threads", {
    ...(query ? { q: query } : {}),
    ...(options.labelIds ? { labelIds: options.labelIds } : {}),
    maxResults,
    ...(options.pageToken ? { pageToken: options.pageToken } : {}),
    fields: includeRows
      ? `${options.includeNextPageToken ? "nextPageToken," : ""}resultSizeEstimate,threads(id)`
      : "resultSizeEstimate",
  });
  const result = invalidGmailPayload(ThreadListSchema, json);
  if (includeRows && !result.threads) {
    throw invalidGmailResponse();
  }
  if (includeRows && result.resultSizeEstimate > 0 && !result.threads?.length) {
    throw invalidGmailResponse();
  }
  return result;
}

function headerValue(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string,
): string | undefined {
  return headers?.find((header) => header.name.toLowerCase() === name)?.value;
}

function matchingHeaderValue(
  headers: Array<{ name: string; value: string }> | undefined,
  matcher: (name: string) => boolean,
): string | undefined {
  return headers?.find((header) => matcher(header.name))?.value;
}

function threadHeaderValuesByMessage(
  messages: GmailMessage[],
  name: string,
): Array<string[] | null> | null {
  if (messages.length === 0) return null;
  return messages.map((message) => {
    const headers = message.payload?.headers;
    if (!headers) return null;
    const messageValues = headers
      .filter((header) => header.name.toLowerCase() === name)
      .map((header) => header.value.trim())
      .filter(Boolean);
    if (
      messageValues.some(
        (value) => value.length > MAX_SEARCH_HEADER_VALUE_CHARS,
      )
    ) {
      return null;
    }
    return [...new Set(messageValues)];
  });
}

function headerEmails(
  messages: GmailMessage[],
  name: string,
  strictRecipients = false,
): string[] {
  const emails = new Set<string>();
  for (const message of messages) {
    for (const email of messageHeaderEmails(message, name, strictRecipients)) {
      emails.add(email.toLowerCase());
    }
  }
  return [...emails];
}

function strictRecipientContacts(
  value: string,
): Array<{ name: string | null; email: string }> {
  if (!value.trim() || /^undisclosed[- ]recipients:;$/i.test(value.trim()))
    return [];
  const group = value.match(/^\s*([^,:;<>@]+):\s*([^;]*)\s*;\s*$/);
  if (group) {
    const member = group[2]!.trim();
    if (!member) return [];
    if (!member.includes("<")) throw invalidGmailResponse();
    return strictRecipientContacts(member);
  }
  const parts: string[] = [];
  let current = "";
  let quoted = false;
  let escaped = false;
  let insideAngle = false;
  let commentDepth = 0;
  let commentEscaped = false;
  for (const character of value) {
    if (commentDepth > 0) {
      current += character;
      if (commentEscaped) commentEscaped = false;
      else if (character === "\\") commentEscaped = true;
      else if (character === "(") commentDepth += 1;
      else if (character === ")") commentDepth -= 1;
      continue;
    }
    if (escaped) {
      current += character;
      escaped = false;
      continue;
    }
    if (quoted && character === "\\") {
      current += character;
      escaped = true;
      continue;
    }
    if (!quoted && !insideAngle && character === "(") {
      commentDepth = 1;
      current += character;
      continue;
    }
    if (!quoted && !insideAngle && character === ")")
      throw invalidGmailResponse();
    if (character === '"') quoted = !quoted;
    if (!quoted && character === "<") {
      if (insideAngle) throw invalidGmailResponse();
      insideAngle = true;
    } else if (!quoted && character === ">") {
      if (!insideAngle) throw invalidGmailResponse();
      insideAngle = false;
    }
    if (!quoted && !insideAngle && character === ",") {
      parts.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  if (quoted || escaped || insideAngle || commentDepth || commentEscaped)
    throw invalidGmailResponse();
  parts.push(current.trim());
  return parts.map((part) => {
    const close = part.lastIndexOf(">");
    let mailbox = part;
    if (close >= 0) {
      const suffix = part.slice(close + 1).trim();
      if (suffix) {
        let depth = 0;
        let commentEscaped = false;
        for (const character of suffix) {
          if (commentEscaped) {
            commentEscaped = false;
          } else if (depth > 0 && character === "\\") {
            commentEscaped = true;
          } else if (character === "(") {
            depth += 1;
          } else if (character === ")" && depth > 0) {
            depth -= 1;
          } else if (depth === 0 && !/\s/.test(character)) {
            throw invalidGmailResponse();
          }
        }
        if (depth || commentEscaped) throw invalidGmailResponse();
      }
      mailbox = part.slice(0, close + 1);
    }
    const bracketed = mailbox.match(/^[^<>]*<([^<>]+)>\s*$/);
    const address = (bracketed?.[1] ?? mailbox).trim();
    if (
      !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(
        address,
      )
    ) {
      throw invalidGmailResponse();
    }
    const [local, domain] = address.split("@");
    if (
      local!.split(".").some((part) => !part) ||
      domain!
        .split(".")
        .some((part) => !part || part.startsWith("-") || part.endsWith("-"))
    ) {
      throw invalidGmailResponse();
    }
    const rawName = bracketed
      ? mailbox.slice(0, mailbox.indexOf("<")).trim()
      : "";
    const quotedName = /^"((?:[^"\\]|\\.)*)"$/.exec(rawName);
    const name =
      /=\?|[()\r\n]/.test(rawName) || (!quotedName && rawName.includes('"'))
        ? null
        : decodeHtmlApostrophes(
            quotedName ? quotedName[1]!.replace(/\\(.)/g, "$1") : rawName,
          );
    return { name, email: address.toLowerCase() };
  });
}

function messageHeaderEmails(
  message: GmailMessage,
  name: string,
  strictRecipients = false,
): string[] {
  const emails = new Set<string>();
  for (const header of message.payload?.headers ?? []) {
    if (header.name.toLowerCase() !== name) continue;
    if (strictRecipients) {
      for (const contact of strictRecipientContacts(header.value))
        emails.add(contact.email);
      continue;
    }
    for (const email of header.value.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) ??
      []) {
      emails.add(email.toLowerCase());
    }
  }
  return [...emails];
}

function latestDraftRecipients(messages: GmailMessage[]): {
  draftRecipient?: string;
  draftRecipientContacts?: InboxThreadSender[];
} {
  if (messages.some((message) => message.labelIds === undefined)) {
    return {};
  }

  const drafts = messages
    .filter((message) => message.labelIds?.includes("DRAFT"))
    .sort((left, right) => messageTimestamp(left) - messageTimestamp(right));
  const latestDraft = drafts[drafts.length - 1];
  if (!latestDraft) return {};

  const byEmail = new Map<string, InboxThreadSender>();
  for (const headerName of ["to", "cc", "bcc"]) {
    for (const header of latestDraft.payload?.headers ?? []) {
      if (header.name.toLowerCase() !== headerName) continue;
      for (const contact of parseDraftRecipientList(
        decodeHtmlApostrophes(header.value),
      )) {
        const existing = byEmail.get(contact.email);
        if (!existing) byEmail.set(contact.email, contact);
        else if (!existing.name && contact.name)
          byEmail.set(contact.email, contact);
      }
    }
  }
  const contacts = [...byEmail.values()];
  if (!contacts.length) return {};
  return {
    draftRecipient: contacts.map((contact) => contact.email).join(", "),
    ...(contacts.some((contact) => Boolean(contact.name))
      ? { draftRecipientContacts: contacts }
      : {}),
  };
}

function participantCount(
  messages: GmailMessage[],
  senderEmail: string,
  strictRecipients = false,
): number {
  const participants = new Set([
    ...(strictRecipients
      ? messages
          .map((message) =>
            resolveSender(message.payload?.headers).fromEmail.toLowerCase(),
          )
          .filter(Boolean)
      : headerEmails(messages, "from")),
    ...headerEmails(messages, "to", strictRecipients),
    ...headerEmails(messages, "cc", strictRecipients),
  ]);
  participants.delete(senderEmail.toLowerCase());
  return participants.size;
}

async function decodeBodyPart(
  part: GmailFullPayload,
  mimeType: "text/plain" | "text/html",
  connection: GmailConnection,
  messageId: string,
  inlineOnly = false,
): Promise<string | undefined> {
  const partMimeType = part.mimeType?.trim().toLowerCase();
  const disposition = headerValue(part.headers, "content-disposition")
    ?.trim()
    .toLowerCase();
  if (
    part.filename ||
    disposition?.startsWith("attachment") ||
    partMimeType === "message/rfc822"
  ) {
    return undefined;
  }
  let data = part.body?.data;
  if (partMimeType === mimeType && part.body?.attachmentId && !data) {
    if (inlineOnly) return undefined;
    const attachment = invalidGmailPayload(
      z.object({ data: z.string() }).strict(),
      await requestJson(
        connection,
        "/users/me/messages/" +
          encodeURIComponent(messageId) +
          "/attachments/" +
          encodeURIComponent(part.body.attachmentId),
        { fields: "data" },
        MAX_THREAD_BODY_BYTES,
      ),
    );
    data = attachment.data;
  }
  if (partMimeType === mimeType && data === undefined && part.body?.size === 0)
    return "";
  if (partMimeType === mimeType && data !== undefined) {
    if (!isBase64Url(data)) throw unavailableGmailMessageBody();
    const charset = extractCharsetFromContentType(
      headerValue(part.headers, "content-type"),
    );
    return decodeCharsetBytes(Buffer.from(data, "base64url"), charset);
  }
  for (const child of part.parts ?? []) {
    const body = await decodeBodyPart(
      child,
      mimeType,
      connection,
      messageId,
      inlineOnly,
    );
    if (body !== undefined) return body;
  }
  return undefined;
}

function isBase64Url(value: string): boolean {
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(value)) return false;
  const unpaddedLength = value.replace(/=+$/, "").length;
  const paddingLength = value.length - unpaddedLength;
  if (unpaddedLength % 4 === 1) return false;
  if (paddingLength === 0) return true;
  return (
    value.length % 4 === 0 &&
    ((paddingLength === 1 && unpaddedLength % 4 === 3) ||
      (paddingLength === 2 && unpaddedLength % 4 === 2))
  );
}

function unavailableGmailMessageBody(): GmailReadError {
  return new GmailReadError(
    "Gmail returned a message without a readable text body.",
    "gmail_message_body_unavailable",
    502,
  );
}

function messageAttachments(
  payload: GmailFullPayload,
  path = "0",
): InboxMessageAttachment[] {
  const disposition = headerValue(
    payload.headers,
    "content-disposition",
  )?.trim();
  const contentId = headerValue(payload.headers, "content-id")?.trim();
  const headerFilename = extractMimeFilename(payload.headers);
  const rawFilename = payload.filename || headerFilename;
  const attachment =
    rawFilename ||
    disposition?.toLowerCase().startsWith("attachment") ||
    contentId
      ? [
          {
            ...(payload.partId ? { partId: payload.partId } : {}),
            ...(payload.body?.attachmentId
              ? { attachmentId: payload.body.attachmentId }
              : {}),
            id: payload.partId || payload.body?.attachmentId || path,
            name: resolvedAttachmentName(rawFilename, payload.mimeType),
            type: payload.mimeType ?? "application/octet-stream",
            inline: disposition
              ? disposition.toLowerCase().startsWith("inline")
              : Boolean(contentId),
            ...(payload.body?.size !== undefined
              ? { size: payload.body.size }
              : {}),
            ...(contentId ? { contentId } : {}),
            ...(disposition ? { disposition } : {}),
          },
        ]
      : [];
  return [
    ...attachment,
    ...(payload.parts ?? []).flatMap((part, index) =>
      messageAttachments(part, `${path}.${index}`),
    ),
  ];
}

function htmlToText(html: string): string {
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

async function fullMessage(
  message: z.infer<typeof FullMessageSchema>,
  connection: GmailConnection,
): Promise<InboxThreadMessage> {
  const headers = message.payload.headers;
  const sender = parseSenderHeader(headerValue(headers, "from"));
  // thread whose unsubscribe destination only exists in `List-Unsubscribe`
  // still offers the action. Keep the header text verbatim; the client applies
  const listId = headerValue(headers, "list-id")?.trim();
  const listUnsubscribe = headerValue(headers, "list-unsubscribe")?.trim();
  const listUnsubscribePost = headerValue(
    headers,
    "list-unsubscribe-post",
  )?.trim();
  const triggeredReminderId = matchingHeaderValue(
    headers,
    isTriggeredReminderIdHeaderName,
  )?.trim();
  const plainText = await decodeBodyPart(
    message.payload,
    "text/plain",
    connection,
    message.id,
  );
  let untrustedBodyHtml: string | undefined;
  let htmlStatus: "available" | "unavailable" | undefined;
  try {
    untrustedBodyHtml = await decodeBodyPart(
      message.payload,
      "text/html",
      connection,
      message.id,
    );
    if (untrustedBodyHtml !== undefined) htmlStatus = "available";
  } catch (error) {
    if (
      plainText === undefined ||
      !(error instanceof GmailReadError) ||
      error.errorCode === "gmail_background_deferred"
    )
      throw error;
    htmlStatus = "unavailable";
  }
  if (
    plainText !== undefined &&
    (untrustedBodyHtml?.length ?? 0) > MAX_THREAD_BODY_HTML_CHARS
  ) {
    untrustedBodyHtml = undefined;
    htmlStatus = "unavailable";
  }
  const attachments = messageAttachments(message.payload);
  if (
    plainText === undefined &&
    untrustedBodyHtml === undefined &&
    attachments.length === 0
  )
    throw unavailableGmailMessageBody();
  const bodyText = plainText ?? htmlToText(untrustedBodyHtml ?? "");
  if (
    bodyText.length > MAX_THREAD_BODY_TEXT_CHARS ||
    (untrustedBodyHtml?.length ?? 0) > MAX_THREAD_BODY_HTML_CHARS
  ) {
    const supportedLimit = (
      bodyText.length > MAX_THREAD_BODY_TEXT_CHARS
        ? MAX_THREAD_BODY_TEXT_CHARS
        : MAX_THREAD_BODY_HTML_CHARS
    ).toLocaleString("en-US");
    throw new GmailReadError(
      `Gmail message body exceeds the ${supportedLimit}-character supported limit.`,
      "gmail_message_too_large",
      413,
    );
  }

  return {
    id: message.id,
    subject: decodeHtmlApostrophes(headerValue(headers, "subject") ?? "")
      .replace(/\uFEFF/g, "")
      .trimEnd(),
    ...(message.labelIds !== undefined ? { labelIds: message.labelIds } : {}),
    ...sender,
    ...(message.labelIds !== undefined
      ? { inSent: message.labelIds.includes("SENT") }
      : {}),
    to: headerValue(headers, "to")?.trim() ?? "",
    cc: headerValue(headers, "cc")?.trim() ?? "",
    bcc: headerValue(headers, "bcc")?.trim() ?? "",
    replyTo: headerValue(headers, "reply-to")?.trim() ?? "",
    messageId: headerValue(headers, "message-id")?.trim() ?? "",
    references: headerValue(headers, "references")?.trim() ?? "",
    inReplyTo: headerValue(headers, "in-reply-to")?.trim() ?? "",
    ...(listId ? { listId } : {}),
    ...(listUnsubscribe ? { listUnsubscribe } : {}),
    ...(listUnsubscribePost !== undefined
      ? {
          listUnsubscribePost:
            listUnsubscribePost === "List-Unsubscribe=One-Click",
        }
      : {}),
    ...(triggeredReminderId ? { triggeredReminderId } : {}),
    date: new Date(messageTimestamp(message)).toISOString(),
    bodyText,
    ...(untrustedBodyHtml !== undefined ? { untrustedBodyHtml } : {}),
    ...(htmlStatus ? { htmlStatus } : {}),
    attachments,
  };
}

function resolveSender(
  headers: Array<{ name: string; value: string }> | undefined,
): { from: string; fromEmail: string; rawFrom: string | null } {
  const values = new Map<string, string>();
  const clean = (value: string) => {
    let unescaped = "";
    for (let index = 0; index < value.length; index += 1) {
      if (value[index] === "\\" && value[index + 1] === '"') {
        unescaped += '"';
        index += 1;
      } else {
        unescaped += value[index];
      }
    }
    let normalized = "";
    for (let index = 0; index < unescaped.length; index += 1) {
      const character = unescaped[index];
      if (character === '"' && unescaped[index + 1] === '"') {
        normalized += character;
        index += 1;
      } else if (character === "\\" && unescaped[index + 1] === "\\") {
        index += 1;
      } else {
        normalized += character;
      }
    }
    return normalized.replace(/undisclosed[- ]recipients:;/gi, "");
  };
  for (const header of headers ?? []) {
    const name = header.name.toLowerCase();
    if (
      ["from", "sender", "x-original-from", "x-original-sender"].includes(name)
    ) {
      values.set(name, clean(header.value));
    }
  }
  const candidate = (name: string) => {
    const rawFrom = values.get(name);
    if (rawFrom === undefined) return null;
    const match = rawFrom.match(/<\s*([^<>]+@[^@<>]+)\s*>/);
    const parsed = parseSenderHeader(
      match ? rawFrom.slice(0, match.index! + match[0].length) : rawFrom,
    );
    if (match && rawFrom.slice(0, match.index).trim()) {
      let displayName = "";
      for (let index = 0; index < parsed.from.length; index += 1) {
        if (parsed.from[index] === "\\" && index + 1 < parsed.from.length) {
          index += 1;
        }
        displayName += parsed.from[index];
      }
      parsed.from = displayName;
      const suffix = / (?:via|Via|from|From|\|) /.exec(parsed.from);
      if (suffix) parsed.from = parsed.from.slice(0, suffix.index);
    }
    const fromEmail = match
      ? match[1]!.trim()
      : rawFrom.indexOf("@") > 0
        ? rawFrom.trim()
        : "";
    return { ...parsed, fromEmail, rawFrom };
  };
  let sender = candidate("from");
  const senderHeader = candidate("sender");
  if (senderHeader?.fromEmail && !sender?.fromEmail) sender = senderHeader;
  let original = candidate("x-original-from");
  const originalSender = candidate("x-original-sender");
  if (originalSender?.fromEmail && !original?.fromEmail)
    original = originalSender;
  if (original?.fromEmail && sender?.rawFrom.includes(" via "))
    sender = original;
  return sender ?? { from: "Unknown sender", fromEmail: "", rawFrom: null };
}

function messageTimestamp(message: { internalDate: string | number }): number {
  const timestamp = Number(message.internalDate);
  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0 ||
    timestamp > 8.64e15
  ) {
    throw invalidGmailResponse();
  }
  return timestamp;
}

/**
 * The account's own identities for one connection, in the two forms the two
 * jobs need:
 *
 * - `addresses` is what the provider query searches for: the connection's own
 * address plus the literal address of every alias the account treats as
 * itself. Two configured addresses that only look equal after canonicalising
 * stay two search terms, because the provider does not canonicalise.
 * - `isMine` is the message rule's identity test, resolved from the account's
 * alias records exactly as the local router resolves the profile's aliases
 * (`isMailIdentity`: an exact entry decides before a canonical match, so an
 * alias the account excludes is excluded here too).
 *
 * Resolved once per connection object: a page or a sync run reuses one
 * connection, so the send-as read happens once, and a fresh request resolves it
 * again instead of serving a stale alias list.
 */
interface ConnectionIdentities {
  addresses: string[];
  isMine: ImportantIdentity;
}

const connectionIdentityCache = new WeakMap<
  GmailConnection,
  Promise<ConnectionIdentities>
>();

function connectionIdentities(
  connection: GmailConnection,
): Promise<ConnectionIdentities> {
  const cached = connectionIdentityCache.get(connection);
  if (cached) return cached;
  const resolving = listGmailSendAsForConnection(connection).then((aliases) => {
    const addresses = importantIdentityAddresses([
      connection.accountId,
      ...importantIdentityAddressesForAliases(aliases),
    ]);
    // Without alias records there is nothing to resolve exactly, so the same
    // canonical test the address list applies is the identity test.
    return {
      addresses,
      isMine: aliases.length
        ? importantIdentityForAliases(aliases)
        : importantIdentity([connection.accountId]),
    };
  });
  connectionIdentityCache.set(connection, resolving);
  return resolving;
}

type ThreadMessageSender = (
  headers: Array<{ name: string; value: string }> | undefined,
) => { from: string; fromEmail: string; rawFrom: string | null };

function messageItem(
  message: GmailMessage,
  senderFor: ThreadMessageSender,
  resolveEffectiveSender: boolean,
): GmailInboxThreadMetadata["messages"][number] {
  const messageHeaders = message.payload?.headers;
  const messageSender = senderFor(messageHeaders);
  const senderHeader = headerValue(messageHeaders, "sender");
  const senderContact = senderHeader ? parseSenderHeader(senderHeader) : null;
  const senderEmail =
    senderContact && /^[^\s@]+@[^\s@]+$/.test(senderContact.fromEmail)
      ? senderContact.fromEmail
      : "";
  const senderAngle = senderHeader?.indexOf("<") ?? -1;
  const senderHasName =
    senderAngle > 0 &&
    Boolean(
      senderHeader?.slice(0, senderAngle).trim().replace(/^"|"$/g, "").trim(),
    );
  const triggeredReminderId = matchingHeaderValue(
    messageHeaders,
    isTriggeredReminderIdHeaderName,
  );
  const triggeredReminderLastMessageId = matchingHeaderValue(
    messageHeaders,
    isTriggeredReminderLastMessageIdHeaderName,
  );
  return {
    id: message.id,
    ...messageSender,
    ...(resolveEffectiveSender && messageHeaders
      ? {
          sender: senderContact
            ? {
                name:
                  !senderEmail ||
                  /=\?|[()\r\n\\]/.test(senderHeader ?? "") ||
                  /=\?|[()\r\n\\]/.test(senderContact.from)
                    ? null
                    : senderHasName
                      ? senderContact.from
                      : "",
                email: senderEmail,
              }
            : null,
          recipientContacts: messageHeaders
            .filter((header) =>
              ["to", "cc", "bcc"].includes(header.name.toLowerCase()),
            )
            .flatMap((header) => strictRecipientContacts(header.value)),
        }
      : {}),
    ...(triggeredReminderId !== undefined ? { triggeredReminderId } : {}),
    ...(triggeredReminderLastMessageId !== undefined
      ? { triggeredReminderLastMessageId }
      : {}),
    ...(messageHeaders
      ? { splitEvidence: mailSplitEvidenceFromHeaders(messageHeaders) }
      : {}),
    to: headerValue(messageHeaders, "to")?.trim() ?? "",
    toEmails: messageHeaderEmails(message, "to", resolveEffectiveSender),
    ccEmails: messageHeaderEmails(message, "cc", resolveEffectiveSender),
    bccEmails: messageHeaderEmails(message, "bcc", resolveEffectiveSender),
    date: new Date(messageTimestamp(message)).toISOString(),
    labelIds: message.labelIds ?? null,
  };
}

function receivedSortTimestamp(
  messages: GmailMessage[],
  threadMessages: GmailInboxThreadMetadata["messages"],
  isMine: ImportantIdentity,
): number {
  const facts = new Map(threadMessages.map((message) => [message.id, message]));
  const hasLabel = (message: GmailMessage, label: string) =>
    (message.labelIds ?? []).includes(label);
  const toMe = (message: GmailMessage) => {
    const fact = facts.get(message.id);
    return (
      !!fact &&
      isMine(fact.fromEmail) &&
      [
        ...(fact.toEmails ?? []),
        ...(fact.ccEmails ?? []),
        ...(fact.bccEmails ?? []),
      ].some(isMine)
    );
  };
  const pool = messages.filter(
    (message) =>
      !hasLabel(message, "TRASH") &&
      !hasLabel(message, "SPAM") &&
      !hasLabel(message, "DRAFT"),
  );
  const received = pool.filter(
    (message) => !hasLabel(message, "SENT") || toMe(message),
  );
  const chosen = received.length ? received : pool.length ? pool : messages;
  return Math.max(...chosen.map(messageTimestamp));
}

function inboxItem(
  threadId: string,
  messages: GmailMessage[],
  isMine: ImportantIdentity,
  historyId?: string,
  includeSnippet = false,
  resolveEffectiveSender = false,
): GmailInboxThreadMetadata {
  const latest = [...messages].sort(
    (left, right) => messageTimestamp(right) - messageTimestamp(left),
  )[0]!;
  const headers = latest.payload?.headers;
  const senderFor = (
    messageHeaders: Array<{ name: string; value: string }> | undefined,
  ) => {
    if (resolveEffectiveSender) return resolveSender(messageHeaders);
    const rawFrom = headerValue(messageHeaders, "from");
    return { ...parseSenderHeader(rawFrom), rawFrom: rawFrom ?? null };
  };
  const { from, fromEmail } = senderFor(headers);
  const labels = Array.from(
    new Set(messages.flatMap((message) => message.labelIds ?? [])),
  );
  const copyableSubject = decodeHtmlApostrophes(
    headerValue(messages[0]?.payload?.headers, "subject") ?? "",
  )
    .split("\uFEFF")
    .join("")
    .trimEnd();
  const subject = copyableSubject || "-";
  const chronologicalMessages = [...messages].sort(
    (left, right) => messageTimestamp(left) - messageTimestamp(right),
  );
  const threadMessages = chronologicalMessages.map((message) =>
    messageItem(message, senderFor, resolveEffectiveSender),
  );
  const classification = classifyThreadWithIdentity(threadMessages, isMine);
  const isImportant = isImportantThreadWithIdentity(threadMessages, isMine);
  const splitId: InboxSplitId = isImportant ? "important" : "other";
  const messageSizeEstimatesBytes = messages.map((message) =>
    message.sizeEstimate !== undefined &&
    Number.isSafeInteger(message.sizeEstimate)
      ? message.sizeEstimate
      : null,
  );
  const { draftRecipient, draftRecipientContacts } =
    latestDraftRecipients(messages);
  const sortTimestamp = receivedSortTimestamp(messages, threadMessages, isMine);
  const allDrafts =
    chronologicalMessages.length > 0 &&
    chronologicalMessages.every((message) =>
      (message.labelIds ?? []).includes("DRAFT"),
    );
  const senderPool = chronologicalMessages.map((message) => {
    const sender = senderFor(message.payload?.headers);
    const evidence = mailSplitEvidenceFromHeaders(
      message.payload?.headers ?? [],
    );
    const isDraft = (message.labelIds ?? []).includes("DRAFT");
    const isReminder =
      evidence.triggeredReminder || isSystemReminderSender(sender.fromEmail);
    return {
      message,
      sender,
      isDraft,
      isReminder,
      excluded: evidence.hidden || isReminder || (!allDrafts && isDraft),
    };
  });
  const sortingMessage = [...senderPool]
    .reverse()
    .find(
      ({ message, excluded }) =>
        !excluded &&
        (message.labelIds ?? []).includes("INBOX") &&
        !(message.labelIds ?? []).includes("SENT"),
    );
  const sortingHeaders = deriveMail2HeaderSignals(
    sortingMessage?.message.payload?.headers ?? [],
    [],
  );
  const eligibleSenders = senderPool
    .filter((entry) => !entry.excluded)
    .map((entry) => entry.sender);
  const senders = distinctInboxSenders(
    eligibleSenders.length > 0
      ? eligibleSenders
      : senderPool.map((entry) => entry.sender),
  );
  const latestReminderTrigger = [...senderPool]
    .reverse()
    .find((entry) => !entry.isDraft && entry.isReminder);
  const isReminderUnread = Boolean(
    latestReminderTrigger &&
    messageTimestamp(latestReminderTrigger.message) === sortTimestamp &&
    (latestReminderTrigger.message.labelIds ?? []).includes("UNREAD"),
  );

  return {
    splitId,
    messages: threadMessages,
    ...(historyId ? { historyId } : {}),
    latestMessageId: latest.id,
    inInbox: messages.some((message) => {
      const ids = message.labelIds ?? [];
      return (
        ids.includes("INBOX") && !ids.includes("TRASH") && !ids.includes("SPAM")
      );
    }),
    isImportant,
    isAutomated:
      classification === "automated" || sortingHeaders.isAutoSubmitted,
    classification,
    sortSender: sortingMessage?.sender.fromEmail ?? fromEmail,
    sortBulk: sortingHeaders.isBulk,
    sortCalendar:
      sortingHeaders.hasIcs ||
      Boolean(
        headerValue(
          sortingMessage?.message.payload?.headers,
          "X-Google-Calendar-Event-ID",
        ),
      ),
    item: {
      id: threadId,
      threadId,
      from,
      fromEmail,
      toEmails: headerEmails(messages, "to", resolveEffectiveSender),
      ccEmails: headerEmails(messages, "cc", resolveEffectiveSender),
      ...(draftRecipient ? { draftRecipient } : {}),
      ...(draftRecipientContacts ? { draftRecipientContacts } : {}),
      senders,
      participantCount: participantCount(
        messages,
        fromEmail,
        resolveEffectiveSender,
      ),
      messageCount: messages.length,
      subject,
      copyableSubject,
      snippet: includeSnippet
        ? decodeGmailSnippet(latest.snippet ?? "")
            .trim()
            .slice(0, 240)
        : "",
      date: new Date(sortTimestamp).toISOString(),
      isUnread: labels.includes("UNREAD"),
      ...(isReminderUnread ? { isReminderUnread: true } : {}),
      isStarred: labels.includes("STARRED"),
      listIdsByMessage: threadHeaderValuesByMessage(messages, "list-id"),
      rfc822MessageIdsByMessage: threadHeaderValuesByMessage(
        messages,
        "message-id",
      ),
      messageIdsByMessage: messages.map((message) => message.id),
      messageLabelIdsByMessage: messages.map(
        (message) => message.labelIds ?? null,
      ),
      messageDatesByMessage: messages.map((message) =>
        new Date(messageTimestamp(message)).toISOString(),
      ),
      messageSizeEstimatesBytes,
      labels,
    },
  };
}

type ThreadMetadataOptions = {
  includeSnippet?: boolean;
  includeFirstSubject?: boolean;
  requireMessageHeaders?: boolean;
  searchMessageId?: string;
  /**
   * Per-thread search hit, for a batched search hydration where each thread was
   * matched by a different message. Falls back to `searchMessageId`.
   */
  searchMessageIdsByThread?: ReadonlyMap<string, string>;
};

function threadMetadataQuery(options: ThreadMetadataOptions) {
  const includeSnippet = options.includeSnippet === true;
  return {
    format: "metadata",
    metadataHeaders: [
      "From",
      ...(options.requireMessageHeaders
        ? [
            "Sender",
            "X-Original-From",
            "X-Original-Sender",
            "X-Mail-Hidden-Message",
            "X-Mail-Triggered-Reminder-Id",
          ]
        : []),
      "To",
      "Cc",
      "Bcc",
      "Subject",
      "Date",
      "List-Id",
      "List-Unsubscribe",
      "Precedence",
      "Auto-Submitted",
      "Content-Type",
      "X-Google-Calendar-Event-ID",
      "X-Auto-Response-Suppress",
      "Feedback-ID",
      "Message-ID",
      "X-Mail-Triggered-Reminder-Id",
      "X-Mail-Triggered-Reminder-Last-Message-Id",
    ],
    fields: `id,historyId,messages(id,labelIds,internalDate,sizeEstimate,${includeSnippet ? "snippet," : ""}payload(headers(name,value)))`,
  };
}

function parseThreadMetadata(
  threadId: string,
  json: unknown,
  isMine: ImportantIdentity,
  options: ThreadMetadataOptions,
): GmailInboxThreadMetadata {
  const includeSnippet = options.includeSnippet === true;
  const thread = invalidGmailPayload(ThreadGetSchema, json);
  if (thread.id !== threadId) {
    throw invalidGmailResponse();
  }
  if (
    options.requireMessageHeaders &&
    thread.messages.some((message) => message.payload?.headers === undefined)
  ) {
    throw invalidGmailResponse();
  }
  const result = inboxItem(
    thread.id,
    thread.messages,
    isMine,
    thread.historyId,
    includeSnippet,
    options.requireMessageHeaders,
  );
  if (options.includeFirstSubject) {
    result.firstMessageSubject = decodeHtmlApostrophes(
      headerValue(thread.messages[0]?.payload?.headers, "subject") ?? "",
    )
      .replace(/\uFEFF/g, "")
      .trimEnd();
  }
  if (options.searchMessageId || options.searchMessageIdsByThread) {
    const searchMessageId =
      options.searchMessageIdsByThread?.get(thread.id) ??
      options.searchMessageId;
    const matched =
      thread.messages.find((message) => message.id === searchMessageId) ??
      thread.messages[0];
    if (!matched) throw invalidGmailResponse();
    result.item.snippet = decodeGmailSnippet(matched.snippet ?? "")
      .trim()
      .slice(0, 240);
    result.item.date = new Date(messageTimestamp(matched)).toISOString();
  }
  return result;
}

export async function getGmailInboxThreadMetadata(
  connection: GmailConnection,
  threadId: string,
  options: ThreadMetadataOptions = {},
): Promise<GmailInboxThreadMetadata> {
  const { isMine } = await connectionIdentities(connection);
  const json = await requestJson(
    connection,
    "/users/me/threads/" + encodeURIComponent(threadId),
    threadMetadataQuery(options),
    MAX_THREAD_METADATA_BYTES,
  );
  return parseThreadMetadata(threadId, json, isMine, options);
}

export async function getGmailInboxThreadMetadataBatch(
  connection: GmailConnection,
  threadIds: readonly string[],
  options: ThreadMetadataOptions = {},
  requestOptions: { lane?: GmailBudgetLane } = {},
): Promise<
  Array<{
    id: string;
    metadata?: GmailInboxThreadMetadata;
    error?: GmailReadError;
  }>
> {
  const { isMine } = await connectionIdentities(connection);
  const query = threadMetadataQuery(options);
  const params = new URLSearchParams();
  params.set("format", query.format);
  params.set("fields", query.fields);
  for (const header of query.metadataHeaders)
    params.append("metadataHeaders", header);
  const queryString = params.toString();
  const parts: Awaited<ReturnType<typeof requestGmailBatch>> = [];
  for (
    let start = 0;
    start < threadIds.length;
    start += GMAIL_BATCH_MAX_THREADS
  ) {
    const ids = threadIds.slice(start, start + GMAIL_BATCH_MAX_THREADS);
    const batch = await requestGmailBatch(
      connection,
      ids.map(
        (id) =>
          `/gmail/v1/users/me/threads/${encodeURIComponent(id)}?${queryString}`,
      ),
      {
        ...requestOptions,
        // Search can show hits before the first refused ID and retry the suffix.
        returnRateLimitedParts: options.searchMessageIdsByThread !== undefined,
      },
    );
    parts.push(...batch);
  }
  return parts.map((part, index) => {
    const id = threadIds[index];
    if (id === undefined) throw invalidGmailResponse();
    if (part.error) return { id, error: part.error };
    try {
      return {
        id,
        metadata: parseThreadMetadata(id, part.data, isMine, options),
      };
    } catch (error) {
      return {
        id,
        error: error instanceof GmailReadError ? error : invalidGmailResponse(),
      };
    }
  });
}

function matchesInboxSplit(
  thread: {
    inInbox: boolean;
    isImportant: boolean;
    messages: readonly { labelIds: string[] | null }[];
  },
  splitFilter: InboxSplitId,
  excludedLabels: readonly string[],
): boolean {
  if (!thread.inInbox) return false;
  if (splitFilter === "inbox") return true;
  if (splitFilter === "important" || splitFilter === "other") {
    if (
      excludedLabels.some((label) =>
        thread.messages.some((message) => message.labelIds?.includes(label)),
      )
    )
      return false;
    return splitFilter === "important"
      ? thread.isImportant
      : !thread.isImportant;
  }
  return thread.messages.some((message) =>
    message.labelIds?.includes(splitFilter),
  );
}

async function getThreadItems(
  connection: GmailConnection,
  threadIds: string[],
  splitFilter: InboxSplitId,
  excludedLabels: readonly string[] = [],
): Promise<InboxThreadItem[]> {
  const classified: GmailInboxThreadMetadata[] = [];
  for (let start = 0; start < threadIds.length; start += 5) {
    const batch = threadIds.slice(start, start + 5);
    classified.push(
      ...(await Promise.all(
        batch.map((id) =>
          getGmailInboxThreadMetadata(connection, id, {
            includeSnippet: true,
          }),
        ),
      )),
    );
  }
  return classified
    .filter((thread) => matchesInboxSplit(thread, splitFilter, excludedLabels))
    .map((thread) => thread.item)
    .sort((left, right) =>
      compareThreadOrder(
        { sort: Date.parse(left.date), id: left.threadId },
        { sort: Date.parse(right.date), id: right.threadId },
      ),
    );
}

function isDiscretionaryReadRefused(error: unknown): error is GmailReadError {
  return (
    error instanceof GmailReadError &&
    (error.errorCode === "gmail_rate_limited" ||
      error.errorCode === "gmail_background_deferred" ||
      error.errorCode === "gmail_paused")
  );
}

function isGmailNotFound(error: unknown): boolean {
  return (
    error instanceof GmailReadError &&
    (error.statusCode === 404 || error.errorCode === "gmail_resource_not_found")
  );
}

async function getSearchThreadItems(
  connection: GmailConnection,
  messages: NonNullable<z.infer<typeof SearchMessageListSchema>["messages"]>,
  ownerEmail: string | undefined,
  split?: {
    id: InboxSplitId;
    excludedLabels: readonly string[];
    isMine: ImportantIdentity;
  },
): Promise<Pick<InboxThreadsResult, "items" | "searchHydration">> {
  const byThread = new Map<string, (typeof messages)[number]>();
  for (const message of messages) {
    if (!byThread.has(message.threadId))
      byThread.set(message.threadId, message);
  }
  const matches = [...byThread.values()];
  const cached = ownerEmail
    ? await readDurableThreadMetadata({
        ownerEmail,
        accountEmail: connection.accountId,
        threadIds: matches.map((message) => message.threadId),
        includeInvalidated: true,
      })
    : new Map<string, DurableThreadMetadata>();
  const hydrated = new Map<number, InboxThreadItem>();
  const unhydratedIds = new Set<string>();
  let refused = false;
  let firstRefusedIndex = Number.POSITIVE_INFINITY;
  const fromDurableCache = (
    message: (typeof matches)[number],
  ): InboxThreadItem | false | undefined => {
    const stored = cached.get(message.threadId);
    if (!stored || stored.deleted) return undefined;
    const matched = stored.thread.messages.find(
      (candidate) => candidate.id === message.id,
    );
    if (!matched) return undefined;
    const { messages } = stored.thread;
    if (
      split &&
      !matchesInboxSplit(
        {
          messages,
          inInbox: messages.some(
            ({ labelIds }) =>
              labelIds.includes("INBOX") &&
              !labelIds.includes("TRASH") &&
              !labelIds.includes("SPAM"),
          ),
          isImportant: isImportantThreadWithIdentity(messages, split.isMine),
        },
        split.id,
        split.excludedLabels,
      )
    )
      return false;
    const previewMessageId =
      stored.mirror?.latestMessageId ??
      messages.reduce((latest, candidate) =>
        Date.parse(candidate.date) > Date.parse(latest.date)
          ? candidate
          : latest,
      ).id;
    if (matched.id !== previewMessageId) return undefined;
    const item = {
      ...stored.thread.item,
      classification: stored.thread.classification,
      date: matched.date,
    };
    return Number.isFinite(Date.parse(item.date)) ? item : undefined;
  };
  const mirrorMatches = matches.filter(
    (message) => !split && !cached.has(message.threadId),
  );
  const mirrored =
    ownerEmail && mirrorMatches.length > 0
      ? await readMirrorInboxItems({
          ownerEmail,
          accountEmail: connection.accountId,
          threadIds: mirrorMatches.map((message) => message.threadId),
        })
      : new Map<string, InboxThreadItem>();
  const pendingProvider: Array<{
    index: number;
    message: (typeof matches)[number];
  }> = [];
  for (let index = 0; index < matches.length; index++) {
    const message = matches[index];
    if (!message) continue;
    const stored = cached.get(message.threadId);
    if (stored?.deleted && !stored.invalidated) continue;
    const local = fromDurableCache(message) ?? mirrored.get(message.threadId);
    if (local === false) continue;
    if (local) {
      hydrated.set(index, local);
      continue;
    }
    pendingProvider.push({ index, message });
  }
  // The search hits are hydrated through Gmail's batch endpoint: a large inbox
  // matches far more threads than a foreground request path can fetch one at a
  // time, and the batch lane is the foreground lane here so the user's own
  // search is never paced behind background sync.
  for (
    let start = 0;
    start < pendingProvider.length && !refused;
    start += GMAIL_BATCH_MAX_THREADS
  ) {
    const batch = pendingProvider.slice(start, start + GMAIL_BATCH_MAX_THREADS);
    const searchMessageIdsByThread = new Map(
      batch.map(({ message }) => [message.threadId, message.id]),
    );
    let results: Awaited<ReturnType<typeof getGmailInboxThreadMetadataBatch>>;
    try {
      results = await getGmailInboxThreadMetadataBatch(
        connection,
        batch.map(({ message }) => message.threadId),
        { includeSnippet: true, searchMessageIdsByThread },
        { lane: "foreground" },
      );
    } catch (error) {
      if (!isDiscretionaryReadRefused(error)) throw error;
      refused = true;
      for (const { index, message } of batch) {
        firstRefusedIndex = Math.min(firstRefusedIndex, index);
        unhydratedIds.add(message.threadId);
      }
      continue;
    }
    const byId = new Map(results.map((result) => [result.id, result]));
    for (const { index, message } of batch) {
      const result = byId.get(message.threadId);
      if (!result) continue;
      if (result.error) {
        const error = result.error;
        // Search ids lag deletes (a discarded draft, a thread moved to
        // Trash and purged): Gmail no longer has it, so it is not a result.
        if (isGmailNotFound(error)) continue;
        if (!isDiscretionaryReadRefused(error)) throw error as Error;
        refused = true;
        firstRefusedIndex = Math.min(firstRefusedIndex, index);
        unhydratedIds.add(message.threadId);
        continue;
      }
      const metadata = result.metadata;
      if (!metadata) continue;
      if (!split || matchesInboxSplit(metadata, split.id, split.excludedLabels))
        hydrated.set(index, {
          ...metadata.item,
          classification: metadata.classification,
        });
    }
  }
  const items: InboxThreadItem[] = [];
  for (const [index, item] of hydrated) {
    if (index < firstRefusedIndex) items.push(item);
  }
  matches.forEach((message, index) => {
    if (index > firstRefusedIndex) unhydratedIds.add(message.threadId);
  });
  const retryMessages = matches
    .filter((message) => unhydratedIds.has(message.threadId))
    .map(({ id, threadId }) => ({ id, threadId }));
  return {
    items: items.sort(
      (left, right) => Date.parse(right.date) - Date.parse(left.date),
    ),
    searchHydration: { unhydrated: retryMessages.length, retryMessages },
  };
}

function accountSelectionResult(
  activeSplitId: InboxSplitId,
  accounts: InboxConnectionAccount[],
): InboxThreadsResult {
  return {
    source: "gmail",
    connection: { status: "selection_required", accounts },
    splits: [],
    activeSplitId,
    items: [],
    page: { nextCursor: null, hasMore: false },
  };
}

function needsReauthResult(
  activeSplitId: InboxSplitId,
  accountEmail: string,
  accounts: InboxConnectionAccount[],
): InboxThreadsResult {
  return {
    source: "gmail",
    connection: { status: "needs_reauth", accountEmail, accounts },
    splits: [],
    activeSplitId,
    items: [],
    page: { nextCursor: null, hasMore: false },
  };
}

function connectionAccounts(
  connections: Mail2GmailConnection[],
): InboxConnectionAccount[] {
  const accounts = new Map<string, InboxConnectionAccount>();
  for (const connection of connections) {
    if (
      connection.status !== "connected" &&
      connection.status !== "needs_reauth"
    ) {
      continue;
    }
    const { accountId: email } = parseGmailConnection(connection);
    const key = email.toLowerCase();
    const current = accounts.get(key);
    if (current?.status === "connected") continue;
    accounts.set(key, {
      email,
      status: connection.status,
      ...(connection.reconnectByHintOnly ? { reconnectByHintOnly: true } : {}),
    });
  }
  return [...accounts.values()].sort((left, right) =>
    left.email.localeCompare(right.email),
  );
}

export type GmailInboxConnectionResolution =
  | {
      connection: GmailConnection;
      accounts: InboxConnectionAccount[];
      canWrite: boolean;
    }
  | { result: InboxThreadsResult };

export async function resolveGmailInboxConnection(options: {
  ownerEmail?: string;
  accountEmail?: string;
  activeSplitId: InboxSplitId;
}): Promise<GmailInboxConnectionResolution> {
  const connections = await listGmailConnections(options.ownerEmail);
  const accounts = connectionAccounts(connections);
  if (accounts.length === 0) {
    if (connections.length === 0) {
      return {
        result: {
          source: "gmail",
          connection: { status: "not_connected" },
          splits: [],
          activeSplitId: options.activeSplitId,
          items: [],
          page: { nextCursor: null, hasMore: false },
        },
      };
    }
    throw new GmailReadError(
      "The Gmail connection is unavailable. Reconnect the account and try again.",
      "gmail_connection_unavailable",
      403,
    );
  }

  const connectedRows = connections.filter(
    (connection) => connection.status === "connected",
  );
  const reauthRows = connections.filter(
    (connection) => connection.status === "needs_reauth",
  );
  const accountEmail = options.accountEmail?.trim().toLowerCase();
  let selectedConnection: (typeof connectedRows)[number] | undefined;
  if (accountEmail) {
    const connectedMatches = connectedRows.filter(
      (connection) => connection.accountId?.toLowerCase() === accountEmail,
    );
    if (connectedMatches.length > 1) {
      throw new GmailReadError(
        "More than one Gmail connection matches this account.",
        "gmail_connection_unavailable",
        409,
      );
    }
    selectedConnection = connectedMatches[0];
    if (!selectedConnection) {
      const reauthMatches = reauthRows.filter(
        (connection) => connection.accountId?.toLowerCase() === accountEmail,
      );
      if (reauthMatches.length === 1) {
        return {
          result: needsReauthResult(
            options.activeSplitId,
            reauthMatches[0]!.accountId!,
            accounts,
          ),
        };
      }
      if (reauthMatches.length > 1) {
        throw new GmailReadError(
          "More than one Gmail connection matches this account.",
          "gmail_connection_unavailable",
          409,
        );
      }
      return {
        result: accountSelectionResult(options.activeSplitId, accounts),
      };
    }
  } else {
    const connectedAccounts = accounts.filter(
      (account) => account.status === "connected",
    );
    if (connectedAccounts.length > 1) {
      return {
        result: accountSelectionResult(options.activeSplitId, accounts),
      };
    }
    if (connectedAccounts.length === 0) {
      if (accounts.length > 1) {
        return {
          result: accountSelectionResult(options.activeSplitId, accounts),
        };
      }
      const account = accounts[0]!;
      return {
        result: needsReauthResult(
          options.activeSplitId,
          account.email,
          accounts,
        ),
      };
    }
    const account = connectedAccounts[0]!;
    const connectedMatches = connectedRows.filter(
      (connection) =>
        connection.accountId?.toLowerCase() === account.email.toLowerCase(),
    );
    if (connectedMatches.length > 1) {
      throw new GmailReadError(
        "More than one Gmail connection matches this account.",
        "gmail_connection_unavailable",
        409,
      );
    }
    selectedConnection = connectedMatches[0];
  }

  if (!selectedConnection) {
    return { result: accountSelectionResult(options.activeSplitId, accounts) };
  }
  return {
    connection: parseGmailConnection(selectedConnection),
    accounts,
    canWrite: hasMail2GmailWriteGrant(selectedConnection),
  };
}

export async function listGmailInbox(options: {
  /** Explicit owner; a missing one is a typed error, never a silent no-account. */
  ownerEmail?: string;
  accountEmail?: string;
  activeSplitId: InboxSplitId;
  searchQuery?: string;
  cursor?: string;
  retrySearchMessages?: Array<{ id: string; threadId: string }>;
  filterInboxSplit?: boolean;
}): Promise<InboxThreadsResult> {
  const resolution = await resolveGmailInboxConnection(options);
  if ("result" in resolution) return resolution.result;
  const { connection, accounts, canWrite } = resolution;
  const searchQuery = options.searchQuery?.trim() || undefined;
  if (options.cursor && !searchQuery) throw invalidSearchCursor();
  const searchPageToken =
    searchQuery && options.cursor
      ? decodeSearchCursor(
          options.cursor,
          searchQuery,
          connection.accountId,
          options.activeSplitId,
        )
      : undefined;
  const { addresses: mine, isMine } = await connectionIdentities(connection);
  // The provider sees the partition where the search language says important,
  // never Gmail's own importance classifier.
  const providerQuery =
    searchQuery === undefined
      ? listQuery(options.activeSplitId)
      : expandImportantLabelTokens(searchQuery, mine);
  // Gmail filters individual matching messages by label. A conversation may
  // belong to the split through a different message.
  const splitLabel =
    searchQuery && options.filterInboxSplit
      ? null
      : gmailLabelForSplit(options.activeSplitId);
  const splitLabelFilter = splitLabel ? { labelIds: [splitLabel] } : {};
  const searchMessages = searchQuery
    ? options.retrySearchMessages
      ? invalidGmailPayload(SearchMessageListSchema, {
          messages: options.retrySearchMessages,
          resultSizeEstimate: options.retrySearchMessages.length,
        })
      : invalidGmailPayload(
          SearchMessageListSchema,
          await requestJson(connection, "/users/me/messages", {
            q: providerQuery,
            ...(searchIncludesDiscardedMail(searchQuery)
              ? { includeSpamTrash: true }
              : {}),
            maxResults: MAX_SEARCH_HYDRATIONS,
            ...splitLabelFilter,
            ...(searchPageToken ? { pageToken: searchPageToken } : {}),
            fields: "nextPageToken,resultSizeEstimate,messages(id,threadId)",
          }),
        )
    : undefined;
  const activeThreads = searchMessages
    ? {
        resultSizeEstimate: searchMessages.resultSizeEstimate,
        nextPageToken: searchMessages.nextPageToken,
        threads: (searchMessages.messages ?? []).map(({ threadId }) => ({
          id: threadId,
        })),
      }
    : await listThreads(
        connection,
        providerQuery,
        MAX_THREADS,
        true,
        splitLabelFilter,
      );
  const threadIds = [
    ...new Set((activeThreads.threads ?? []).map((thread) => thread.id)),
  ];
  const ownerEmail = options.ownerEmail ?? getCredentialContext()?.userEmail;
  if (!ownerEmail) throw new Error("Split settings require an owner.");
  const excludedLabels = await readExcludedSplitLabels(
    ownerEmail,
    connection.accountId,
  );
  // A search never probes Gmail for tab counts (four threads.list calls per
  // keystroke-driven search is what exhausts the quota). It reads the local
  // mirror's counts and marks them unreconciled; a mirror read failure is a
  // typed error, not zeros.
  const readSearchSplits = async () => {
    const cached = await listCachedInboxPage({
      ownerEmail,
      accountEmail: connection.accountId,
      splitId: options.activeSplitId,
      excludedLabels,
      sync: {
        status: "ready",
        coverage: null,
        hasMore: null,
        lastSyncedAt: null,
      },
    });
    return cached.splits.map((split) => ({ ...split, complete: false }));
  };
  const [cachedSplits, threadPage] = await Promise.all([
    searchMessages && options.ownerEmail
      ? readSearchSplits()
      : Promise.resolve(null),
    searchMessages
      ? getSearchThreadItems(
          connection,
          searchMessages.messages ?? [],
          options.ownerEmail,
          options.filterInboxSplit
            ? { id: options.activeSplitId, excludedLabels, isMine }
            : undefined,
        )
      : getThreadItems(
          connection,
          threadIds,
          options.activeSplitId,
          excludedLabels,
        ).then((items) => ({ items })),
  ]);
  const splits =
    cachedSplits ??
    INBOX_SPLITS.map((split) => {
      const items = split.id === options.activeSplitId ? threadPage.items : [];
      return {
        id: split.id,
        name: split.name,
        total: items.length,
        unread: items.filter((item) => item.isUnread).length,
        complete: false,
      };
    });
  const result: InboxThreadsResult = {
    source: "gmail",
    connection: {
      status: "connected",
      accountEmail: connection.accountId,
      accounts,
      canWrite,
    },
    splits,
    activeSplitId: options.activeSplitId,
    ...threadPage,
  };
  if (searchQuery) {
    result.page = {
      nextCursor: activeThreads.nextPageToken
        ? encodeSearchCursor(
            searchQuery,
            activeThreads.nextPageToken,
            connection.accountId,
            options.activeSplitId,
          )
        : null,
      hasMore: Boolean(activeThreads.nextPageToken),
    };
  }
  return result;
}

export async function listCachedGmailSearch(
  options: {
    ownerEmail: string;
    accountEmail?: string;
    activeSplitId: InboxSplitId;
    searchQuery: string;
  },
  code: string,
): Promise<InboxThreadsResult | null> {
  const resolution = await resolveGmailInboxConnection(options);
  if ("result" in resolution) return resolution.result;
  const { connection, accounts, canWrite } = resolution;
  const found = await searchCachedInboxItems({
    ownerEmail: options.ownerEmail,
    accountEmail: connection.accountId,
    query: options.searchQuery,
    limit: MAX_SEARCH_HYDRATIONS,
  });
  if (!found) return null;
  const cached = await listCachedInboxPage({
    ownerEmail: options.ownerEmail,
    accountEmail: connection.accountId,
    splitId: options.activeSplitId,
    excludedLabels: await readExcludedSplitLabels(
      options.ownerEmail,
      connection.accountId,
    ),
    sync: {
      status: "ready",
      coverage: null,
      hasMore: null,
      lastSyncedAt: null,
    },
  });
  return {
    source: "gmail",
    connection: {
      status: "connected",
      accountEmail: connection.accountId,
      accounts,
      canWrite,
    },
    splits: cached.splits.map((split) => ({ ...split, complete: false })),
    activeSplitId: options.activeSplitId,
    items: found.items,
    page: { nextCursor: null, hasMore: false },
    stale: { code, since: found.syncedAt },
  };
}

export async function listSyncedGmailInbox(options: {
  ownerEmail: string;
  accountEmail?: string;
  activeSplitId: InboxSplitId;
  cursor?: string;
  /**
   * Serve this mailbox's mirror without asking Gmail anything. The inbox read
   * path sets it when the mirror is inside its freshness window
   * (server/lib/mail-read-freshness.ts); a mirror with no usable coverage still
   * syncs, so a cold mailbox is not served empty.
   */
  skipProviderSync?: boolean;
  /** Serve a covered mirror while its scheduled refresh is pending. */
  preferCached?: boolean;
  resolution?: GmailInboxConnectionResolution;
}): Promise<InboxThreadsResult> {
  const resolution =
    options.resolution ?? (await resolveGmailInboxConnection(options));
  if ("result" in resolution) {
    return {
      ...resolution.result,
      page: { nextCursor: null, hasMore: false },
    };
  }

  const { connection, accounts, canWrite } = resolution;
  const excludedLabels = await readExcludedSplitLabels(
    options.ownerEmail,
    connection.accountId,
  );
  // After a provider failure the account is in backoff: serve the mirror with
  // zero Gmail calls until it clears, marked stale so it never looks live.
  const backoff = await mailReadBackoff(connection.accountId);
  if (options.skipProviderSync || options.preferCached || backoff) {
    // The mirror is inside its freshness window: read it and cost Gmail zero
    // calls. Coverage decides whether it is usable; an empty mirror falls
    // through to the syncing path below.
    const metadata = await getGmailSyncMetadata({
      ownerEmail: options.ownerEmail,
      accountEmail: connection.accountId,
    });
    const cachedOnly = await listCachedInboxPage({
      ownerEmail: options.ownerEmail,
      accountEmail: connection.accountId,
      splitId: options.activeSplitId,
      ...(options.cursor !== undefined ? { cursor: options.cursor } : {}),
      sync: metadata,
      excludedLabels,
    });
    // A stamped sync with coverage is a mirror that was read from Gmail, even
    // when it holds no rows: a genuinely empty inbox must not re-sync on every
    // read inside the window.
    // Under backoff any cached row is served, however small or partial the
    // mirror; only an empty one is refused below, since it is not evidence of
    // Inbox Zero.
    const usable = backoff
      ? cachedOnly.items.length > 0 ||
        cachedOnly.splits.some((split) => split.total > 0)
      : metadata.lastSyncedAt !== null && metadata.coverage !== null;
    if (usable) {
      return {
        source: "gmail",
        connection: {
          status: "connected",
          accountEmail: connection.accountId,
          accounts,
          canWrite,
        },
        splits: cachedOnly.splits,
        activeSplitId: options.activeSplitId,
        items: cachedOnly.items,
        page: cachedOnly.page,
        sync: metadata,
        ...(backoff ||
        metadata.errorCode ||
        (options.preferCached && !options.skipProviderSync)
          ? {
              stale: {
                code:
                  backoff?.code ?? metadata.errorCode ?? "gmail_sync_pending",
                since: metadata.lastSyncedAt,
              },
            }
          : {}),
      };
    }
    if (backoff) {
      // No usable rows to serve: say the provider is unavailable instead of
      // calling it again or presenting an empty inbox.
      throw new GmailReadError(
        mailPauseMessage("provider"),
        "gmail_paused",
        503,
        backoff.remainingMs,
      );
    }
    if (options.skipProviderSync) {
      // A request path never reads Gmail. A mailbox the sync has not covered
      // yet is handed to the background owner and answered as pending, never
      // as an empty inbox; the client polls the store until rows land.
      startInitialMailboxSync(options.ownerEmail, connection);
      return {
        source: "gmail",
        connection: {
          status: "connected",
          accountEmail: connection.accountId,
          accounts,
          canWrite,
        },
        splits: cachedOnly.splits,
        activeSplitId: options.activeSplitId,
        items: cachedOnly.items,
        page: cachedOnly.page,
        sync: metadata,
        stale: {
          code: metadata.errorCode ?? "gmail_sync_pending",
          since: metadata.lastSyncedAt,
        },
      };
    }
  }
  const syncResult = await syncGmailInbox({
    ownerEmail: options.ownerEmail,
    connection,
    continueInitialPage: Boolean(options.cursor),
  }).then(
    (sync) => ({ sync }),
    async (error: unknown) => {
      if (!(error instanceof GmailReadError)) return { error };
      try {
        return {
          sync: await getGmailSyncMetadata({
            ownerEmail: options.ownerEmail,
            accountEmail: connection.accountId,
          }),
          failure: error,
        };
      } catch (fallbackError) {
        return { error: fallbackError };
      }
    },
  );
  if ("error" in syncResult) throw syncResult.error;
  const { sync } = syncResult;
  const syncFailure = "failure" in syncResult ? syncResult.failure : undefined;
  if (syncFailure) {
    if (isProviderUnavailableError(syncFailure))
      await noteMailReadFailure(connection.accountId, syncFailure);
  }

  const cached = await listCachedInboxPage({
    ownerEmail: options.ownerEmail,
    accountEmail: connection.accountId,
    splitId: options.activeSplitId,
    ...(options.cursor !== undefined ? { cursor: options.cursor } : {}),
    sync,
    excludedLabels,
  });
  const hasCachedInbox =
    cached.items.length > 0 || cached.splits.some((split) => split.total > 0);
  if (syncFailure && !hasCachedInbox) throw syncFailure;
  // A failed refresh no longer replaces cached rows with an error, and it does
  // not silently look live either: the page is served with a typed `stale`
  // marker so the UI can say why it is older than usual. Throttling (429) is a
  // stale window, not a reason to retry inside the read.
  const stale =
    syncFailure && hasCachedInbox
      ? {
          code: syncFailure.errorCode,
          since: sync.lastSyncedAt ?? null,
        }
      : undefined;

  return {
    source: "gmail",
    connection: {
      status: "connected",
      accountEmail: connection.accountId,
      accounts,
      canWrite,
    },
    splits: cached.splits,
    activeSplitId: options.activeSplitId,
    items: cached.items,
    page: cached.page,
    sync,
    ...(stale ? { stale } : {}),
  };
}

const FULL_MIME_PART_FIELDS =
  "partId,mimeType,filename,headers(name,value),body(data,attachmentId,size)";

export const GMAIL_MIME_PARTS_DEPTH = 6;

export function buildMimePartsFields(
  depth = GMAIL_MIME_PARTS_DEPTH,
  leafFields = FULL_MIME_PART_FIELDS,
): string {
  const safeDepth = Math.max(0, Math.floor(depth));
  let projection = leafFields;
  for (let level = 0; level < safeDepth; level += 1) {
    projection = `${leafFields},parts(${projection})`;
  }
  return projection;
}

export async function readGmailSentStyleBody(
  connection: GmailConnection,
  messageId: string,
  authorEmail: string,
  earliest: number,
): Promise<string> {
  const message = invalidGmailPayload(
    FullMessageSchema,
    await requestJson(
      connection,
      "/users/me/messages/" + encodeURIComponent(messageId),
      {
        format: "full",
        fields: `id,labelIds,internalDate,payload(${buildMimePartsFields()})`,
      },
      32 * 1024,
    ),
  );
  if (message.id !== messageId) throw invalidGmailResponse();
  const headers = message.payload.headers;
  const from = parseSenderHeader(headerValue(headers, "from")).fromEmail;
  const sentAt = Number(message.internalDate);
  const autoSubmitted = headerValue(headers, "auto-submitted")?.trim();
  if (
    !message.labelIds?.includes("SENT") ||
    message.labelIds.some((label) =>
      ["DRAFT", "SPAM", "TRASH"].includes(label),
    ) ||
    !Number.isFinite(sentAt) ||
    sentAt < earliest ||
    from.trim().toLowerCase() !== authorEmail ||
    headerValue(headers, "list-id") ||
    (autoSubmitted && autoSubmitted.toLowerCase() !== "no")
  )
    return "";
  return (
    (await decodeBodyPart(
      message.payload,
      "text/plain",
      connection,
      messageId,
      true,
    )) ?? ""
  );
}

export async function getGmailThread(options: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  expectedConnectionId?: string;
  requireDownloaded?: boolean;
}): Promise<InboxThreadDetailResult> {
  const connection = await requireMail2GmailReadConnection(
    options.ownerEmail,
    options.accountEmail,
  );
  if (
    options.expectedConnectionId !== undefined &&
    connection.id !== options.expectedConnectionId
  )
    throw new GmailReadError(
      "The Gmail connection changed. Refresh Mail to continue.",
      "gmail_connection_changed",
      409,
    );
  let messages: z.infer<typeof FullMessageSchema>[] | null = null;
  const details: InboxThreadMessage[] = [];
  // A thread the provider already 404'd stays gone: the durable cache keeps the
  // 404 so the client's per-thread refresh and the visible-row prefetch do not
  // re-ask the provider for it on every poll (audit 11-11: 17.6/min GetThread
  // 404s). A warm cache means a deleted row costs zero provider calls.
  const knownGone = await readDurableThreadMetadata({
    ownerEmail: options.ownerEmail,
    accountEmail: connection.accountId,
    threadIds: [options.threadId],
  });
  const downloaded = knownGone.get(options.threadId);
  if (downloaded?.deleted) {
    throw new GmailReadError(
      "The conversation no longer exists in Gmail.",
      "gmail_resource_not_found",
      404,
    );
  }
  if (
    options.requireDownloaded &&
    downloaded?.thread.item.threadId !== options.threadId
  )
    throw new GmailReadError(
      "Download this conversation's metadata before prefetching its messages.",
      "gmail_background_deferred",
      503,
    );
  try {
    const json = await requestJson(
      connection,
      "/users/me/threads/" + encodeURIComponent(options.threadId),
      {
        format: "full",
        fields: `id,messages(id,labelIds,internalDate,payload(${buildMimePartsFields()}))`,
      },
      MAX_THREAD_BODY_BYTES,
    );
    const thread = invalidGmailPayload(FullThreadSchema, json);
    if (thread.id !== options.threadId) throw invalidGmailResponse();
    messages = thread.messages;
  } catch (error) {
    if (error instanceof GmailReadError && error.statusCode === 404) {
      await writeDurableThreadDeleted({
        ownerEmail: options.ownerEmail,
        accountEmail: connection.accountId,
        threadId: options.threadId,
      });
      throw error;
    }
    if (
      !(error instanceof GmailReadError) ||
      (error.errorCode !== "gmail_response_truncated" &&
        error.errorCode !== "gmail_response_too_large")
    )
      throw error;
    if (options.requireDownloaded)
      throw new GmailReadError(
        "Open this conversation to load its larger message bodies.",
        "gmail_background_deferred",
        503,
      );
    const minimal = invalidGmailPayload(
      MinimalThreadSchema,
      await requestJson(
        connection,
        "/users/me/threads/" + encodeURIComponent(options.threadId),
        { format: "minimal", fields: "id,messages(id)" },
        MAX_THREAD_METADATA_BYTES,
      ),
    );
    const ids = minimal.messages.map((message) => message.id);
    if (minimal.id !== options.threadId || new Set(ids).size !== ids.length)
      throw invalidGmailResponse();
    for (let index = 0; index < ids.length; index += 10) {
      const batch = ids.slice(index, index + 10);
      const loaded = await Promise.all(
        batch.map(async (id) => {
          const message = invalidGmailPayload(
            FullThreadMessageSchema,
            await requestJson(
              connection,
              "/users/me/messages/" + encodeURIComponent(id),
              {
                format: "full",
                fields: `id,threadId,labelIds,internalDate,payload(${buildMimePartsFields()})`,
              },
              MAX_THREAD_BODY_BYTES,
            ),
          );
          if (message.id !== id || message.threadId !== options.threadId)
            throw invalidGmailResponse();
          return fullMessage(message, connection);
        }),
      );
      details.push(...loaded);
    }
  }
  for (let index = 0; messages && index < messages.length; index += 5) {
    details.push(
      ...(await Promise.all(
        messages
          .slice(index, index + 5)
          .map((message) => fullMessage(message, connection)),
      )),
    );
  }
  return {
    threadId: options.threadId,
    htmlReadVersion: GMAIL_HTML_READ_VERSION,
    messages: details
      .map((message, index) => ({ ...message, firstInThread: index === 0 }))
      .sort((left, right) => Date.parse(left.date) - Date.parse(right.date)),
  };
}
