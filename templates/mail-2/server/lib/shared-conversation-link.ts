import { getAppBasePath, getAppProductionUrl } from "@agent-native/core/server";

import { sharedConversationPath } from "../../shared/shared-conversation.js";

export function sharedConversationLink(token: string): {
  token: string;
  path: string;
  url: string;
} {
  const path = sharedConversationPath(token);
  // The configured URL is the workspace origin; a mounted app serves the
  // public page under its own base path, so a bare origin link is a 404.
  const origin = new URL(getAppProductionUrl()).origin;
  return { token, path, url: `${origin}${getAppBasePath()}${path}` };
}
