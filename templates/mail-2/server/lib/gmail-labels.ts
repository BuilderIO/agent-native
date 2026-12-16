import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { isInboxSplitId } from "../../shared/inbox-threads.js";
import type { MailAutoLabelEntry } from "../../shared/mail-auto-label-settings.js";
import { discoverBracketedAutoLabelMappings } from "../../shared/mail-local-model.js";
import {
  reminderLabelSettingKey,
  resolveAccountLabelByName,
} from "../../shared/reminder-label.js";
import {
  invalidGmailPayload,
  invalidGmailResponse,
  requestGmailJson,
  requireMail2GmailReadConnection,
  requireMail2GmailWriteConnection,
  type GmailConnection,
} from "./gmail-connection.js";
import {
  invalidateDurableGmailRead,
  readDurableGmailRead,
  writeDurableGmailRead,
} from "./gmail-durable-read-cache.js";
import { pausedLabelReferences } from "./mail-paused-cache.js";
import {
  isProviderUnavailableError,
  mailReadBackoff,
  noteMailReadFailure,
} from "./mail-read-backoff.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

const MAX_GMAIL_LABELS = 10_000;
const MAX_GMAIL_LABEL_RESPONSE_BYTES = 12 * 1024 * 1024;
const MAX_GMAIL_LABEL_DETAILS_BYTES = 64 * 1024;

const GmailLabelSchema = z
  .object({
    id: z.string().min(1).max(256),
    name: z.string().min(1).max(1024),
    type: z.enum(["system", "user"]).optional(),
    color: z
      .object({
        backgroundColor: z.string().max(32).optional(),
        textColor: z.string().max(32).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const GmailLabelDetailsSchema = z
  .object({
    id: z.string().min(1).max(256),
    name: z.string().min(1).max(1024),
    type: z.literal("user"),
    threadsTotal: z.number().int().nonnegative(),
    threadsUnread: z.number().int().nonnegative(),
  })
  .strict();

const GmailLabelsResponseSchema = z
  .object({
    labels: z.array(GmailLabelSchema).max(MAX_GMAIL_LABELS),
  })
  .strict();

// Authorization and reminder preferences are resolved separately on every call.
const labelLists = new Map<
  string,
  {
    expiresAt: number;
    result: Promise<z.infer<typeof GmailLabelsResponseSchema>>;
  }
>();
const LABEL_LIST_TTL_MS = 180_000;
const MAX_CACHED_LABEL_LISTS = 128;

/** Forget the in-memory label lists, as a fresh Lambda would start (tests). */
export function resetGmailLabelCache(): void {
  labelLists.clear();
}

export async function createGmailLabel(input: {
  ownerEmail: string;
  accountEmail: string;
  name: string;
}) {
  const connection = await requireMail2GmailWriteConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  const response = await requestGmailJson(
    connection,
    "/users/me/labels",
    { fields: "id,name,type" },
    MAX_GMAIL_LABEL_DETAILS_BYTES,
    {
      method: "POST",
      body: {
        name: input.name,
        labelListVisibility: "labelShow",
        messageListVisibility: "show",
      },
    },
  );
  const created = invalidGmailPayload(
    GmailLabelSchema.omit({ color: true }),
    response,
  );
  const key = JSON.stringify([connection.id, connection.accountId]);
  labelLists.delete(key);
  try {
    await invalidateDurableGmailRead({
      kind: "labels",
      scope: [connection.id, connection.accountId],
    });
  } catch {
    console.warn("[mail-gmail-read-cache] invalidate-failed");
  }
  return created;
}

/** Gmail's built-in labels are upper-case ids (INBOX, CATEGORY_SOCIAL); user labels are Label_<n>. */
export function isGmailSystemLabelId(labelId: string): boolean {
  return /^[A-Z][A-Z_]*$/.test(labelId);
}

export async function deleteGmailLabel(input: {
  ownerEmail: string;
  accountEmail: string;
  labelId: string;
}) {
  if (isGmailSystemLabelId(input.labelId)) {
    throw new Error("Cannot delete a system label.");
  }
  const connection = await requireMail2GmailWriteConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  await requestGmailJson(
    connection,
    `/users/me/labels/${encodeURIComponent(input.labelId)}`,
    {},
    MAX_GMAIL_LABEL_DETAILS_BYTES,
    { method: "DELETE" },
  );
  labelLists.delete(JSON.stringify([connection.id, connection.accountId]));
  try {
    await invalidateDurableGmailRead({
      kind: "labels",
      scope: [connection.id, connection.accountId],
    });
  } catch {
    console.warn("[mail-gmail-read-cache] invalidate-failed");
  }
}

export async function listGmailLabels(input: {
  ownerEmail: string;
  accountEmail: string;
}) {
  // Inside a read backoff, or when the provider fails, answer with the labels
  // the split settings name and say so: a failure here must not blank an inbox
  // that has cached rows.
  const settingsLabels = async (code: string) => ({
    labels: pausedLabelReferences(
      await readMailSplitSettings(input.ownerEmail, input.accountEmail),
    ),
    stale: { code },
  });
  const backoff = await mailReadBackoff(input.accountEmail);
  if (backoff) return settingsLabels(backoff.code);
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  try {
    return await listGmailLabelsWithIdentity(connection, input);
  } catch (error) {
    if (!isProviderUnavailableError(error)) throw error;
    await noteMailReadFailure(input.accountEmail, error);
    return settingsLabels(error.errorCode);
  }
}

export async function listGmailUserLabelSplits(connection: GmailConnection) {
  const { labels } = await listGmailLabelsForConnection(connection);
  const userLabels = labels.filter(
    (label) =>
      label.type === "user" &&
      label.id !== "important" &&
      label.id !== "other" &&
      isInboxSplitId(label.id) &&
      label.name.trim(),
  );
  const splits: Array<{
    id: string;
    name: string;
    total: number;
    unread: number;
  }> = [];

  for (let start = 0; start < userLabels.length; start += 5) {
    const batch = userLabels.slice(start, start + 5);
    splits.push(
      ...(await Promise.all(
        batch.map(async ({ id }) => {
          const response = await requestGmailJson(
            connection,
            `/users/me/labels/${encodeURIComponent(id)}`,
            { fields: "id,name,type,threadsTotal,threadsUnread" },
            MAX_GMAIL_LABEL_DETAILS_BYTES,
          );
          const label = invalidGmailPayload(GmailLabelDetailsSchema, response);
          if (label.id !== id) throw invalidGmailResponse();
          return {
            id: label.id,
            name: label.name.trim(),
            total: label.threadsTotal,
            unread: label.threadsUnread,
          };
        }),
      )),
    );
  }

  return splits;
}

export async function listGmailLabelsForConnection(
  connection: GmailConnection,
) {
  const key = JSON.stringify([connection.id, connection.accountId]);
  const cached = labelLists.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return structuredClone(await cached.result);
  }
  labelLists.delete(key);
  while (labelLists.size >= MAX_CACHED_LABEL_LISTS) {
    labelLists.delete(labelLists.keys().next().value!);
  }
  const entry = {
    expiresAt: Date.now() + LABEL_LIST_TTL_MS,
    result: (async () => {
      const scope = [connection.id, connection.accountId];
      const persisted = await readDurableGmailRead({
        kind: "labels",
        scope,
        schema: GmailLabelsResponseSchema,
      });
      if (persisted) return persisted;
      const readStartedAt = Date.now();
      const response = await requestGmailJson(
        connection,
        "/users/me/labels",
        { fields: "labels(id,name,type,color)" },
        MAX_GMAIL_LABEL_RESPONSE_BYTES,
      );
      const labels = invalidGmailPayload(GmailLabelsResponseSchema, response);
      await writeDurableGmailRead({
        kind: "labels",
        scope,
        data: labels,
        readStartedAt,
      });
      return labels;
    })(),
  };
  labelLists.set(key, entry);
  try {
    return structuredClone(await entry.result);
  } catch (error) {
    if (labelLists.get(key) === entry) labelLists.delete(key);
    throw error;
  }
}

const DEFAULT_REMINDER_UNREAD_LABEL_PATTERN = /^\[[^\]]+\]\/ru$/i;

export async function readCachedGmailLabels(input: {
  connectionId: string;
  accountEmail: string;
}): Promise<Array<z.infer<typeof GmailLabelSchema>> | null> {
  const key = JSON.stringify([input.connectionId, input.accountEmail]);
  const cached = labelLists.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    const value = await cached.result;
    return structuredClone(value.labels);
  }
  const persisted = await readDurableGmailRead({
    kind: "labels",
    scope: [input.connectionId, input.accountEmail],
    schema: GmailLabelsResponseSchema,
    maxAgeMs: Number.POSITIVE_INFINITY,
  });
  return persisted ? structuredClone(persisted.labels) : null;
}

export function findDefaultReminderUnreadLabel<
  T extends { id: string; name: string; type?: string | undefined },
>(labels: readonly T[]): T | undefined {
  return labels.find(
    (label) =>
      (label.type === undefined || label.type === "user") &&
      DEFAULT_REMINDER_UNREAD_LABEL_PATTERN.test(label.name.trim()),
  );
}

export function discoverAutoLabelMappings(
  labels: ReadonlyArray<{
    id: string;
    name: string;
    type?: "system" | "user" | undefined;
  }>,
  configured: readonly MailAutoLabelEntry[],
): Array<{ id: string; name: string; providerId: string | null }> {
  return discoverBracketedAutoLabelMappings(labels, configured);
}

export async function listGmailLabelsWithIdentity(
  connection: GmailConnection,
  scope: { ownerEmail: string; accountEmail: string },
): Promise<{
  labels: Array<
    z.infer<typeof GmailLabelSchema> & { identity?: "reminder-unread" }
  >;
}> {
  const { labels } = await listGmailLabelsForConnection(connection);
  const value = await getUserSetting(
    scope.ownerEmail,
    reminderLabelSettingKey(scope.accountEmail),
  );
  const name =
    value === null
      ? null
      : z
          .object({ labelName: z.string().min(1).max(1024).nullable() })
          .strict()
          .parse(value).labelName;
  const selected =
    resolveAccountLabelByName(labels, name) ??
    (name === null ? findDefaultReminderUnreadLabel(labels) : undefined);
  return {
    labels: labels.map((label) =>
      label.id === selected?.id
        ? { ...label, identity: "reminder-unread" as const }
        : label,
    ),
  };
}
