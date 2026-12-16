import { z } from "zod";

import {
  MailIdentityAliasSchema,
  type MailIdentityAlias,
} from "../../shared/mail-identity.js";
import {
  GmailReadError,
  invalidGmailPayload,
  invalidGmailResponse,
  requestGmailJson,
  type GmailConnection,
} from "./gmail-connection.js";
import {
  readDurableGmailRead,
  writeDurableGmailRead,
} from "./gmail-durable-read-cache.js";

const MAX_SEND_AS_SIGNATURE_CHARS = 100_000;

const GmailSendAsSchema = z
  .object({
    sendAsEmail: z.string().email().max(320),
    isPrimary: z.boolean().optional(),
    isDefault: z.boolean().optional(),
    treatAsAlias: z.boolean().optional(),
    signature: z.string().max(MAX_SEND_AS_SIGNATURE_CHARS).optional(),
    verificationStatus: z
      .enum(["verificationStatusUnspecified", "accepted", "pending"])
      .optional(),
  })
  .strict();

const GmailSendAsResponseSchema = z
  .object({ sendAs: z.array(GmailSendAsSchema).min(1).max(1000) })
  .strict();

// sendAs is per account, not per access token, and changes rarely. The inbox
// hydration resolves identities before every thread read, so an uncached read
// here costs one provider call per hydrated thread (the root of the ~2 calls
// per row the OAuth log shows). Cache one read per account per TTL, plus
// in-flight coalescing so concurrent hydration shares a single request.
const SEND_AS_CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHED_SEND_AS_ACCOUNTS = 128;
const sendAsCache = new Map<
  string,
  { expiresAt: number; aliases: Promise<MailIdentityAlias[]> }
>();

// A rate-limited read (429 with Retry-After) must not be retried on the next
// hydration: that is what turned a single 429 into a burst the OAuth log shows
// as ListSendAs x129. Hold the provider's own Retry-After for the account, and
// re-throw the same typed error without a provider call until it elapses.
const DEFAULT_SEND_AS_COOLDOWN_MS = 30_000;
const sendAsCooldowns = new Map<
  string,
  { until: number; error: GmailReadError }
>();

/** Forget every cached sendAs result (tests, and a reconnect that needs a fresh read). */
export function resetGmailSendAsCache(): void {
  sendAsCache.clear();
  sendAsCooldowns.clear();
}

function rateLimitCooldownMs(error: unknown): number | null {
  if (
    !(error instanceof GmailReadError) ||
    error.errorCode !== "gmail_rate_limited"
  ) {
    return null;
  }
  return error.retryAfterMs && error.retryAfterMs > 0
    ? error.retryAfterMs
    : DEFAULT_SEND_AS_COOLDOWN_MS;
}

function cloneAliases(aliases: MailIdentityAlias[]): MailIdentityAlias[] {
  return aliases.map((alias) => ({ ...alias }));
}

async function fetchGmailSendAs(
  connection: GmailConnection,
): Promise<MailIdentityAlias[]> {
  const response = await requestGmailJson(
    connection,
    "/users/me/settings/sendAs",
    {
      fields:
        "sendAs(sendAsEmail,isPrimary,isDefault,treatAsAlias,signature,verificationStatus)",
    },
    512 * 1024,
  );
  const { sendAs } = invalidGmailPayload(GmailSendAsResponseSchema, response);
  if (
    sendAs.filter((alias) => alias.isPrimary).length !== 1 ||
    sendAs.filter((alias) => alias.isDefault).length !== 1 ||
    new Set(sendAs.map((alias) => alias.sendAsEmail.toLowerCase())).size !==
      sendAs.length
  ) {
    throw invalidGmailResponse();
  }
  return sendAs.map((alias) => ({
    email: alias.sendAsEmail,
    isPrimary: alias.isPrimary === true,
    isDefault: alias.isDefault === true,
    treatAsAlias: alias.treatAsAlias ?? alias.isPrimary === true,
    active:
      alias.isDefault === true ||
      alias.isPrimary === true ||
      alias.verificationStatus === "accepted",
    ...(alias.signature === undefined ? {} : { signature: alias.signature }),
    ...(alias.verificationStatus === undefined
      ? {}
      : { verificationStatus: alias.verificationStatus }),
  }));
}

const MailIdentityAliasesSchema = z
  .array(MailIdentityAliasSchema)
  .min(1)
  .max(1000);

async function fetchSendAsDurably(
  connection: GmailConnection,
  accountKey: string,
): Promise<MailIdentityAlias[]> {
  const scope = [connection.id, accountKey];
  const persisted = await readDurableGmailRead({
    kind: "send-as",
    scope,
    schema: MailIdentityAliasesSchema,
  });
  if (persisted) return persisted as MailIdentityAlias[];
  const readStartedAt = Date.now();
  const aliases = await fetchGmailSendAs(connection);
  await writeDurableGmailRead({
    kind: "send-as",
    scope,
    data: aliases,
    readStartedAt,
  });
  return aliases;
}

export async function listGmailSendAsForConnection(
  connection: GmailConnection,
): Promise<MailIdentityAlias[]> {
  const key = connection.accountId?.trim().toLowerCase() || null;
  if (!key) return cloneAliases(await fetchGmailSendAs(connection));
  const cooldown = sendAsCooldowns.get(key);
  if (cooldown) {
    if (cooldown.until > Date.now()) throw cooldown.error;
    sendAsCooldowns.delete(key);
  }
  const cached = sendAsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cloneAliases(await cached.aliases);
  }
  const aliases = fetchSendAsDurably(connection, key);
  if (sendAsCache.size >= MAX_CACHED_SEND_AS_ACCOUNTS) sendAsCache.clear();
  sendAsCache.set(key, {
    expiresAt: Date.now() + SEND_AS_CACHE_TTL_MS,
    aliases,
  });
  // A failed read must not be cached, or a transient provider error would keep
  // the mailbox unusable for the whole TTL. A rate-limited read additionally
  // holds the provider's Retry-After so the next hydration waits it out.
  aliases.catch((error) => {
    if (sendAsCache.get(key)?.aliases === aliases) sendAsCache.delete(key);
    const cooldownMs = rateLimitCooldownMs(error);
    if (cooldownMs !== null) {
      sendAsCooldowns.set(key, {
        until: Date.now() + cooldownMs,
        error,
      });
    }
  });
  return cloneAliases(await aliases);
}
