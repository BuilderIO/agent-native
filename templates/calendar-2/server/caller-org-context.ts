import { resolveOrgIdForEmail } from "@agent-native/core/org";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";

// Workspace connections are org-bound, but an A2A user token carries a verified
// email and no org claim. The A2A handler marks such a request `orgScope:
// "personal"`, and resolveOrgIdForEmail answers null for that marker without
// reading membership, so the lookup must run with the marker cleared. The email
// is the session's, never action input, and nothing is created or stored: the
// org is read from the caller's own membership, and the connection store still
// limits rows to those that caller owns or is allowed.
export async function withCallerOrgContext<T>(
  ownerEmail: string,
  fn: (scope: { orgResolved: boolean }) => Promise<T>,
  options?: { preservePersonalScope?: boolean },
): Promise<T> {
  if (getRequestOrgId()) return fn({ orgResolved: true });
  const requestEmail = getRequestUserEmail();
  if (requestEmail && requestEmail.toLowerCase() !== ownerEmail.toLowerCase()) {
    throw new Error("Calendar request user does not match the caller.");
  }
  if (
    options?.preservePersonalScope &&
    getRequestContext()?.orgScope === "personal"
  ) {
    return fn({ orgResolved: false });
  }
  const context = {
    ...getRequestContext(),
    userEmail: ownerEmail,
  };
  delete context.orgScope;
  const orgId = await (runWithRequestContext(context, () =>
    resolveOrgIdForEmail(ownerEmail),
  ) as Promise<string | null>);
  if (!orgId) return fn({ orgResolved: false });
  return runWithRequestContext({ ...context, orgId }, () =>
    fn({ orgResolved: true }),
  ) as Promise<T>;
}
