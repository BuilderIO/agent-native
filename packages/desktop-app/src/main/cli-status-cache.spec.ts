import { describe, expect, it } from "vitest";

import {
  CLI_STATUS_TTL_MS,
  cachedCliStatus,
  createCliStatusCache,
  invalidateCliStatusCache,
} from "./cli-status-cache.js";

describe("cachedCliStatus", () => {
  it("probes synchronously only on the first call, then serves the cache", () => {
    const cache = createCliStatusCache<string>();
    let syncProbes = 0;
    const probeSync = () => {
      syncProbes += 1;
      return "codex";
    };
    const probeAsync = () => Promise.resolve("codex");
    let clock = 0;

    const first = cachedCliStatus(
      cache,
      probeSync,
      probeAsync,
      () => clock,
      1000,
    );
    expect(first).toBe("codex");
    expect(syncProbes).toBe(1);

    for (let i = 0; i < 20; i += 1) {
      clock += 10;
      expect(
        cachedCliStatus(cache, probeSync, probeAsync, () => clock, 1000),
      ).toBe("codex");
    }
    expect(syncProbes).toBe(1);
  });

  it("refreshes off the event loop once stale, without blocking the caller", async () => {
    const cache = createCliStatusCache<string>();
    let clock = 0;
    let asyncProbes = 0;
    const probeSync = () => "stale";
    const probeAsync = async () => {
      asyncProbes += 1;
      return "fresh";
    };

    cachedCliStatus(cache, probeSync, probeAsync, () => clock, 1000);
    clock = 5000;

    expect(
      cachedCliStatus(cache, probeSync, probeAsync, () => clock, 1000),
    ).toBe("stale");
    await new Promise((resolve) => setImmediate(resolve));
    expect(asyncProbes).toBe(1);
    expect(
      cachedCliStatus(cache, probeSync, probeAsync, () => clock, 1000),
    ).toBe("fresh");
  });

  it("refreshes explicitly without clearing the current value", async () => {
    const cache = createCliStatusCache<string>();
    let asyncProbes = 0;
    let releaseProbe!: (value: string) => void;
    const probe = new Promise<string>((resolve) => {
      releaseProbe = resolve;
    });

    expect(
      cachedCliStatus(
        cache,
        () => "stale",
        async () => "initial async result",
      ),
    ).toBe("stale");
    const current = cachedCliStatus(
      cache,
      () => "stale",
      async () => {
        asyncProbes += 1;
        return probe;
      },
      Date.now,
      CLI_STATUS_TTL_MS,
      { refresh: true },
    );

    expect(current).toBe("stale");
    expect(asyncProbes).toBe(1);
    releaseProbe("fresh");
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      cachedCliStatus(
        cache,
        () => "stale",
        async () => "unexpected second probe",
      ),
    ).toBe("fresh");
  });

  it("does not stack concurrent refreshes while one is in flight", async () => {
    const cache = createCliStatusCache<string>();
    let clock = 0;
    let asyncProbes = 0;
    const gate: { release?: () => void } = {};
    const probeAsync = async () => {
      asyncProbes += 1;
      await new Promise<void>((resolve) => {
        gate.release = resolve;
      });
      return "fresh";
    };

    cachedCliStatus(
      cache,
      () => "stale",
      probeAsync,
      () => clock,
      1000,
    );
    clock = 5000;
    for (let i = 0; i < 5; i += 1) {
      cachedCliStatus(
        cache,
        () => "stale",
        probeAsync,
        () => clock,
        1000,
      );
    }
    expect(asyncProbes).toBe(1);

    gate.release?.();
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      cachedCliStatus(
        cache,
        () => "stale",
        probeAsync,
        () => clock,
        1000,
      ),
    ).toBe("fresh");
  });

  it("allows an explicit refresh to re-probe immediately", () => {
    const cache = createCliStatusCache<string>();
    let value = "signed out";
    const probe = () => value;

    expect(cachedCliStatus(cache, probe, async () => value)).toBe("signed out");
    value = "signed in";
    invalidateCliStatusCache(cache);

    expect(cachedCliStatus(cache, probe, async () => value)).toBe("signed in");
  });

  it("does not let an older refresh overwrite an explicit refresh", async () => {
    const cache = createCliStatusCache<string>();
    let clock = 0;
    let releaseOldProbe!: (value: string) => void;
    const oldProbe = new Promise<string>((resolve) => {
      releaseOldProbe = resolve;
    });

    cachedCliStatus(
      cache,
      () => "initial",
      () => oldProbe,
      () => clock,
      1000,
    );
    clock = 5000;
    expect(
      cachedCliStatus(
        cache,
        () => "initial",
        () => oldProbe,
        () => clock,
        1000,
      ),
    ).toBe("initial");

    invalidateCliStatusCache(cache);
    expect(
      cachedCliStatus(
        cache,
        () => "explicit refresh",
        async () => "unexpected stale result",
        () => clock,
        1000,
      ),
    ).toBe("explicit refresh");

    releaseOldProbe("old async result");
    await new Promise((resolve) => setImmediate(resolve));
    expect(
      cachedCliStatus(
        cache,
        () => "explicit refresh",
        async () => "unexpected stale result",
        () => clock,
        1000,
      ),
    ).toBe("explicit refresh");
  });
});

describe("cachedCliStatus asyncColdRead", () => {
  const read = <T>(
    cache: ReturnType<typeof createCliStatusCache<T>>,
    probeSync: () => T,
    probeAsync: () => Promise<T>,
  ) =>
    cachedCliStatus(cache, probeSync, probeAsync, Date.now, CLI_STATUS_TTL_MS, {
      asyncColdRead: true,
    });

  it("lets timers run while the cold probe is pending and shares one probe", async () => {
    const cache = createCliStatusCache<string>();
    let releaseProbe: (value: string) => void = () => {};
    let asyncProbes = 0;
    let syncProbes = 0;
    const probeSync = () => {
      syncProbes += 1;
      return "sync";
    };
    const probeAsync = () => {
      asyncProbes += 1;
      return new Promise<string>((resolve) => {
        releaseProbe = resolve;
      });
    };

    const first = read(cache, probeSync, probeAsync);
    const second = read(cache, probeSync, probeAsync);
    const winner = await Promise.race([
      Promise.resolve(first).then(() => "probe"),
      new Promise<string>((resolve) => setTimeout(() => resolve("timer"), 0)),
    ]);
    expect(winner).toBe("timer");
    expect(syncProbes).toBe(0);
    expect(asyncProbes).toBe(1);

    releaseProbe("codex");
    await expect(first).resolves.toBe("codex");
    await expect(second).resolves.toBe("codex");
    expect(cache.value).toBe("codex");
    expect(cache.pending).toBeUndefined();
  });

  it("does not store a result probed before invalidation", async () => {
    const cache = createCliStatusCache<string>();
    let releaseProbe: (value: string) => void = () => {};
    const pending = read(
      cache,
      () => "stale",
      () =>
        new Promise<string>((resolve) => {
          releaseProbe = resolve;
        }),
    );
    invalidateCliStatusCache(cache);
    releaseProbe("stale");
    await expect(Promise.resolve(pending)).resolves.toBe("stale");
    expect(cache.value).toBeUndefined();
  });
});
