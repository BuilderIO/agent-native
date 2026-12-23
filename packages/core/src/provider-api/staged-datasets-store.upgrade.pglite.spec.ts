import { expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { getDbExec } from "../db/client.js";
import { providerCorpusJobsStore } from "./corpus-jobs-store.js";
import { stagedDatasetsStore } from "./staged-datasets-store.js";

let pg: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pg.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pg.query(input.sql, input.args ?? []);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  }),
}));

async function oldWriter(id: string) {
  await pg.query(
    "INSERT INTO staged_datasets (id, app_id, owner_email, name, columns, row_count, created_at, updated_at) VALUES (?, 'analytics', 'owner@example.test', 'sales', '[]', 1, 1, 1)",
    [id],
  );
  await pg.query(
    "INSERT INTO staged_dataset_rows (dataset_id,row_index,row_data) VALUES (?,0,'fixture-row')",
    [id],
  );
  await pg.query(
    "INSERT INTO provider_corpus_jobs (id, app_id, owner_email, name, mode, status, provider, request_json, search_json, limits_json, checkpoint_json, created_at, updated_at) VALUES (?, 'analytics', 'owner@example.test', 'scan', 'search', 'paused', 'fixture', '{}', '{}', '{}', '{}', 1, 1)",
    [id],
  );
  await pg.query(
    "INSERT INTO provider_corpus_job_hits (job_id,hit_index,hit_data) VALUES (?,0,'fixture-hit')",
    [id],
  );
}

it("retries a partial tenant upgrade and quarantines both pre-upgrade rows and late unscoped inserts", async () => {
  pg = await createTestPglite();
  try {
    const stores = [stagedDatasetsStore, providerCorpusJobsStore];
    const client = getDbExec();
    for (const store of stores) {
      for (const migration of store.migrations) {
        if (migration.name === "org-scope-column") break;
        await migration.run?.(client);
      }
    }
    await oldWriter("before");
    const migrations = stores.flatMap((store) =>
      store.migrations.filter((m) => m.name.startsWith("org-scope-")),
    );
    expect(migrations.map((m) => m.name)).toEqual([
      "org-scope-column",
      "org-scope-indexes",
      "org-scope-column",
      "org-scope-indexes",
    ]);
    // Stop after the first table's column, before its indexes or the second table.
    await migrations[0]?.run?.(client);
    for (const migration of migrations) await migration.run?.(client);
    await oldWriter("late");
    for (const migration of migrations) await migration.run?.(client);
    const rows = await pg.query(
      "SELECT d.id,d.org_id AS dataset_org,j.org_id AS job_org,r.row_data,h.hit_data FROM staged_datasets d JOIN staged_dataset_rows r ON r.dataset_id=d.id JOIN provider_corpus_jobs j ON j.id=d.id JOIN provider_corpus_job_hits h ON h.job_id=j.id ORDER BY d.id",
    );
    expect(rows.rows).toEqual(
      ["before", "late"].map((id) => ({
        id,
        dataset_org: "__legacy__",
        job_org: "__legacy__",
        row_data: "fixture-row",
        hit_data: "fixture-hit",
      })),
    );
    const indexes = await pg.query(
      "SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND tablename IN ('staged_datasets','provider_corpus_jobs','staged_dataset_rows','provider_corpus_job_hits')",
    );
    const defs = Object.fromEntries(
      indexes.rows.map((row) => [row.indexname, row.indexdef]),
    );
    expect(defs).toMatchObject({
      staged_datasets_scope_v2_idx: expect.stringContaining(
        "(app_id, org_id, owner_email)",
      ),
      staged_datasets_scope_name_v2_idx: expect.stringContaining(
        "(app_id, org_id, owner_email, name)",
      ),
      provider_corpus_jobs_scope_v2_idx: expect.stringContaining(
        "(app_id, org_id, owner_email, updated_at)",
      ),
      provider_corpus_jobs_status_v2_idx: expect.stringContaining(
        "(app_id, org_id, owner_email, status)",
      ),
      staged_datasets_pkey: expect.stringMatching(/UNIQUE.*\(id\)$/),
      provider_corpus_jobs_pkey: expect.stringMatching(/UNIQUE.*\(id\)$/),
      staged_dataset_rows_pkey: expect.stringMatching(
        /UNIQUE.*\(dataset_id, row_index\)$/,
      ),
      provider_corpus_job_hits_pkey: expect.stringMatching(
        /UNIQUE.*\(job_id, hit_index\)$/,
      ),
    });
    await expect(oldWriter("before")).rejects.toMatchObject({ code: "23505" });
  } finally {
    await pg.close();
  }
}, 30000);
