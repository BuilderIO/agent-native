import { defineAction } from "@agent-native/core/action";
import { hasWorkspaceProviderOAuthCredentials } from "@agent-native/core/server";
import {
  listWorkspaceConnectionsForUser,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

export default defineAction({
  description:
    "Read whether the signed-in user has a Zoom account connected and granted to Calendar and whether Zoom OAuth is configured. Credentials are never returned.",
  schema: z.object({}),
  outputSchema: z.object({
    connected: z.boolean(),
    oauthConfigured: z.boolean(),
  }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // reads account connection status for the in-app UI
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => {
      const connections = await listWorkspaceConnectionsForUser({
        provider: "zoom",
      });
      const resolved = await Promise.all(
        connections.map((connection) =>
          resolveWorkspaceConnectionForApp({
            appId: "calendar-2",
            provider: "zoom",
            connectionId: connection.id,
            requireConnected: false,
          }),
        ),
      );
      return {
        oauthConfigured: await hasWorkspaceProviderOAuthCredentials("zoom"),
        connected: resolved.some(
          ({ connection, appAccess }) =>
            connection?.status === "connected" && appAccess?.available === true,
        ),
      };
    });
  },
});
