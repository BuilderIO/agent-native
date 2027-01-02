import type { H3Event } from "h3";

import { getAppConfig } from "../app-config/index.js";
import { getDbExec } from "../db/client.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  askOrgCreationPolicies,
  hasOrgCreationPolicies,
} from "./org-creation-policies.js";
import { isBootstrapAdmin } from "./signup-admission.js";

export const ORG_CREATION_REFUSED_MESSAGE =
  "Organization creation is disabled. Ask an administrator for access.";

/**
 * Whether an account may create an organization under the deployment's
 * `ORG_CREATION` mode. `closed` refuses here: its one organization comes from
 * the bootstrap-admin path. Under `restricted`, a registered policy decides for
 * everyone, bootstrap admins included; they are the rule only without one.
 */
export async function canCreateOrganization(account: {
  email?: string | null;
  emailVerified?: boolean | null;
}): Promise<boolean> {
  const { orgCreation } = getAppConfig().access;
  if (orgCreation === "open") return true;
  if (orgCreation === "closed") return false;
  const email = account.email?.trim().toLowerCase();
  if (!email || account.emailVerified !== true) return false;
  if (!hasOrgCreationPolicies()) return isBootstrapAdmin(email);
  return (await askOrgCreationPolicies({ email })) === "allowed";
}

/**
 * Refuse a restricted-mode creation for an account that may not create one,
 * whoever calls `createOrganization`. Apps with their own sign-in have no
 * account row, so the request's session decides when there is one; actions
 * call without it, and then the confirmed email comes from the account row.
 */
export async function assertRestrictedOrgCreationAllowed(
  rawEmail: string,
  event?: H3Event,
): Promise<void> {
  if (getAppConfig().access.orgCreation !== "restricted") return;
  const email = rawEmail.trim().toLowerCase();
  const emailVerified = await isEmailConfirmed(email, event);
  if (await canCreateOrganization({ email, emailVerified })) return;
  throw new ForbiddenError(ORG_CREATION_REFUSED_MESSAGE);
}

async function isEmailConfirmed(
  email: string,
  event: H3Event | undefined,
): Promise<boolean> {
  if (event) {
    const { getSession } = await import("../server/auth.js");
    const session = await getSession(event);
    if (session?.email.trim().toLowerCase() === email) {
      return session.emailVerified === true;
    }
  }
  const { rows } = await getDbExec().execute({
    sql: `SELECT 1 FROM "user" WHERE LOWER(email) = ? AND email_verified = TRUE LIMIT 1`,
    args: [email],
  });
  return rows.length > 0;
}
