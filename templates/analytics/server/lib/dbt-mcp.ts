import type { WorkspaceConnectionMcpProvider } from "@agent-native/core/mcp-client";

import {
  DBT_BASE_URL_CONFIG_KEY,
  DBT_ENVIRONMENT_CONFIG_KEY,
  DBT_PROVIDER_ID,
  dbtCloudHosts,
} from "./dbt-connection.js";
import { rowReadiness, tokenConfiguredFor } from "./dbt-readiness.js";

// The chat verifies dbt metric answers against query-dbt-semantic-metric
// results, so metrics stay on that action. Admin API holds the job-run writes;
// SQL needs a personal token a service token lacks.
export const DBT_MCP_DISABLED_TOOLSETS = "semantic_layer,admin_api,sql";

/**
 * dbt Cloud's remote MCP server for the organization's dbt connection: the
 * account's endpoint, read-only toolsets, and the connection's service token
 * resolved per request.
 */
export const dbtMcpProvider: WorkspaceConnectionMcpProvider = {
  provider: DBT_PROVIDER_ID,
  token: "bearer",
  // The organization's service token is shared by design. The secret itself
  // is checked by credentialProblem, so the row is judged with a token here.
  qualifies: (connection) => rowReadiness(connection, true) === "ready",
  url: (connection) =>
    dbtCloudHosts(connection.config[DBT_BASE_URL_CONFIG_KEY])?.mcpUrl ?? null,
  headers: (connection) => ({
    "x-dbt-prod-environment-id": String(
      connection.config[DBT_ENVIRONMENT_CONFIG_KEY],
    ).trim(),
    "x-dbt-disable-toolsets": DBT_MCP_DISABLED_TOOLSETS,
  }),
  // A token reference outlives a deleted secret.
  credentialProblem: async ({ orgId }) => {
    const configured = orgId ? await tokenConfiguredFor(orgId) : false;
    if (configured === null) throw new Error("The dbt token lookup failed.");
    return configured
      ? null
      : "The dbt connection's token is no longer saved. Re-save it in Settings → Integrations → dbt Cloud.";
  },
  description:
    "dbt Cloud models, lineage, tests and freshness through the organization's dbt connection",
  connectionNoun: "dbt",
};
