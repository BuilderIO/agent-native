import { defineAction, fail } from "@agent-native/core/action";
import { deleteAppSecret } from "@agent-native/core/secrets";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  deleteWorkspaceConnection,
  listWorkspaceConnections,
  resolveWorkspaceConnectionsForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireAnalyticsAdminContext } from "../server/lib/db-admin-connections.js";
import {
  DBT_PROVIDER_ID,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
} from "../server/lib/dbt-connection.js";
import { ANALYTICS_APP_ID } from "../server/lib/provider-credentials.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  description:
    "Disconnect the organization's dbt Cloud connection from Analytics, so it can be set up again for another dbt account. Deletes the connection, and the org token DBT_SEMANTIC_LAYER_TOKEN when no other app's dbt connection still uses it. Requires an organization owner or admin.",
  schema: z.object({}),
  outputSchema: z.object({
    disconnected: z.boolean(),
    tokenRemoved: z.boolean(),
  }),
  // It deletes a credential: every agent call needs the user's approval.
  needsApproval: true,
  allowPersistentApproval: false,
  mcpTool: false,
  run: async (_input, ctx) => {
    const userEmail = getRequestUserEmail() || ctx?.userEmail;
    const admin = await requireAnalyticsAdminContext({
      ...(userEmail ? { userEmail } : {}),
      orgId: getRequestOrgId() || ctx?.orgId || null,
    });
    const visible = await resolveWorkspaceConnectionsForApp({
      appId: ANALYTICS_APP_ID,
      provider: DBT_PROVIDER_ID,
      includeDisabled: true,
    });
    if (visible.length > 1) {
      fail(
        "Several dbt connections are granted to Analytics. Remove the extra ones in the workspace's connection settings first.",
        { errorCode: "dbt_connection_ambiguous", statusCode: 409 },
      );
    }
    const connection = visible.length === 1 ? visible[0] : undefined;
    const disconnected = connection
      ? await deleteWorkspaceConnection(connection.id)
      : false;
    if (connection && !disconnected) {
      fail("The dbt connection could not be deleted.", {
        errorCode: "dbt_disconnect_failed",
        statusCode: 409,
      });
    }
    // Another app's dbt row still resolves the org token, so it stays then.
    const remaining = await listWorkspaceConnections({
      provider: DBT_PROVIDER_ID,
      includeDisabled: true,
    });
    const tokenRemoved =
      remaining.length === 0
        ? await deleteAppSecret({
            key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
            scope: "org",
            scopeId: admin.orgId,
          })
        : false;
    return { disconnected, tokenRemoved };
  },
});
