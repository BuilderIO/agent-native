import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  upsertDashboard: vi.fn(async (..._args: unknown[]) => ({ archivedAt: null })),
  upsertDashboardWithRetryOutcome: vi.fn(),
  dryRunQuery: vi.fn(),
  resolvePanel: vi.fn(),
  hasCollabState: vi.fn(async () => false),
  applyText: vi.fn(async () => undefined),
  seedFromText: vi.fn(async () => undefined),
}));

function defaultUpsertDashboardWithRetryOutcome(
  id: string,
  ctx: unknown,
  mutate: (existing: any) =>
    | Promise<{ kind: string; body: unknown }>
    | {
        kind: string;
        body: unknown;
      },
) {
  return (async () => {
    const existing = await mocks.getDashboard(id, ctx);
    if (!existing) {
      throw new Error(
        `dashboard "${id}" not found (or you don't have access).`,
      );
    }
    // The edit mutates the record's config in place, so snapshot it first.
    const stored = JSON.stringify(existing.config);
    const { kind, body } = await mutate(existing);
    // Like the store: an identical config persists nothing and returns the
    // stored record, with the same revision.
    if (JSON.stringify(body) === stored) {
      return { dashboard: existing, didWrite: false };
    }
    await mocks.upsertDashboard(id, kind, body, ctx);
    return {
      dashboard: { ...existing, kind, config: body, updatedAt: "moved" },
      didWrite: true,
    };
  })();
}

vi.mock("@agent-native/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@agent-native/core")>();
  return {
    ...actual,
    embedApp: vi.fn((value: unknown) => value),
  };
});

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: vi.fn(
    ({
      app,
      view,
      params,
    }: {
      app: string;
      view: string;
      params?: { dashboardId?: string };
    }) => {
      const suffix = params?.dashboardId ? `/${params.dashboardId}` : "";
      return `/${app}/${view}${suffix}`;
    },
  ),
  getRequestOrgId: () => null,
  getRequestUserEmail: () => "alice@example.com",
}));

vi.mock("@agent-native/core/collab", () => ({
  applyText: mocks.applyText,
  getText: vi.fn(async () => ""),
  hasCollabState: mocks.hasCollabState,
  seedFromText: mocks.seedFromText,
}));

vi.mock("../server/lib/dashboards-store", () => ({
  assertDashboardEditable: vi.fn(async () => undefined),
  getDashboard: mocks.getDashboard,
  upsertDashboardOutcome: async (...args: unknown[]) => ({
    dashboard: await mocks.upsertDashboard(...args),
    didWrite: true,
  }),
  upsertDashboardWithRetryOutcome: mocks.upsertDashboardWithRetryOutcome,
  DashboardConflictError: class DashboardConflictError extends Error {},
}));

vi.mock("../server/lib/bigquery", () => ({
  dryRunQuery: mocks.dryRunQuery,
  dryRunQuerySchema: vi.fn(async () => ({ error: null })),
}));

// Agent saves run their panels through the source resolver before committing.
vi.mock(
  "@agent-native/core/server/request-context",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@agent-native/core/server/request-context")
    >()),
    getCredentialContext: () => ({
      userEmail: "alice@example.com",
      orgId: null,
    }),
  }),
);
vi.mock("../server/lib/dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolvePanel,
}));

const { DashboardConflictError } =
  await import("../server/lib/dashboards-store");
const { default: updateDashboard, validatePanelSql } =
  await import("./update-dashboard");

function panel(id: string) {
  return {
    id,
    title: id,
    source: "first-party",
    chartType: "metric",
    width: 1,
    sql: "SELECT COUNT(*) AS value FROM analytics_events WHERE event_date >= '2020-01-01'",
  };
}

// The dashboard as stored before the save (a different name), then as saved.
function seedRenameSave(config: { name: string; panels: unknown[] }) {
  const updatedAt = "2026-10-06T00:00:00.000Z";
  mocks.upsertDashboard.mockResolvedValue({ archivedAt: null, updatedAt });
  mocks.getDashboard
    .mockResolvedValueOnce({
      config: { ...config, name: "Weekly draft" },
      updatedAt: "2026-10-05T00:00:00.000Z",
    })
    .mockResolvedValue({ config, updatedAt });
}

describe("update-dashboard proof-of-done summary", () => {
  beforeEach(() => {
    mocks.getDashboard.mockReset();
    mocks.upsertDashboard.mockClear();
    mocks.upsertDashboardWithRetryOutcome.mockReset();
    mocks.upsertDashboardWithRetryOutcome.mockImplementation(
      defaultUpsertDashboardWithRetryOutcome,
    );
    mocks.dryRunQuery.mockReset();
    mocks.dryRunQuery.mockResolvedValue(null);
    mocks.resolvePanel.mockReset();
    mocks.resolvePanel.mockResolvedValue({
      rows: [{ value: 1 }],
      schema: [{ name: "value", type: "INT64" }],
    });
    mocks.hasCollabState.mockClear();
    mocks.applyText.mockClear();
    mocks.seedFromText.mockClear();
  });

  it("is exposed to the dashboard editor's browser action client", () => {
    expect(updateDashboard.http).toEqual({ method: "POST" });
  });

  it("uses custom date interpolation for BigQuery dry-run validation", async () => {
    const error = await validatePanelSql({
      variables: {
        timeRange: "custom",
        timeRangeStart: "2026-01-01",
        timeRangeEnd: "2026-01-31",
      },
      panels: [
        {
          id: "signups",
          title: "Signups",
          source: "bigquery",
          chartType: "line",
          width: 1,
          sql: "SELECT * FROM events WHERE ('{{timeRange}}' IN ('', 'all') OR ('{{timeRange}}' = '365d' AND event_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 365 DAY)))",
        },
      ],
    });

    expect(error).toBeNull();
    expect(mocks.dryRunQuery).toHaveBeenCalledWith(
      expect.stringContaining("'custom' = 'custom' AND event_date >= DATE('"),
      expect.any(Object),
    );
  });

  it("validates with the variable state the page resolves, not guessed filter defaults", async () => {
    await validatePanelSql({
      variables: { mode: "from-variable", app: "from-variable" },
      filters: [
        { id: "mode", label: "Mode", type: "toggle", default: "on" },
        { id: "app", label: "App", type: "select", default: "mail" },
      ],
      panels: [
        {
          id: "p",
          title: "P",
          source: "bigquery",
          chartType: "line",
          width: 1,
          sql: "SELECT '{{mode}}' AS m, '{{app}}' AS a",
        },
      ],
    });

    // A toggle resolves empty and a filter beats a same-named variable.
    expect(mocks.dryRunQuery).toHaveBeenCalledWith(
      "SELECT '' AS m, 'mail' AS a",
      expect.any(Object),
    );
  });

  it("does not mark frontend saves as AI edits", async () => {
    mocks.hasCollabState.mockResolvedValue(true);
    const config = { name: "Weekly", panels: [panel("a")] };
    seedRenameSave(config);

    await updateDashboard.run(
      { dashboardId: "weekly", config },
      { caller: "frontend" },
    );

    expect(mocks.applyText).toHaveBeenCalledWith(
      "dash-weekly",
      JSON.stringify(config),
      "content",
      undefined,
      expect.objectContaining({ validateSnapshot: expect.any(Function) }),
    );
  });

  it("marks agent tool edits as AI edits", async () => {
    mocks.hasCollabState.mockResolvedValue(true);
    const config = { name: "Weekly", panels: [panel("a")] };
    seedRenameSave(config);

    await updateDashboard.run(
      { dashboardId: "weekly", config },
      { caller: "tool" },
    );

    expect(mocks.applyText).toHaveBeenCalledWith(
      "dash-weekly",
      JSON.stringify(config),
      "content",
      "agent",
      expect.objectContaining({ validateSnapshot: expect.any(Function) }),
    );
  });

  it("rejects a full-config save that removes an all-time panel's lifetime label", async () => {
    const storedConfig = {
      name: "Weekly",
      filters: [],
      panels: [
        {
          ...panel("a"),
          title: "Lifetime signups",
          config: { timeScope: "all-time" },
        },
      ],
    };
    const nextConfig = {
      ...storedConfig,
      panels: [{ ...storedConfig.panels[0], title: "Signups" }],
    };
    mocks.getDashboard.mockResolvedValue({
      kind: "sql",
      config: storedConfig,
      updatedAt: "2026-10-05T00:00:00.000Z",
    });

    await expect(
      updateDashboard.run({ dashboardId: "weekly", config: nextConfig }),
    ).rejects.toThrow(/description or title.*lifetime/);

    expect(mocks.upsertDashboard).not.toHaveBeenCalled();
    expect(mocks.dryRunQuery).not.toHaveBeenCalled();
  });

  it("returns panelCount + summary on a full config replace", async () => {
    const result: any = await updateDashboard.run({
      dashboardId: "weekly",
      config: {
        name: "Weekly",
        panels: [panel("a"), panel("b"), panel("c")],
      },
    });

    expect(result.panelCount).toBe(3);
    expect(result.appliedOps).toBe(0);
    expect(result.summary).toMatch(/3 panel/);
    expect(result.config).toBeUndefined();
    expect(result.firstPanelIds).toEqual(["a", "b", "c"]);
  });

  it("can include the full config when explicitly requested", async () => {
    const result: any = await updateDashboard.run({
      dashboardId: "weekly",
      returnConfig: true,
      config: {
        name: "Weekly",
        panels: [panel("a")],
      },
    });

    expect(result.config).toBeDefined();
    expect(result.panelOrder).toEqual(["a"]);
  });

  it("returns appliedOps + resulting panelCount after batched insert ops", async () => {
    mocks.getDashboard.mockResolvedValue({
      kind: "sql",
      config: { name: "Weekly", panels: [panel("a")] },
      updatedAt: "2026-10-06T00:00:00.000Z",
    });

    const result = await runWithRequestContext({ provenUiRequest: true }, () =>
      updateDashboard.run(
        {
          dashboardId: "weekly",
          expectedUpdatedAt: "2026-10-06T00:00:00.000Z",
          ops: [
            { op: "insert", path: "/panels/-", value: panel("b") },
            { op: "insert", path: "/panels/-", value: panel("c") },
          ],
        },
        { caller: "frontend" },
      ),
    );

    expect(result.appliedOps).toBe(2);
    expect(result.panelCount).toBe(3);
    expect(result.summary).toMatch(/Applied 2 op\(s\)/);
    expect(result.summary).toMatch(/3 panel/);
    expect(mocks.upsertDashboard).toHaveBeenCalledTimes(1);
    const saved = mocks.upsertDashboard.mock.calls[0][2] as {
      panels: Array<{ id: string }>;
    };
    expect(saved.panels.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(result.config).toBeUndefined();
    expect(result.panelOrder).toEqual(["a", "b", "c"]);
  });

  it("supports id alias plus panelOrder for simple panel reorders", async () => {
    mocks.getDashboard.mockResolvedValue({
      kind: "sql",
      config: { name: "Weekly", panels: [panel("a"), panel("b"), panel("c")] },
    });

    const result: any = await updateDashboard.run({
      id: "weekly",
      panelOrder: ["c", "a"],
    });

    expect(mocks.dryRunQuery).not.toHaveBeenCalled();
    expect(result.panelOrder).toEqual(["c", "a", "b"]);
    expect(result.firstPanelIds).toEqual(["c", "a", "b"]);
    const saved = mocks.upsertDashboard.mock.calls[0][2] as {
      panels: Array<{ id: string }>;
    };
    expect(saved.panels.map((p) => p.id)).toEqual(["c", "a", "b"]);
  });

  it("accepts panelOrder as a JSON string for shell and legacy callers", async () => {
    mocks.getDashboard.mockResolvedValue({
      kind: "sql",
      config: { name: "Weekly", panels: [panel("a"), panel("b"), panel("c")] },
    });

    const result: any = await updateDashboard.run({
      dashboardId: "weekly",
      panelOrder: '["b","c"]',
    });

    expect(result.panelOrder).toEqual(["b", "c", "a"]);
  });

  it("validates dashboard config after ops before saving", async () => {
    mocks.getDashboard.mockResolvedValue({
      kind: "sql",
      config: { name: "Weekly", panels: [panel("a")] },
      updatedAt: "2026-10-06T00:00:00.000Z",
    });

    await expect(
      runWithRequestContext({ provenUiRequest: true }, () =>
        updateDashboard.run(
          {
            dashboardId: "weekly",
            expectedUpdatedAt: "2026-10-06T00:00:00.000Z",
            ops: [{ op: "remove", path: "/panels/0/title" }],
          },
          { caller: "frontend" },
        ),
      ),
    ).rejects.toThrow(/panel "a" title is missing/);

    expect(mocks.upsertDashboard).not.toHaveBeenCalled();
  });

  it("rejects a fenced insert on a concurrent change and applies it only after an explicit fresh request", async () => {
    const before = {
      kind: "sql",
      config: { name: "Weekly", panels: [panel("a")] },
      updatedAt: "2026-10-06T00:00:00.000Z",
    };
    const peer = {
      ...before,
      config: { name: "Weekly", panels: [panel("a"), panel("writer-a")] },
      updatedAt: "2026-10-06T00:00:01.000Z",
    };
    const conflict = new DashboardConflictError(
      "weekly",
      peer.updatedAt,
      before.updatedAt,
    );
    let mutations = 0;
    mocks.upsertDashboardWithRetryOutcome.mockImplementationOnce(
      async (
        id: string,
        ctx: unknown,
        mutate: Parameters<typeof defaultUpsertDashboardWithRetryOutcome>[2],
        _attempts: unknown,
        guard: { expectedUpdatedAt?: string },
      ) => {
        const { kind, body } = await mutate(structuredClone(before));
        mutations += 1;
        // The peer commits between the initial read and compare-and-set.
        mocks.getDashboard.mockResolvedValue(structuredClone(peer));
        if (guard.expectedUpdatedAt !== peer.updatedAt) throw conflict;
        await mocks.upsertDashboard(id, kind, body, ctx);
        return { dashboard: { ...peer, kind, config: body }, didWrite: true };
      },
    );

    const insert = (expectedUpdatedAt: string) =>
      runWithRequestContext({ provenUiRequest: true }, () =>
        updateDashboard.run(
          {
            dashboardId: "weekly",
            expectedUpdatedAt,
            ops: [
              { op: "insert", path: "/panels/-", value: panel("writer-b") },
            ],
          },
          { caller: "frontend" },
        ),
      );

    await expect(insert(before.updatedAt)).rejects.toBe(conflict);
    expect(mocks.upsertDashboardWithRetryOutcome).toHaveBeenCalledTimes(1);
    expect(mocks.upsertDashboardWithRetryOutcome).toHaveBeenNthCalledWith(
      1,
      "weekly",
      expect.anything(),
      expect.any(Function),
      undefined,
      expect.objectContaining({ expectedUpdatedAt: before.updatedAt }),
    );
    expect(mutations).toBe(1);
    expect(mocks.upsertDashboard).not.toHaveBeenCalled();
    expect(await mocks.getDashboard("weekly")).toEqual(peer);

    const result = await insert(peer.updatedAt);
    expect(mocks.upsertDashboardWithRetryOutcome).toHaveBeenNthCalledWith(
      2,
      "weekly",
      expect.anything(),
      expect.any(Function),
      undefined,
      expect.objectContaining({ expectedUpdatedAt: peer.updatedAt }),
    );
    expect(mocks.upsertDashboard).toHaveBeenCalledTimes(1);
    expect(result.panelOrder).toEqual(["a", "writer-a", "writer-b"]);
    expect(mocks.upsertDashboard).toHaveBeenCalledWith(
      "weekly",
      "sql",
      expect.objectContaining({
        panels: [panel("a"), panel("writer-a"), panel("writer-b")],
      }),
      expect.anything(),
    );
  });
});
