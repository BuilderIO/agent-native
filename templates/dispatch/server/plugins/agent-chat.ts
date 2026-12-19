import { loadActionsFromStaticRegistry } from "@agent-native/core/server";
import { createDispatchAgentChatPlugin } from "@agent-native/dispatch/server";

import actionsRegistry from "../../.generated/actions-registry.js";

export default createDispatchAgentChatPlugin({
  actions: loadActionsFromStaticRegistry(actionsRegistry),
});
