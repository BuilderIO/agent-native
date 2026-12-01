import { fail } from "@agent-native/core/action";
import { evaluateFeatureFlag } from "@agent-native/core/feature-flags";
import { AN_STUDIO_FLAG } from "@agent-native/core/feature-flags/registry";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";

export function isAnStudioEnabled(): Promise<boolean> {
  const userEmail = getRequestUserEmail();
  return evaluateFeatureFlag(AN_STUDIO_FLAG.key, {
    ...(userEmail ? { userEmail } : {}),
    orgId: getRequestOrgId() ?? null,
  });
}

export async function requireAnStudio(): Promise<void> {
  if (await isAnStudioEnabled()) return;
  fail("Design app projects are not enabled", {
    errorCode: "an_studio_disabled",
    statusCode: 412,
  });
}
