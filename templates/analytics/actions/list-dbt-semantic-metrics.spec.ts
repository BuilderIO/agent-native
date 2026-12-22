import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DbtMetricLookup } from "../server/lib/dbt-metric-catalog.js";

const session = {
  email: "member@example.com" as string | undefined,
  orgId: "org-1" as string | undefined,
};
let lookup: DbtMetricLookup = { status: "no-connection" };

vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: () => session.orgId,
  getRequestUserEmail: () => session.email,
}));

vi.mock("../server/lib/dbt-metric-catalog.js", () => ({
  loadDbtMetricCatalog: vi.fn(async () => lookup),
}));

const { default: listDbtSemanticMetrics } =
  await import("./list-dbt-semantic-metrics");

const connection = (id: string) => ({ id, label: id });

describe("list-dbt-semantic-metrics action", () => {
  beforeEach(() => {
    session.email = "member@example.com";
    session.orgId = "org-1";
    lookup = { status: "no-connection" };
  });

  it("reports not-connected when no dbt connection exists", async () => {
    await expect(listDbtSemanticMetrics.run({}, {} as never)).resolves.toEqual({
      status: "not-connected",
      metrics: [],
    });
  });

  it("lists live metrics once each, sorted by name", async () => {
    lookup = {
      status: "loaded",
      catalogs: [
        {
          connection: connection("prod"),
          status: "ready",
          totalItems: 2,
          metrics: [
            {
              name: "weekly_active_users",
              type: "cumulative",
              dimensions: [],
              granularities: [],
            },
            {
              name: "builder_signups",
              description: "Distinct Builder signups.",
              dimensions: [],
              granularities: [],
            },
          ],
        },
        {
          connection: connection("staging"),
          status: "ready",
          totalItems: 1,
          metrics: [
            { name: "builder_signups", dimensions: [], granularities: [] },
          ],
        },
      ],
    };

    await expect(listDbtSemanticMetrics.run({}, {} as never)).resolves.toEqual({
      status: "available",
      metrics: [
        { name: "builder_signups", description: "Distinct Builder signups." },
        { name: "weekly_active_users", type: "cumulative" },
      ],
    });
  });

  it("marks a list partial when one connection failed", async () => {
    lookup = {
      status: "loaded",
      catalogs: [
        {
          connection: connection("prod"),
          status: "ready",
          totalItems: 1,
          metrics: [
            { name: "nbms_created", dimensions: [], granularities: [] },
          ],
        },
        { connection: connection("staging"), status: "failed", message: "x" },
      ],
    };

    await expect(
      listDbtSemanticMetrics.run({}, {} as never),
    ).resolves.toMatchObject({ status: "partial" });
  });

  it("reports failed, not empty, when no catalog could be read", async () => {
    lookup = {
      status: "loaded",
      catalogs: [
        { connection: connection("prod"), status: "failed", message: "x" },
      ],
    };
    await expect(listDbtSemanticMetrics.run({}, {} as never)).resolves.toEqual({
      status: "failed",
      metrics: [],
    });

    lookup = { status: "unavailable", message: "x" };
    await expect(listDbtSemanticMetrics.run({}, {} as never)).resolves.toEqual({
      status: "failed",
      metrics: [],
    });
  });

  it("requires a signed-in user", async () => {
    session.email = undefined;
    await expect(listDbtSemanticMetrics.run({}, {} as never)).rejects.toThrow(
      /authenticated user/,
    );
  });
});
