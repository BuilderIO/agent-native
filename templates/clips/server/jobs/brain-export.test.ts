import type { DbExec } from "@agent-native/core/db";
import {
  beforeAll,
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  fetchPage: vi.fn(),
  local: vi.fn(),
  exportRun: vi.fn(),
  runWithRequestContext: vi.fn(),
  writeAppState: vi.fn(),
}));

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: mocks.writeAppState,
}));

vi.mock(import("@agent-native/core/db"), async (importOriginal) => {
  const db = await importOriginal();
  return {
    ...db,
    getDbExec: (): DbExec => ({
      execute: async () => {
        throw new Error("Discovery query outside transaction");
      },
      transaction: async (fn) =>
        fn({
          execute: (q) =>
            typeof q === "string" ? mocks.local(q) : mocks.fetchPage(q),
        }),
    }),
  };
});

vi.mock("@agent-native/core/server", () => ({
  runWithRequestContext: mocks.runWithRequestContext,
}));

vi.mock("../../actions/export-to-brain.js", () => ({
  default: { run: mocks.exportRun },
}));

vi.mock("../lib/upload-lease.js", () => ({
  reapExpiredUploads: vi.fn(),
}));

vi.mock("../lib/rich-track-recovery.js", () => ({
  recoverIdleTrackUploads: vi.fn(),
}));

import { runBrainExportSweepOnce } from "./brain-export.js";

function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("Brain export recovery sweep", () => {
  const core = vi.importActual<typeof import("@agent-native/core/db")>(
    "@agent-native/core/db",
  );

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    await (
      await core
    )
      .getDbExec()
      .execute(
        "CREATE TABLE clips_backfill_leases (lease_key text PRIMARY KEY, holder text, expires_at bigint)",
      );
  });

  afterAll(async () => {
    await (await core).closeDbExec();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.runWithRequestContext.mockImplementation(
      async (_context, callback: () => Promise<unknown>) => callback(),
    );
  });

  it.each([null, "  "])(
    "does not open a retry context without an organization (%s)",
    async (orgId) => {
      const row = {
        id: "personal",
        owner_email: "owner@example.test",
        org_id: orgId,
        edits_json: "{}",
        value: JSON.stringify({
          recordingId: "personal",
          status: "pending",
          attempts: 0,
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      };
      mocks.fetchPage
        .mockResolvedValueOnce({ rows: [row] })
        .mockResolvedValueOnce({ rows: [row] });
      await runBrainExportSweepOnce();
      expect(mocks.runWithRequestContext).not.toHaveBeenCalled();
      expect(mocks.exportRun).not.toHaveBeenCalled();
      expect(mocks.writeAppState).not.toHaveBeenCalled();
    },
  );

  it("admits one sweep across workers and releases on failure without stealing a successor's lease", async () => {
    const db = (await core).getDbExec();
    const entered = barrier();
    const finish = barrier();
    let scans = 0;
    try {
      mocks.fetchPage.mockImplementation(async () => {
        scans++;
        if (scans === 1) {
          entered.resolve();
          await finish.promise;
          throw new Error("synthetic discovery failure");
        }
        return { rows: [] };
      });
      const first = runBrainExportSweepOnce();
      await entered.promise;
      await Promise.all(
        Array.from({ length: 8 }, () => runBrainExportSweepOnce()),
      );
      const concurrentScans = scans;
      finish.resolve();
      await expect(first).rejects.toThrow("synthetic discovery failure");
      expect(concurrentScans).toBe(1);
      expect(
        (await db.execute("SELECT holder FROM clips_backfill_leases")).rows,
      ).toEqual([]);
      await db.execute(
        "INSERT INTO clips_backfill_leases VALUES ('brain-export', 'dead', 0)",
      );
      await runBrainExportSweepOnce();
      expect(scans).toBe(3);
      expect(mocks.local).toHaveBeenCalledTimes(3);
      expect(mocks.local).toHaveBeenCalledWith(
        "SET LOCAL max_parallel_workers_per_gather = 0",
      );
      expect(
        (await db.execute("SELECT holder FROM clips_backfill_leases")).rows,
      ).toEqual([]);
      mocks.fetchPage.mockImplementation(async () => {
        await db.execute(
          "UPDATE clips_backfill_leases SET holder = 'new-worker'",
        );
        return { rows: [] };
      });
      await expect(runBrainExportSweepOnce()).rejects.toThrow(/lease/i);
      expect(
        (await db.execute("SELECT holder FROM clips_backfill_leases")).rows,
      ).toEqual([{ holder: "new-worker" }]);
    } finally {
      finish.resolve();
      mocks.fetchPage.mockReset();
      await db.execute("DELETE FROM clips_backfill_leases");
    }
  });

  it("keeps a slow export exclusive and leaves a successor's receipt alone after takeover", async () => {
    const db = (await core).getDbExec();
    const pending = (id: string) => ({
      id,
      owner_email: "owner@example.test",
      session_id: "owner@example.test",
      org_id: "org-example",
      edits_json: "{}",
      value: JSON.stringify({
        recordingId: id,
        status: "pending",
        attempts: 0,
        updatedAt: "2026-01-01T00:00:00Z",
      }),
    });
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      mocks.fetchPage
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [pending("one"), pending("two")] })
        .mockResolvedValue({ rows: [] });
      mocks.exportRun.mockImplementationOnce(async () => {
        for (let minute = 0; minute < 6; minute++) {
          await vi.advanceTimersByTimeAsync(60_000);
          // Drain the heartbeat on the same PGlite connection.
          await db.execute("SELECT 1");
        }
        await runBrainExportSweepOnce();
        await db.execute(
          "UPDATE clips_backfill_leases SET holder = 'successor' WHERE lease_key = 'brain-export'",
        );
        throw new Error("synthetic export failure");
      });
      await expect(runBrainExportSweepOnce()).rejects.toThrow(/lease/i);
      expect(mocks.fetchPage).toHaveBeenCalledTimes(2);
      expect(mocks.exportRun).toHaveBeenCalledOnce();
      expect(mocks.writeAppState).not.toHaveBeenCalled();
      expect(
        (await db.execute("SELECT holder FROM clips_backfill_leases")).rows,
      ).toEqual([{ holder: "successor" }]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
      mocks.fetchPage.mockReset();
      await db.execute("DELETE FROM clips_backfill_leases");
    }
  });

  it("bounds pending work and records an attempt when an item throws", async () => {
    mocks.fetchPage
      .mockResolvedValueOnce({
        rows: [
          {
            id: "recent-recording",
            edits_json: "{}",
            owner_email: "person@example.com",
            org_id: "org-example",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "recording-1",
            session_id: "person@example.com",
            owner_email: "person@example.com",
            org_id: "org-example",
            edits_json: "{}",
            value: JSON.stringify({
              recordingId: "recording-1",
              status: "pending",
              attempts: 0,
              updatedAt: "2026-07-22T00:00:00.000Z",
              nextAttemptAt: "2026-07-22T00:00:00.000Z",
            }),
          },
        ],
      });
    mocks.exportRun.mockRejectedValue(new Error("unexpected failure"));

    await runBrainExportSweepOnce();

    expect(mocks.fetchPage).toHaveBeenNthCalledWith(1, {
      sql: expect.stringContaining("NOT EXISTS"),
      args: [
        "ready",
        expect.any(String),
        "ready",
        "clips-brain-export-",
        20,
        0,
      ],
    });
    // raw-sql-ok: This matcher checks the ordering of the captured statement.
    expect(mocks.fetchPage).toHaveBeenNthCalledWith(2, {
      sql: expect.stringContaining("ORDER BY application_state.updated_at ASC"),
      args: [
        "clips-brain-export-",
        '%"status":"pending"%',
        '%"status":"failed"%',
        20,
        0,
      ],
    });
    expect(mocks.writeAppState).toHaveBeenCalledWith(
      "clips-brain-export-recent-recording",
      expect.objectContaining({
        recordingId: "recent-recording",
        status: "pending",
        attempts: 0,
      }),
    );
    expect(mocks.exportRun).toHaveBeenCalledWith({
      recordingId: "recording-1",
      retryAttempt: 1,
    });
    expect(mocks.writeAppState).toHaveBeenCalledWith(
      "clips-brain-export-recording-1",
      expect.objectContaining({
        status: "failed",
        attempts: 1,
        reason: "brain-export-worker-failed",
        nextAttemptAt: expect.any(String),
      }),
    );
  });

  it("advances the exact existing receipt after an owner-matched retry throws", async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    const sessionId = "Person@example.test";
    const key = "clips-brain-export-one";
    try {
      await db.exec(`
        CREATE TABLE recordings (id text, owner_email text, org_id text, edits_json text, status text, trashed_at text, created_at text);
        CREATE TABLE recording_transcripts (recording_id text, status text, full_text text);
        CREATE TABLE application_state (session_id text, key text, value text, updated_at integer, PRIMARY KEY(session_id, key));
        INSERT INTO recordings VALUES ('one','person@example.test','org-example','{}','ready',NULL,now()::text);
        INSERT INTO recording_transcripts VALUES ('one','ready','Synthetic text');
      `);
      await db.query("INSERT INTO application_state VALUES ($1,$2,$3,0)", [
        sessionId,
        key,
        JSON.stringify({
          recordingId: "one",
          status: "failed",
          attempts: 2,
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      ]);
      mocks.fetchPage.mockImplementation(({ sql, args }) =>
        db.query(sql, args),
      );
      let context: { userEmail: string; orgId: string } | undefined;
      mocks.runWithRequestContext.mockImplementation(async (scope, run) => {
        context = scope;
        try {
          return await run();
        } finally {
          context = undefined;
        }
      });
      mocks.writeAppState.mockImplementation(async (stateKey, value) => {
        expect(context?.orgId).toBe("org-example");
        await db.query(
          "INSERT INTO application_state VALUES ($1,$2,$3,1) ON CONFLICT (session_id,key) DO UPDATE SET value=excluded.value",
          [context?.userEmail, stateKey, JSON.stringify(value)],
        );
      });
      mocks.exportRun.mockRejectedValue(new Error("synthetic failure"));
      await runBrainExportSweepOnce();
      await runBrainExportSweepOnce();
      const { rows } = await db.query(
        "SELECT session_id, key, value::json->>'attempts' AS attempts FROM application_state",
      );
      expect(rows).toEqual([{ session_id: sessionId, key, attempts: "3" }]);
      expect(mocks.exportRun).toHaveBeenCalledExactlyOnceWith({
        recordingId: "one",
        retryAttempt: 3,
      });
    } finally {
      mocks.fetchPage.mockReset();
      mocks.writeAppState.mockReset();
      await db.close();
    }
  });

  it("scans beyond held pages before applying both work limits", async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE TABLE recordings (
          id text PRIMARY KEY, owner_email text, org_id text, edits_json text,
          status text, trashed_at text, created_at text
        );
        CREATE TABLE recording_transcripts (
          recording_id text, status text, full_text text
        );
        CREATE TABLE application_state (
          session_id text, key text, value text, updated_at integer
        );
        INSERT INTO recordings
        SELECT cohort || i, 'person@example.com', 'org-example',
          CASE
            WHEN i > 20 THEN '{"trims":[{"startMs":0,"endMs":2,"excluded":false}]}'
            WHEN i % 2 = 0 THEN '{"trims":[{"startMs":0,"endMs":2,"excluded":true}]}'
            ELSE '{'
          END,
          'ready', NULL, (now() - i * interval '1 minute')::text
        FROM generate_series(1, 45) AS i
        CROSS JOIN (VALUES ('seed'), ('retry')) AS cohorts(cohort);
        UPDATE recordings SET org_id = NULL, edits_json='{}' WHERE id='retry1';
        INSERT INTO recording_transcripts
          SELECT id, 'ready', 'Synthetic text' FROM recordings;
        INSERT INTO application_state
        SELECT owner_email, 'clips-brain-export-' || id,
          json_build_object(
            'recordingId', id, 'status', 'failed', 'attempts', 2,
            'updatedAt', '2026-01-01T00:00:00Z'
          )::jsonb::text, substring(id from 6)::integer
        FROM recordings WHERE id LIKE 'retry%';
        UPDATE application_state SET value = replace(value, ': ', ':');
      `);
      mocks.fetchPage.mockImplementation(({ sql, args }) =>
        db.query(sql, args),
      );
      mocks.exportRun.mockResolvedValue({ status: "exported" });
      await runBrainExportSweepOnce();
      expect(
        mocks.writeAppState.mock.calls.map(([, state]) => state.recordingId),
      ).toEqual(Array.from({ length: 20 }, (_, i) => "seed" + (i + 21)));
      expect(mocks.exportRun.mock.calls.map(([args]) => args)).toEqual(
        [21, 22, 23, 24].map((i) => ({
          recordingId: "retry" + i,
          retryAttempt: 3,
        })),
      );
      // Leave a single pending item and exercise the real sweep query twice
      // on each side of undo, including the completed receipt on the last pass.
      await db.exec(`
        UPDATE recordings SET status='archived' WHERE id <> 'retry2';
        UPDATE application_state SET value='{"recordingId":"retry2","status":"pending","attempts":0,"updatedAt":"2026-01-01T00:00:00Z"}'
          WHERE key='clips-brain-export-retry2';
      `);
      mocks.exportRun.mockClear();
      mocks.writeAppState.mockClear();
      await runBrainExportSweepOnce();
      await runBrainExportSweepOnce();
      expect(mocks.exportRun).not.toHaveBeenCalled();
      expect(mocks.writeAppState).not.toHaveBeenCalled();
      await db.exec("UPDATE recordings SET edits_json='{}' WHERE id='retry2'");
      mocks.exportRun.mockImplementationOnce(async () => {
        await db.exec(
          `UPDATE application_state SET value=replace(value, '"pending"', '"exported"') WHERE key='clips-brain-export-retry2'`,
        );
        return { status: "exported" };
      });
      await runBrainExportSweepOnce();
      await runBrainExportSweepOnce();
      expect(mocks.exportRun).toHaveBeenCalledExactlyOnceWith({
        recordingId: "retry2",
        retryAttempt: 1,
      });
    } finally {
      mocks.fetchPage.mockReset();
      await db.close();
    }
  });
});
