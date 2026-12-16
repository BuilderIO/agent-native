import { getSettingEntry, putSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  MailIdentityAliasSchema,
  type MailIdentityAlias,
} from "../../shared/mail-identity.js";

/**
 * Cross-Lambda cache for rarely-changing Gmail reads (label list, sendAs).
 *
 * The in-memory maps next to the callers are per instance, so every cold Lambda
 * re-read Gmail. This persists the validated result in the settings store with
 * a TTL. It is an accelerator only: an unreadable, malformed or expired row is
 * a miss and the caller reads Gmail. Callers write only after a successful,
 * validated provider read, so a failed read is never persisted.
 */
export const DURABLE_GMAIL_READ_TTL_MS = 10 * 60_000;

function settingKey(kind: string, scope: readonly string[]): string {
  return `mail2-gmail-read-cache:${kind}:${JSON.stringify(scope)}`;
}

function stampKey(kind: string, scope: readonly string[]): string {
  return `mail2-gmail-read-cache-stamp:${kind}:${JSON.stringify(scope)}`;
}

async function readInvalidatedAt(
  kind: string,
  scope: readonly string[],
): Promise<number> {
  const entry = await getSettingEntry(stampKey(kind, scope));
  if (!entry.found) return 0;
  const at = (entry.value as { at?: unknown } | null)?.at;
  if (typeof at !== "number") throw new Error("Malformed read-cache stamp");
  return at;
}

export async function invalidateDurableGmailRead(input: {
  kind: string;
  scope: readonly string[];
}): Promise<void> {
  await putSetting(stampKey(input.kind, input.scope), { at: Date.now() });
}

export async function readDurableGmailRead<T>(input: {
  kind: string;
  scope: readonly string[];
  schema: z.ZodType<T>;
  maxAgeMs?: number;
}): Promise<T | null> {
  try {
    const entry = await getSettingEntry(settingKey(input.kind, input.scope));
    if (!entry.found) return null;
    const value = entry.value as { savedAt?: unknown; data?: unknown } | null;
    if (
      !value ||
      typeof value.savedAt !== "number" ||
      Date.now() - value.savedAt >=
        (input.maxAgeMs ?? DURABLE_GMAIL_READ_TTL_MS) ||
      value.savedAt > Date.now()
    ) {
      return null;
    }
    if (value.savedAt < (await readInvalidatedAt(input.kind, input.scope))) {
      return null;
    }
    const parsed = input.schema.safeParse(value.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writeDurableGmailRead(input: {
  kind: string;
  scope: readonly string[];
  data: unknown;
  readStartedAt: number;
}): Promise<void> {
  try {
    if (
      input.readStartedAt <= (await readInvalidatedAt(input.kind, input.scope))
    ) {
      return;
    }
    await putSetting(settingKey(input.kind, input.scope), {
      savedAt: Date.now(),
      data: input.data,
    });
  } catch {
    // The next cold read simply goes to Gmail again.
  }
}

const CachedSendAsAliasesSchema = z
  .array(MailIdentityAliasSchema)
  .min(1)
  .max(1000);

export async function readCachedGmailSendAs(input: {
  connectionId: string;
  accountEmail: string;
}): Promise<MailIdentityAlias[] | null> {
  const accountKey = input.accountEmail.trim().toLowerCase();
  if (!accountKey || !input.connectionId) return null;
  const persisted = await readDurableGmailRead({
    kind: "send-as",
    scope: [input.connectionId, accountKey],
    schema: CachedSendAsAliasesSchema,
    maxAgeMs: Number.POSITIVE_INFINITY,
  });
  return persisted
    ? (persisted as MailIdentityAlias[]).map((alias) => ({ ...alias }))
    : null;
}
