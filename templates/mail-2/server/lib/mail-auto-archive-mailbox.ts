import { randomUUID } from "node:crypto";

import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  AUTO_ARCHIVED_LABEL_NAME,
  isAutoArchiveSampleAccount,
} from "../../shared/mail-auto-archive.js";
import {
  GmailReadError,
  invalidGmailPayload,
  requestGmailJson,
  requireMail2GmailReadConnection,
  requireMail2GmailWriteConnection,
} from "./gmail-connection.js";
import {
  createGmailLabel,
  listGmailLabelsForConnection,
} from "./gmail-labels.js";
import {
  enqueueGmailOutbox,
  flushGmailOutbox,
  getGmailOutboxStatus,
} from "./gmail-outbox.js";
import { decodeGmailSnippet } from "./inbox-text.js";
import {
  AUTO_ARCHIVE_METADATA_HEADERS,
  type AutoArchiveMessage,
  type AutoArchiveThread,
} from "./mail-auto-archive-classify.js";
import { AUTO_ARCHIVE_SAMPLE_THREADS } from "./mail-auto-archive-fixtures.js";
import {
  isSampleInboxThreadId,
  updateSampleThreadTriageMany,
} from "./sample-mail-state.js";

const MAX_THREAD_METADATA_BYTES = 256 * 1024;
const SAMPLE_ARCHIVED_SETTING = "mail-2-auto-archive-sample-archived";

export type AutoArchiveThreadStub = { threadId: string; historyId: string };

/** What an automatic archive was approved against, rechecked at write time. */
export type AutoArchiveApproval = {
  ruleId: string;
  fingerprint: string;
  historyId: string;
};

export type AutoArchiveWriteStatus =
  | { status: "completed" }
  | { status: "pending"; errorCode?: string }
  // Authorization or the connection stops the write; it is neither done nor
  // failed, and waits for the owner to fix access.
  | { status: "blocked"; errorCode: string }
  | { status: "failed"; errorCode: string };

export interface AutoArchiveMailbox {
  listInbox(input: {
    senders: readonly string[];
    limit: number;
    pageToken?: string;
  }): Promise<{
    threads: AutoArchiveThreadStub[];
    hasMore: boolean;
    nextPageToken?: string;
  }>;
  readThread(threadId: string): Promise<AutoArchiveThread>;
  archive(
    threadId: string,
    clientMutationId: string,
    approval: AutoArchiveApproval,
  ): Promise<AutoArchiveWriteStatus>;
  restore(
    threadIds: string[],
    clientMutationId: string,
  ): Promise<AutoArchiveWriteStatus>;
  writeStatus(clientMutationId: string): Promise<AutoArchiveWriteStatus>;
  /** Retries a queued write that is due, then reports where it stands. */
  retryWrite(clientMutationId: string): Promise<AutoArchiveWriteStatus>;
}

const ThreadListSchema = z.object({
  nextPageToken: z.string().optional(),
  threads: z
    .array(z.object({ id: z.string().min(1), historyId: z.string().min(1) }))
    .optional(),
});

const ThreadMetadataSchema = z.object({
  id: z.string().min(1),
  historyId: z.string().min(1),
  messages: z
    .array(
      z.object({
        id: z.string().min(1),
        labelIds: z.array(z.string()).optional(),
        snippet: z.string().optional(),
        payload: z.object({
          headers: z.array(z.object({ name: z.string(), value: z.string() })),
        }),
      }),
    )
    .min(1),
});

function parseFrom(value: string): { name: string; email: string } {
  const match = /^(.*)<([^<>]+)>\s*$/.exec(value);
  if (!match) return { name: "", email: value.trim().toLowerCase() };
  return {
    name: match[1]!.trim().replace(/^"|"$/g, ""),
    email: match[2]!.trim().toLowerCase(),
  };
}

function senderQuery(senders: readonly string[]): string {
  return senders.length
    ? `in:inbox from:(${senders.join(" OR ")})`
    : "in:inbox";
}

function outboxWriteStatus(
  status: string | undefined,
  lastErrorCode?: string,
): AutoArchiveWriteStatus {
  if (status === "completed") return { status: "completed" };
  if (
    status === "queued" ||
    status === "processing" ||
    status === "scheduled"
  ) {
    return lastErrorCode
      ? { status: "pending", errorCode: lastErrorCode }
      : { status: "pending" };
  }
  return {
    status: "failed",
    errorCode: lastErrorCode ?? "gmail_outbox_unavailable",
  };
}

const GmailLabelListSchema = z.object({
  labels: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});

export async function ensureAutoArchivedLabelId(
  ownerEmail: string,
  accountEmail: string,
): Promise<string> {
  const connection = await requireMail2GmailWriteConnection(
    ownerEmail,
    accountEmail,
  );
  const find = (labels: ReadonlyArray<{ id: string; name: string }> = []) =>
    labels.find(
      ({ name }) =>
        name.toLowerCase() === AUTO_ARCHIVED_LABEL_NAME.toLowerCase(),
    )?.id;
  const known = find((await listGmailLabelsForConnection(connection)).labels);
  if (known) return known;
  try {
    return (
      await createGmailLabel({
        ownerEmail,
        accountEmail,
        name: AUTO_ARCHIVED_LABEL_NAME,
      })
    ).id;
  } catch (error) {
    const fresh = find(
      invalidGmailPayload(
        GmailLabelListSchema,
        await requestGmailJson(connection, "/users/me/labels", {
          fields: "labels(id,name)",
        }),
      ).labels,
    );
    if (fresh) return fresh;
    throw error;
  }
}

function createGmailMailbox(
  ownerEmail: string,
  accountEmail: string,
): AutoArchiveMailbox {
  const readStatus = async (clientMutationId: string) => {
    const item = (
      await getGmailOutboxStatus({
        ownerEmail,
        accountEmail,
        clientMutationIds: [clientMutationId],
      })
    ).items[0];
    return outboxWriteStatus(item?.status, item?.lastErrorCode);
  };
  const blockedBy = (error: unknown): AutoArchiveWriteStatus => {
    if (error instanceof GmailReadError) {
      return { status: "blocked", errorCode: error.errorCode };
    }
    throw error;
  };
  // Reading where a write stands needs only read access, so a finished write
  // settles even when the write grant is gone. Only a write still waiting
  // needs the write grant to be tried again.
  const retryWrite = async (clientMutationId: string) => {
    let current: AutoArchiveWriteStatus;
    try {
      current = await readStatus(clientMutationId);
    } catch (error) {
      return blockedBy(error);
    }
    if (current.status !== "pending") return current;
    try {
      await requireMail2GmailWriteConnection(ownerEmail, accountEmail);
      await flushGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationIds: [clientMutationId],
      });
      return await readStatus(clientMutationId);
    } catch (error) {
      return blockedBy(error);
    }
  };
  const write = async (
    clientMutationId: string,
    operation: Parameters<typeof enqueueGmailOutbox>[0]["operation"],
    autoArchiveGuard?: Parameters<
      typeof enqueueGmailOutbox
    >[0]["autoArchiveGuard"],
  ) => {
    await requireMail2GmailWriteConnection(ownerEmail, accountEmail);
    await enqueueGmailOutbox({
      ownerEmail,
      accountEmail,
      clientMutationId,
      operation,
      ...(autoArchiveGuard !== undefined ? { autoArchiveGuard } : {}),
    });
    return retryWrite(clientMutationId);
  };

  return {
    async listInbox({ senders, limit, pageToken }) {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const json = await requestGmailJson(connection, "/users/me/threads", {
        q: senderQuery(senders),
        maxResults: limit,
        ...(pageToken ? { pageToken } : {}),
        fields: "nextPageToken,threads(id,historyId)",
      });
      const list = invalidGmailPayload(ThreadListSchema, json);
      return {
        threads: (list.threads ?? []).map(({ id, historyId }) => ({
          threadId: id,
          historyId,
        })),
        hasMore: Boolean(list.nextPageToken),
        ...(list.nextPageToken !== undefined
          ? { nextPageToken: list.nextPageToken }
          : {}),
      };
    },
    async readThread(threadId) {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const json = await requestGmailJson(
        connection,
        `/users/me/threads/${encodeURIComponent(threadId)}`,
        {
          format: "metadata",
          metadataHeaders: [...AUTO_ARCHIVE_METADATA_HEADERS],
          fields:
            "id,historyId,messages(id,labelIds,snippet,payload(headers(name,value)))",
        },
        MAX_THREAD_METADATA_BYTES,
      );
      const thread = invalidGmailPayload(ThreadMetadataSchema, json);
      return {
        threadId: thread.id,
        historyId: thread.historyId,
        messages: thread.messages.map((message): AutoArchiveMessage => {
          const headers = Object.fromEntries(
            message.payload.headers.map(({ name, value }) => [
              name.toLowerCase(),
              value,
            ]),
          );
          const from = parseFrom(headers.from ?? "");
          return {
            id: message.id,
            labelIds: message.labelIds ?? [],
            fromName: from.name,
            fromEmail: from.email,
            subject: headers.subject ?? "",
            snippet: decodeGmailSnippet(message.snippet ?? ""),
            headers,
          };
        }),
      };
    },
    archive: async (threadId, clientMutationId, approval) =>
      write(
        clientMutationId,
        {
          type: "archive",
          threadIds: [threadId],
          labelId: await ensureAutoArchivedLabelId(ownerEmail, accountEmail),
        },
        approval,
      ),
    restore: async (threadIds, clientMutationId) =>
      write(clientMutationId, {
        type: "move-label",
        threadIds,
        addLabelIds: ["INBOX"],
        removeLabelIds: [
          await ensureAutoArchivedLabelId(ownerEmail, accountEmail),
        ],
      }),
    writeStatus: readStatus,
    retryWrite,
  };
}

async function readSampleArchived(ownerEmail: string): Promise<string[]> {
  const stored = await getUserSetting(ownerEmail, SAMPLE_ARCHIVED_SETTING);
  if (stored === null) return [];
  return z.object({ threadIds: z.array(z.string()) }).parse(stored).threadIds;
}

function createSampleMailbox(ownerEmail: string): AutoArchiveMailbox {
  const save = (threadIds: string[]) =>
    putUserSetting(ownerEmail, SAMPLE_ARCHIVED_SETTING, { threadIds });
  return {
    async listInbox({ limit }) {
      const archived = new Set(await readSampleArchived(ownerEmail));
      const threads = AUTO_ARCHIVE_SAMPLE_THREADS.filter(
        ({ threadId }) => !archived.has(threadId),
      );
      return {
        threads: threads
          .slice(0, limit)
          .map(({ threadId, historyId }) => ({ threadId, historyId })),
        hasMore: threads.length > limit,
      };
    },
    async readThread(threadId) {
      const thread = AUTO_ARCHIVE_SAMPLE_THREADS.find(
        (candidate) => candidate.threadId === threadId,
      );
      if (!thread) throw new Error("Unknown sample thread.");
      return thread;
    },
    async archive(threadId) {
      const archived = new Set(await readSampleArchived(ownerEmail));
      archived.add(threadId);
      await save([...archived]);
      return { status: "completed" };
    },
    async restore(threadIds) {
      const inbox = threadIds.filter(isSampleInboxThreadId);
      if (inbox.length)
        await updateSampleThreadTriageMany(inbox, { isArchived: false });
      const restored = new Set(threadIds);
      await save(
        (await readSampleArchived(ownerEmail)).filter(
          (threadId) => !restored.has(threadId),
        ),
      );
      return { status: "completed" };
    },
    async writeStatus() {
      return { status: "completed" };
    },
    async retryWrite() {
      return { status: "completed" };
    },
  };
}

export function createAutoArchiveMailbox(
  ownerEmail: string,
  accountEmail: string,
): AutoArchiveMailbox {
  return isAutoArchiveSampleAccount(accountEmail)
    ? createSampleMailbox(ownerEmail)
    : createGmailMailbox(ownerEmail, accountEmail);
}

export function newAutoArchiveMutationId(): string {
  return randomUUID();
}
