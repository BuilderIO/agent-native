import { fail } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { runAsAnStudioServiceAccount } from "@agent-native/core/server";
import {
  getRequestUserEmail,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";

import {
  recordAnStudioAccount,
  serviceAccountUserId,
} from "./an-studio-account.js";
import { isAnStudioEnabled } from "./an-studio.js";

export async function withOwnerBuilderAccess<T>(
  designId: string,
  fn: (caller: string | undefined) => Promise<T>,
  options: { minRole?: "editor" | "commenter" } = {},
): Promise<T> {
  if (!(await isAnStudioEnabled())) return fn(getRequestUserEmail());
  const access = await assertAccess(
    "design",
    designId,
    options.minRole ?? "editor",
    undefined,
    { skipResourceBody: true },
  );
  const caller = getRequestUserEmail();
  if (!caller) fail("Not signed in", { statusCode: 401 });
  const { ownerEmail } = access.resource;
  if (caller.toLowerCase() === ownerEmail.toLowerCase()) {
    await recordAnStudioAccount();
  }
  const anUserId = await serviceAccountUserId(ownerEmail);
  if (anUserId) return runAsAnStudioServiceAccount(anUserId, () => fn(caller));
  if (caller.toLowerCase() === ownerEmail.toLowerCase()) return fn(caller);
  const orgId = await resolveOrgIdForEmail(ownerEmail);
  return runWithRequestContext(
    { userEmail: ownerEmail, ...(orgId ? { orgId } : {}) },
    () => fn(caller),
  );
}
