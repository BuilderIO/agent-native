import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

type Statement = string | { sql: string; args?: unknown[] };

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: Statement) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, input.args ?? []);
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
  }),
}));

const {
  _resetProviderCorpusJobsStoreForTests,
  appendProviderCorpusJobHits,
  createProviderCorpusJob,
  deleteProviderCorpusJob,
  getProviderCorpusJob,
  getProviderCorpusJobHits,
  listProviderCorpusJobs,
  updateProviderCorpusJob,
} = await import("./corpus-jobs-store.js");
const { STAGED_DATASET_LEGACY_SCOPE } =
  await import("./staged-datasets-store.js");

const ADA = "ada@example.com";
const ORG_A = "org_a";
const ORG_B = "org_b";
const scope = (orgId: string | null, id = "job-1") => ({
  id,
  appId: "analytics",
  ownerEmail: ADA,
  orgId,
});
const baseJob = {
  name: "scan",
  mode: "paginated-search",
  status: "paused" as const,
  provider: "fake",
  request: { provider: "fake" },
  search: {},
  limits: {},
  checkpoint: {},
};

async function hitCount(jobId: string): Promise<number> {
  const { rows } = await pglite.query(
    `SELECT COUNT(*)::int AS n FROM provider_corpus_job_hits WHERE job_id = ?`,
    [jobId],
  );
  return (rows[0] as { n: number }).n;
}

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  _resetProviderCorpusJobsStoreForTests();
  await listProviderCorpusJobs({
    appId: "analytics",
    ownerEmail: ADA,
    orgId: null,
  });
});

afterEach(async () => {
  await pglite.close();
});

describe("provider corpus job organization isolation on Postgres", () => {
  it("retains the scoped child rows if deletion of their parent fails", async () => {
    await createProviderCorpusJob({ ...scope(ORG_A), ...baseJob });
    await appendProviderCorpusJobHits({
      ...scope(ORG_A),
      jobId: "job-1",
      startIndex: 0,
      hits: [{ id: "original" }],
    });
    await pglite.exec(
      "CREATE TABLE pending_exports (job_id TEXT REFERENCES provider_corpus_jobs(id)); INSERT INTO pending_exports VALUES ('job-1')",
    );
    await expect(deleteProviderCorpusJob(scope(ORG_A))).rejects.toMatchObject({
      code: "23503",
    });
    expect(
      await getProviderCorpusJobHits({ ...scope(ORG_A), jobId: "job-1" }),
    ).toEqual([{ id: "original" }]);
    expect(
      await getProviderCorpusJobHits({ ...scope(ORG_B), jobId: "job-1" }),
    ).toEqual([]);
  });

  it("rolls back previous chunks if a later chunk of scoped hits fails", async () => {
    await createProviderCorpusJob({ ...scope(ORG_A), ...baseJob });
    await pglite.exec(
      "ALTER TABLE provider_corpus_job_hits ADD CONSTRAINT hit_limit CHECK (hit_index < 100)",
    );
    await expect(
      appendProviderCorpusJobHits({
        ...scope(ORG_A),
        jobId: "job-1",
        startIndex: 0,
        hits: Array.from({ length: 101 }, (_, id) => ({ id })),
      }),
    ).rejects.toMatchObject({ code: "23514" });
    expect(await hitCount("job-1")).toBe(0);
  });
  it("keeps one owner's jobs and hits apart per organization", async () => {
    await createProviderCorpusJob({ ...scope(ORG_A), ...baseJob });
    await appendProviderCorpusJobHits({
      jobId: "job-1",
      ...scope(ORG_A),
      startIndex: 0,
      hits: [{ id: "h0" }],
    });
    await createProviderCorpusJob({
      ...scope(ORG_B, "job-b"),
      ...baseJob,
    });

    for (const other of [ORG_B, null]) {
      await expect(getProviderCorpusJob(scope(other))).resolves.toBeNull();
      await expect(
        getProviderCorpusJobHits({ jobId: "job-1", ...scope(other) }),
      ).resolves.toEqual([]);
      await expect(
        appendProviderCorpusJobHits({
          jobId: "job-1",
          ...scope(other),
          startIndex: 1,
          hits: [{ id: "intruder" }],
        }),
      ).rejects.toThrow(/not found/);
      await expect(
        updateProviderCorpusJob({ ...scope(other), status: "failed" }),
      ).resolves.toBeNull();
      await expect(deleteProviderCorpusJob(scope(other))).resolves.toBe(false);
    }
    expect(
      (
        await listProviderCorpusJobs({
          appId: "analytics",
          ownerEmail: ADA,
          orgId: ORG_B,
        })
      ).map((job) => job.id),
    ).toEqual(["job-b"]);

    expect(await hitCount("job-1")).toBe(1);
    expect((await getProviderCorpusJob(scope(ORG_A)))?.status).toBe("paused");
  });

  it("rejects another organization's create on the same id without wiping the job's hits", async () => {
    await createProviderCorpusJob({ ...scope(ORG_A), ...baseJob });
    await appendProviderCorpusJobHits({
      jobId: "job-1",
      ...scope(ORG_A),
      startIndex: 0,
      hits: [{ id: "h0" }, { id: "h1" }],
    });

    await expect(
      createProviderCorpusJob({ ...scope(ORG_B), ...baseJob, name: "taken" }),
    ).rejects.toThrow(/different owner or organization/);

    expect(await hitCount("job-1")).toBe(2);
    expect((await getProviderCorpusJob(scope(ORG_A)))?.name).toBe("scan");
  });

  it("adds org_id as the unaddressable legacy sentinel to tables that predate org scoping", async () => {
    await pglite.query(
      `INSERT INTO provider_corpus_jobs (id, app_id, owner_email, name, mode, status, provider, request_json, search_json, limits_json, checkpoint_json, created_at, updated_at) VALUES ('pre_org', 'analytics', ?, 'scan', 'paginated-search', 'paused', 'fake', '{}', '{}', '{}', '{}', 1, 1)`,
      [ADA],
    );
    await pglite.query(
      `INSERT INTO provider_corpus_job_hits (job_id, hit_index, hit_data) VALUES ('pre_org', 0, '{"id":"old"}')`,
    );
    await pglite.exec(`ALTER TABLE provider_corpus_jobs DROP COLUMN org_id`);
    await pglite.query(
      `DELETE FROM _an_store_migrations WHERE store_id = 'provider_corpus_jobs' AND name LIKE 'org-scope-%'`,
    );
    _resetProviderCorpusJobsStoreForTests();

    for (const orgId of [null, ORG_A]) {
      await expect(
        getProviderCorpusJob(scope(orgId, "pre_org")),
      ).resolves.toBeNull();
      await expect(
        getProviderCorpusJobHits({ jobId: "pre_org", ...scope(orgId) }),
      ).resolves.toEqual([]);
      await expect(
        listProviderCorpusJobs({ appId: "analytics", ownerEmail: ADA, orgId }),
      ).resolves.toEqual([]);
      await expect(
        deleteProviderCorpusJob(scope(orgId, "pre_org")),
      ).resolves.toBe(false);
    }
    const { rows } = await pglite.query(
      `SELECT org_id FROM provider_corpus_jobs WHERE id = 'pre_org'`,
    );
    expect(rows).toEqual([{ org_id: STAGED_DATASET_LEGACY_SCOPE }]);
    expect(await hitCount("pre_org")).toBe(1);
  });
});
