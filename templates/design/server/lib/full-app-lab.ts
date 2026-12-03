import { fail } from "@agent-native/core/action";
import { evaluateFeatureFlag } from "@agent-native/core/feature-flags";
import { AN_STUDIO_FLAG } from "@agent-native/core/feature-flags/registry";
import { getUserLabState } from "@agent-native/core/labs/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";

import { FULL_APP_BUILDING_LAB } from "../../shared/labs.js";

export async function isFullAppBuildingEnabled(ctx?: {
  userEmail?: string;
  orgId?: string | null;
}): Promise<boolean> {
  const userEmail = ctx?.userEmail ?? getRequestUserEmail();
  if (!userEmail) {
    fail("Full app building requires an authenticated user", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  // AN Studio is built on Fusion apps, so its flag turns full app building on.
  if (
    await evaluateFeatureFlag(AN_STUDIO_FLAG.key, {
      userEmail,
      orgId: ctx?.orgId ?? getRequestOrgId() ?? null,
    })
  )
    return true;
  const state = await getUserLabState(userEmail, FULL_APP_BUILDING_LAB, {
    userEmail,
    orgId: ctx?.orgId,
  });
  return state.enabled;
}
