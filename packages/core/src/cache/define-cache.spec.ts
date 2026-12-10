// oracle-change(packages/core/src/shared/ttl-cache.spec.ts): createTtlCache was replaced by defineCache; its expiry, eviction, and stored-falsy cases moved here
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { defineCache } from "./define-cache.js";
import { createMemoryCacheDriver } from "./memory-driver.js";
import type { CacheDriver } from "./types.js";

const captureError = vi.hoisted(() => vi.fn());
vi.mock("../server/capture-error.js", () => ({ captureError }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("defineCache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    captureError.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetAppConfigForTests();
  });

  it("serves a stored value until the TTL elapses, and keeps null apart from a miss", async () => {
    const cache = defineCache<string | null>({
      name: "t",
      ttlMs: 1_000,
      maxEntries: 10,
    });
    await cache.set("k", "v");
    await cache.set("none", null);

    vi.advanceTimersByTime(999);
    expect(await cache.get("k")).toBe("v");
    expect(await cache.get("none")).toBeNull();
    expect(await cache.get("absent")).toBeUndefined();

    vi.advanceTimersByTime(1);
    expect(await cache.get("k")).toBeUndefined();
  });

  it("evicts the oldest-written entry once maxEntries is exceeded", async () => {
    const cache = defineCache<number>({
      name: "t",
      ttlMs: 60_000,
      maxEntries: 2,
    });
    await cache.set("a", 1);
    await cache.set("b", 2);
    await cache.set("a", 3);
    await cache.set("c", 4);

    expect(await cache.get("a")).toBe(3);
    expect(await cache.get("b")).toBeUndefined();
    expect(await cache.get("c")).toBe(4);
  });

  it("shares one in-flight load when asked, and serves later calls from the cache", async () => {
    const cache = defineCache<string>({
      name: "t",
      ttlMs: 60_000,
      maxEntries: 10,
    });
    const gate = deferred<string>();
    const load = vi.fn(() => gate.promise);

    const first = cache.getOrLoad("k", load, { shareInFlight: true });
    const second = cache.getOrLoad("k", load, { shareInFlight: true });
    gate.resolve("v");

    expect(await Promise.all([first, second])).toEqual(["v", "v"]);
    expect(await cache.getOrLoad("k", load)).toBe("v");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("never caches a failed load or a value cacheIf declines", async () => {
    const cache = defineCache<string[]>({
      name: "t",
      ttlMs: 60_000,
      maxEntries: 10,
    });
    await expect(
      cache.getOrLoad("k", () => Promise.reject(new Error("db down"))),
    ).rejects.toThrow("db down");
    const empty = vi.fn(async () => [] as string[]);
    await cache.getOrLoad("k", empty, { cacheIf: (rows) => rows.length > 0 });
    await cache.getOrLoad("k", empty, { cacheIf: (rows) => rows.length > 0 });

    expect(empty).toHaveBeenCalledTimes(2);
    expect(await cache.get("k")).toBeUndefined();
  });

  it("does not cache a load that overlapped an invalidation on this instance", async () => {
    const cache = defineCache<string>({
      name: "t",
      ttlMs: 60_000,
      maxEntries: 10,
    });
    const gate = deferred<string>();
    const stale = cache.getOrLoad("k", () => gate.promise);
    await cache.delete("k");
    gate.resolve("before-write");
    await stale;

    expect(await cache.get("k")).toBeUndefined();

    const generation = cache.generation;
    await cache.clear();
    await cache.set("k", "read-before-clear", { generation });
    expect(await cache.get("k")).toBeUndefined();
  });

  it("keeps a cache in process unless it is shared, and hashes shared keys", async () => {
    const backing = createMemoryCacheDriver({ maxEntries: 10 });
    const driver: CacheDriver = {
      id: "remote",
      get: vi.fn(backing.get),
      set: vi.fn(backing.set),
      delete: vi.fn(backing.delete),
      clear: vi.fn(backing.clear),
    };
    defineAppConfig({ cache: { driver } });
    const local = defineCache<string>({
      name: "local",
      ttlMs: 60_000,
      maxEntries: 10,
    });
    const shared = defineCache<string>({
      name: "shared",
      ttlMs: 60_000,
      maxEntries: 10,
      shared: true,
    });

    await local.set("user@example.com", "v");
    await shared.set("user@example.com", "v");

    expect(driver.set).toHaveBeenCalledTimes(1);
    expect(driver.set).toHaveBeenCalledWith(
      "shared",
      expect.not.stringContaining("user@example.com"),
      "v",
      60_000,
    );
    expect(await shared.get("user@example.com")).toBe("v");
  });

  it("reports a failed driver read and falls back to the source", async () => {
    const failure = new Error("connection reset");
    const driver: CacheDriver = {
      ...createMemoryCacheDriver({ maxEntries: 10 }),
      id: "remote",
      get: () => Promise.reject(failure),
    };
    defineAppConfig({ cache: { driver } });
    const cache = defineCache<string>({
      name: "shared",
      ttlMs: 60_000,
      maxEntries: 10,
      shared: true,
    });

    expect(await cache.getOrLoad("k", async () => "from-source")).toBe(
      "from-source",
    );
    expect(captureError).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({
        tags: expect.objectContaining({ cache: "shared", operation: "get" }),
      }),
    );
  });

  it("surfaces a failed driver invalidation", async () => {
    const driver: CacheDriver = {
      ...createMemoryCacheDriver({ maxEntries: 10 }),
      id: "remote",
      clear: () => Promise.reject(new Error("timeout")),
    };
    defineAppConfig({ cache: { driver } });
    const cache = defineCache<string>({
      name: "shared",
      ttlMs: 60_000,
      maxEntries: 10,
      shared: true,
    });

    await expect(cache.clear()).rejects.toThrow("timeout");
  });
});
