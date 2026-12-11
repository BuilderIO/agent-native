import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMemoryCacheDriver } from "./memory-driver.js";

describe("createMemoryCacheDriver", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("answers synchronously until the TTL elapses", () => {
    const driver = createMemoryCacheDriver({ maxEntries: 10 });
    driver.set("ns", "k", "v", 1_000);

    vi.advanceTimersByTime(999);
    expect(driver.get("ns", "k")).toBe("v");
    vi.advanceTimersByTime(1);
    expect(driver.get("ns", "k")).toBeUndefined();
  });

  it("evicts the oldest-written entry once maxEntries is exceeded, counting a rewrite as newest", () => {
    const driver = createMemoryCacheDriver({ maxEntries: 2 });
    driver.set("ns", "a", 1, 60_000);
    driver.set("ns", "b", 2, 60_000);
    driver.set("ns", "a", 3, 60_000);
    driver.set("ns", "c", 4, 60_000);

    expect(driver.get("ns", "a")).toBe(3);
    expect(driver.get("ns", "b")).toBeUndefined();
    expect(driver.get("ns", "c")).toBe(4);
  });

  it("keeps namespaces apart for delete and clear", () => {
    const driver = createMemoryCacheDriver({ maxEntries: 10 });
    driver.set("one", "k", "first", 60_000);
    driver.set("one", "other", "kept", 60_000);
    driver.set("two", "k", "second", 60_000);

    driver.delete("one", "k");
    expect(driver.get("one", "k")).toBeUndefined();
    expect(driver.get("one", "other")).toBe("kept");

    driver.clear("one");
    expect(driver.get("one", "other")).toBeUndefined();
    expect(driver.get("two", "k")).toBe("second");
  });

  it("refuses an unbounded store", () => {
    expect(() => createMemoryCacheDriver({ maxEntries: 0 })).toThrow(
      /maxEntries/,
    );
  });
});
