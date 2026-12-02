import { fail } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { getBuilderCreditUsage } from "@agent-native/core/server";
import {
  getRequestUserEmail,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";

import { isAnStudioEnabled } from "./an-studio.js";

export const CREDITS_EXHAUSTED_CODE = "credits_exhausted";

export function creditsExhaustedMessage(period: "daily" | "monthly"): string {
  return `Credits exhausted. This app's credits reset ${period === "daily" ? "every day" : "every month"}.`;
}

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
  if (caller.toLowerCase() === ownerEmail.toLowerCase()) return fn(caller);
  const orgId = await resolveOrgIdForEmail(ownerEmail);
  return runWithRequestContext(
    { userEmail: ownerEmail, ...(orgId ? { orgId } : {}) },
    () => fn(caller),
  );
}

export async function assertOwnerCredits(): Promise<void> {
  const usage = await getBuilderCreditUsage();
  if (!usage) {
    fail("Builder isn't connected for this app's owner.", {
      errorCode: "builder_owner_not_connected",
      statusCode: 409,
    });
  }
  if (usage.quota.remaining <= 0) {
    fail(creditsExhaustedMessage(usage.quota.period), {
      errorCode: CREDITS_EXHAUSTED_CODE,
      statusCode: 402,
      details: { period: usage.quota.period },
    });
  }
}
