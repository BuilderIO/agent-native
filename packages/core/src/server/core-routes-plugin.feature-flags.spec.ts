import { afterEach, expect, it, vi } from "vitest";

import {
  _resetFeatureFlagRegistryForTests,
  getFeatureFlagDefinition,
} from "../feature-flags/registry.js";
import { createCoreRoutesPlugin } from "./core-routes-plugin.js";

vi.mock("../deploy/route-discovery.js", async (original) => ({
  ...(await original<typeof import("../deploy/route-discovery.js")>()),
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

afterEach(() => _resetFeatureFlagRegistryForTests());

it("registers the Builder credit reporting flag when Core routes mount", async () => {
  _resetFeatureFlagRegistryForTests();
  const plugin = createCoreRoutesPlugin({
    disableHealth: true,
    disableAppState: true,
    disableEmbedRoute: true,
    disablePing: true,
  });
  await plugin({ h3: { "~middleware": [] } });

  expect(
    getFeatureFlagDefinition("billing.builder-credit-usage-reporting"),
  ).not.toBeNull();
});
