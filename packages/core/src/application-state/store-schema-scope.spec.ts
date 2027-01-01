import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { closeDbExec } from "../db/client.js";
import {
  appStateCompareAndSet,
  appStateDeleteByPrefix,
  appStateGet,
  appStateGetMany,
  appStateKeyPrefix,
  appStateList,
  appStateListByKeyPrefix,
  appStateListUpdatedAt,
  appStatePut,
  fromAppStateStorageKey,
  toAppStateStorageKey,
} from "./store.js";

afterEach(async () => {
  await closeDbExec();
  resetAppConfigForTests();
  vi.unstubAllEnvs();
});

describe("application_state per-app schema scoping", () => {
  it("keeps keys unchanged for public", () => {
    expect(appStateKeyPrefix("public")).toBe("");
    expect(toAppStateStorageKey("navigation", "public")).toBe("navigation");
    expect(fromAppStateStorageKey("navigation", "public")).toBe("navigation");
  });

  it("isolates navigation, list, getMany, CAS, and deleteByPrefix across dedicated schemas", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");

    defineAppConfig({ database: { schema: "app_forms" } });
    await appStatePut("alice@example.com", "navigation", { view: "forms" });
    await appStatePut("alice@example.com", "draft:1", { title: "Form draft" });

    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_mail" } });
    await appStatePut("alice@example.com", "navigation", { view: "inbox" });
    await appStatePut("alice@example.com", "draft:1", { title: "Mail draft" });

    expect(await appStateGet("alice@example.com", "navigation")).toEqual({
      view: "inbox",
    });
    expect(
      await appStateGetMany("alice@example.com", ["navigation", "draft:1"]),
    ).toEqual({
      navigation: { view: "inbox" },
      "draft:1": { title: "Mail draft" },
    });
    expect(await appStateList("alice@example.com", "draft:")).toEqual([
      { key: "draft:1", value: { title: "Mail draft" } },
    ]);
    expect(
      await appStateCompareAndSet(
        "alice@example.com",
        "navigation",
        { view: "forms" },
        { view: "hacked" },
      ),
    ).toBe(false);
    expect(await appStateDeleteByPrefix("alice@example.com", "draft:")).toBe(1);

    // app_forms rows are untouched
    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_forms" } });
    expect(await appStateGet("alice@example.com", "navigation")).toEqual({
      view: "forms",
    });
    expect(await appStateGet("alice@example.com", "draft:1")).toEqual({
      title: "Form draft",
    });
  });

  it("excludes dedicated-app app:% keys from public prefix scans and deletes", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");

    defineAppConfig({ database: { schema: "app_forms" } });
    await appStatePut("alice@example.com", "navigation", { view: "forms" });

    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "public" } });
    await appStatePut("alice@example.com", "navigation", { view: "legacy" });

    expect(await appStateList("alice@example.com", "")).toEqual([
      { key: "navigation", value: { view: "legacy" } },
    ]);
    const updated = await appStateListUpdatedAt("alice@example.com", "");
    expect(updated.map((row) => row.key)).toEqual(["navigation"]);
    expect(await appStateListByKeyPrefix("")).toEqual([
      {
        sessionId: "alice@example.com",
        key: "navigation",
        value: { view: "legacy" },
      },
    ]);
    expect(await appStateDeleteByPrefix("alice@example.com", "")).toBe(1);

    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_forms" } });
    expect(await appStateGet("alice@example.com", "navigation")).toEqual({
      view: "forms",
    });
  });
});
