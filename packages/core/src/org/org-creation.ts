import { getAppConfig } from "../app-config/index.js";
import { getDbExec } from "../db/client.js";
import { ForbiddenError } from "../sharing/errors.js";
import { askOrgCreationPolicies } from "./org-creation-policies.js";
import { isBootstrapAdmin } from "./signup-admission.js";

export const ORG_CREATION_REFUSED_MESSAGE =
  "Organization creation is disabled. Ask an administrator for access.";

/**
 * Whether an account may create an organization under the deployment's
 * `ORG_CREATION` mode. `closed` refuses here: its one organization comes from
 * the bootstrap-admin path.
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
  if (isBootstrapAdmin(email)) return true;
  return (await askOrgCreationPolicies({ email })) === "allowed";
}

/**
 * Refuse a restricted-mode creation for an account that may not create one,
 * whoever calls `createOrganization`: actions call it without the session, so
 * the confirmed email comes from the account row.
 */
export async function assertRestrictedOrgCreationAllowed(
  rawEmail: string,
): Promise<void> {
  if (getAppConfig().access.orgCreation !== "restricted") return;
  const email = rawEmail.trim().toLowerCase();
  const { rows } = await getDbExec().execute({
    sql: `SELECT 1 FROM "user" WHERE LOWER(email) = ? AND email_verified = TRUE LIMIT 1`,
    args: [email],
  });
  if (await canCreateOrganization({ email, emailVerified: rows.length > 0 })) {
    return;
  }
  throw new ForbiddenError(ORG_CREATION_REFUSED_MESSAGE);
}
