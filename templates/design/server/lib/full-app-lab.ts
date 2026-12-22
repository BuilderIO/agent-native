import { fail } from "@agent-native/core/action";
import { getUserLabState } from "@agent-native/core/labs/server";
import { isAnStudioFlagEnabled } from "@agent-native/core/server";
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
  if (
    await isAnStudioFlagEnabled({
      userEmail,
      orgId: ctx?.orgId ?? getRequestOrgId(),
    })
  )
    return true;
  const state = await getUserLabState(userEmail, FULL_APP_BUILDING_LAB, {
    userEmail,
    orgId: ctx?.orgId,
  });
  return state.enabled;
}
