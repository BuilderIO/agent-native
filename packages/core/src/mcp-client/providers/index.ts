import type { WorkspaceConnectionMcpProvider } from "../workspace-connection-servers.js";
import { dbtCloudMcpProvider } from "./dbt-cloud.js";
import { hubspotMcpProvider } from "./hubspot.js";

export const BUILT_IN_WORKSPACE_CONNECTION_MCP_PROVIDERS: readonly WorkspaceConnectionMcpProvider[] =
  [hubspotMcpProvider, dbtCloudMcpProvider];
