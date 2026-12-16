import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { mailSplitEvidenceFromHeaders } from "../../shared/mail-message-eligibility.js";
import { getDb } from "../db/index.js";
import {
  mailInboxThreads as mailInboxThreadHistory,
  mailThreadCalendarMetadata,
} from "../db/schema.js";
import { requestGmailJson, type GmailConnection } from "./gmail-connection.js";

interface MimeMetadataPart {
  partId?: string | undefined;
  mimeType?: string | undefined;
  filename?: string | undefined;
  headers?: Array<{ name: string; value: string }> | undefined;
  body?:
    | { size?: number | undefined; attachmentId?: string | undefined }
    | undefined;
  parts?: MimeMetadataPart[] | undefined;
}

const partSchema: z.ZodType<MimeMetadataPart> = z.lazy(() =>
  z
    .object({
      partId: z.string().optional(),
      mimeType: z.string().optional(),
      filename: z.string().optional(),
      headers: z
        .array(z.object({ name: z.string(), value: z.string() }).strict())
        .optional(),
      body: z
        .object({
          size: z.number().nonnegative().optional(),
          attachmentId: z.string().optional(),
        })
        .strict()
        .optional(),
      parts: z.array(partSchema).optional(),
    })
    .strict(),
);

export class CalendarMetadataIncompleteError extends Error {
  readonly errorCode = "mail_calendar_metadata_incomplete";
}

const METHOD_PARAMETER = "method";

function isMethodChar(character: string | undefined): boolean {
  return (
    character !== undefined &&
    ((character >= "a" && character <= "z") ||
      (character >= "A" && character <= "Z") ||
      character === "-")
  );
}

/**
 * Read the `method=` parameter from a Content-Type value. The value is cut at
 * every semicolon (quotes are not honored) and the first piece that reads
 * `method = ["]TOKEN` wins; the token is letters and hyphens.
 */
function contentTypeMethod(contentType: string | undefined): string | null {
  for (const piece of (contentType ?? "").split(";")) {
    let rest = piece.trimStart();
    if (
      rest.slice(0, METHOD_PARAMETER.length).toLowerCase() !== METHOD_PARAMETER
    )
      continue;
    rest = rest.slice(METHOD_PARAMETER.length).trimStart();
    if (!rest.startsWith("=")) continue;
    rest = rest.slice(1).trimStart();
    if (rest.startsWith('"')) rest = rest.slice(1);
    let end = 0;
    while (isMethodChar(rest[end])) end += 1;
    if (end > 0) return rest.slice(0, end);
  }
  return null;
}

export function calendarMetadataFields(depth: number): string {
  if (!Number.isInteger(depth) || depth < 0 || depth > 12)
    throw new CalendarMetadataIncompleteError("Invalid MIME metadata depth.");
  const fields = (remaining: number): string =>
    `partId,mimeType,filename,headers(name,value),body(size,attachmentId),parts(${remaining ? fields(remaining - 1) : "partId"})`;
  return `id,historyId,messages(id,labelIds,internalDate,payload(${fields(depth)}))`;
}

export function extractCalendarMetadata(payload: unknown, depth: number) {
  if (!Number.isInteger(depth) || depth < 0 || depth > 12)
    throw new CalendarMetadataIncompleteError("Invalid MIME metadata depth.");
  const parsed = partSchema.safeParse(payload);
  if (!parsed.success)
    throw new CalendarMetadataIncompleteError(
      "Gmail MIME metadata is invalid.",
    );
  const attachments: Array<{
    filename: string;
    mimeType: string;
    inline: boolean | null;
    calendarMethod: string | null;
  }> = [];
  const visit = (part: MimeMetadataPart, remaining: number): void => {
    if (!part.mimeType)
      throw new CalendarMetadataIncompleteError(
        "Gmail MIME metadata is incomplete.",
      );
    if (remaining === 0 && part.parts?.length)
      throw new CalendarMetadataIncompleteError(
        "Gmail MIME nesting exceeds the metadata limit.",
      );
    const headers = part.headers ?? [];
    const header = (name: string) =>
      headers.find((entry) => entry.name.toLowerCase() === name)?.value;
    const hasDisposition = /attachment/i.test(
      header("content-disposition") ?? "",
    );
    const normalizedType = part.mimeType.trim().toLowerCase();
    const signedMessage =
      normalizedType === "message/rfc822" &&
      part.parts?.some(
        (child) => child.mimeType?.trim().toLowerCase() === "multipart/signed",
      );
    const isAttachment =
      hasDisposition &&
      !signedMessage &&
      !/application\/ms-tnef/i.test(header("content-type") ?? "");
    const nested =
      /^(multipart\/|message\/rfc822)/i.test(normalizedType) && !!part.parts;
    if (!isAttachment && nested) {
      for (const child of part.parts ?? []) visit(child, remaining - 1);
      return;
    }
    const mimeType = part.mimeType.trim();
    const calendar =
      normalizedType === "text/calendar" ||
      normalizedType === "application/ics";
    if (!part.filename && !part.body?.attachmentId && !calendar) return;
    const method = calendar
      ? (contentTypeMethod(header("content-type"))?.toUpperCase() ?? "NONE")
      : null;
    attachments.push({
      filename: part.filename?.trim() || (calendar ? "invite.ics" : "untitled"),
      mimeType,
      inline: header("content-id") ? null : false,
      calendarMethod: method,
    });
  };
  visit(parsed.data, depth);
  const rootHeaders = parsed.data.headers ?? [];
  let isAutoreply = false;
  for (const header of rootHeaders) {
    const name = header.name.toLowerCase();
    if (["x-autoreply", "auto-submitted"].includes(name))
      isAutoreply ||= header.value.trim().toLowerCase() !== "no";
  }
  return {
    isAutoreply,
    ...mailSplitEvidenceFromHeaders(rootHeaders),
    attachments,
  };
}

const calendarThreadSchema = z
  .object({
    id: z.string().min(1),
    historyId: z.string().regex(/^\d+$/),
    messages: z
      .array(
        z
          .object({
            id: z.string().min(1),
            labelIds: z.array(z.string()).optional(),
            internalDate: z.union([z.string(), z.number()]).optional(),
            payload: partSchema,
          })
          .strict(),
      )
      .min(1)
      .max(1000),
  })
  .strict();

export async function readCalendarMetadata(
  connection: GmailConnection,
  threadId: string,
) {
  const depth = 8;
  const data = await requestGmailJson(
    connection,
    `/users/me/threads/${encodeURIComponent(threadId)}`,
    {
      format: "full",
      fields: calendarMetadataFields(depth),
    },
    1024 * 1024,
  );
  const parsed = calendarThreadSchema.safeParse(data);
  if (!parsed.success || parsed.data.id !== threadId)
    throw new CalendarMetadataIncompleteError(
      "Gmail calendar metadata has an invalid identity.",
    );
  const ids = new Set(parsed.data.messages.map((message) => message.id));
  if (ids.size !== parsed.data.messages.length)
    throw new CalendarMetadataIncompleteError(
      "Gmail calendar metadata has duplicate messages.",
    );
  return {
    historyId: parsed.data.historyId,
    messages: parsed.data.messages.map((message) => ({
      messageId: message.id,
      ...extractCalendarMetadata(message.payload, depth),
    })),
  };
}

type CalendarMetadataResult = Awaited<ReturnType<typeof readCalendarMetadata>>;

function isUnreadableCalendarPayload(payload: unknown): boolean {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "unreadable" in payload &&
    typeof payload.unreadable === "string"
  );
}

/**
 * Calendar classification for a list row, from the store only. The mailbox
 * rows hold headers only, so a thread's attachment and invite parts live in
 * mail2_thread_calendar_metadata (part names and types, never bodies), filled
 * by the background owner through `storeCalendarMetadata`. A miss or a stale
 * version remains pending. This request reads from the store.
 */
export async function readStoredCalendarMetadata(input: {
  ownerEmail: string;
  connection: GmailConnection;
  threadId: string;
}): Promise<CalendarMetadataResult | null> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.connection.accountId.trim().toLowerCase();
  const scope = and(
    eq(mailThreadCalendarMetadata.ownerEmail, ownerEmail),
    eq(mailThreadCalendarMetadata.accountEmail, accountEmail),
    eq(mailThreadCalendarMetadata.threadId, input.threadId),
  );
  const [stored] = await getDb()
    .select({
      historyId: mailThreadCalendarMetadata.historyId,
      payload: mailThreadCalendarMetadata.payload,
    })
    .from(mailThreadCalendarMetadata)
    .where(scope)
    .limit(1);
  const [{ historyId: currentHistoryId } = { historyId: undefined }] =
    await getDb()
      .select({ historyId: mailInboxThreadHistory.historyId })
      .from(mailInboxThreadHistory)
      .where(
        and(
          eq(mailInboxThreadHistory.ownerEmail, ownerEmail),
          eq(mailInboxThreadHistory.accountEmail, accountEmail),
          eq(mailInboxThreadHistory.threadId, input.threadId),
        ),
      )
      .limit(1);
  if (
    stored &&
    (currentHistoryId === undefined || stored.historyId === currentHistoryId)
  ) {
    if (isUnreadableCalendarPayload(stored.payload))
      throw new CalendarMetadataIncompleteError(
        "Gmail could not read this thread's invite parts.",
      );
    return stored.payload as CalendarMetadataResult;
  }
  return null;
}

export async function readStoredCalendarMetadataBatch(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
}): Promise<
  Map<
    string,
    { historyId: string; messages: CalendarMetadataResult["messages"] }
  >
> {
  const uniqueThreadIds = [...new Set(input.threadIds)];
  const result = new Map<
    string,
    { historyId: string; messages: CalendarMetadataResult["messages"] }
  >();
  if (uniqueThreadIds.length === 0) return result;
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const rows = await getDb()
    .select({
      threadId: mailThreadCalendarMetadata.threadId,
      historyId: mailThreadCalendarMetadata.historyId,
      payload: mailThreadCalendarMetadata.payload,
    })
    .from(mailThreadCalendarMetadata)
    .where(
      and(
        eq(mailThreadCalendarMetadata.ownerEmail, ownerEmail),
        eq(mailThreadCalendarMetadata.accountEmail, accountEmail),
        inArray(mailThreadCalendarMetadata.threadId, uniqueThreadIds),
      ),
    )
    .limit(uniqueThreadIds.length);
  for (const row of rows) {
    if (isUnreadableCalendarPayload(row.payload)) continue;
    const payload = row.payload as CalendarMetadataResult;
    result.set(row.threadId, {
      historyId: row.historyId,
      messages: payload.messages,
    });
  }
  return result;
}

/**
 * Reads one thread's calendar parts from Gmail and stores them. For the sync
 * worker and other background owners only: a read-only action is refused.
 */
export async function storeCalendarMetadata(input: {
  ownerEmail: string;
  connection: GmailConnection;
  threadId: string;
}): Promise<CalendarMetadataResult> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.connection.accountId.trim().toLowerCase();
  const fresh = await readCalendarMetadata(input.connection, input.threadId);
  await getDb()
    .insert(mailThreadCalendarMetadata)
    .values({
      ownerEmail,
      accountEmail,
      threadId: input.threadId,
      historyId: fresh.historyId,
      payload: fresh,
      updatedAt: Date.now(),
    })
    .onConflictDoUpdate({
      target: [
        mailThreadCalendarMetadata.ownerEmail,
        mailThreadCalendarMetadata.accountEmail,
        mailThreadCalendarMetadata.threadId,
      ],
      set: {
        historyId: fresh.historyId,
        payload: fresh,
        updatedAt: Date.now(),
      },
    })
    .catch((error: unknown) => {
      console.warn("[mail-calendar-metadata] not stored", {
        error: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      });
    });
  return fresh;
}

export async function storeUnreadableCalendarMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  historyId: string;
  errorCode: string;
}): Promise<void> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const payload = { unreadable: input.errorCode, messages: [] };
  await getDb()
    .insert(mailThreadCalendarMetadata)
    .values({
      ownerEmail,
      accountEmail,
      threadId: input.threadId,
      historyId: input.historyId,
      payload,
      updatedAt: Date.now(),
    })
    .onConflictDoUpdate({
      target: [
        mailThreadCalendarMetadata.ownerEmail,
        mailThreadCalendarMetadata.accountEmail,
        mailThreadCalendarMetadata.threadId,
      ],
      set: { historyId: input.historyId, payload, updatedAt: Date.now() },
    })
    .catch((error: unknown) => {
      console.warn("[mail-calendar-metadata] unreadable marker not stored", {
        error: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      });
    });
}
