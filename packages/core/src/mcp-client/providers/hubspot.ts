import type { WorkspaceConnectionMcpProvider } from "../workspace-connection-servers.js";

const HUBSPOT_MCP_URL = "https://mcp.hubspot.com";

export const hubspotMcpProvider: WorkspaceConnectionMcpProvider = {
  provider: "hubspot",
  token: "oauth",
  // Organization- and app-scoped connections never qualify, even ones the
  // principal created: they may have been authorized as another provider
  // user, and a HubSpot MCP call must act as the caller.
  qualifies: (connection, caller) =>
    connection.ownerEmail.trim().toLowerCase() === caller &&
    connection.config.workspaceConnectionScope === "user",
  url: () => HUBSPOT_MCP_URL,
  fixedUrl: HUBSPOT_MCP_URL,
  description: "hubspot through your hubspot workspace connection",
  connectionNoun: "personal hubspot",
};
