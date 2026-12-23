import {
  listWorkspaceConnectionGrants,
  listWorkspaceConnections,
} from "@agent-native/core/workspace-connections";

import { DBT_PROVIDER_ID } from "./dbt-connection.js";
import { ANALYTICS_APP_ID } from "./provider-credentials.js";

type DbtRow = Awaited<ReturnType<typeof listWorkspaceConnections>>[number];

/**
 * Every dbt row in the org, disabled included, and those granted to Analytics.
 * Unlike resolveWorkspaceConnectionsForApp, this ignores the caller's user and
 * group scope, so a row an admin cannot use still shows up as restricted.
 */
export async function listOrgDbtConnections(): Promise<{
  orgRows: DbtRow[];
  analyticsRows: DbtRow[];
}> {
  const orgRows = await listWorkspaceConnections({
    provider: DBT_PROVIDER_ID,
    includeDisabled: true,
  });
  const grants = await listWorkspaceConnectionGrants({
    appId: ANALYTICS_APP_ID,
    provider: DBT_PROVIDER_ID,
  });
  const grantedIds = new Set(grants.map((grant) => grant.connectionId));
  const analyticsRows = orgRows.filter(
    (row) =>
      row.allowedApps.length === 0 ||
      row.allowedApps.includes(ANALYTICS_APP_ID) ||
      grantedIds.has(row.id),
  );
  return { orgRows, analyticsRows };
}
