import {
  compareAndSetAppState,
  getCurrentRequestBrowserTabId,
  readAppState,
} from "@agent-native/core/application-state";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  mailSummaryPreferencesSchema,
  type MailSummaryPreferences,
} from "../../shared/mail-summary-preferences.js";
export {
  mailSummaryPreferencesInputSchema,
  mailSummaryPreferencesSchema,
} from "../../shared/mail-summary-preferences.js";
export type { MailSummaryPreferences } from "../../shared/mail-summary-preferences.js";

import { requireMail2GmailReadAccess } from "./gmail-connection.js";
import { MailSummaryScopeError } from "./mail-summary-scope.js";

/**
 * Account-owned summary preferences. Exactly two booleans are stored; no
 * conversation content, summary text, or provider payload is ever written.
 * Absent stored state reads as both `false`, matching the client's `Boolean`
 * of a missing settings path, and stays distinguishable from a read failure.
 */
const DEFAULT_MAIL_SUMMARY_PREFERENCES: MailSummaryPreferences = {
  enabled: false,
  educationDismissed: false,
};

const PREFERENCES_KEY_PREFIX = "mail-summary-preferences.v1";
const MAX_WRITE_ATTEMPTS = 2;

const nonEmptyIdSchema = z.string().trim().min(1).max(320);

const identitySchema = z
  .object({
    ownerEmail: nonEmptyIdSchema,
    orgId: nonEmptyIdSchema,
    browserTabId: z.string().trim().min(1).max(96),
  })
  .strict();

const accountEmailSchema = z
  .string()
  .trim()
  .max(320)
  .email()
  .transform((email) => email.toLowerCase());

type PreferenceScope = {
  ownerEmail: string;
  orgId: string;
  browserTabId: string;
  accountEmail: string;
  connectionId: string;
  grantId: string;
};

/**
 * Neutral, global, owner-scoped application-state key. The core store scopes a
 * value to the authenticated session, so the key carries only the org and the
 * normalized account — never a browser tab, cookie, or product identifier.
 */
export function mailSummaryPreferencesKey(
  orgId: string,
  accountEmail: string,
): string {
  return [
    PREFERENCES_KEY_PREFIX,
    encodeURIComponent(nonEmptyIdSchema.parse(orgId)),
    encodeURIComponent(accountEmailSchema.parse(accountEmail)),
  ].join(":");
}

function captureIdentity() {
  // The tab is required before any app-state helper that would otherwise accept
  // unscoped state, so preferences cannot be read or written outside a session.
  const parsed = identitySchema.safeParse({
    ownerEmail: getRequestUserEmail()?.trim().toLowerCase(),
    orgId: getRequestOrgId()?.trim(),
    browserTabId: getCurrentRequestBrowserTabId(),
  });
  if (!parsed.success) throw new MailSummaryScopeError();
  return parsed.data;
}

function assertIdentityCurrent(
  expected: Pick<PreferenceScope, "ownerEmail" | "orgId" | "browserTabId">,
): void {
  const actual = captureIdentity();
  if (
    actual.ownerEmail !== expected.ownerEmail ||
    actual.orgId !== expected.orgId ||
    actual.browserTabId !== expected.browserTabId
  )
    throw new MailSummaryScopeError();
}

function parseStoredPreferences(
  stored: Record<string, unknown> | null,
): MailSummaryPreferences {
  if (stored === null) return { ...DEFAULT_MAIL_SUMMARY_PREFERENCES };
  const parsed = mailSummaryPreferencesSchema.safeParse(stored);
  if (!parsed.success) throw new MailSummaryScopeError();
  return {
    enabled: parsed.data.enabled,
    educationDismissed: parsed.data.educationDismissed,
  };
}

async function resolvePreferenceScope(
  accountEmail: string,
): Promise<PreferenceScope> {
  const identity = captureIdentity();
  const account = accountEmailSchema.parse(accountEmail);
  const access = await requireMail2GmailReadAccess(
    identity.ownerEmail,
    account,
  );
  // The access lookup yields, so re-check the caller's identity and the grant it
  // resolved before anything is read or written under this scope.
  assertIdentityCurrent(identity);
  if (
    typeof access?.connection?.id !== "string" ||
    !access.connection.id ||
    typeof access.grantId !== "string" ||
    !access.grantId
  )
    throw new MailSummaryScopeError();
  return {
    ...identity,
    accountEmail: account,
    connectionId: access.connection.id,
    grantId: access.grantId,
  };
}

async function assertScopeCurrent(scope: PreferenceScope): Promise<void> {
  assertIdentityCurrent(scope);
  const access = await requireMail2GmailReadAccess(
    scope.ownerEmail,
    scope.accountEmail,
  );
  if (
    access?.connection?.id !== scope.connectionId ||
    access.grantId !== scope.grantId
  )
    throw new MailSummaryScopeError();
  assertIdentityCurrent(scope);
}

async function saveMailSummaryPreference(
  accountEmail: string,
  patch: Partial<MailSummaryPreferences>,
): Promise<MailSummaryPreferences> {
  try {
    const scope = await resolvePreferenceScope(accountEmail);
    const key = mailSummaryPreferencesKey(scope.orgId, scope.accountEmail);

    for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
      const stored = await readAppState(key);
      const current = parseStoredPreferences(stored);
      const next = mailSummaryPreferencesSchema.parse({ ...current, ...patch });
      assertIdentityCurrent(scope);

      if (
        next.enabled === current.enabled &&
        next.educationDismissed === current.educationDismissed
      )
        return current;

      // The expected value is the raw stored object: CAS compares serialized
      // text, so a concurrent write to the sibling field loses the compare
      // instead of being silently overwritten by this one.
      if (!(await compareAndSetAppState(key, stored, next))) continue;

      await assertScopeCurrent(scope);
      const persisted = parseStoredPreferences(await readAppState(key));
      if (
        persisted.enabled !== next.enabled ||
        persisted.educationDismissed !== next.educationDismissed
      )
        throw new MailSummaryScopeError();
      return persisted;
    }

    // One bounded retry, then fail loudly: a lost CAS is not a saved value.
    throw new MailSummaryScopeError();
  } catch (error) {
    throw asMailSummaryScopeError(error);
  }
}

/** Sets `enabled` only; the sibling education field is preserved. */
export async function activateMailSummary(
  accountEmail: string,
): Promise<MailSummaryPreferences> {
  return saveMailSummaryPreference(accountEmail, { enabled: true });
}

/** Sets `educationDismissed` only; the sibling enabled field is preserved. */
export async function dismissMailSummaryEducation(
  accountEmail: string,
): Promise<MailSummaryPreferences> {
  return saveMailSummaryPreference(accountEmail, {
    educationDismissed: true,
  });
}

export async function readMailSummaryPreferences(
  accountEmail: string,
): Promise<MailSummaryPreferences> {
  try {
    const scope = await resolvePreferenceScope(accountEmail);
    const stored = await readAppState(
      mailSummaryPreferencesKey(scope.orgId, scope.accountEmail),
    );
    assertIdentityCurrent(scope);
    return parseStoredPreferences(stored);
  } catch (error) {
    throw asMailSummaryScopeError(error);
  }
}

/** Never echo a provider, database, or validation message out of this scope. */
function asMailSummaryScopeError(error: unknown): MailSummaryScopeError {
  return error instanceof MailSummaryScopeError
    ? error
    : new MailSummaryScopeError();
}
