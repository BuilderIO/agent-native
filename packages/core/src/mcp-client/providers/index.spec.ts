import { describe, expect, it } from "vitest";

import { BUILT_IN_WORKSPACE_CONNECTION_MCP_PROVIDERS } from "./index.js";

describe("built-in workspace-connection MCP providers", () => {
  it("are HubSpot and dbt, one descriptor each", () => {
    expect(
      BUILT_IN_WORKSPACE_CONNECTION_MCP_PROVIDERS.map(
        (entry) => entry.provider,
      ),
    ).toEqual(["hubspot", "dbt"]);
  });
});
