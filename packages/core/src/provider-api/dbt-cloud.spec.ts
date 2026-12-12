import { describe, expect, it } from "vitest";

import { dbtCloudHosts } from "./dbt-cloud.js";

describe("dbtCloudHosts", () => {
  it("derives the MCP and Discovery hosts from the account's Semantic Layer URL", () => {
    expect(
      dbtCloudHosts("https://ab123.semantic-layer.us1.dbt.com/api/graphql"),
    ).toEqual({
      mcpUrl: "https://ab123.us1.dbt.com/api/ai/v1/mcp/",
      discoveryUrl: "https://ab123.metadata.us1.dbt.com/graphql",
    });
    expect(
      dbtCloudHosts("https://semantic-layer.cloud.getdbt.com/api/graphql"),
    ).toEqual({
      mcpUrl: "https://cloud.getdbt.com/api/ai/v1/mcp/",
      discoveryUrl: "https://metadata.cloud.getdbt.com/graphql",
    });
  });

  it("returns null for a URL that is not a dbt Semantic Layer host", () => {
    for (const value of [
      "https://ab123.us1.dbt.com/api/graphql",
      "https://ab123.semantic-layer.us1.dbt.com",
      "https://ab123.semantic-layer.us1.dbt.com/graphql",
      "https://semantic-layer.example.com/api/graphql",
      "http://ab123.semantic-layer.us1.dbt.com/api/graphql",
      "not a url",
      null,
    ]) {
      expect(dbtCloudHosts(value)).toBeNull();
    }
  });
});
