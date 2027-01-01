import { APIError } from "better-auth/api";
import { isDisposableEmail } from "disposable-email-domains-js";

import { getAppConfig } from "../app-config/index.js";
import { getDbExec } from "../db/client.js";
import { readEmailRetiredAt } from "../identity/retired-emails.js";
import {
  AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
  AUTH_SIGNUP_UNAVAILABLE_CODE,
  AUTH_SIGNUP_INVITE_ONLY_CODE,
  AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE,
} from "../shared/auth-copy.js";
import { hasAutoJoinDomainMatch } from "./auto-join-domain.js";
import { askSignupPolicies, hasSignupPolicies } from "./signup-policies.js";

export const INVITE_ONLY_SIGNUP_CODE = AUTH_SIGNUP_INVITE_ONLY_CODE;

function isMissingInvitationsTable(error: unknown): boolean {
  const candidate = error as { code?: unknown; message?: unknown };
  return (
    candidate.code === "42P01" ||
    /no such table: ["'`]?org_invitations|relation ["'`]?org_invitations["'`]? does not exist/i.test(
      String(candidate.message ?? error),
    )
  );
}

export function isBootstrapAdmin(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return getAppConfig().access.bootstrapAdmins.some(
    (admin) => admin.trim().toLowerCase() === normalized,
  );
}

export function isDeploymentEmailDomainAllowed(
  email: string | null | undefined,
): boolean {
  const domains = getAppConfig().access.allowedEmailDomains;
  if (domains.length === 0) return true;
  const normalized = email?.trim().toLowerCase() ?? "";
  const at = normalized.indexOf("@");
  const domain = normalized.slice(at + 1);
  return at > 0 && !domain.includes("@") && domains.includes(domain);
}

export function isDeploymentEmailAllowed(user: {
  email?: string | null;
  emailVerified?: boolean | null;
}): boolean {
  return (
    isDeploymentEmailDomainAllowed(user.email) &&
    (getAppConfig().access.allowedEmailDomains.length === 0 ||
      user.emailVerified === true)
  );
}

/**
 * The email's domain is not on the deployment's allow-list. Callers use this to
 * refuse with a message that names the admitted domains rather than the generic
 * invite-only or "couldn't create your account" copy.
 */
export function isDeploymentEmailDomainRefused(
  email: string | null | undefined,
): boolean {
  return !isDeploymentEmailDomainAllowed(email);
}

async function hasPendingInvitation(email: string): Promise<boolean> {
  try {
    const { rows } = await getDbExec().execute({
      sql: `SELECT 1 FROM org_invitations
            WHERE LOWER(email) = ? AND status = 'pending'
            LIMIT 1`,
      args: [email],
    });
    return rows.length > 0;
  } catch (error) {
    if (!isMissingInvitationsTable(error)) throw error;
    return false;
  }
}

export async function isSignupAdmitted(user: {
  email?: string | null;
  emailVerified?: boolean | null;
}): Promise<boolean> {
  const { signup } = getAppConfig().access;
  if (!isDeploymentEmailAllowed(user)) return false;
  const appDecides = signup === "app";
  if (signup === "open" && !hasSignupPolicies()) return true;

  const email = user.email?.trim().toLowerCase();
  if (!email) return false;
  if (isBootstrapAdmin(email)) return true;

  const emailVerified = user.emailVerified === true;
  let invited: boolean | undefined;
  if (signup === "invited") {
    invited = await hasPendingInvitation(email);
    if (!invited && !(emailVerified && (await hasAutoJoinDomainMatch(email)))) {
      return false;
    }
  }
  if (!hasSignupPolicies()) return !appDecides;

  const answer = await askSignupPolicies({
    email,
    emailVerified,
    hasPendingInvitation: invited ?? (await hasPendingInvitation(email)),
  });
  return answer === "admitted" || (answer === undefined && !appDecides);
}

export async function enforceSignupAdmission(
  user: {
    email?: string | null;
    emailVerified?: boolean | null;
  },
  context?: { path?: string | null } | null,
): Promise<void> {
  if (isDeploymentEmailDomainRefused(user.email))
    throw new APIError("FORBIDDEN", {
      message: AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
    });
  if (!isDeploymentEmailAllowed(user))
    throw new APIError("FORBIDDEN", {
      message: AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE,
    });
  // Throwaway inboxes mint unlimited accounts, and every one of them gets a
  // verification email. The generic refusal doesn't name the rule to a prober.
  if (user.email && isDisposableEmail(user.email))
    throw new APIError("FORBIDDEN", { message: AUTH_SIGNUP_UNAVAILABLE_CODE });
  if (
    user.email &&
    (await readEmailRetiredAt(getDbExec(), user.email)) !== null
  )
    throw new APIError("FORBIDDEN", { message: AUTH_SIGNUP_UNAVAILABLE_CODE });
  if (
    getAppConfig().access.scim.enabled &&
    typeof context?.path === "string" &&
    /\/scim\/v2\/users(?:\/|$)/i.test(context.path)
  ) {
    return;
  }
  if (await isSignupAdmitted(user)) return;
  throw new APIError("FORBIDDEN", {
    message: INVITE_ONLY_SIGNUP_CODE,
  });
}
