// guard:allow-unscoped — isolated PostgreSQL-compatible fixtures.
import { closeDbExec, getDbExec } from "@agent-native/core/db";
import { and, eq } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as schema from "../db/schema.js";

vi.mock("../db/index.js", async () => {
  const { createGetDb } = await import("@agent-native/core/db");
  const tables = await import("../db/schema.js");
  return { getDb: createGetDb(tables), schema: tables };
});

const { getDb } = await import("../db/index.js");
const { claimLease, isLeaseLost } = await import("./recording-leases.js");
const {
  assertStitchCapacity,
  claimStitchJob,
  insertStitchJob,
  planStitchRecovery,
  pruneSettledStitchJobs,
  renewStitchLease,
  settleStitchJob,
  STITCH_DISPATCH_GRACE_MS,
  STITCH_JOB_RETENTION_MS,
  STITCH_LEASE_MS,
  STITCH_MAX_ACTIVE_PER_OWNER,
  STITCH_MAX_ACTIVE_TOTAL,
  STITCH_MAX_ATTEMPTS,
  STITCH_MAX_RUNNING,
  StitchJobSettledError,
  stitchLeaseKey,
  StitchQueueFullError,
} = await import("./stitch-job-store.js");

type StitchLease = import("./stitch-job-store.js").StitchLease;

const T0 = Date.parse("2026-11-14T12:00:00.000Z");

function createTable(table: PgTable): string {
  const config = getTableConfig(table);
  const columns = config.columns.map(
    (column) =>
      `"${column.name}" ${column.getSQLType()}${column.primary ? " PRIMARY KEY" : ""}`,
  );
  // raw-sql-ok: test DDL built from the Drizzle schema's own column names.
  return `CREATE TABLE "${config.name}" (${columns.join(", ")})`;
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  await getDbExec().execute(createTable(schema.stitchJobs));
  await getDbExec().execute(createTable(schema.recordings));
  await getDbExec().execute(
    `CREATE TABLE clips_backfill_leases (
      lease_key TEXT PRIMARY KEY,
      holder TEXT NOT NULL,
      expires_at BIGINT NOT NULL
    )`,
  );
}, 60_000);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  await getDbExec().execute("DELETE FROM clips_backfill_leases");
  await getDbExec().execute("DELETE FROM clips_stitch_jobs");
  await getDbExec().execute("DELETE FROM recordings");
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

async function queue(
  recordingId: string,
  options: { owner?: string; now?: number; status?: string } = {},
) {
  await getDbExec().execute({
    sql: "INSERT INTO recordings (id, status) VALUES (?, ?)",
    args: [recordingId, options.status ?? "processing"],
  });
  await insertStitchJob({
    recordingId,
    ownerEmail: options.owner ?? "owner@example.com",
    orgId: "org-1",
    sourceRecordingIds: ["a", "b"],
    storageProviderId: "s3",
    now: options.now ?? Date.now(),
  });
}

async function job(recordingId: string) {
  const rows = await getDb()
    .select()
    .from(schema.stitchJobs)
    .where(eq(schema.stitchJobs.recordingId, recordingId));
  if (rows.length !== 1) throw new Error(`expected the job for ${recordingId}`);
  return rows[0];
}

async function recordingStatus(recordingId: string) {
  const rows = await getDb()
    .select({ status: schema.recordings.status })
    .from(schema.recordings)
    .where(eq(schema.recordings.id, recordingId));
  return rows.map((row) => row.status);
}

async function claimed(recordingId: string): Promise<StitchLease> {
  const claim = await claimStitchJob(recordingId);
  if (!claim.claimed) throw new Error(`expected to claim ${recordingId}`);
  return claim.lease;
}

function settle(
  lease: StitchLease,
  recordingId: string,
  state: "ready" | "failed",
  error?: string,
) {
  return settleStitchJob(lease, { state, error }, (tx, held) =>
    tx
      .update(schema.recordings)
      .set({ status: state })
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          eq(schema.recordings.status, "processing"),
          held,
        ),
      )
      .returning({ id: schema.recordings.id }),
  );
}

function expire() {
  vi.setSystemTime(Date.now() + STITCH_LEASE_MS + 1);
}

describe("stitch job leases", () => {
  it("lets one worker claim a queued job and refuses a second while the lease lives", async () => {
    await queue("rec-1");
    await claimed("rec-1");
    expect(await job("rec-1")).toMatchObject({ state: "running", attempts: 1 });

    vi.setSystemTime(T0 + STITCH_LEASE_MS - 1);
    expect(await claimStitchJob("rec-1")).toMatchObject({
      claimed: false,
      reason: "leased",
    });
  });

  it("refuses the ready and failed writes of a worker whose lease ran out", async () => {
    await queue("rec-1");
    const dead = await claimed("rec-1");

    // The first worker stopped renewing; its lease ran out and a second
    // worker took the job over.
    expire();
    const next = await claimed("rec-1");
    expect(next.token).not.toBe(dead.token);
    expect(await job("rec-1")).toMatchObject({ state: "running", attempts: 2 });

    expect(await renewStitchLease(dead)).toBe(false);
    for (const state of ["ready", "failed"] as const) {
      const late = await settle(dead, "rec-1", state, "late").catch(
        (error: unknown) => error,
      );
      expect(isLeaseLost(late)).toBe(true);
    }
    expect(await job("rec-1")).toMatchObject({
      state: "running",
      lastError: null,
    });
    expect(await recordingStatus("rec-1")).toEqual(["processing"]);

    expect(await renewStitchLease(next)).toBe(true);
    await expect(settle(next, "rec-1", "ready")).resolves.toEqual([
      { id: "rec-1" },
    ]);
    expect(await job("rec-1")).toMatchObject({ state: "ready" });
    expect(await recordingStatus("rec-1")).toEqual(["ready"]);
    // A settled job is never run again.
    expire();
    expect(await claimStitchJob("rec-1")).toMatchObject({
      claimed: false,
      reason: "settled",
    });
  });

  it("keeps the job running when the recording write gives up", async () => {
    await queue("rec-1");
    const lease = await claimed("rec-1");
    await expect(
      settleStitchJob(lease, { state: "ready" }, async () => {
        throw new Error("recording changed");
      }),
    ).rejects.toThrow("recording changed");
    expect(await job("rec-1")).toMatchObject({ state: "running" });
    await settle(lease, "rec-1", "failed", "recording changed");
    expect(await job("rec-1")).toMatchObject({
      state: "failed",
      lastError: "recording changed",
    });
  });

  it("frees the lease of a late worker that finds the job settled", async () => {
    await queue("rec-1");
    await settle(await claimed("rec-1"), "rec-1", "failed", "gave up");

    const late = await claimLease(stitchLeaseKey("rec-1"), STITCH_LEASE_MS);
    if (!late) throw new Error("expected the settled job's lease to be free");
    await expect(settle(late, "rec-1", "failed", "again")).rejects.toThrow(
      StitchJobSettledError,
    );
    expect(await job("rec-1")).toMatchObject({ lastError: "gave up" });
    await expect(
      claimLease(stitchLeaseKey("rec-1"), STITCH_LEASE_MS),
    ).resolves.not.toBeNull();
  });

  it("stops after the last attempt", async () => {
    await queue("rec-1");
    for (let attempt = 1; attempt <= STITCH_MAX_ATTEMPTS; attempt += 1) {
      await claimed("rec-1");
      expire();
    }
    expect(await claimStitchJob("rec-1")).toMatchObject({
      claimed: false,
      reason: "exhausted",
    });
  });

  it("keeps a job queued while the running limit is reached", async () => {
    for (let i = 0; i <= STITCH_MAX_RUNNING; i += 1) {
      await queue(`rec-${i}`);
    }
    const first = await claimed("rec-0");
    for (let i = 1; i < STITCH_MAX_RUNNING; i += 1) {
      await claimed(`rec-${i}`);
    }
    const waiting = `rec-${STITCH_MAX_RUNNING}`;
    expect(await claimStitchJob(waiting)).toMatchObject({
      claimed: false,
      reason: "busy",
    });
    expect(await job(waiting)).toMatchObject({ state: "queued", attempts: 0 });

    // Once a slot frees up, the waiting job can start.
    await settle(first, "rec-0", "ready");
    expect(await claimStitchJob(waiting)).toMatchObject({ claimed: true });
  });
});

describe("stitch admission", () => {
  it("bounds queued and running stitches per owner", async () => {
    for (let i = 0; i < STITCH_MAX_ACTIVE_PER_OWNER; i += 1) {
      await queue(`rec-${i}`, { owner: "busy@example.com" });
    }
    await expect(assertStitchCapacity("Busy@Example.com")).rejects.toThrow(
      StitchQueueFullError,
    );
    await expect(
      assertStitchCapacity("someone-else@example.com"),
    ).resolves.toBeUndefined();

    // A settled stitch no longer counts.
    await settle(await claimed("rec-0"), "rec-0", "failed");
    await expect(
      assertStitchCapacity("busy@example.com"),
    ).resolves.toBeUndefined();
  });

  it("bounds queued and running stitches on the whole server", async () => {
    for (let i = 0; i < STITCH_MAX_ACTIVE_TOTAL; i += 1) {
      await queue(`rec-${i}`, { owner: `user-${i}@example.com` });
    }
    await expect(assertStitchCapacity("new@example.com")).rejects.toMatchObject(
      { scope: "total" },
    );
  });
});

describe("stitch recovery plan", () => {
  it("re-dispatches lost and waiting jobs up to the free slots, oldest first", async () => {
    await queue("dead", { now: T0 });
    await queue("waiting-1", { now: T0 + 1_000 });
    await queue("waiting-2", { now: T0 + 2_000 });
    await queue("fresh", { now: T0 + 60_000 });
    await claimed("dead");

    expire();
    // "fresh" was just queued; its own dispatch gets the grace period.
    expect(Date.now() - (T0 + 60_000)).toBeGreaterThan(
      STITCH_DISPATCH_GRACE_MS,
    );
    const plan = await planStitchRecovery();
    expect(plan.dispatch.map((row) => row.recordingId)).toEqual(
      ["dead", "waiting-1", "waiting-2", "fresh"].slice(0, STITCH_MAX_RUNNING),
    );
    expect(plan.exhausted).toEqual([]);
    expect(plan.orphaned).toEqual([]);
  });

  it("leaves a running job alone while its lease lives", async () => {
    await queue("live", { now: T0 });
    await claimed("live");
    vi.setSystemTime(T0 + STITCH_LEASE_MS - 1);
    const plan = await planStitchRecovery();
    expect(plan.dispatch).toEqual([]);
  });

  it("leaves a job alone during its dispatch grace period", async () => {
    await queue("rec-1", { now: T0 });
    const plan = await planStitchRecovery(T0 + STITCH_DISPATCH_GRACE_MS - 1);
    expect(plan.dispatch).toEqual([]);
  });

  it("reports jobs out of attempts and jobs whose recording is gone", async () => {
    await queue("spent");
    for (let attempt = 1; attempt <= STITCH_MAX_ATTEMPTS; attempt += 1) {
      await claimed("spent");
      expire();
    }
    await queue("deleted", { now: T0, status: "failed" });

    const plan = await planStitchRecovery();
    expect(plan.exhausted.map((row) => row.recordingId)).toEqual(["spent"]);
    expect(plan.orphaned.map((row) => row.recordingId)).toEqual(["deleted"]);
    expect(plan.dispatch).toEqual([]);
  });

  it("prunes settled jobs after the retention window", async () => {
    await queue("old");
    await settle(await claimed("old"), "old", "ready");
    await queue("active");
    expect(await pruneSettledStitchJobs(T0 + STITCH_JOB_RETENTION_MS - 1)).toBe(
      0,
    );
    expect(await pruneSettledStitchJobs(T0 + STITCH_JOB_RETENTION_MS + 1)).toBe(
      1,
    );
    expect(await job("active")).toMatchObject({ state: "queued" });
  });
});
