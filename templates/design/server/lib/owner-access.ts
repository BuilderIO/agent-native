import { fail } from "@agent-native/core/action";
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
  fn: (caller: string) => Promise<T>,
  options: { minRole?: "editor" | "commenter" } = {},
): Promise<T> {
  const access = await assertAccess(
    "design",
    designId,
    options.minRole ?? "editor",
    undefined,
    { skipResourceBody: true },
  );
  const caller = getRequestUserEmail();
  if (!caller) fail("Not signed in", { statusCode: 401 });
  if (!(await isAnStudioEnabled())) return fn(caller);
  const { ownerEmail, orgId } = access.resource;
  if (caller.toLowerCase() === ownerEmail.toLowerCase()) return fn(caller);
  return runWithRequestContext(
    { userEmail: ownerEmail, ...(orgId ? { orgId } : {}) },
    () => fn(caller),
  );
}

export async function assertOwnerCredits(): Promise<void> {
  const usage = await getBuilderCreditUsage();
  if (usage && usage.quota.remaining <= 0) {
    fail(creditsExhaustedMessage(usage.quota.period), {
      errorCode: CREDITS_EXHAUSTED_CODE,
      statusCode: 402,
      details: { period: usage.quota.period },
    });
  }
}
