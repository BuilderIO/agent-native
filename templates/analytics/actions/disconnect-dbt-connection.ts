import { defineAction, fail } from "@agent-native/core/action";
import { deleteAppSecret } from "@agent-native/core/secrets";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  deleteWorkspaceConnection,
  listWorkspaceConnectionGrants,
  listWorkspaceConnections,
  resolveWorkspaceConnectionsForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireAnalyticsAdminContext } from "../server/lib/db-admin-connections.js";
import { listOrgDbtConnections } from "../server/lib/dbt-analytics-connections.js";
import {
  DBT_PROVIDER_ID,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
} from "../server/lib/dbt-connection.js";
import { ANALYTICS_APP_ID } from "../server/lib/provider-credentials.js";

function deleteOrgToken(orgId: string) {
  return deleteAppSecret({
    key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
    scope: "org",
    scopeId: orgId,
  });
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  description:
    "Disconnect the organization's dbt Cloud connection from Analytics, so it can be set up again for another dbt account. Refuses a connection other apps also use. Deletes the connection, and the org token DBT_SEMANTIC_LAYER_TOKEN when no other app's dbt connection still uses it. Requires an organization owner or admin.",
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
    const { orgRows, analyticsRows } = await listOrgDbtConnections();
    // A row granted to Analytics but hidden from this admin would survive the
    // delete and block setting dbt up again.
    const visibleIds = new Set(visible.map((row) => row.id));
    if (analyticsRows.some((row) => !visibleIds.has(row.id))) {
      fail(
        "Analytics has a dbt connection limited to other people, so you cannot disconnect it here. Change its access in the workspace's connection settings.",
        { errorCode: "dbt_connection_restricted", statusCode: 409 },
      );
    }
    if (!connection) {
      // A failed cleanup after an earlier delete leaves only the token behind.
      const tokenRemoved =
        orgRows.length === 0 ? await deleteOrgToken(admin.orgId) : false;
      return { disconnected: false, tokenRemoved };
    }
    // Deleting the row also revokes every other app's access to it.
    const otherAppGrants = (
      await listWorkspaceConnectionGrants({ connectionId: connection.id })
    ).filter((grant) => grant.appId !== ANALYTICS_APP_ID);
    if (
      connection.allowedApps.length === 0 ||
      connection.allowedApps.some((app) => app !== ANALYTICS_APP_ID) ||
      otherAppGrants.length > 0
    ) {
      fail(
        "Other apps also use this dbt connection. Remove their access in the workspace's connection settings, then disconnect it here.",
        { errorCode: "dbt_connection_shared", statusCode: 409 },
      );
    }
    const disconnected = await deleteWorkspaceConnection(connection.id);
    if (!disconnected) {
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
      remaining.length === 0 ? await deleteOrgToken(admin.orgId) : false;
    return { disconnected, tokenRemoved };
  },
});
