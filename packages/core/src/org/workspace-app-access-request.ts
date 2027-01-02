import { getAppConfig } from "../app-config/index.js";
import {
  checkWorkspaceAppAccess,
  type WorkspaceAppAccessCheck,
} from "./workspace-app-access.js";
import { resolveWorkspaceAccessAppId } from "./workspace-app-identity.js";

export type WorkspaceAppAccessRequest = {
  path: string;
  method: string;
  email: string;
  orgId?: string | null;
};

function isWorkspaceAccessRecoveryPath(path: string, method: string): boolean {
  return (
    path === "/_agent-native/org/me" ||
    path === "/_agent-native/actions/list-workspace-apps" ||
    (method === "GET" &&
      path === "/_agent-native/actions/list-workspace-app-access") ||
    (method === "POST" &&
      path === "/_agent-native/actions/set-workspace-app-access") ||
    // Restricted accounts create their first organization here, before any
    // organization can grant them the app. The route decides who may create.
    (method === "POST" &&
      path === "/_agent-native/org" &&
      getAppConfig().access.orgCreation === "restricted")
  );
}

export async function checkWorkspaceAppAccessForRequest(
  request: WorkspaceAppAccessRequest,
): Promise<WorkspaceAppAccessCheck | null> {
  const appId = resolveWorkspaceAccessAppId();
  if (!appId || isWorkspaceAccessRecoveryPath(request.path, request.method)) {
    return null;
  }

  return checkWorkspaceAppAccess(appId, {
    email: request.email,
    orgId: request.orgId,
  });
}
