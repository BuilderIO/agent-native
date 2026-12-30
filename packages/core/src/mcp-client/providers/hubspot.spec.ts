import { describe, expect, it } from "vitest";

import { hubspotMcpProvider } from "./hubspot.js";

function connection(ownerEmail: string, scope: string) {
  return {
    id: "hubspot-1",
    provider: "hubspot",
    status: "connected",
    ownerEmail,
    config: { workspaceConnectionScope: scope },
  } as unknown as Parameters<typeof hubspotMcpProvider.url>[0];
}

describe("hubspotMcpProvider", () => {
  it("qualifies only the caller's own personal connection", () => {
    const caller = "alice@example.com";
    expect(
      hubspotMcpProvider.qualifies(
        connection(" Alice@Example.com ", "user"),
        caller,
      ),
    ).toBe(true);
    expect(
      hubspotMcpProvider.qualifies(connection(caller, "organization"), caller),
    ).toBe(false);
    expect(
      hubspotMcpProvider.qualifies(
        connection("bob@example.com", "user"),
        caller,
      ),
    ).toBe(false);
  });

  it("always points at HubSpot's MCP host with the OAuth token", () => {
    expect(hubspotMcpProvider.url(connection("a@example.com", "user"))).toBe(
      "https://mcp.hubspot.com",
    );
    expect(hubspotMcpProvider.fixedUrl).toBe("https://mcp.hubspot.com");
    expect(hubspotMcpProvider.token).toBe("oauth");
  });
});
