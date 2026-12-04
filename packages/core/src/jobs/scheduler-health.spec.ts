import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  ready: vi.fn(async () => undefined),
}));

vi.mock("../db/client.js", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));

vi.mock("../db/store-registry.js", () => ({
  defineStore: () => ({ ready: mocks.ready }),
}));

const {
  acquireAutomationSchedulerLease,
  recordAutomationSchedulerHealth,
  AUTOMATION_SCHEDULER_LEASE_MS,
} = await import("./scheduler-health.js");

function statement(): { text: string; args: unknown[] } {
  expect(mocks.execute).toHaveBeenCalledTimes(1);
  const [sent] = mocks.execute.mock.calls[0] as [
    { sql: string; args: unknown[] },
  ];
  return { text: sent.sql.replace(/\s+/g, " ").trim(), args: sent.args };
}

beforeEach(() => {
  mocks.execute.mockReset();
  mocks.ready.mockClear();
  vi.useFakeTimers();
  vi.setSystemTime(5_000);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("acquireAutomationSchedulerLease", () => {
  it("claims the lease in one statement that only replaces a free or expired lease", async () => {
    mocks.execute.mockResolvedValue({ rows: [], rowsAffected: 1 });

    const owner = await acquireAutomationSchedulerLease({
      appId: " mail ",
      now: 1_000,
    });

    expect(owner).toEqual(expect.any(String));
    expect(mocks.ready).toHaveBeenCalledTimes(1);
    const { text, args } = statement();
    expect(text).toBe(
      "INSERT INTO automation_scheduler_health (id, app_id, org_id, last_checked_at, last_dispatched_at, last_error, runtime, updated_at, lease_owner, lease_expires_at) VALUES (?, ?, NULL, NULL, NULL, NULL, 'recurring-jobs', ?, ?, ?) ON CONFLICT (id) DO UPDATE SET lease_owner = excluded.lease_owner, lease_expires_at = excluded.lease_expires_at, updated_at = excluded.updated_at WHERE automation_scheduler_health.lease_owner IS NULL OR automation_scheduler_health.lease_expires_at IS NULL OR automation_scheduler_health.lease_expires_at <= ?",
    );
    expect(args).toEqual([
      "mail:global",
      "mail",
      1_000,
      owner,
      1_000 + AUTOMATION_SCHEDULER_LEASE_MS,
      1_000,
    ]);
  });

  it("reports no lease when another scheduler still holds it", async () => {
    mocks.execute.mockResolvedValue({ rows: [], rowsAffected: 0 });
    expect(await acquireAutomationSchedulerLease({ now: 1_000 })).toBeNull();
    expect(statement().args[0]).toBe("default:global");
  });

  it("reports no lease when the database does not say a row changed", async () => {
    mocks.execute.mockResolvedValue({ rows: [] });
    expect(await acquireAutomationSchedulerLease({ now: 1_000 })).toBeNull();
  });
});

describe("recordAutomationSchedulerHealth", () => {
  it("writes one upsert that keeps the earlier dispatch time and runtime when none is given", async () => {
    mocks.execute.mockResolvedValue({ rows: [], rowsAffected: 1 });

    await recordAutomationSchedulerHealth({});

    expect(mocks.ready).toHaveBeenCalledTimes(1);
    const { text, args } = statement();
    expect(text).toBe(
      "INSERT INTO automation_scheduler_health (id, app_id, org_id, last_checked_at, last_dispatched_at, last_error, runtime, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET last_checked_at = excluded.last_checked_at, last_dispatched_at = COALESCE(excluded.last_dispatched_at, automation_scheduler_health.last_dispatched_at), last_error = excluded.last_error, runtime = COALESCE(excluded.runtime, automation_scheduler_health.runtime), updated_at = excluded.updated_at",
    );
    expect(args).toEqual([
      "default:global",
      "default",
      null,
      5_000,
      null,
      null,
      null,
      5_000,
    ]);
  });

  it("binds the scope, times, runtime and a bounded error", async () => {
    mocks.execute.mockResolvedValue({ rows: [], rowsAffected: 1 });

    await recordAutomationSchedulerHealth({
      appId: "mail",
      orgId: "acme",
      checkedAt: 4_000,
      dispatchedAt: 4_500,
      error: "x".repeat(600),
      runtime: "netlify",
    });

    expect(statement().args).toEqual([
      "mail:acme",
      "mail",
      "acme",
      4_000,
      4_500,
      "x".repeat(500),
      "netlify",
      5_000,
    ]);
  });
});
