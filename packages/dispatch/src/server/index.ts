import { defineAppRoles } from "@agent-native/core/org";
import {
  registerPackageActions,
  type NitroPluginDef,
} from "@agent-native/core/server";

import { dispatchActions } from "../actions/index.js";
import type { DispatchConfig } from "../config.js";
import { dispatchAccessDescriptor } from "../shared/app-roles.js";
import { getDispatchConfig, setDispatchConfig } from "./lib/dispatch-config.js";
export {
  listOrganizationVisibleWorkspaceApps,
  listWorkspaceApps,
} from "./lib/app-creation-store.js";
export {
  setDispatchAppActionHeaderProvider,
  type DispatchAppActionHeaderProvider,
  type DispatchAppActionRequest,
} from "./lib/mcp-gateway.js";
export {
  invalidateOrgAppsDirectoryCache,
  orgAppsDirectoryAccessCache,
  orgAppsDirectoryCache,
} from "./lib/org-apps-directory-cache.js";

defineAppRoles(dispatchAccessDescriptor, {
  allowOrgAdmins: dispatchAccessDescriptor.orgAdminsHaveAccess,
});

registerPackageActions(dispatchActions);

export { getDispatchConfig };

export function setupDispatch(config: DispatchConfig = {}): NitroPluginDef {
  setDispatchConfig(config);
  return (nitroApp) => {
    void nitroApp;
  };
}

export { default as dispatchAuthPlugin } from "./plugins/auth.js";
export { default as dispatchIntegrationsPlugin } from "./plugins/integrations.js";
export {
  createDispatchAgentChatPlugin,
  default as dispatchAgentChatPlugin,
  type DispatchAgentChatPluginOptions,
  type DispatchPluginActions,
} from "./plugins/agent-chat.js";
export {
  default as dispatchDbPlugin,
  runDispatchMigrations,
} from "./plugins/db.js";
export { default as dispatchCoreRoutesPlugin } from "./plugins/core-routes.js";

export type { DispatchConfig } from "../config.js";

export { createGoogleBrokerAdmission } from "../db/google-broker-admission.js";
export { handleGoogleBrokerRpc } from "./lib/google-broker-rpc.js";
