import { isGoogleProfileImageUrl } from "@agent-native/core/shared";
import { z } from "zod";

export const MAIL_CONNECTION_CHECK_INTERVAL_MS = 60_000;

export const MailConnectionAccountSchema = z.object({
  accountEmail: z.string().email(),
  connectionId: z.string().min(1).optional(),
  updatedAt: z.string().datetime().optional(),
  avatarUrl: z.string().url().optional(),
  status: z.enum([
    "connected",
    "checking",
    "needs_reauth",
    "error",
    "disabled",
  ]),
  canWrite: z.boolean(),
});

export const MailConnectionStateSchema = z
  .object({ accounts: z.array(MailConnectionAccountSchema) })
  .strict();

export type MailConnectionState = z.infer<typeof MailConnectionStateSchema>;

export function normalizeMailConnectionAccountEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function accountsToClearForConnectionState(
  previouslyConnected: readonly string[],
  current: MailConnectionState,
): string[] {
  const currentStatuses = new Map(
    current.accounts.map((account) => [
      normalizeMailConnectionAccountEmail(account.accountEmail),
      account.status,
    ]),
  );
  const accountEmails = new Set(
    current.accounts
      .filter(
        (account) =>
          account.status === "needs_reauth" || account.status === "disabled",
      )
      .map((account) =>
        normalizeMailConnectionAccountEmail(account.accountEmail),
      ),
  );

  for (const accountEmail of previouslyConnected) {
    const normalized = normalizeMailConnectionAccountEmail(accountEmail);
    const status = currentStatuses.get(normalized);
    if (!status || status === "needs_reauth" || status === "disabled") {
      accountEmails.add(normalized);
    }
  }

  return [...accountEmails].sort();
}

export function rememberConnectedMailAccounts(
  previouslyConnected: readonly string[],
  current: MailConnectionState,
): string[] {
  const currentStatuses = new Map(
    current.accounts.map((account) => [
      normalizeMailConnectionAccountEmail(account.accountEmail),
      account.status,
    ]),
  );
  const connected = new Set(
    current.accounts
      .filter((account) => account.status === "connected")
      .map((account) =>
        normalizeMailConnectionAccountEmail(account.accountEmail),
      ),
  );

  for (const accountEmail of previouslyConnected) {
    const normalized = normalizeMailConnectionAccountEmail(accountEmail);
    const status = currentStatuses.get(normalized);
    if (status && status !== "needs_reauth" && status !== "disabled") {
      connected.add(normalized);
    }
  }

  return [...connected].sort();
}

/** Provider profile images are optional and never justify a new OAuth scope. */
export function mailAccountAvatarUrl(value: unknown): string | undefined {
  if (!isGoogleProfileImageUrl(value)) return undefined;
  const trimmed = value.trim();
  return trimmed.length <= 2048 ? trimmed : undefined;
}
