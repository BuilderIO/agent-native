import { appStateSessionIdForUser } from "@agent-native/core/application-state";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  appStateCompareAndSet: vi.fn(),
  appStateGet: vi.fn(),
  exportRun: vi.fn(),
  runWithRequestContext: vi.fn(),
  writeAppState: vi.fn(),
}));

vi.mock("@agent-native/core/application-state", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/application-state")
  >()),
  appStateCompareAndSet: mocks.appStateCompareAndSet,
  appStateGet: mocks.appStateGet,
  writeAppState: mocks.writeAppState,
}));

vi.mock("@agent-native/core/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/db")>()),
  getDbExec: () => ({ execute: mocks.execute }),
}));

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

function usePgliteQueries(db: PGlite) {
  mocks.execute.mockImplementation(({ sql, args }) => {
    let parameter = 0;
    return db.query(
      sql.replace(/\?/g, () => "$" + ++parameter),
      args,
    );
  });
}

describe("Brain export recovery sweep", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.exportRun.mockReset();
    mocks.appStateCompareAndSet.mockResolvedValue(true);
    mocks.runWithRequestContext.mockImplementation(
      async (_context, callback: () => Promise<unknown>) => callback(),
    );
  });

  it.each([null, "  ", " org-example ", "__legacy__"])(
    "does not open a retry context without an organization (%s)",
    async (orgId) => {
      const row = {
        id: "personal",
        owner_email: "owner@example.test",
        org_id: orgId,
        edits_json: "{}",
        session_id: "owner@example.test",
        value: JSON.stringify({
          recordingId: "personal",
          status: "pending",
          attempts: 0,
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      };
      mocks.execute
        .mockResolvedValueOnce({ rows: [row] })
        .mockResolvedValueOnce({ rows: [row] });
      await runBrainExportSweepOnce();
      expect(mocks.runWithRequestContext).not.toHaveBeenCalled();
      expect(mocks.exportRun).not.toHaveBeenCalled();
      expect(mocks.writeAppState).not.toHaveBeenCalled();
    },
  );

  it("bounds pending work and records an attempt when an item throws", async () => {
    mocks.execute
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
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "recording-1",
            session_id: appStateSessionIdForUser(
              "person@example.com",
              "org-example",
            ),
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

    expect(mocks.execute).toHaveBeenNthCalledWith(1, {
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
    expect(mocks.execute).toHaveBeenNthCalledWith(3, {
      sql: expect.stringContaining("ORDER BY application_state.updated_at ASC"),
      args: [
        "clips-brain-export-",
        '%"status":"pending"%',
        '%"status":"failed"%',
        20,
        0,
      ],
    });
    expect(mocks.appStateCompareAndSet).toHaveBeenCalledWith(
      appStateSessionIdForUser("person@example.com", "org-example"),
      "clips-brain-export-recent-recording",
      null,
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

  it("migrates the exact legacy receipt and advances the scoped retry after it throws", async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    const legacySessionId = "Person@example.test";
    const scopedSessionId = appStateSessionIdForUser(
      legacySessionId,
      "org-example",
    );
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
        legacySessionId,
        key,
        JSON.stringify({
          recordingId: "one",
          status: "failed",
          attempts: 2,
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      ]);
      usePgliteQueries(db);
      mocks.appStateCompareAndSet.mockImplementation(
        async (sessionId, stateKey, expected, value) => {
          const result =
            expected === null
              ? await db.query(
                  "INSERT INTO application_state VALUES ($1,$2,$3,1) ON CONFLICT (session_id,key) DO NOTHING",
                  [sessionId, stateKey, JSON.stringify(value)],
                )
              : await db.query(
                  "DELETE FROM application_state WHERE session_id=$1 AND key=$2 AND value::jsonb=$3::jsonb",
                  [sessionId, stateKey, JSON.stringify(expected)],
                );
          return result.affectedRows === 1;
        },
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
        if (!context) throw new Error("Missing test request scope");
        expect(context.orgId).toBe("org-example");
        await db.query(
          "INSERT INTO application_state VALUES ($1,$2,$3,1) ON CONFLICT (session_id,key) DO UPDATE SET value=excluded.value",
          [
            appStateSessionIdForUser(context.userEmail, context.orgId),
            stateKey,
            JSON.stringify(value),
          ],
        );
      });
      mocks.exportRun.mockRejectedValue(new Error("synthetic failure"));
      await runBrainExportSweepOnce();
      expect(mocks.exportRun).not.toHaveBeenCalled();
      await runBrainExportSweepOnce();
      await runBrainExportSweepOnce();
      const { rows } = await db.query(
        "SELECT session_id, key, value::json->>'attempts' AS attempts FROM application_state",
      );
      expect(rows).toEqual([
        { session_id: scopedSessionId, key, attempts: "3" },
      ]);
      expect(mocks.exportRun).toHaveBeenCalledExactlyOnceWith({
        recordingId: "one",
        retryAttempt: 3,
      });
    } finally {
      mocks.execute.mockReset();
      mocks.writeAppState.mockReset();
      mocks.appStateCompareAndSet.mockReset();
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
            WHEN cohort = 'settled' THEN '{}'
            WHEN i > 20 THEN '{"trims":[{"startMs":0,"endMs":2,"excluded":false}]}'
            WHEN i % 2 = 0 THEN '{"trims":[{"startMs":0,"endMs":2,"excluded":true}]}'
            ELSE '{'
          END,
          'ready', NULL,
          (now() - i * CASE WHEN cohort = 'settled' THEN interval '1 second' ELSE interval '1 minute' END)::text
        FROM generate_series(1, 45) AS i
        CROSS JOIN (VALUES ('seed'), ('retry'), ('settled')) AS cohorts(cohort);
        UPDATE recordings SET org_id = NULL, edits_json='{}' WHERE id='retry1';
        INSERT INTO recording_transcripts
          SELECT id, 'ready', 'Synthetic text' FROM recordings;
      `);
      await db.query(
        `INSERT INTO application_state
         SELECT $1, 'clips-brain-export-' || id,
           replace(json_build_object(
             'recordingId', id, 'status',
             CASE WHEN id LIKE 'retry%' THEN 'failed' ELSE 'exported' END, 'attempts', 2,
             'updatedAt', '2026-01-01T00:00:00Z'
           )::jsonb::text, ': ', ':'), regexp_replace(id, '[^0-9]', '', 'g')::integer
         FROM recordings WHERE id LIKE 'retry%' OR id LIKE 'settled%'`,
        [appStateSessionIdForUser("person@example.com", "org-example")],
      );
      usePgliteQueries(db);
      mocks.exportRun.mockResolvedValue({ status: "exported" });
      await runBrainExportSweepOnce();
      expect(
        mocks.appStateCompareAndSet.mock.calls.map(
          ([, , , state]) => state.recordingId,
        ),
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
      mocks.appStateCompareAndSet.mockClear();
      await runBrainExportSweepOnce();
      await runBrainExportSweepOnce();
      expect(mocks.exportRun).not.toHaveBeenCalled();
      expect(mocks.writeAppState).not.toHaveBeenCalled();
      expect(mocks.appStateCompareAndSet).not.toHaveBeenCalled();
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
      mocks.execute.mockReset();
      await db.close();
    }
  });

  it("moves a verified legacy marker into its owner's persisted organization", async () => {
    const pending = {
      recordingId: "recording-1",
      status: "pending",
      attempts: 0,
      updatedAt: "2026-07-22T00:00:00.000Z",
      nextAttemptAt: "2026-07-22T00:00:00.000Z",
    };
    mocks.execute.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [
        {
          id: "recording-1",
          session_id: "person@example.com",
          owner_email: "person@example.com",
          org_id: "org-example",
          edits_json: "{}",
          value: JSON.stringify(pending),
        },
      ],
    });

    await runBrainExportSweepOnce();

    expect(mocks.exportRun).not.toHaveBeenCalled();
    expect(mocks.appStateCompareAndSet).toHaveBeenNthCalledWith(
      1,
      appStateSessionIdForUser("person@example.com", "org-example"),
      "clips-brain-export-recording-1",
      null,
      pending,
    );
    expect(mocks.appStateCompareAndSet).toHaveBeenNthCalledWith(
      2,
      "person@example.com",
      "clips-brain-export-recording-1",
      pending,
      null,
    );
  });

  it("never exports from another org's state row for the same owner and recording", async () => {
    const pending = JSON.stringify({
      recordingId: "recording-1",
      status: "pending",
      attempts: 0,
      updatedAt: "2026-07-22T00:00:00.000Z",
      nextAttemptAt: "2026-07-22T00:00:00.000Z",
    });
    mocks.execute.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({
      rows: [
        {
          id: "recording-1",
          session_id: appStateSessionIdForUser(
            "person@example.com",
            "org-other",
          ),
          owner_email: "person@example.com",
          org_id: "org-example",
          edits_json: "{}",
          value: pending,
        },
        {
          id: "recording-1",
          session_id: "person@example.com",
          owner_email: "person@example.com",
          org_id: "org-example",
          edits_json: "{}",
          value: pending,
        },
      ],
    });

    await runBrainExportSweepOnce();

    expect(mocks.exportRun).not.toHaveBeenCalled();
    expect(mocks.writeAppState).not.toHaveBeenCalled();
    expect(mocks.appStateCompareAndSet).toHaveBeenCalledTimes(2);
  });

  it("discovers exports by owner and scope and preserves a receipt created during discovery", async () => {
    const { getDatabaseUrl, getDbExec, closeDbExec } = await vi.importActual<
      typeof import("@agent-native/core/db")
    >("@agent-native/core/db");
    const { appStateGet, appStatePut, appStateCompareAndSet } =
      await vi.importActual<
        typeof import("@agent-native/core/application-state")
      >("@agent-native/core/application-state");
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    try {
      expect(getDatabaseUrl()).toBe("pglite:memory");
      const db = getDbExec();
      const owner = "owner@example.test";
      const org = "org-example";
      const scoped = appStateSessionIdForUser(owner, org);
      const key = (id: string) => `clips-brain-export-${id}`;
      const ids = [
        "fresh",
        "foreign-owner",
        "foreign-org",
        "legacy",
        "completed",
        "racing",
      ];
      await db.execute(`CREATE TABLE recordings (
        id text PRIMARY KEY, owner_email text, org_id text, edits_json text,
        status text, trashed_at text, created_at text
      )`);
      await db.execute(`CREATE TABLE recording_transcripts (
        recording_id text, status text, full_text text
      )`);
      for (const id of ids) {
        await db.execute({
          sql: "INSERT INTO recordings VALUES ($1,$2,$3,'{}','ready',NULL,$4)",
          args: [id, owner, org, new Date().toISOString()],
        });
        await db.execute({
          sql: "INSERT INTO recording_transcripts VALUES ($1,'ready','Synthetic text')",
          args: [id],
        });
      }
      const foreignOwner = appStateSessionIdForUser("other@example.test", org);
      const foreignOrg = appStateSessionIdForUser(owner, "org-other");
      const legacy = " Owner@EXAMPLE.test ";
      const pending = (id: string) => ({
        recordingId: id,
        status: "pending",
        attempts: 7,
        updatedAt: "2026-01-01T00:00:00Z",
      });
      const completed = (id: string) => ({
        ...pending(id),
        status: "exported",
      });
      await appStatePut(
        foreignOwner,
        key("foreign-owner"),
        pending("foreign-owner"),
      );
      await appStatePut(foreignOrg, key("foreign-org"), pending("foreign-org"));
      await appStatePut(legacy, key("legacy"), completed("legacy"));
      await appStatePut(scoped, key("completed"), completed("completed"));

      const publishPeerReceipt = async (stateKey: string) => {
        if (stateKey === key("racing")) {
          await appStatePut(scoped, stateKey, completed("racing"));
        }
      };
      mocks.execute.mockImplementation((statement) => db.execute(statement));
      mocks.writeAppState.mockImplementation(async (stateKey, value) => {
        await publishPeerReceipt(stateKey);
        await appStatePut(scoped, stateKey, value);
      });
      mocks.appStateCompareAndSet.mockImplementation(
        async (session, stateKey, expected, value) => {
          await publishPeerReceipt(stateKey);
          return appStateCompareAndSet(session, stateKey, expected, value);
        },
      );

      await runBrainExportSweepOnce();

      expect.soft(await appStateGet(scoped, key("fresh"))).toMatchObject({
        status: "pending",
        attempts: 0,
      });
      for (const [id, foreignSession] of [
        ["foreign-owner", foreignOwner],
        ["foreign-org", foreignOrg],
      ] as const) {
        expect
          .soft(await appStateGet(foreignSession, key(id)))
          .toEqual(pending(id));
        expect.soft(await appStateGet(scoped, key(id))).toMatchObject({
          status: "pending",
          attempts: 0,
        });
      }
      expect
        .soft(await appStateGet(legacy, key("legacy")))
        .toEqual(completed("legacy"));
      expect.soft(await appStateGet(scoped, key("legacy"))).toBeNull();
      expect
        .soft(await appStateGet(scoped, key("completed")))
        .toEqual(completed("completed"));
      expect
        .soft(await appStateGet(scoped, key("racing")))
        .toEqual(completed("racing"));
      expect(mocks.exportRun.mock.calls.flat()).toEqual(
        expect.arrayContaining(
          ["fresh", "foreign-owner", "foreign-org"].map((recordingId) => ({
            recordingId,
            retryAttempt: 1,
          })),
        ),
      );
      expect(mocks.exportRun).toHaveBeenCalledTimes(3);
    } finally {
      mocks.execute.mockReset();
      mocks.writeAppState.mockReset();
      mocks.appStateCompareAndSet.mockReset();
      await closeDbExec();
      vi.unstubAllEnvs();
    }
  });
});
