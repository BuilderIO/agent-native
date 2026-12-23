import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  DashboardConflictError: class DashboardConflictError extends Error {},
  assertDashboardEditable: vi.fn(async (): Promise<void> => undefined),
  dryRunQuery: vi.fn(async (): Promise<string | null> => null),
  resolvePanel: vi.fn(),
}));

vi.mock("@agent-native/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core")>()),
  embedApp: vi.fn((value: unknown) => value),
}));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  buildDeepLink: () => "/analytics/adhoc",
  getRequestOrgId: () => null,
  getRequestUserEmail: () => "alice@example.com",
}));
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
vi.mock("@agent-native/core/collab", () => ({
  applyText: vi.fn(async () => undefined),
  hasCollabState: vi.fn(async () => false),
  seedFromText: vi.fn(async () => undefined),
}));
vi.mock("../server/lib/bigquery", () => ({
  dryRunQuery: mocks.dryRunQuery,
  dryRunQuerySchema: vi.fn(async () => ({ error: null })),
}));
vi.mock("../server/lib/dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolvePanel,
}));

// A store with the real revision fence: a fenced save lands only on the
// updatedAt it was derived from, and the retry helper re-reads and re-runs the
// mutation on a lost race like upsertDashboardWithRetryOutcome does.
let row: { config: Record<string, unknown>; updatedAt: string } | null = null;
let version = 0;
const save = (config: Record<string, unknown>) => {
  row = { config: structuredClone(config), updatedAt: `v${++version}` };
};
const read = async () =>
  row
    ? {
        kind: "sql",
        config: structuredClone(row.config),
        updatedAt: row.updatedAt,
      }
    : null;
const write = async (
  id: string,
  config: Record<string, unknown>,
  expectedUpdatedAt?: string,
) => {
  if (
    expectedUpdatedAt !== undefined &&
    (!row || row.updatedAt !== expectedUpdatedAt)
  ) {
    throw new mocks.DashboardConflictError(id);
  }
  if (row && JSON.stringify(row.config) === JSON.stringify(config)) {
    return { dashboard: { ...row }, didWrite: false };
  }
  save(config);
  return { dashboard: { ...row! }, didWrite: true };
};

vi.mock("../server/lib/dashboards-store", () => ({
  assertDashboardEditable: mocks.assertDashboardEditable,
  DashboardConflictError: mocks.DashboardConflictError,
  getDashboard: vi.fn(read),
  upsertDashboardOutcome: vi.fn(
    (
      id: string,
      _kind: string,
      config: Record<string, unknown>,
      _ctx: unknown,
      expectedUpdatedAt?: string,
    ) => write(id, config, expectedUpdatedAt),
  ),
  upsertDashboardWithRetryOutcome: vi.fn(
    async (
      id: string,
      _ctx: unknown,
      mutate: (existing: any) => Promise<{ body: Record<string, unknown> }>,
      _maxAttempts?: number,
      guard: { expectedUpdatedAt?: string } = {},
    ) => {
      if (guard.expectedUpdatedAt !== undefined) {
        const existing = await read();
        if (!existing || existing.updatedAt !== guard.expectedUpdatedAt) {
          throw new mocks.DashboardConflictError(id);
        }
        const { body } = await mutate(existing);
        return write(id, body, existing.updatedAt);
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        const existing = (await read())!;
        const { body } = await mutate(existing);
        try {
          return await write(id, body, existing.updatedAt);
        } catch (err) {
          if (!(err instanceof mocks.DashboardConflictError)) throw err;
        }
      }
      throw new Error("kept changing concurrently");
    },
  ),
}));

const { default: updateDashboard } = await import("./update-dashboard");

const agent = { caller: "tool" } as never;
const frontend = { caller: "frontend" } as never;
const ROWS = [
  { week: "2026-09-01", app: "mail", n: 10 },
  { week: "2026-09-08", app: "mail", n: 11 },
];

function result(rows: Record<string, unknown>[]) {
  return {
    rows,
    schema: Object.keys(rows[0] ?? {}).map((name) => ({
      name,
      type: "STRING",
    })),
  };
}

function panel(id: string, sql = "SELECT week, app, n FROM t") {
  return {
    id,
    title: id,
    source: "bigquery",
    chartType: "line",
    width: 2,
    sql,
    config: { pivot: { xKey: "week", seriesKey: "app", valueKey: "n" } },
  };
}

const dashboard = (...panels: Record<string, unknown>[]) => ({
  name: "Growth",
  panels,
});
const stored = () => {
  if (!row) throw new Error("no dashboard is stored");
  return row;
};
const panelIds = () =>
  (row!.config.panels as Array<{ id: string }>).map(({ id }) => id);

beforeEach(() => {
  row = null;
  version = 0;
  mocks.assertDashboardEditable.mockReset();
  mocks.assertDashboardEditable.mockResolvedValue(undefined);
  mocks.dryRunQuery.mockReset();
  mocks.dryRunQuery.mockResolvedValue(null);
  mocks.resolvePanel.mockReset();
  mocks.resolvePanel.mockResolvedValue(result(ROWS));
});

describe("update-dashboard traffic default", () => {
  const trafficFilter = () =>
    (
      (row!.config.filters ?? []) as Array<{ id: string; default?: string }>
    ).find(({ id }) => id === "traffic_environment");

  it("starts a new dashboard on production", async () => {
    await updateDashboard.run(
      { dashboardId: "brand-new", config: dashboard(panel("a")) },
      agent,
    );

    expect(trafficFilter()?.default).toBe("production");
  });

  it("leaves an existing dashboard on all traffic", async () => {
    save(dashboard(panel("a")));

    await updateDashboard.run(
      {
        dashboardId: "older",
        config: { ...dashboard(panel("a")), name: "Renamed" },
      },
      agent,
    );

    expect(row!.config.name).toBe("Renamed");
    expect(trafficFilter()).toBeUndefined();
  });

  it("doesn't count a built-in's first saved copy as new", async () => {
    await updateDashboard.run(
      {
        dashboardId: "agent-native-templates-first-party",
        config: dashboard(panel("a")),
      },
      frontend,
    );

    expect(trafficFilter()).toBeUndefined();
  });
});

describe("update-dashboard saves that outlive their read", () => {
  const edited = () => dashboard(panel("a", "SELECT week, app, n FROM t2"));
  const concurrent = () => dashboard(panel("a"), panel("added-elsewhere"));

  describe("config replace", () => {
    it("rejects an agent save that another writer overtook while its panels were verified", async () => {
      save(dashboard(panel("a")));
      const concurrentVersion = concurrent();
      mocks.resolvePanel.mockImplementationOnce(async () => {
        save(concurrentVersion);
        return result(ROWS);
      });

      await expect(
        updateDashboard.run({ dashboardId: "growth", config: edited() }, agent),
      ).rejects.toMatchObject({
        errorCode: "dashboard_conflict",
        statusCode: 409,
      });

      expect(row!.config).toEqual(concurrentVersion);
    });

    it("saves the agent's replacement when nothing changed in between", async () => {
      save(dashboard(panel("a")));

      const saved: any = await updateDashboard.run(
        { dashboardId: "growth", config: edited() },
        agent,
      );

      expect(saved.verified).toBe(true);
      expect(row!.config).toEqual(edited());
    });

    it("keeps the caller's own expectedUpdatedAt as the fence", async () => {
      save(dashboard(panel("a")));
      const stale = row!.updatedAt;
      save(concurrent());

      await expect(
        updateDashboard.run(
          { dashboardId: "growth", config: edited(), expectedUpdatedAt: stale },
          agent,
        ),
      ).rejects.toMatchObject({ errorCode: "dashboard_conflict" });
      expect(panelIds()).toEqual(["a", "added-elsewhere"]);
    });

    it("keeps a UI save that sends no revision on last-write-wins", async () => {
      save(dashboard(panel("a")));
      mocks.dryRunQuery.mockImplementationOnce(async () => {
        save(concurrent());
        return null;
      });

      await updateDashboard.run(
        { dashboardId: "growth", config: edited() },
        frontend,
      );

      expect(row!.config).toEqual(edited());
    });
  });

  describe("ops", () => {
    const retitleFirst = [
      {
        op: "set" as const,
        path: "/panels/0/sql",
        value: "SELECT week, app, n FROM t2",
      },
    ];

    it.each(["tool", "cli", "automation", "http", "frontend"] as const)(
      "rejects unfenced %s pointer ops and points it at mutate-dashboard",
      async (caller) => {
        save(dashboard(panel("a")));
        const before = structuredClone(row);

        await expect(
          updateDashboard.run(
            { dashboardId: "growth", ops: retitleFirst },
            { caller },
          ),
        ).rejects.toMatchObject({
          errorCode: "expected_updated_at_required",
          statusCode: 400,
          message: expect.stringContaining("mutate-dashboard"),
        });

        expect(row).toEqual(before);
      },
    );

    it.each(["tool", "cli", "automation", "http", "frontend"] as const)(
      "does not reapply fenced %s pointer ops over a dashboard that changed",
      async (caller) => {
        save(dashboard(panel("a")));
        const stale = stored().updatedAt;
        save(dashboard(panel("inserted-elsewhere"), panel("a")));
        const concurrentVersion = structuredClone(stored().config);

        await expect(
          updateDashboard.run(
            {
              dashboardId: "growth",
              ops: retitleFirst,
              expectedUpdatedAt: stale,
            },
            { caller },
          ),
        ).rejects.toBeInstanceOf(mocks.DashboardConflictError);

        expect(stored().config).toEqual(concurrentVersion);
      },
    );

    it.each(["tool", "cli", "automation", "http", "frontend"] as const)(
      "applies fenced %s pointer ops to the version they were read from",
      async (caller) => {
        save(dashboard(panel("a")));

        const saved = await updateDashboard.run(
          {
            dashboardId: "growth",
            ops: retitleFirst,
            expectedUpdatedAt: stored().updatedAt,
          },
          { caller },
        );

        expect(saved).toMatchObject({
          saved: true,
          ...(["http", "frontend"].includes(caller) ? {} : { verified: true }),
        });
        expect((stored().config.panels as Array<{ sql: string }>)[0].sql).toBe(
          "SELECT week, app, n FROM t2",
        );
      },
    );

    it("refuses a frontend claim without a verified UI capability", async () => {
      save(dashboard(panel("a")));
      const before = structuredClone(row);
      await expect(
        runWithRequestContext(
          { appPageRequest: true, provenUiRequest: false },
          () =>
            updateDashboard.run(
              { dashboardId: "growth", ops: retitleFirst },
              {
                caller: "frontend",
                requestHeaders: new Headers({ "x-agent-native-frontend": "1" }),
              },
            ),
        ),
      ).rejects.toMatchObject({
        errorCode: "expected_updated_at_required",
        statusCode: 400,
      });
      expect(row).toEqual(before);
    });

    it("re-reads and reapplies an in-app edit when another writer lands during verification", async () => {
      save(dashboard(panel("a")));
      mocks.dryRunQuery.mockImplementationOnce(async () => {
        save(concurrent());
        return null;
      });

      const saved = await runWithRequestContext({ provenUiRequest: true }, () =>
        updateDashboard.run(
          {
            dashboardId: "growth",
            ops: retitleFirst,
          },
          frontend,
        ),
      );

      expect(saved).toMatchObject({ saved: true });
      expect(panelIds()).toEqual(["a", "added-elsewhere"]);
      expect((stored().config.panels as Array<{ sql: string }>)[0].sql).toBe(
        "SELECT week, app, n FROM t2",
      );
    });
  });

  describe("panelOrder", () => {
    it("reorders the freshest panel list when another writer adds a panel mid-save", async () => {
      save(dashboard(panel("a"), panel("b")));
      mocks.assertDashboardEditable.mockImplementationOnce(async () => {
        save(dashboard(panel("a"), panel("b"), panel("c")));
      });

      await updateDashboard.run(
        { dashboardId: "growth", panelOrder: ["b"] },
        agent,
      );

      expect(panelIds()).toEqual(["b", "a", "c"]);
    });
  });
});
