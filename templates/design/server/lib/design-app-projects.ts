import { fail } from "@agent-native/core/action";
import { evaluateFeatureFlag } from "@agent-native/core/feature-flags";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";

import { DESIGN_APP_PROJECTS } from "../../shared/full-app.js";

export function isDesignAppProjectsEnabled(): Promise<boolean> {
  const userEmail = getRequestUserEmail();
  return evaluateFeatureFlag(DESIGN_APP_PROJECTS.key, {
    ...(userEmail ? { userEmail } : {}),
    orgId: getRequestOrgId() ?? null,
  });
}

export async function requireDesignAppProjects(): Promise<void> {
  if (await isDesignAppProjectsEnabled()) return;
  fail("Design app projects are not enabled", {
    errorCode: "design_app_projects_disabled",
    statusCode: 412,
  });
}
