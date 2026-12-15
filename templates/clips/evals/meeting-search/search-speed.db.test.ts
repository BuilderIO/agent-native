// guard:allow-unscoped — isolated PostgreSQL-compatible fixtures.
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { ensureReviewTables } from "@agent-native/core/review";
import { prepareSearchIndex } from "@agent-native/core/search";
import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/*
 * How long recording search takes over a library of hour-long calls, by
 * scanning every transcript as Clips did before the core index and through
 * the index. Words only: meaning search adds one embedding call either way.
 * Runs with CLIPS_SEARCH_SPEED=1, on DATABASE_URL when it names a database,
 * else on PGlite. See README.md.
 */

const RUN = process.env.CLIPS_SEARCH_SPEED === "1";
const RECORDINGS = Number(process.env.CLIPS_SEARCH_SPEED_RECORDINGS ?? 2000);
/** About an hour of talk: 360 segments of about 150 characters. */
const SEGMENTS = 360;
const RUNS = 5;
const ORG = "org-speed";
const OWNER = "owner@speed.example";

const scan = vi.hoisted(() => ({ forced: false }));
vi.mock("../../server/lib/search-lanes.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../server/lib/search-lanes.js")>();
  return {
    ...actual,
    indexedWordSearch: (...args: Parameters<typeof actual.indexedWordSearch>) =>
      scan.forced
        ? Promise.resolve({ ready: false, reason: "index-not-ready" } as const)
        : actual.indexedWordSearch(...args),
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `clips-search-speed-${process.pid}-${Date.now()}.pglite`,
);

/** A small seeded generator, so every run searches the same library. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

const WORDS =
  "the team said we should look at numbers next week before customers ask about shipping and the warehouse plan because support needs time to review every order while finance checks the budget then marketing wants a launch date so engineering can estimate the work for the new release and sales will follow up with accounts that asked for pricing details".split(
    " ",
  );

/** One segment of made-up talk, with a rare word now and then. */
function sentence(next: () => number, index: number, recording: number) {
  const words = Array.from(
    { length: 24 },
    () => WORDS.at(Math.floor(next() * WORDS.length)) ?? "",
  );
  // Each rare word is said in about one call in a hundred, mid-call.
  if (index === 180 && recording % 100 === 7) words[5] = "zeppelin";
  if (index === 200 && recording % 250 === 11) words[9] = "marmalade";
  return `${words.join(" ")}.`;
}

type Runnable = {
  run: (
    args: Record<string, unknown>,
    ctx?: unknown,
  ) => Promise<{ results: { id: string }[] }>;
};

// oracle-change: a manual eval, run by hand as the README says, never in CI
describe.skipIf(!RUN)("recording search speed", () => {
  let searchRecordings: Runnable;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.startsWith("postgres")) {
      process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
    }
    const { getDb, schema } = await import("../../server/db/index.js");
    const indexes = await import("../../server/db/search.js");
    searchRecordings = (await import("../../actions/search-recordings.js"))
      .default as never;
    const dbPlugin = (await import("../../server/plugins/db.js")).default;
    await dbPlugin(undefined as never);
    await ensureReviewTables();
    await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL,
      created_at BIGINT NOT NULL, identity_authority TEXT, identity_id TEXT
    )`);
    await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
      id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL,
      role TEXT NOT NULL, joined_at BIGINT NOT NULL,
      federation_removal_pending_at BIGINT
    )`);
    await getDbExec().execute({
      sql: `INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, 'Speed', ?, 0) ON CONFLICT DO NOTHING`,
      args: [ORG, OWNER],
    });
    await getDbExec().execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ('m1', ?, ?, 'member', 0) ON CONFLICT DO NOTHING`,
      args: [ORG, OWNER],
    });

    const next = random(42);
    const at = "2026-11-02T15:00:00.000Z";
    const started = Date.now();
    for (let batch = 0; batch < RECORDINGS; batch += 50) {
      const recordings = [];
      const transcripts = [];
      for (let n = batch; n < Math.min(RECORDINGS, batch + 50); n += 1) {
        const segments = Array.from({ length: SEGMENTS }, (_, index) => ({
          startMs: index * 10_000,
          endMs: (index + 1) * 10_000,
          text: sentence(next, index, n),
        }));
        recordings.push({
          id: `rec-${n}`,
          organizationId: "workspace-speed",
          orgId: ORG,
          ownerEmail: OWNER,
          visibility: "org",
          title: `Weekly call ${n}`,
          description: "",
          kind: "video",
          createdAt: at,
          updatedAt: at,
        });
        transcripts.push({
          recordingId: `rec-${n}`,
          ownerEmail: OWNER,
          segmentsJson: JSON.stringify(segments),
          fullText: segments.map((segment) => segment.text).join(" "),
          status: "ready",
          createdAt: at,
          updatedAt: at,
        });
      }
      await getDb()
        .insert(schema.recordings)
        .values(recordings as never);
      await getDb()
        .insert(schema.recordingTranscripts)
        .values(transcripts as never);
    }
    console.log(
      `Seeded ${RECORDINGS} recordings in ${Math.round((Date.now() - started) / 1000)} s.`,
    );
    const indexing = Date.now();
    for (const registration of [
      indexes.recordingSearchIndex,
      indexes.transcriptSearchIndex,
    ]) {
      let state = await prepareSearchIndex(registration, {
        budgetMs: 600_000,
      });
      for (let tries = 0; !state.ready && tries < 20; tries += 1) {
        state = await prepareSearchIndex(registration, { budgetMs: 600_000 });
      }
      expect(state).toMatchObject({ ready: true });
    }
    console.log(`Indexed in ${Math.round((Date.now() - indexing) / 1000)} s.`);
  }, 3_600_000);

  afterAll(() => {
    rmSync(TEST_DB_PATH, { force: true, recursive: true });
  });

  it("is faster through the index than by scanning", async () => {
    const queries = [
      "zeppelin",
      "marmalade",
      "budget review",
      "weekly call 1234",
    ];
    const time = async (query: string, forced: boolean) => {
      scan.forced = forced;
      const samples: number[] = [];
      let found = 0;
      for (let run = 0; run < RUNS; run += 1) {
        const started = performance.now();
        const result = await runWithRequestContext(
          { userEmail: OWNER, orgId: ORG },
          () =>
            searchRecordings.run(
              { query, limit: 30, mode: "words" },
              { userEmail: OWNER, caller: "frontend" },
            ),
        );
        samples.push(performance.now() - started);
        found = result.results.length;
      }
      samples.sort((a, b) => a - b);
      return { median: samples.at(Math.floor(samples.length / 2)) ?? 0, found };
    };
    const lines = [
      `Recording search over ${RECORDINGS} recordings with hour-long transcripts (${process.env.DATABASE_URL?.startsWith("postgres") ? "PostgreSQL" : "PGlite"}), median of ${RUNS} runs:`,
      "query | scan ms (results) | index ms (results)",
    ];
    const rows = [];
    for (const query of queries) {
      const before = await time(query, true);
      const after = await time(query, false);
      rows.push({ query, before, after });
      lines.push(
        `${query} | ${before.median.toFixed(0)} (${before.found}) | ${after.median.toFixed(0)} (${after.found})`,
      );
    }
    const report = lines.join("\n");
    console.log(report);
    if (process.env.CLIPS_SEARCH_SPEED_REPORT) {
      writeFileSync(process.env.CLIPS_SEARCH_SPEED_REPORT, report);
    }
    for (const row of rows) {
      expect(row.after.median).toBeLessThan(row.before.median);
    }
  }, 3_600_000);
});
