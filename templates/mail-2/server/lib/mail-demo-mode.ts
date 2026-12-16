import {
  createDemoModeStore,
  filterDemoModeItems,
  visibleDemoModeItems,
  type DemoModeClassifier,
  type DemoModeDecisionCache,
  type DemoModeItem,
  type DemoModeSettings,
} from "@agent-native/toolkit/app/house/demo-mode";
import {
  decide,
  JEV_DECISIONS_MODEL,
  OPENAI_DECISIONS_MODEL,
} from "@agent-native/core/decisions";
import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { and, eq, inArray, ne, sql } from "drizzle-orm";

import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";
import { getDb } from "../db/index.js";
import { mailDemoModeDecisions, mailInboxThreads } from "../db/schema.js";
import { readDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import { ensureMail2Database } from "./mail2-database.js";

const SETTING = "mail-2.demo-mode";

export function mailDemoModeStore(ownerEmail: string) {
  return createDemoModeStore({
    read: () => getUserSetting(ownerEmail, SETTING),
    mutate: (update) => mutateUserSetting(ownerEmail, SETTING, update),
  });
}

function decisionCache(ownerEmail: string): DemoModeDecisionCache {
  const owner = ownerEmail.trim().toLowerCase();
  const table = mailDemoModeDecisions;
  return {
    async read(keys) {
      await ensureMail2Database();
      const rows = await getDb()
        .select({ key: table.decisionKey, hidden: table.hidden })
        .from(table)
        .where(
          and(
            eq(table.ownerEmail, owner),
            inArray(table.decisionKey, [...keys]),
          ),
        )
        .limit(keys.length);
      return new Map(rows.map(({ key, hidden }) => [key, hidden]));
    },
    async write(rulesHash, decisions) {
      const createdAt = Date.now();
      await getDb()
        .delete(table)
        .where(
          and(eq(table.ownerEmail, owner), ne(table.rulesHash, rulesHash)),
        );
      await getDb()
        .insert(table)
        .values(
          decisions.map(({ key, itemId, hidden }) => ({
            ownerEmail: owner,
            decisionKey: key,
            itemId,
            rulesHash,
            hidden,
            createdAt,
          })),
        )
        .onConflictDoUpdate({
          target: [table.ownerEmail, table.decisionKey],
          set: { hidden: sql`${table.hidden} OR excluded.hidden` },
        });
    },
  };
}

export interface DemoThreadRow {
  threadId: string;
  from?: string;
  fromEmail?: string;
  senders?: ReadonlyArray<{ name: string; email: string }>;
  toEmails?: readonly string[];
  ccEmails?: readonly string[];
  subject?: string;
  snippet?: string;
  attachmentMetadata?: ReadonlyArray<{ filename: string }> | null;
}

const uniqueText = (values: ReadonlyArray<string | undefined>) =>
  [
    ...new Set(
      values.flatMap((value) => (value?.trim() ? [value.trim()] : [])),
    ),
  ].sort();

const addressesIn = (value: string | undefined) =>
  (value ?? "").match(/[^\s@<>,;"]+@[^\s@<>,;"]+/g) ?? [];

async function threadItems(
  ownerEmail: string,
  accountEmail: string,
  rows: readonly DemoThreadRow[],
): Promise<DemoModeItem[]> {
  if (!rows.length) return [];
  const threadIds = [...new Set(rows.map(({ threadId }) => threadId))];
  const owner = ownerEmail.trim().toLowerCase();
  const account = accountEmail.trim().toLowerCase();
  await ensureMail2Database();
  const [durable, mirror] = await Promise.all([
    readDurableThreadMetadata({ ownerEmail, accountEmail, threadIds }),
    getDb()
      .select({
        threadId: mailInboxThreads.threadId,
        from: mailInboxThreads.fromName,
        fromEmail: mailInboxThreads.fromEmail,
        toEmails: mailInboxThreads.toEmails,
        ccEmails: mailInboxThreads.ccEmails,
        subject: mailInboxThreads.subject,
        snippet: mailInboxThreads.snippet,
        latestDate: mailInboxThreads.latestDate,
        messageCount: mailInboxThreads.messageCount,
      })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, owner),
          eq(mailInboxThreads.accountEmail, account),
          inArray(mailInboxThreads.threadId, threadIds),
        ),
      )
      .limit(threadIds.length),
  ]);
  const mirrored = new Map(mirror.map((row) => [row.threadId, row]));
  return rows.map((row) => {
    const stored = durable.get(row.threadId);
    const mirroredRow = mirrored.get(row.threadId);
    const known: DemoThreadRow[] = [
      row,
      ...(stored && !stored.deleted ? [stored.thread.item] : []),
      ...(mirroredRow ? [mirroredRow] : []),
    ];
    const snippets = uniqueText(known.map(({ snippet }) => snippet));
    const senders = uniqueText(
      known.flatMap((entry) => [
        entry.fromEmail,
        ...(entry.senders ?? []).map(({ email }) => email),
      ]),
    ).map((email) => email.toLowerCase());
    return {
      id: row.threadId,
      ...(mirroredRow
        ? { version: `${mirroredRow.latestDate}:${mirroredRow.messageCount}` }
        : {}),
      senders: [...new Set(senders)],
      participants: known.flatMap((entry) => [
        ...(entry.toEmails ?? []),
        ...(entry.ccEmails ?? []),
      ]),
      content: snippets.length
        ? JSON.stringify({
            from: uniqueText(
              known.flatMap((entry) => [
                entry.from,
                ...(entry.senders ?? []).map(({ name }) => name),
              ]),
            ),
            subject: uniqueText(known.map(({ subject }) => subject)),
            preview: snippets,
            attachments: uniqueText(
              known.flatMap((entry) =>
                (entry.attachmentMetadata ?? []).map(
                  ({ filename }) => filename,
                ),
              ),
            ),
          })
        : null,
    };
  });
}

function htmlText(html: string | undefined): string {
  return (html ?? "")
    .replace(/<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(
      /<[^>]*?\b(?:alt|title)\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi,
      " $1$2 ",
    )
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d{1,6});/g, (_match, code: string) =>
      String.fromCodePoint(Math.min(Number(code), 0x10ffff)),
    )
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export interface DemoMessageRow {
  id: string;
  from?: string;
  fromEmail?: string;
  to?: string | readonly string[];
  cc?: string | readonly string[];
  bcc?: string | readonly string[];
  replyTo?: string;
  subject?: string;
  bodyText?: string;
  untrustedBodyHtml?: string;
  bodyHtml?: string;
  attachments?: ReadonlyArray<{ name?: string; filename?: string }> | null;
}

const joined = (value: string | readonly string[] | undefined) =>
  typeof value === "string" ? value : (value ?? []).join(", ");

export function demoMessageItem(message: DemoMessageRow): DemoModeItem {
  const body = [
    message.bodyText?.trim() ?? "",
    htmlText(message.untrustedBodyHtml ?? message.bodyHtml),
  ].filter(Boolean);
  const recipients = [message.to, message.cc, message.bcc].map(joined);
  return {
    id: message.id,
    senders: [message.fromEmail || message.from || ""]
      .flatMap(addressesIn)
      .map((email) => email.toLowerCase()),
    participants: [...recipients, message.replyTo].flatMap(addressesIn),
    content: body.length
      ? [
          message.from,
          recipients.join(" "),
          message.subject,
          ...(message.attachments ?? []).map(
            (file) => file.name ?? file.filename,
          ),
          ...body,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
  };
}

export function createMailDemoGate(
  ownerEmail: string,
  settings: DemoModeSettings,
) {
  const classifier: DemoModeClassifier = {
    settings,
    modelIdentity: `${JEV_DECISIONS_MODEL}:${OPENAI_DECISIONS_MODEL}`,
    cache: decisionCache(ownerEmail),
    decide: (request) => decide({ ownerEmail, ...request }),
  };
  const keep = <Row>(
    rows: readonly Row[],
    describe: (row: Row) => DemoModeItem,
  ) => filterDemoModeItems(rows, describe, classifier);
  return {
    keep,
    async keepThreads<Row extends DemoThreadRow>(
      accountEmail: string,
      rows: readonly Row[],
    ): Promise<Row[]> {
      const shown = await visibleDemoModeItems({
        ...classifier,
        items: await threadItems(ownerEmail, accountEmail, rows),
      });
      return rows.filter(({ threadId }) => shown.has(threadId));
    },
    async keepMessages(
      detail: InboxThreadDetailResult,
    ): Promise<InboxThreadDetailResult> {
      const messages = await keep(detail.messages, demoMessageItem);
      if (messages.length === detail.messages.length) return detail;
      const { item: _item, ...rest } = detail;
      return { ...rest, messages };
    },
  };
}

export type MailDemoGate = ReturnType<typeof createMailDemoGate>;

export async function readMailDemoGate(
  ownerEmail: string,
): Promise<MailDemoGate | null> {
  const settings = await mailDemoModeStore(ownerEmail).read();
  return settings.enabled ? createMailDemoGate(ownerEmail, settings) : null;
}
