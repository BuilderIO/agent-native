import { afterEach, describe, expect, it } from "vitest";

import { createMemoryCacheDriver } from "../cache/memory-driver.js";
import { cacheConfig } from "./cache.js";
import {
  defineAppConfig,
  getAppConfig,
  resetAppConfigForTests,
} from "./index.js";

afterEach(() => {
  resetAppConfigForTests();
});

describe("cache config", () => {
  it("keeps every cache in process unless an app sets a driver", () => {
    expect(getAppConfig().cache.driver).toBeUndefined();

    const driver = createMemoryCacheDriver({ maxEntries: 10 });
    defineAppConfig({ cache: { driver } });
    expect(getAppConfig().cache.driver).toBe(driver);
  });

  const { id: _id, ...withoutId } = createMemoryCacheDriver({ maxEntries: 1 });
  it.each([
    ["a connection URL", "redis://localhost:6379"],
    ["null", null],
    ["a driver without an id", withoutId],
    [
      "a driver missing clear",
      { ...createMemoryCacheDriver({ maxEntries: 1 }), clear: undefined },
    ],
  ])("rejects %s where it is set", (_label, driver) => {
    expect(cacheConfig.safeParse({ driver }).success).toBe(false);
  });
});
