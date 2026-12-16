import {
  deleteSetting,
  getSetting,
  listSettingsByPrefix,
  mutateSetting,
} from "@agent-native/core/settings";

import { GmailReadError } from "./gmail-connection.js";

/**
 * How long background inbox reads stay off Gmail for an account after the
 * provider refused or failed one (429, 5xx, network, pause). Reads inside the
 * window serve the local mirror and make zero provider calls. A provider
 * Retry-After longer than this extends it, up to the cap.
 *
 * The window is stored per account in settings, not in instance memory, so a
 * fresh serverless instance honors a refusal another instance already took.
 *
 * User-initiated work (archive, send, reply, opening a thread) does not consult
 * this: it goes through its own Gmail path and is never blocked by it.
 */
export const MAIL_READ_BACKOFF_MS = 60_000;
export const MAIL_READ_BACKOFF_MAX_MS = 15 * 60_000;

const BACKOFF_KEY_PREFIX = "mail-read-backoff:";

function accountKey(accountEmail: string): string {
  return `${BACKOFF_KEY_PREFIX}${accountEmail.trim().toLowerCase()}`;
}

function readEntry(
  value: Record<string, unknown> | null,
): { until: number; code: string } | null {
  if (!value) return null;
  const { until, code } = value;
  if (typeof until !== "number" || !Number.isFinite(until)) return null;
  return { until, code: typeof code === "string" ? code : "gmail_paused" };
}

const PROVIDER_FAILURE_CODES = new Set<string>([
  "gmail_rate_limited",
  "gmail_background_deferred",
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_paused",
]);

/** A provider-side refusal or outage, as opposed to a request or auth problem. */
export function isProviderUnavailableError(
  error: unknown,
): error is GmailReadError {
  return (
    error instanceof GmailReadError &&
    (PROVIDER_FAILURE_CODES.has(error.errorCode) || error.statusCode === 429)
  );
}

/** Why Mail is serving the mirror instead of Gmail: Gmail itself refused. */
export type MailPauseCause = "provider";

export function mailPauseCause(_error: {
  refusalSource?: string | undefined;
}): MailPauseCause {
  return "provider";
}

/** Fallback wording; the client words the banner from the same cause. */
export function mailPauseMessage(_cause: MailPauseCause): string {
  return "Gmail asked Mail to slow down. Showing saved mail while it retries.";
}

export async function noteMailReadFailure(
  accountEmail: string,
  error: GmailReadError,
  now: number = Date.now(),
): Promise<void> {
  const skipped = error.errorCode === "gmail_background_deferred";
  console.warn("[mail-read-backoff] provider read failure", {
    account: accountEmail.trim().toLowerCase(),
    errorCode: error.errorCode,
    statusCode: error.statusCode,
    refusalSource: error.refusalSource ?? null,
    retryAfterMs: error.retryAfterMs ?? null,
    recorded: !skipped,
  });
  if (skipped) return;
  const hinted = Number.isFinite(error.retryAfterMs ?? 0)
    ? (error.retryAfterMs ?? 0)
    : error.retryAfterMs === Infinity
      ? MAIL_READ_BACKOFF_MAX_MS
      : 0;
  const wait = Math.min(
    Math.max(hinted, MAIL_READ_BACKOFF_MS),
    MAIL_READ_BACKOFF_MAX_MS,
  );
  await mutateSetting(accountKey(accountEmail), (current) => {
    const existing = readEntry(current);
    return {
      until: Math.max(existing?.until ?? 0, now + wait),
      code: error.errorCode,
    };
  });
}

/** The active backoff for this account, or null when reads may call Gmail. */
export async function mailReadBackoff(
  accountEmail: string,
  now: number = Date.now(),
): Promise<{ remainingMs: number; code: string } | null> {
  const key = accountKey(accountEmail);
  const entry = readEntry(await getSetting(key));
  if (!entry) return null;
  const remainingMs = entry.until - now;
  // Deleting an expired snapshot could erase a concurrent provider refusal.
  if (remainingMs <= 0) return null;
  return { remainingMs, code: entry.code };
}

export async function resetMailReadBackoffForTests(): Promise<void> {
  const rows = await listSettingsByPrefix(BACKOFF_KEY_PREFIX);
  await Promise.all(rows.map(({ key }) => deleteSetting(key)));
}
