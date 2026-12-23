// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const callAction = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/hooks", () => ({ callAction }));

import { SqlQueryRefusalError } from "@shared/sql-query-contract";

import { getTotalBytes, getUnknownScans, resetSession } from "./cost-tracker";
import { executeSqlQuery } from "./sql-query";

describe("SQL execution boundary with the real cost counter", () => {
  beforeEach(() => {
    callAction.mockReset();
    resetSession();
    vi.spyOn(console, "info").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(["bigquery", "first-party"] as const)(
    "preserves %s accounting receipts through the public query helper",
    async (source) => {
      for (const status of ["recorded", "pending", "unavailable"] as const) {
        const usageAccounting = {
          status,
          projectId: "test-project",
          jobId: "job-" + status,
          ...(status === "recorded" ? { usageStatus: "partial" as const } : {}),
        };
        callAction.mockResolvedValue({ rows: [{ n: 1 }], usageAccounting });
        expect(await executeSqlQuery("SELECT 1", source)).toMatchObject({
          rows: [{ n: 1 }],
          usageAccounting,
        });
      }
      expect(callAction).toHaveBeenCalledTimes(3);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(3);
    },
  );

  it.each(["bigquery", "first-party"] as const)(
    "keeps a %s result with missing provider cache metadata unknown",
    async (source) => {
      callAction.mockResolvedValue({
        rows: [{ n: 1 }],
        cached: false,
        bytesProcessed: 4096,
      });

      const result = await executeSqlQuery("SELECT 1", source);

      expect(result).toMatchObject({ rows: [{ n: 1 }], cached: false });
      expect(result).not.toHaveProperty("providerCacheHit");
      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(1);
    },
  );

  it.each([
    [{}, 1],
    [{ providerCacheHit: false }, 1],
    [{ cached: true }, 0],
    [{ providerCacheHit: true }, 0],
    [{ cached: true, providerCacheHit: true }, 0],
  ] as const)(
    "does not charge a dashboard result with provenance %j",
    async (metadata, unknownScans) => {
      callAction.mockResolvedValue({
        rows: [],
        bytesProcessed: 4096,
        ...metadata,
      });

      await executeSqlQuery("SELECT 1", "bigquery");

      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(unknownScans);
    },
  );

  it.each([
    [undefined, 1],
    [null, 1],
    [0, 0],
    [-1, 0],
    [Number.NaN, 0],
    [Infinity, 0],
    ["4096", 0],
  ])(
    "does not invent scan bytes for %s and tallies %s unknown scans",
    async (bytesProcessed, unknownScans) => {
      callAction.mockResolvedValue({ rows: [], bytesProcessed });

      await executeSqlQuery("SELECT 1", "bigquery");

      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(unknownScans);
    },
  );

  it("does not invent a scan for a non-BigQuery response without bytes", async () => {
    callAction.mockResolvedValue({ rows: [{ n: 1 }] });

    expect(await executeSqlQuery("SELECT 1", "ga4")).toEqual({
      rows: [{ n: 1 }],
      schema: undefined,
    });

    expect(callAction).toHaveBeenCalledTimes(1);
    expect(getTotalBytes()).toBe(0);
    expect(getUnknownScans()).toBe(0);
  });

  it.each(["bigquery", "first-party"] as const)(
    "does not count a pre-query 401 for %s",
    async (source) => {
      const error = Object.assign(new Error("authentication required"), {
        status: 401,
      });
      callAction.mockRejectedValue(error);
      await expect(executeSqlQuery("SELECT 1", source)).rejects.toBe(error);
      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(0);
    },
  );

  it.each([403, 404, 500, undefined])(
    "keeps potentially submitted failures unknown for status %s",
    async (status) => {
      const error = Object.assign(new Error("query failed"), { status });
      callAction.mockRejectedValue(error);
      await expect(executeSqlQuery("SELECT 1", "bigquery")).rejects.toBe(error);
      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(1);
    },
  );

  it.each([
    "missing_api_key",
    "invalid_query",
    "unsupported_by_backend",
    "panel_sql_rejected",
  ])(
    "preserves the exact %s body refusal without inventing a status or scan",
    async (code) => {
      callAction.mockResolvedValue({ error: code, message: "Query refused" });
      const error = await executeSqlQuery("SELECT 1", "bigquery").catch(
        (error: unknown) => error,
      );
      expect(error).toBeInstanceOf(SqlQueryRefusalError);
      expect(error).toMatchObject({ code, message: "Query refused" });
      expect(error).not.toHaveProperty("status");
      expect(callAction).toHaveBeenCalledTimes(1);
      expect(getTotalBytes()).toBe(0);
      expect(getUnknownScans()).toBe(0);
    },
  );

  it("counts first-party BigQuery bytes once and preserves cached fetch times", async () => {
    const fetchedAt = "2026-10-14T12:00:00.000Z";
    const usageAccounting = {
      status: "pending" as const,
      projectId: "test-project",
      jobId: "original-job",
    };
    const response = {
      usageAccounting,
      rows: [{ n: 1 }],
      bytesProcessed: 4096,
      cached: false,
      providerCacheHit: false,
      fetchedAt,
    };
    callAction
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce({ ...response, cached: true })
      .mockResolvedValueOnce({ ...response, providerCacheHit: true });
    for (let i = 0; i < 3; i += 1) {
      await expect(
        executeSqlQuery("SELECT 1", "first-party"),
      ).resolves.toMatchObject({
        rows: [{ n: 1 }],
        fetchedAt,
        usageAccounting,
      });
      expect(getTotalBytes()).toBe(4096);
      expect(getUnknownScans()).toBe(0);
    }
    expect(callAction).toHaveBeenCalledTimes(3);
  });
});
