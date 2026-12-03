import { afterAll, describe, expect, it } from "vitest";

import { createDbExec, withDbExec } from "../db/client.js";
import {
  acquireAutomationSchedulerLease,
  getAutomationSchedulerHealth,
  recordAutomationSchedulerHealth,
  renewAutomationSchedulerLease,
  releaseAutomationSchedulerLease,
} from "./scheduler-health.js";

const db = await createDbExec({ url: "pglite:memory://" });
afterAll(async () => {
  await db.close?.();
});

function trackRejectedStatements() {
  const rejected: string[] = [];
  const tracked = Object.create(db) as typeof db;
  // raw-sql-ok: forwards the caller's own statement to the real client unchanged
  tracked.execute = (async (...args: Parameters<typeof db.execute>) => {
    try {
      return await db.execute(...args);
    } catch (error) {
      const statement = args[0];
      rejected.push(typeof statement === "string" ? statement : statement.sql);
      throw error;
    }
  }) as typeof db.execute;
  return { tracked, rejected };
}

describe("scheduler health writes when several isolates start together", () => {
  it("gives the lease to exactly one of many simultaneous schedulers without a rejected statement", async () => {
    const { tracked, rejected } = trackRejectedStatements();
    await withDbExec(tracked, async () => {
      const now = Date.now();
      const owners = await Promise.all(
        Array.from({ length: 8 }, () =>
          acquireAutomationSchedulerLease({ appId: "crowd", now }),
        ),
      );
      const winners = owners.filter((owner) => owner !== null);
      expect(winners).toHaveLength(1);
      const [winner] = winners;
      if (!winner) throw new Error("No scheduler acquired the lease.");
      expect(
        await renewAutomationSchedulerLease({
          appId: "crowd",
          owner: winner,
          now: now + 1_000,
        }),
      ).toBe(true);
    });
    expect(rejected).toEqual([]);
  });

  it("records health on the row a lease already created, keeping the lease and the last dispatch", async () => {
    const { tracked, rejected } = trackRejectedStatements();
    await withDbExec(tracked, async () => {
      const now = Date.now();
      const owner = await acquireAutomationSchedulerLease({
        appId: "shared-row",
        now,
      });
      if (!owner) throw new Error("The lease was not acquired.");
      await Promise.all([
        recordAutomationSchedulerHealth({
          appId: "shared-row",
          checkedAt: now + 1,
          dispatchedAt: now + 1,
          runtime: "netlify",
        }),
        recordAutomationSchedulerHealth({
          appId: "fresh-row",
          checkedAt: now + 1,
        }),
        recordAutomationSchedulerHealth({
          appId: "fresh-row",
          checkedAt: now + 1,
        }),
      ]);
      await recordAutomationSchedulerHealth({
        appId: "shared-row",
        checkedAt: now + 2,
        error: "provider timed out",
      });

      expect(
        await getAutomationSchedulerHealth({ appId: "shared-row" }),
      ).toMatchObject({
        lastCheckedAt: now + 2,
        lastDispatchedAt: now + 1,
        lastError: "provider timed out",
        runtime: "netlify",
      });
      expect(
        await getAutomationSchedulerHealth({ appId: "fresh-row" }),
      ).toMatchObject({
        lastCheckedAt: now + 1,
        lastDispatchedAt: null,
      });
      expect(
        await renewAutomationSchedulerLease({
          appId: "shared-row",
          owner,
          now: now + 3,
        }),
      ).toBe(true);
    });
    expect(rejected).toEqual([]);
  });
});

describe("scheduler lease after a worker stops", () => {
  it("cannot revive an expired lease even before another scheduler acquires it", async () => {
    await withDbExec(db, async () => {
      const now = Date.now();
      const owner = await acquireAutomationSchedulerLease({
        appId: "expired",
        now,
      });
      expect(owner).not.toBeNull();
      expect(
        await renewAutomationSchedulerLease({
          appId: "expired",
          owner: owner!,
          now: now + 120_000,
        }),
      ).toBe(false);
      expect(
        await acquireAutomationSchedulerLease({
          appId: "expired",
          now: now + 120_000,
        }),
      ).not.toBeNull();
    });
  });
  it("lets a restarted scheduler take over in two minutes while renewals protect a live scheduler", async () => {
    await withDbExec(db, async () => {
      const now = Date.now();
      const stopped = await acquireAutomationSchedulerLease({
        appId: "stopped",
        now,
      });
      expect(stopped).not.toBeNull();
      expect(
        await acquireAutomationSchedulerLease({
          appId: "stopped",
          now: now + 60_000,
        }),
      ).toBeNull();
      const restarted = await acquireAutomationSchedulerLease({
        appId: "stopped",
        now: now + 120_000,
      });
      expect(restarted).not.toBeNull();
      expect(
        await renewAutomationSchedulerLease({
          appId: "stopped",
          owner: stopped!,
          now: now + 120_001,
        }),
      ).toBe(false);
      await releaseAutomationSchedulerLease({
        appId: "stopped",
        owner: stopped!,
      });
      expect(
        await acquireAutomationSchedulerLease({
          appId: "stopped",
          now: now + 121_000,
        }),
      ).toBeNull();

      const alive = await acquireAutomationSchedulerLease({
        appId: "alive",
        now,
      });
      expect(
        await renewAutomationSchedulerLease({
          appId: "alive",
          owner: alive!,
          now: now + 60_000,
        }),
      ).toBe(true);
      expect(
        await acquireAutomationSchedulerLease({
          appId: "alive",
          now: now + 120_000,
        }),
      ).toBeNull();
      expect(
        await acquireAutomationSchedulerLease({
          appId: "alive",
          now: now + 180_000,
        }),
      ).not.toBeNull();
    });
  });
});
