import { beforeEach, describe, expect, it, vi } from "vitest";

const jobs = new Map<string, Record<string, unknown>>();
const hits = new Map<string, Record<string, unknown>[]>();

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  isProductionServerlessFunctionRuntime: () => false,
  getDbExec: () => ({
    execute: async (sql: string | { sql: string; args: unknown[] }) => {
      const rawSql = typeof sql === "string" ? sql : sql.sql;
      const args = typeof sql === "string" ? [] : sql.args;

      if (
        /CREATE TABLE/i.test(rawSql) ||
        /CREATE INDEX/i.test(rawSql) ||
        /ALTER TABLE/i.test(rawSql)
      ) {
        return { rows: [], rowsAffected: 0 };
      }

      if (/INSERT INTO provider_corpus_jobs/i.test(rawSql)) {
        const [
          id,
          appId,
          ownerEmail,
          orgId,
          name,
          mode,
          status,
          provider,
          requestJson,
          paginationJson,
          batchJson,
          searchJson,
          limitsJson,
          checkpointJson,
          createdAt,
          updatedAt,
        ] = args;
        const existing = jobs.get(String(id));
        if (
          existing &&
          (existing.app_id !== appId ||
            existing.owner_email !== ownerEmail ||
            existing.org_id !== orgId)
        ) {
          return { rows: [], rowsAffected: 0 };
        }
        jobs.set(String(id), {
          id,
          app_id: appId,
          owner_email: ownerEmail,
          org_id: orgId,
          name,
          mode,
          status,
          provider,
          request_json: requestJson,
          pagination_json: paginationJson,
          batch_json: batchJson,
          search_json: searchJson,
          limits_json: limitsJson,
          checkpoint_json: checkpointJson,
          pages_processed: 0,
          batches_processed: 0,
          items_processed: 0,
          matched_items: 0,
          total_hits: 0,
          stored_hits: 0,
          error: null,
          next_resume_at: null,
          created_at: createdAt,
          updated_at: updatedAt,
        });
        return { rows: [], rowsAffected: 1 };
      }

      if (/SELECT \* FROM provider_corpus_jobs WHERE id/i.test(rawSql)) {
        const [id, appId, ownerEmail, orgId] = args.map(String);
        const job = jobs.get(id);
        return {
          rows:
            job &&
            job.app_id === appId &&
            job.owner_email === ownerEmail &&
            job.org_id === orgId
              ? [job]
              : [],
          rowsAffected: 0,
        };
      }

      if (
        /SELECT \* FROM provider_corpus_jobs WHERE app_id.*owner_email/i.test(
          rawSql,
        )
      ) {
        const [appId, ownerEmail, orgId] = args.map(String);
        return {
          rows: Array.from(jobs.values()).filter(
            (job) =>
              job.app_id === appId &&
              job.owner_email === ownerEmail &&
              job.org_id === orgId,
          ),
          rowsAffected: 0,
        };
      }

      if (/UPDATE provider_corpus_jobs SET/i.test(rawSql)) {
        const [
          status,
          checkpointJson,
          pagesProcessed,
          batchesProcessed,
          itemsProcessed,
          matchedItems,
          totalHits,
          storedHits,
          error,
          nextResumeAt,
          updatedAt,
          id,
          appId,
          ownerEmail,
          orgId,
        ] = args;
        const job = jobs.get(String(id));
        if (
          job &&
          job.app_id === String(appId) &&
          job.owner_email === String(ownerEmail) &&
          job.org_id === String(orgId)
        ) {
          Object.assign(job, {
            status,
            checkpoint_json: checkpointJson,
            pages_processed: pagesProcessed,
            batches_processed: batchesProcessed,
            items_processed: itemsProcessed,
            matched_items: matchedItems,
            total_hits: totalHits,
            stored_hits: storedHits,
            error,
            next_resume_at: nextResumeAt,
            updated_at: updatedAt,
          });
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }

      if (/DELETE FROM provider_corpus_job_hits WHERE job_id/i.test(rawSql)) {
        hits.delete(String(args[0]));
        return { rows: [], rowsAffected: 1 };
      }

      if (/INSERT INTO provider_corpus_job_hits/i.test(rawSql)) {
        const ignoreConflicts = /DO NOTHING/i.test(rawSql);
        const jobId = String(args[0]);
        const rows = hits.get(jobId) ?? [];
        for (let k = 0; k + 2 < args.length; k += 3) {
          const index = Number(args[k + 1]);
          if (ignoreConflicts && rows[index] !== undefined) continue;
          rows[index] = JSON.parse(String(args[k + 2])) as Record<
            string,
            unknown
          >;
        }
        hits.set(jobId, rows);
        return { rows: [], rowsAffected: 1 };
      }

      if (/SELECT hit_data FROM provider_corpus_job_hits/i.test(rawSql)) {
        const [jobId, appId, ownerEmail, orgId, limit, offset] = args;
        const parent = jobs.get(String(jobId));
        if (
          !parent ||
          parent.app_id !== appId ||
          parent.owner_email !== ownerEmail ||
          parent.org_id !== orgId
        )
          return { rows: [], rowsAffected: 0 };
        const rows = (hits.get(String(jobId)) ?? [])
          .filter(Boolean)
          .slice(Number(offset), Number(offset) + Number(limit))
          .map((hit) => ({ hit_data: JSON.stringify(hit) }));
        return { rows, rowsAffected: 0 };
      }

      if (/DELETE FROM provider_corpus_jobs WHERE id/i.test(rawSql)) {
        const [id, appId, ownerEmail, orgId] = args.map(String);
        const job = jobs.get(id);
        if (
          job &&
          job.app_id === appId &&
          job.owner_email === ownerEmail &&
          job.org_id === orgId
        ) {
          jobs.delete(id);
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }

      return { rows: [], rowsAffected: 0 };
    },
  }),
}));

const requestScope = vi.hoisted(() => ({
  orgId: "org_123" as string | null,
}));
vi.mock("../server/request-context.js", () => ({
  requireRequestStorageScope: () => requestScope.orgId,
  getCredentialContext: () => ({
    userEmail: "ada@example.com",
    orgId: requestScope.orgId,
  }),
}));

const stagedStore = vi.hoisted(() => ({
  getStagedDatasetRows: vi.fn(),
  getStagedDatasetMeta: vi.fn(),
}));
vi.mock("./staged-datasets-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./staged-datasets-store.js")>()),
  getStagedDatasetRows: stagedStore.getStagedDatasetRows,
  getStagedDatasetMeta: stagedStore.getStagedDatasetMeta,
}));

const { createProviderCorpusJobAction, createProviderCorpusJobReadAction } =
  await import("./corpus-jobs.js");
const {
  _resetProviderCorpusJobsStoreForTests,
  createProviderCorpusJob,
  getProviderCorpusJob,
  appendProviderCorpusJobHits,
  deleteProviderCorpusJob,
  getProviderCorpusJobHits,
  listProviderCorpusJobs,
  updateProviderCorpusJob,
} = await import("./corpus-jobs-store.js");
const { STAGED_DATASET_LEGACY_SCOPE, STAGED_DATASET_PERSONAL_SCOPE } =
  await import("./staged-datasets-store.js");

function providerEnvelope(json: unknown, status = 200) {
  return {
    provider: { id: "fake", label: "Fake" },
    response: {
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? "OK" : "Error",
      json,
      headers: {},
      truncated: false,
    },
  };
}

describe("provider corpus jobs", () => {
  beforeEach(() => {
    jobs.clear();
    hits.clear();
    requestScope.orgId = "org_123";
    _resetProviderCorpusJobsStoreForTests();
  });

  it("is not served to outside agents over MCP", () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({ executeRequest: vi.fn() }),
    });

    expect(action.mcpTool).toBe(false);
  });

  it("refuses to start a HubSpot write job before any request runs", async () => {
    const executeRequest = vi.fn();
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({ executeRequest }),
    });

    await expect(
      action.run({
        operation: "start",
        name: "hubspot-write",
        mode: "paginated-search",
        request: {
          provider: "hubspot",
          method: "PATCH",
          path: "/crm/v3/objects/deals/1",
          body: { properties: { amount: "1" } },
        },
        pagination: { itemsPath: "results", maxPages: 1 },
        search: { query: "anything", textPaths: ["id"] },
      }),
    ).rejects.toMatchObject({ errorCode: "provider_writes_not_allowed" });
    expect(executeRequest).not.toHaveBeenCalled();
    expect(jobs.size).toBe(0);
  });

  it("refuses to continue a saved HubSpot write job", async () => {
    const executeRequest = vi.fn(async () =>
      providerEnvelope({ results: [{ id: "d1", name: "ordinary deal" }] }),
    );
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({ executeRequest }),
    });
    const first = (await action.run({
      operation: "start",
      name: "hubspot-saved",
      mode: "paginated-search",
      request: {
        provider: "hubspot",
        method: "GET",
        path: "/crm/v3/objects/deals",
      },
      pagination: { itemsPath: "results", pageParam: "page", maxPages: 3 },
      search: { query: "Figma MCP", textPaths: ["name"] },
      limits: { pageBudget: 1 },
    })) as any;
    expect(first.job.status).toBe("paused");
    // A job stored before HubSpot became read-only for agents.
    const stored = jobs.get(first.job.id)!;
    stored.request_json = JSON.stringify({
      provider: "hubspot",
      method: "PATCH",
      path: "/crm/v3/objects/deals/1",
      body: { properties: { amount: "1" } },
    });
    executeRequest.mockClear();

    const continued = (await action.run({
      operation: "continue",
      jobId: first.job.id,
    })) as any;

    expect(executeRequest).not.toHaveBeenCalled();
    expect(continued.job.status).toBe("failed");
    expect(JSON.stringify(continued)).toContain("read-only");
  });

  it("still starts a HubSpot search job", async () => {
    const executeRequest = vi.fn(async () =>
      providerEnvelope({ results: [{ id: "d1", name: "Figma MCP deal" }] }),
    );
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({ executeRequest }),
    });

    const result = (await action.run({
      operation: "start",
      name: "hubspot-search",
      mode: "paginated-search",
      request: {
        provider: "hubspot",
        method: "POST",
        path: "/crm/v3/objects/deals/search",
        body: { limit: 10 },
      },
      pagination: { itemsPath: "results", maxPages: 1 },
      search: { query: "Figma MCP", textPaths: ["name"] },
    })) as any;

    expect(executeRequest).toHaveBeenCalled();
    expect(result.coverage.totalHits).toBe(1);
  });

  it("accepts the WebDAV methods the provider transport supports", async () => {
    for (const method of ["PROPFIND", "REPORT"] as const) {
      const executeRequest = vi.fn(async () =>
        providerEnvelope({ results: [{ id: "r1", name: "calendar" }] }),
      );
      const action = createProviderCorpusJobAction({
        appId: "analytics",
        getRuntime: () => ({ executeRequest }),
      });
      await expect(
        action.run({
          operation: "start",
          name: `dav-${method}`,
          mode: "paginated-search",
          request: { provider: "github", method, path: "/search" },
          pagination: { itemsPath: "results", maxPages: 1 },
          search: { query: "calendar", textPaths: ["name"] },
        }),
      ).resolves.toBeDefined();
    }
  });

  it("checkpoints paginated corpus searches across continue calls", async () => {
    const calls: unknown[] = [];
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async (args) => {
          calls.push(args);
          const page = Number((args.query as Record<string, unknown>)?.page);
          return providerEnvelope({
            items:
              page === 1
                ? [
                    { id: "m1", text: "customer asked about Figma MCP" },
                    { id: "m2", text: "ordinary note" },
                  ]
                : [{ id: "m3", text: "another Figma MCP mention" }],
          });
        },
      }),
    });

    const first = (await action.run({
      operation: "start",
      name: "messages",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", pageParam: "page", maxPages: 2 },
      search: { query: "Figma MCP", textPaths: ["text"] },
      limits: { pageBudget: 1 },
    })) as any;

    expect(first.job.status).toBe("paused");
    expect(first.coverage.pagesProcessed).toBe(1);
    expect(first.coverage.totalHits).toBe(1);
    expect(first.source).toMatchObject({
      provider: "fake",
      mode: "paginated-search",
      request: { method: "GET", path: "/messages" },
      pagination: { itemsPath: "items" },
      search: { textPaths: ["text"], queryCount: 1 },
    });

    const second = (await action.run({
      operation: "continue",
      jobId: first.job.id,
      limits: { pageBudget: 1 },
    })) as any;

    expect(second.job.status).toBe("completed");
    expect(second.coverage.pagesProcessed).toBe(2);
    expect(second.coverage.totalHits).toBe(2);
    expect(second.coverage).toMatchObject({
      paginationComplete: false,
      paginationStopReason: "max-pages",
    });
    expect(second.nextAction).toContain("exhaustive");
    expect((calls[0] as any).query.page).toBe(1);
    expect((calls[1] as any).query.page).toBe(2);

    const results = (await action.run({
      operation: "results",
      jobId: first.job.id,
    })) as any;
    expect(results.hits.map((hit: any) => hit.id)).toEqual(["m1", "m3"]);
  });

  it("walks arbitrary id cohorts through batch provider endpoints", async () => {
    const batches: unknown[] = [];
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async (args) => {
          const ids = (args.body as any).filter.callIds as string[];
          batches.push(ids);
          return providerEnvelope({
            callTranscripts: ids.map((id) => ({
              callId: id,
              transcript:
                id === "c2"
                  ? "The buyer asked whether Figma MCP could help."
                  : "No relevant mention.",
            })),
          });
        },
      }),
    });

    const first = (await action.run({
      operation: "start",
      name: "transcripts",
      mode: "batch-search",
      request: {
        provider: "fake",
        method: "POST",
        path: "/calls/transcript",
        body: { filter: {} },
      },
      batch: {
        items: ["c1", "c2", "c3"],
        batchSize: 2,
        itemBodyPath: "filter.callIds",
        responseItemsPath: "callTranscripts",
      },
      search: {
        query: "Figma MCP",
        textPaths: ["transcript"],
        idPaths: ["callId"],
      },
      limits: { batchBudget: 1 },
    })) as any;

    expect(first.job.status).toBe("paused");
    expect(first.coverage.batchesProcessed).toBe(1);
    expect(first.coverage.totalHits).toBe(1);
    expect(first.source).toMatchObject({
      provider: "fake",
      mode: "batch-search",
      request: { method: "POST", path: "/calls/transcript" },
      batch: {
        batchSize: 2,
        itemBodyPath: "filter.callIds",
        responseItemsPath: "callTranscripts",
      },
      search: { textPaths: ["transcript"], idPaths: ["callId"] },
    });

    const second = (await action.run({
      operation: "continue",
      jobId: first.job.id,
      limits: { batchBudget: 1 },
    })) as any;

    expect(second.job.status).toBe("completed");
    expect(second.coverage.batchesProcessed).toBe(2);
    expect(batches).toEqual([["c1", "c2"], ["c3"]]);
  });

  describe("batch input from a staged dataset", () => {
    const meta = (updatedAt: number) => ({
      id: "ds_input",
      name: "cohort",
      rowCount: 0,
      updatedAt,
    });

    function startFromDataset() {
      const seen: unknown[] = [];
      const action = createProviderCorpusJobAction({
        appId: "analytics",
        getRuntime: () => ({
          executeRequest: async (args) => {
            seen.push((args.body as any).filter.callIds);
            return providerEnvelope({ callTranscripts: [] });
          },
        }),
      });
      const run = () =>
        action.run({
          operation: "start",
          name: "transcripts",
          mode: "batch-search",
          request: {
            provider: "fake",
            method: "POST",
            path: "/calls/transcript",
            body: { filter: {} },
          },
          batch: {
            inputDatasetId: "ds_input",
            batchSize: 5,
            itemBodyPath: "filter.callIds",
            responseItemsPath: "callTranscripts",
          },
          search: {
            query: "Figma MCP",
            textPaths: ["transcript"],
            idPaths: ["callId"],
          },
          limits: { batchBudget: 1 },
        }) as Promise<any>;
      return { run, seen };
    }

    beforeEach(() => {
      stagedStore.getStagedDatasetRows.mockReset();
      stagedStore.getStagedDatasetMeta.mockReset();
    });

    it("fails clearly when the dataset is gone instead of finishing an empty batch", async () => {
      stagedStore.getStagedDatasetMeta.mockResolvedValue(null);
      stagedStore.getStagedDatasetRows.mockResolvedValue([]);

      const result = await startFromDataset().run();

      expect(result.job.status).toBe("failed");
      expect(result.error).toMatch(/was not found/);
    });

    it("fails when the dataset is evicted between the row read and the version check", async () => {
      stagedStore.getStagedDatasetMeta
        .mockResolvedValueOnce(meta(100))
        .mockResolvedValueOnce(null);
      stagedStore.getStagedDatasetRows.mockResolvedValue([]);

      const result = await startFromDataset().run();

      expect(result.job.status).toBe("failed");
      expect(result.error).toMatch(/was not found/);
    });

    it("reads again when the dataset is re-staged between the row read and the version check", async () => {
      stagedStore.getStagedDatasetMeta
        .mockResolvedValueOnce(meta(100))
        .mockResolvedValueOnce(meta(200))
        .mockResolvedValue(meta(200));
      stagedStore.getStagedDatasetRows
        .mockResolvedValueOnce([])
        .mockResolvedValue([{ id: "c1" }, { id: "c2" }]);

      const { run, seen } = startFromDataset();
      await run();

      expect(seen).toEqual([[{ id: "c1" }, { id: "c2" }]]);
    });

    describe("resuming a paused job", () => {
      function startPaused() {
        const seen: unknown[] = [];
        const action = createProviderCorpusJobAction({
          appId: "analytics",
          getRuntime: () => ({
            executeRequest: async (args) => {
              seen.push((args.body as any).filter.callIds);
              return providerEnvelope({ callTranscripts: [] });
            },
          }),
        });
        const start = () =>
          action.run({
            operation: "start",
            name: "transcripts",
            mode: "batch-search",
            request: {
              provider: "fake",
              method: "POST",
              path: "/calls/transcript",
              body: { filter: {} },
            },
            batch: {
              inputDatasetId: "ds_input",
              batchSize: 2,
              itemBodyPath: "filter.callIds",
              responseItemsPath: "callTranscripts",
            },
            search: { query: "Figma MCP", textPaths: ["transcript"] },
            limits: { batchBudget: 1 },
          }) as Promise<any>;
        const resume = (jobId: string) =>
          action.run({
            operation: "continue",
            jobId,
            limits: { batchBudget: 1 },
          }) as Promise<any>;
        return { start, resume, seen };
      }

      const rows = [{ id: "c1" }, { id: "c2" }, { id: "c3" }];

      it("continues from its saved position while the dataset version is unchanged", async () => {
        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(100));
        stagedStore.getStagedDatasetRows.mockResolvedValue(rows);
        const { start, resume, seen } = startPaused();

        const first = await start();
        expect(first.job.status).toBe("paused");
        const second = await resume(first.job.id);

        expect(second.job.status).toBe("completed");
        expect(seen).toEqual([[rows[0], rows[1]], [rows[2]]]);
      });

      it("fails when the same timestamp comes back with a different row count", async () => {
        stagedStore.getStagedDatasetMeta.mockResolvedValue({
          ...meta(100),
          rowCount: 3,
        });
        stagedStore.getStagedDatasetRows.mockResolvedValue(rows);
        const { start, resume } = startPaused();
        const first = await start();

        stagedStore.getStagedDatasetMeta.mockResolvedValue({
          ...meta(100),
          rowCount: 5,
        });
        const second = await resume(first.job.id);

        expect(second.job.status).toBe("failed");
        expect(second.error).toMatch(/re-staged after this job started/);
      });

      it("fails closed for a saved position whose version was never recorded", async () => {
        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(100));
        stagedStore.getStagedDatasetRows.mockResolvedValue(rows);
        const { start, resume, seen } = startPaused();
        const first = await start();
        await updateProviderCorpusJob({
          id: first.job.id,
          appId: "analytics",
          ownerEmail: "ada@example.com",
          orgId: "org_123",
          checkpoint: { nextIndex: 2, sourceItemCount: 3 },
        });

        const second = await resume(first.job.id);

        expect(second.job.status).toBe("failed");
        expect(second.error).toMatch(/version was never recorded/);
        expect(seen).toEqual([[rows[0], rows[1]]]);
      });

      it("checks the version even when the job paused for quota before any progress", async () => {
        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(100));
        stagedStore.getStagedDatasetRows.mockResolvedValue(rows);
        const action = createProviderCorpusJobAction({
          appId: "analytics",
          getRuntime: () => ({
            executeRequest: async () =>
              providerEnvelope(
                {
                  error: "provider_quota_exhausted",
                  retryAt: "2026-06-17T12:00:00.000Z",
                  retryAfterMs: 60_000,
                  reason: "cooldown",
                },
                429,
              ),
          }),
        });
        const first = (await action.run({
          operation: "start",
          name: "transcripts",
          mode: "batch-search",
          request: {
            provider: "fake",
            method: "POST",
            path: "/calls/transcript",
            body: { filter: {} },
          },
          batch: {
            inputDatasetId: "ds_input",
            batchSize: 2,
            itemBodyPath: "filter.callIds",
            responseItemsPath: "callTranscripts",
          },
          search: { query: "Figma MCP", textPaths: ["transcript"] },
        })) as any;
        expect(first.job.status).toBe("quota_wait");

        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(200));
        const second = (await action.run({
          operation: "continue",
          jobId: first.job.id,
        })) as any;

        expect(second.job.status).toBe("failed");
        expect(second.error).toMatch(/re-staged after this job started/);
      });

      it("fails instead of resuming at the old position against a re-staged dataset", async () => {
        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(100));
        stagedStore.getStagedDatasetRows.mockResolvedValue(rows);
        const { start, resume, seen } = startPaused();
        const first = await start();

        stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(200));
        const second = await resume(first.job.id);

        expect(second.job.status).toBe("failed");
        expect(second.error).toMatch(/re-staged after this job started/);
        expect(seen).toEqual([[rows[0], rows[1]]]);
      });
    });

    it("treats an unchanged empty dataset as no items, not as a failure", async () => {
      stagedStore.getStagedDatasetMeta.mockResolvedValue(meta(100));
      stagedStore.getStagedDatasetRows.mockResolvedValue([]);

      const { run, seen } = startFromDataset();
      const result = await run();

      expect(seen).toEqual([]);
      expect(result.job.status).not.toBe("failed");
      expect(result.error ?? null).toBeNull();
    });
  });

  it("pauses with quota_wait and preserves resumable progress", async () => {
    const retryAt = "2026-06-17T12:00:00.000Z";
    let quota = true;
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () => {
          if (quota) {
            return providerEnvelope(
              {
                error: "provider_quota_exhausted",
                retryAt,
                retryAfterMs: 60_000,
                reason: "cooldown",
              },
              429,
            );
          }
          return providerEnvelope({
            items: [{ id: "m1", text: "Figma MCP after retry" }],
          });
        },
      }),
    });

    const first = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", maxPages: 1 },
      search: { query: "Figma MCP", textPaths: ["text"] },
    })) as any;

    expect(first.job.status).toBe("quota_wait");
    expect(first.nextResumeAt).toBe(retryAt);
    expect(first.coverage.itemsProcessed).toBe(0);

    quota = false;
    const second = (await action.run({
      operation: "continue",
      jobId: first.job.id,
    })) as any;

    expect(second.job.status).toBe("completed");
    expect(second.coverage.totalHits).toBe(1);
  });

  it("keeps a JSON-string body's filters on every cursor page", async () => {
    const bodies: unknown[] = [];
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async (args) => {
          bodies.push(args.body);
          const second = bodies.length > 1;
          return providerEnvelope({
            items: [{ id: second ? "m2" : "m1", text: "Figma MCP" }],
            ...(second ? {} : { next: "cursor-2" }),
          });
        },
      }),
    });

    const result = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: {
        provider: "fake",
        method: "POST",
        path: "/messages",
        body: JSON.stringify({ filter: { team: "sales" }, cursor: "" }),
      },
      pagination: {
        itemsPath: "items",
        nextCursorPath: "next",
        cursorBodyPath: "cursor",
        maxPages: 5,
      },
      search: { query: "Figma MCP", textPaths: ["text"] },
    })) as any;

    expect(result.job.status).toBe("completed");
    expect(result.coverage.pagesProcessed).toBe(2);
    expect(JSON.parse(bodies[0] as string)).toEqual({
      filter: { team: "sales" },
      cursor: "",
    });
    expect(JSON.parse(bodies[1] as string)).toEqual({
      filter: { team: "sales" },
      cursor: "cursor-2",
    });
  });

  it("distinguishes a max-pages cap from complete pagination", async () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () =>
          providerEnvelope({
            items: [{ id: "m1", text: "Figma MCP" }],
            next: "page-2",
          }),
      }),
    });

    const capped = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: {
        itemsPath: "items",
        nextCursorPath: "next",
        cursorParam: "cursor",
        maxPages: 1,
      },
      search: { query: "Figma MCP", textPaths: ["text"] },
    })) as any;

    expect(capped.job.status).toBe("completed");
    expect(capped.coverage).toMatchObject({
      paginationComplete: false,
      paginationStopReason: "max-pages",
    });
    expect(capped.nextAction).toContain("Start a new job");
    expect(capped.nextAction).not.toContain("Read all stored hits");
  });

  it("fails the job instead of recording a truncated page as an empty one", async () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () => ({
          provider: { id: "fake" },
          response: {
            ok: true,
            status: 200,
            truncated: true,
            text: '{"items":[{"id":"m1",',
          },
        }),
      }),
    });

    const result = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", maxPages: 2 },
      search: { query: "Figma MCP", textPaths: ["text"] },
    })) as any;

    expect(result.job.status).toBe("failed");
    expect(result.error).toContain("cut at the response size limit");
  });

  it("exposes read-only job status and results for UI surfaces", async () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () =>
          providerEnvelope({
            items: [{ id: "m1", text: "alpha beta" }],
          }),
      }),
    });
    const readAction = createProviderCorpusJobReadAction({
      appId: "analytics",
    });

    const started = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", maxPages: 1 },
      search: { terms: ["alpha", "beta"], matchMode: "allTerms" },
    })) as any;

    const list = (await readAction.run({
      operation: "list",
      limit: 10,
    })) as any;
    expect(list.jobs[0].job.id).toBe(started.job.id);
    expect(list.jobs[0].job.status).toBe("completed");
    expect(list.jobs[0].coverage).toMatchObject({
      itemsProcessed: 1,
      matchedItems: 1,
      totalHits: 1,
      paginationComplete: true,
      paginationStopReason: "single-page",
    });

    const results = (await readAction.run({
      operation: "results",
      jobId: started.job.id,
    })) as any;
    expect(results.hits[0]).toMatchObject({
      id: "m1",
      kind: "allTerms",
      matchedTerms: ["alpha", "beta"],
    });
  });

  it("uses the shortest all-terms cluster for same-field snippets", async () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () =>
          providerEnvelope({
            items: [
              {
                id: "m1",
                text:
                  `opening alpha ${"filler ".repeat(80)} beta ` +
                  `${"gap ".repeat(20)} compact alpha near beta ending`,
              },
            ],
          }),
      }),
    });

    const started = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", maxPages: 1 },
      search: {
        terms: ["alpha", "beta"],
        matchMode: "allTerms",
        textPaths: ["text"],
        contextChars: 24,
      },
    })) as any;
    const results = (await action.run({
      operation: "results",
      jobId: started.job.id,
    })) as any;

    expect(results.hits[0].snippet).toContain("compact alpha near beta");
    expect(results.hits[0].snippet).not.toContain("opening alpha");
  });

  it("joins useful snippets for all-terms matches split across fields", async () => {
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () =>
          providerEnvelope({
            items: [{ id: "m1", title: "alpha title", body: "beta body" }],
          }),
      }),
    });

    const started = (await action.run({
      operation: "start",
      mode: "paginated-search",
      request: { provider: "fake", path: "/messages" },
      pagination: { itemsPath: "items", maxPages: 1 },
      search: {
        terms: ["alpha", "beta"],
        matchMode: "allTerms",
        textPaths: ["title", "body"],
        contextChars: 24,
      },
    })) as any;
    const results = (await action.run({
      operation: "results",
      jobId: started.job.id,
    })) as any;

    expect(results.hits[0].snippet).toContain("title: alpha title");
    expect(results.hits[0].snippet).toContain("body: beta body");
  });
});

describe("provider corpus job store guards", () => {
  beforeEach(() => {
    jobs.clear();
    hits.clear();
    _resetProviderCorpusJobsStoreForTests();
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

  it("never lets a caller-supplied id clobber another owner's job", async () => {
    await createProviderCorpusJob({
      id: "shared-id",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
      ...baseJob,
    });

    await expect(
      createProviderCorpusJob({
        id: "shared-id",
        appId: "analytics",
        orgId: "org_123",
        ownerEmail: "grace@example.com",
        ...baseJob,
      }),
    ).rejects.toThrow(/different owner/);

    const adaJob = await getProviderCorpusJob({
      id: "shared-id",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
    });
    expect(adaJob?.ownerEmail).toBe("ada@example.com");

    const graceJob = await getProviderCorpusJob({
      id: "shared-id",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "grace@example.com",
    });
    expect(graceJob).toBeNull();
  });

  it("re-appends the same hit indices idempotently", async () => {
    await createProviderCorpusJob({
      id: "job-1",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
      ...baseJob,
    });

    const batch = [{ id: "h0" }, { id: "h1" }];
    await appendProviderCorpusJobHits({
      jobId: "job-1",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
      startIndex: 0,
      hits: batch,
    });
    await appendProviderCorpusJobHits({
      jobId: "job-1",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
      startIndex: 0,
      hits: batch,
    });

    const stored = await getProviderCorpusJobHits({
      jobId: "job-1",
      appId: "analytics",
      orgId: "org_123",
      ownerEmail: "ada@example.com",
    });
    expect(stored.map((hit) => hit.id)).toEqual(["h0", "h1"]);
  });
});

describe("provider corpus job organization isolation", () => {
  const ORG_A = "org_a";
  const ORG_B = "org_b";
  const ada = "ada@example.com";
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
  const scope = (orgId: string | null, id = "job-1") => ({
    id,
    appId: "analytics",
    ownerEmail: ada,
    orgId,
  });

  beforeEach(() => {
    jobs.clear();
    hits.clear();
    requestScope.orgId = ORG_A;
    stagedStore.getStagedDatasetMeta.mockReset();
    stagedStore.getStagedDatasetRows.mockReset();
    _resetProviderCorpusJobsStoreForTests();
  });

  const searchAction = () =>
    createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () =>
          providerEnvelope({ items: [{ id: "m1", text: "Figma MCP" }] }),
      }),
    });
  const startArgs = {
    operation: "start" as const,
    mode: "paginated-search" as const,
    request: { provider: "fake", path: "/messages" },
    pagination: { itemsPath: "items", maxPages: 1 },
    search: { query: "Figma MCP", textPaths: ["text"] },
  };

  it("keeps the same owner's jobs, status, hits, continue, and delete apart per organization", async () => {
    const action = searchAction();
    const started = (await action.run({
      ...startArgs,
      jobId: "job-1",
    })) as { coverage: { totalHits: number } };
    expect(started.coverage.totalHits).toBe(1);

    requestScope.orgId = ORG_B;
    expect(
      ((await action.run({ operation: "list" })) as { jobs: unknown[] }).jobs,
    ).toEqual([]);
    for (const operation of [
      "status",
      "results",
      "continue",
      "delete",
    ] as const) {
      await expect(action.run({ operation, jobId: "job-1" })).rejects.toThrow(
        /not found/,
      );
    }
    const reader = createProviderCorpusJobReadAction({ appId: "analytics" });
    await expect(
      reader.run({ operation: "results", jobId: "job-1" }),
    ).rejects.toThrow(/not found/);

    await expect(action.run({ ...startArgs, jobId: "job-1" })).rejects.toThrow(
      /different owner or organization/,
    );

    requestScope.orgId = ORG_A;
    const results = (await action.run({
      operation: "results",
      jobId: "job-1",
    })) as { hits: Array<{ id: string }> };
    expect(results.hits.map((hit) => hit.id)).toEqual(["m1"]);
    expect(
      ((await action.run({ operation: "list" })) as { total: number }).total,
    ).toBe(1);
  });

  it("reads a batch job's input dataset in the job's persisted organization", async () => {
    const meta = {
      id: "ds_input",
      updatedAt: 100,
      rowCount: 1,
      byteSize: 10,
    };
    stagedStore.getStagedDatasetMeta.mockResolvedValue(meta);
    stagedStore.getStagedDatasetRows.mockResolvedValue([{ id: "c1" }]);
    const action = createProviderCorpusJobAction({
      appId: "analytics",
      getRuntime: () => ({
        executeRequest: async () => providerEnvelope({ callTranscripts: [] }),
      }),
    });

    await action.run({
      operation: "start",
      jobId: "batch-1",
      mode: "batch-search",
      request: {
        provider: "fake",
        method: "POST",
        path: "/calls/transcript",
        body: { filter: {} },
      },
      batch: {
        inputDatasetId: "ds_input",
        itemBodyPath: "filter.callIds",
        responseItemsPath: "callTranscripts",
      },
      search: { query: "Figma MCP", textPaths: ["transcript"] },
    });

    expect(stagedStore.getStagedDatasetMeta).toHaveBeenCalled();
    for (const call of stagedStore.getStagedDatasetMeta.mock.calls) {
      expect(call[0]).toMatchObject({ id: "ds_input", orgId: ORG_A });
    }

    stagedStore.getStagedDatasetMeta.mockClear();
    requestScope.orgId = ORG_B;
    await expect(
      action.run({ operation: "continue", jobId: "batch-1" }),
    ).rejects.toThrow(/not found/);
    expect(stagedStore.getStagedDatasetMeta).not.toHaveBeenCalled();
  });

  it("refuses to append hits to, read hits from, update, or delete another organization's job", async () => {
    await createProviderCorpusJob({ ...scope(ORG_A), ...baseJob });
    await appendProviderCorpusJobHits({
      jobId: "job-1",
      ...scope(ORG_A),
      startIndex: 0,
      hits: [{ id: "h0" }],
    });

    for (const other of [ORG_B, null]) {
      await expect(
        appendProviderCorpusJobHits({
          jobId: "job-1",
          ...scope(other),
          startIndex: 1,
          hits: [{ id: "intruder" }],
        }),
      ).rejects.toThrow(/not found/);
      await expect(
        getProviderCorpusJobHits({ jobId: "job-1", ...scope(other) }),
      ).resolves.toEqual([]);
      await expect(
        updateProviderCorpusJob({ ...scope(other), status: "failed" }),
      ).resolves.toBeNull();
      await expect(deleteProviderCorpusJob({ ...scope(other) })).resolves.toBe(
        false,
      );
      await expect(
        createProviderCorpusJob({ ...scope(other), ...baseJob }),
      ).rejects.toThrow(/different owner or organization/);
    }

    expect((await getProviderCorpusJob(scope(ORG_A)))?.status).toBe("paused");
    expect(
      (await getProviderCorpusJobHits({ jobId: "job-1", ...scope(ORG_A) })).map(
        (hit) => hit.id,
      ),
    ).toEqual(["h0"]);
  });

  it("makes legacy-scoped jobs invisible and refuses reserved organization ids", async () => {
    jobs.set("legacy-job", {
      id: "legacy-job",
      app_id: "analytics",
      owner_email: ada,
      org_id: STAGED_DATASET_LEGACY_SCOPE,
    });
    hits.set("legacy-job", [{ id: "legacy-hit" }]);

    for (const orgId of [null, ORG_A]) {
      await expect(
        getProviderCorpusJob(scope(orgId, "legacy-job")),
      ).resolves.toBeNull();
      await expect(
        getProviderCorpusJobHits({ jobId: "legacy-job", ...scope(orgId) }),
      ).resolves.toEqual([]);
      await expect(
        listProviderCorpusJobs({ appId: "analytics", ownerEmail: ada, orgId }),
      ).resolves.toEqual([]);
      await expect(
        deleteProviderCorpusJob(scope(orgId, "legacy-job")),
      ).resolves.toBe(false);
    }
    expect(hits.get("legacy-job")).toEqual([{ id: "legacy-hit" }]);

    for (const orgId of [
      STAGED_DATASET_LEGACY_SCOPE,
      STAGED_DATASET_PERSONAL_SCOPE,
    ]) {
      await expect(getProviderCorpusJob(scope(orgId))).rejects.toThrow(
        /reserved/,
      );
    }
  });
});
