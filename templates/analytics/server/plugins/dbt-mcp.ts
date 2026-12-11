import { registerWorkspaceConnectionMcpProvider } from "@agent-native/core/mcp-client";

import { dbtMcpProvider } from "../lib/dbt-mcp.js";

registerWorkspaceConnectionMcpProvider(dbtMcpProvider);

export default (): void => {};
