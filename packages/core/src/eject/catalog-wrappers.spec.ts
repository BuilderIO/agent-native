import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getProviderApiConfig,
  listProviderApiCatalog,
  listProviderApiIdsForTemplateUse,
} from "./provider-api-definitions.js";
import {
  getWorkspaceConnectionProvider,
  listWorkspaceConnectionProvidersForCapability,
} from "./workspace-connections.js";

describe("ejected catalog wrappers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserves caller workspace overrides in direct and filtered helpers", () => {
    const slack = getWorkspaceConnectionProvider("slack")!;
    const override = {
      ...slack,
      label: "App-owned Slack",
      capabilities: ["docs" as const],
    };

    expect(getWorkspaceConnectionProvider("slack", [override])?.label).toBe(
      "App-owned Slack",
    );
    expect(
      listWorkspaceConnectionProvidersForCapability("docs", [override]).find(
        (provider) => provider.id === "slack",
      )?.label,
    ).toBe("App-owned Slack");
  });

  it("preserves caller provider API overrides across catalog helpers", () => {
    const sentry = getProviderApiConfig("sentry");
    const override = {
      ...sentry,
      label: "App-owned Sentry",
      templateUses: ["mail" as const],
    };

    expect(getProviderApiConfig("sentry", [override]).label).toBe(
      "App-owned Sentry",
    );
    expect(
      listProviderApiCatalog("sentry", {
        providerOverrides: [override],
      })[0]?.label,
    ).toBe("App-owned Sentry");
    expect(listProviderApiIdsForTemplateUse("mail", [override])).toContain(
      "sentry",
    );
  });

  it("includes dbt in the ejected workspace and provider API catalogs", () => {
    expect(getWorkspaceConnectionProvider("dbt")).toMatchObject({
      id: "dbt",
      configurationFields: [
        { key: "semanticLayerBaseUrl" },
        { key: "semanticLayerEnvironmentId" },
      ],
    });
    // oracle-change: dbt has no shared default host; each connection supplies its own URL.
    expect(getProviderApiConfig("dbt")).toMatchObject({ id: "dbt" });
    expect(getProviderApiConfig("dbt").defaultBaseUrl).toBeUndefined();
    expect(listProviderApiIdsForTemplateUse("analytics")).toContain("dbt");
  });
});
