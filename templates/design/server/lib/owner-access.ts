import { fail } from "@agent-native/core/action";
import {
  getBuilderCreditUsage,
  runAsAnStudioServiceAccount,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";

import {
  recordAnStudioAccount,
  serviceAccountUserId,
} from "./an-studio-account.js";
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
  if (caller.toLowerCase() === ownerEmail.toLowerCase()) {
    await recordAnStudioAccount();
  }
  const anUserId = await serviceAccountUserId(ownerEmail);
  if (!anUserId) return fn(caller);
  return runAsAnStudioServiceAccount(anUserId, () => fn(caller));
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
