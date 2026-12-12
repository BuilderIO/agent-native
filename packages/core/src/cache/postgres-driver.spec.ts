import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DbExec } from "../db/client.js";

vi.mock("../db/store-registry.js", () => ({
  defineStore: () => ({ ready: async () => {} }),
}));

import {
  _resetCachePurgeForTests,
  _settleCachePurge,
  createPostgresCacheDriver,
  purgeExpiredCacheEntries,
} from "./postgres-driver.js";

function fakeDb(deleted: (batch: number) => number | Error) {
  const statements: string[] = [];
  let batches = 0;
  const db = {
    execute: vi.fn(async ({ sql }: { sql: string }) => {
      statements.push(sql);
      if (!sql.includes("DELETE FROM _framework_cache AS entry")) {
        return { rows: [], rowsAffected: 1 };
      }
      const outcome = deleted(batches++);
      if (outcome instanceof Error) throw outcome;
      return { rows: [], rowsAffected: outcome };
    }),
  } as unknown as DbExec;
  const purges = () =>
    statements.filter((sql) =>
      sql.includes("DELETE FROM _framework_cache AS entry"),
    ).length;
  return { db, purges };
}

describe("postgres cache driver purge", () => {
  beforeEach(() => {
    _resetCachePurgeForTests();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("purges expired entries after a write at most once every five minutes per process", async () => {
    const { db, purges } = fakeDb(() => 0);
    const driver = createPostgresCacheDriver({ db: () => db });

    await driver.set("ns", "a", 1, 60_000);
    await _settleCachePurge();
    await driver.set("ns", "b", 2, 60_000);
    await _settleCachePurge();
    expect(purges()).toBe(1);

    vi.setSystemTime(new Date("2026-12-10T12:05:00Z"));
    await driver.set("ns", "c", 3, 60_000);
    await _settleCachePurge();
    expect(purges()).toBe(2);
  });

  it("logs a failed purge without failing the write", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb(() => new Error("canceling statement"));
    const driver = createPostgresCacheDriver({ db: () => db });

    await expect(driver.set("ns", "a", 1, 60_000)).resolves.toBeUndefined();
    await _settleCachePurge();

    expect(error).toHaveBeenCalledWith(
      "[cache] _framework_cache purge failed:",
      expect.objectContaining({ message: "canceling statement" }),
    );
  });

  it("deletes full batches until a short one, and stops at the deadline", async () => {
    const drained = fakeDb((batch) => [500, 500, 3][batch] ?? 0);
    await expect(
      purgeExpiredCacheEntries(drained.db, Date.now() + 3_000),
    ).resolves.toBe(1003);
    expect(drained.purges()).toBe(3);

    const backlog = fakeDb(() => 500);
    await expect(
      purgeExpiredCacheEntries(backlog.db, Date.now() - 1),
    ).resolves.toBe(500);
    expect(backlog.purges()).toBe(1);
  });
});
