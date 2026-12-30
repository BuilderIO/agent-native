/** OAuth clients the framework holds for hosted MCP servers. */
export const MANAGED_MCP_OAUTH_CLIENTS: ReadonlyArray<{
  serverOrigins: ReadonlyArray<string>;
  credentialPairs: ReadonlyArray<readonly [string, string]>;
  allowOrganizationScope?: boolean;
  requireClientCredentials?: boolean;
}> = [
  {
    serverOrigins: ["https://mcp.hubspot.com"],
    requireClientCredentials: true,
    credentialPairs: [
      ["HUBSPOT_MCP_CLIENT_ID", "HUBSPOT_MCP_CLIENT_SECRET"],
      ["HUBSPOT_INTEGRATION_CLIENT_ID", "HUBSPOT_INTEGRATION_CLIENT_SECRET"],
      ["HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET"],
    ],
  },
  {
    serverOrigins: [
      "https://gmailmcp.googleapis.com",
      "https://drivemcp.googleapis.com",
      "https://docsmcp.googleapis.com",
      "https://sheetsmcp.googleapis.com",
      "https://slidesmcp.googleapis.com",
      "https://calendarmcp.googleapis.com",
      "https://chatmcp.googleapis.com",
      "https://people.googleapis.com",
    ],
    requireClientCredentials: true,
    credentialPairs: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
  },
  {
    serverOrigins: ["https://workspacemcp.googleapis.com"],
    requireClientCredentials: true,
    credentialPairs: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
  },
  {
    serverOrigins: ["https://mcp.gong.io"],
    allowOrganizationScope: true,
    credentialPairs: [["GONG_MCP_CLIENT_ID", "GONG_MCP_CLIENT_SECRET"]],
  },
];
