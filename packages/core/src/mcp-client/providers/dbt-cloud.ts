import { dbtCloudHosts } from "../../provider-api/dbt-cloud.js";
import type { WorkspaceConnectionForApp } from "../../workspace-connections/store.js";
import type { WorkspaceConnectionMcpProvider } from "../workspace-connection-servers.js";

// The chat verifies dbt metric answers against Analytics'
// query-dbt-semantic-metric results, so metrics stay on that action. Admin API
// holds the job-run writes; SQL needs a personal token a service token lacks.
export const DBT_MCP_DISABLED_TOOLSETS = "semantic_layer,admin_api,sql";
const DBT_BASE_URL_CONFIG_KEY = "semanticLayerBaseUrl";
const DBT_ENVIRONMENT_CONFIG_KEY = "semanticLayerEnvironmentId";
const DBT_TOKEN_KEY = "DBT_SEMANTIC_LAYER_TOKEN";

function environmentId(connection: WorkspaceConnectionForApp): string {
  const value = connection.config[DBT_ENVIRONMENT_CONFIG_KEY];
  return typeof value === "string" ? value.trim() : "";
}

export const dbtCloudMcpProvider: WorkspaceConnectionMcpProvider = {
  provider: "dbt",
  token: "bearer",
  // The organization's read-only service token is shared by design, and the
  // write toolsets are disabled below. The token ref may sit on the connection
  // or on this app's grant of it, matching the provider API's resolver.
  qualifies: (connection) =>
    /^\d+$/.test(environmentId(connection)) &&
    [
      ...connection.credentialRefs,
      ...(connection.explicitGrant?.credentialRefs ?? []),
    ].some((ref) => ref.key.trim().toUpperCase() === DBT_TOKEN_KEY),
  url: (connection) =>
    dbtCloudHosts(connection.config[DBT_BASE_URL_CONFIG_KEY])?.mcpUrl ?? null,
  headers: (connection) => ({
    "x-dbt-prod-environment-id": environmentId(connection),
    "x-dbt-disable-toolsets": DBT_MCP_DISABLED_TOOLSETS,
  }),
  credentialProblem: async ({ orgId }) => {
    const missing =
      "The dbt connection's token is no longer saved. Re-save it in Settings → Integrations → dbt Cloud.";
    if (!orgId) return missing;
    const { hasAppSecret } = await import("../../secrets/storage.js");
    return (await hasAppSecret({
      key: DBT_TOKEN_KEY,
      scope: "org",
      scopeId: orgId,
    }))
      ? null
      : missing;
  },
  description:
    "dbt Cloud models, lineage, tests and freshness through the organization's dbt connection",
  connectionNoun: "dbt",
};
