import { fail } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import { isFeatureFlagEnabled } from "@agent-native/core/feature-flags";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";

import {
  MAIL_LOCAL_FIRST,
  MAIL_LOCAL_FIRST_PROBE_HEADER,
} from "../../shared/mail-feature-flags.js";

export async function assertMailLocalFirstEnabled(
  context?: ActionRunContext,
): Promise<void> {
  const userEmail = getRequestUserEmail();
  const orgId = getRequestOrgId();
  const enabled = await isFeatureFlagEnabled(MAIL_LOCAL_FIRST, {
    ...(userEmail !== undefined ? { userEmail } : {}),
    ...(orgId !== undefined ? { orgId } : {}),
  });
  const probeRequest =
    context?.caller === "frontend" &&
    Boolean(context.userEmail?.trim()) &&
    context.requestHeaders?.get(MAIL_LOCAL_FIRST_PROBE_HEADER) === "1";
  if (!enabled && !probeRequest) {
    fail("This account doesn’t have local Mail storage enabled.", {
      errorCode: "mail_local_first_disabled",
      statusCode: 403,
    });
  }
}
