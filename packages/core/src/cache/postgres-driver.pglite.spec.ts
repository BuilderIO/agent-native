import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import { closeDbExec, getDbExec } from "../db/client.js";
import { defineCache } from "./define-cache.js";
import {
  POSTGRES_CACHE_MAX_VALUE_BYTES,
  _resetCachePurgeForTests,
  _settleCachePurge,
  createPostgresCacheDriver,
  frameworkCacheStore,
} from "./postgres-driver.js";

let previousDatabaseUrl: string | undefined;

beforeAll(async () => {
  previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "pglite:memory";
  resetAppConfigForTests();
  await closeDbExec();
  await frameworkCacheStore.ready();
}, 60_000);

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await closeDbExec();
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  resetAppConfigForTests();
});

function sharedCache(name: string) {
  return defineCache<{ answer: number }>({
    name,
    ttlMs: 60_000,
    maxEntries: 10,
    shared: true,
  });
}

it("shares an entry across instances through the database when no driver is configured", async () => {
  const writer = sharedCache("run-context");
  const reader = sharedCache("run-context");

  await writer.set("owner@example.com", { answer: 42 });

  expect(await reader.get("owner@example.com")).toEqual({ answer: 42 });
  const { rows } = await getDbExec().execute({
    sql: "SELECT key FROM _framework_cache WHERE namespace = ?",
    args: ["run-context"],
  });
  expect(rows).toHaveLength(1);
  expect(String(rows[0]?.key)).not.toContain("owner@example.com");

  await writer.clear();
  expect(await reader.get("owner@example.com")).toBeUndefined();
});

it("serves an expired entry as a miss and deletes it on a write five minutes later", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  _resetCachePurgeForTests();
  const driver = createPostgresCacheDriver();
  const keys = async () => {
    const { rows } = await getDbExec().execute({
      sql: "SELECT key FROM _framework_cache WHERE namespace = ? ORDER BY key",
      args: ["expiry"],
    });
    return rows.map((row) => row.key);
  };
  await driver.set("expiry", "stale", { answer: 1 }, 1_000);
  await _settleCachePurge();

  vi.setSystemTime(new Date("2026-12-10T12:00:05Z"));
  expect(await driver.get("expiry", "stale")).toBeUndefined();
  await driver.set("expiry", "fresh", { answer: 2 }, 60 * 60_000);
  await _settleCachePurge();
  expect(await keys()).toEqual(["fresh", "stale"]);

  vi.setSystemTime(new Date("2026-12-10T12:05:01Z"));
  await driver.set("expiry", "fresh", { answer: 3 }, 60 * 60_000);
  await _settleCachePurge();
  expect(await keys()).toEqual(["fresh"]);
  expect(await driver.get("expiry", "fresh")).toEqual({ answer: 3 });
});

it("refuses a value larger than the cap instead of storing a payload", async () => {
  const driver = createPostgresCacheDriver();
  const oversized = "x".repeat(POSTGRES_CACHE_MAX_VALUE_BYTES + 1);

  await expect(driver.set("payload", "k", oversized, 60_000)).rejects.toThrow(
    RangeError,
  );
  expect(await driver.get("payload", "k")).toBeUndefined();
});
