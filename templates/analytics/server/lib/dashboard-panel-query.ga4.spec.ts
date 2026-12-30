import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveCredential: vi.fn(),
  runReport: vi.fn(),
}));

vi.mock("@agent-native/core/credentials", () => ({
  resolveCredential: mocks.resolveCredential,
}));

vi.mock("./google-analytics", () => ({
  runReport: mocks.runReport,
}));

import { runDashboardPanelQuery } from "./dashboard-panel-query";

const ctx = { userEmail: "alice@example.com", orgId: "org-1" };
const query = JSON.stringify({ metrics: ["sessions"], dimensions: ["date"] });
const page = [
  { dimensionValues: [{ value: "20261201" }], metricValues: [{ value: "5" }] },
];

describe("dashboard-panel-query: GA4 source", () => {
  beforeEach(() => {
    mocks.resolveCredential.mockReset().mockResolvedValue("configured");
    mocks.runReport.mockReset();
  });

  it("marks the result truncated when GA4 holds more rows than it returned", async () => {
    mocks.runReport.mockResolvedValue({ rows: page, rowCount: 25_000 });

    const result = await runDashboardPanelQuery({ source: "ga4", query, ctx });

    expect(result).toEqual({
      rows: [{ date: "20261201", sessions: 5 }],
      schema: [
        { name: "date", type: "string" },
        { name: "sessions", type: "number" },
      ],
      truncated: true,
    });
  });

  it("leaves a complete result unmarked", async () => {
    mocks.runReport.mockResolvedValue({ rows: page, rowCount: 1 });

    const result = await runDashboardPanelQuery({ source: "ga4", query, ctx });

    expect(result).not.toHaveProperty("truncated");
  });
});
