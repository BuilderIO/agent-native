import { describe, expect, it } from "vitest";

import { MANAGED_MCP_OAUTH_CLIENTS } from "./managed-oauth-clients.js";

const GOOGLE_ORIGINS = [
  "https://gmailmcp.googleapis.com",
  "https://drivemcp.googleapis.com",
  "https://docsmcp.googleapis.com",
  "https://sheetsmcp.googleapis.com",
  "https://slidesmcp.googleapis.com",
  "https://calendarmcp.googleapis.com",
  "https://chatmcp.googleapis.com",
  "https://people.googleapis.com",
];

function clientFor(origin: string) {
  return MANAGED_MCP_OAUTH_CLIENTS.find((client) =>
    client.serverOrigins.includes(origin),
  );
}

describe("managed MCP OAuth clients", () => {
  it("holds a client for each hosted MCP server, and only those", () => {
    expect(
      MANAGED_MCP_OAUTH_CLIENTS.map((client) => client.serverOrigins),
    ).toEqual([
      ["https://mcp.hubspot.com"],
      GOOGLE_ORIGINS,
      ["https://workspacemcp.googleapis.com"],
      ["https://mcp.gong.io"],
    ]);
  });

  it("tries HubSpot's MCP client before its integration and app clients", () => {
    expect(clientFor("https://mcp.hubspot.com")?.credentialPairs).toEqual([
      ["HUBSPOT_MCP_CLIENT_ID", "HUBSPOT_MCP_CLIENT_SECRET"],
      ["HUBSPOT_INTEGRATION_CLIENT_ID", "HUBSPOT_INTEGRATION_CLIENT_SECRET"],
      ["HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET"],
    ]);
  });

  it("uses the Google app client for every Google server and Gong's own for Gong", () => {
    for (const origin of [
      ...GOOGLE_ORIGINS,
      "https://workspacemcp.googleapis.com",
    ]) {
      expect(clientFor(origin)?.credentialPairs).toEqual([
        ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      ]);
    }
    expect(clientFor("https://mcp.gong.io")?.credentialPairs).toEqual([
      ["GONG_MCP_CLIENT_ID", "GONG_MCP_CLIENT_SECRET"],
    ]);
  });

  it("requires client credentials except for Gong, which alone allows organization scope", () => {
    expect(
      MANAGED_MCP_OAUTH_CLIENTS.map((client) => ({
        requireClientCredentials: client.requireClientCredentials === true,
        allowOrganizationScope: client.allowOrganizationScope === true,
      })),
    ).toEqual([
      { requireClientCredentials: true, allowOrganizationScope: false },
      { requireClientCredentials: true, allowOrganizationScope: false },
      { requireClientCredentials: true, allowOrganizationScope: false },
      { requireClientCredentials: false, allowOrganizationScope: true },
    ]);
  });
});
