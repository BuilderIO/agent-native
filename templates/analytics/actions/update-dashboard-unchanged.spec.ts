import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  DashboardConflictError: class DashboardConflictError extends Error {},
  assertDashboardEditable: vi.fn(async (): Promise<void> => undefined),
  dryRunQuery: vi.fn(async (): Promise<string | null> => null),
  queueDashboardCollabSync: vi.fn(),
  resolvePanel: vi.fn(),
  track: vi.fn(),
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
vi.mock("@agent-native/core/tracking", () => ({ track: mocks.track }));
vi.mock("../server/lib/dashboard-collab-sync", () => ({
  queueDashboardCollabSync: mocks.queueDashboardCollabSync,
}));
vi.mock("../server/lib/bigquery", () => ({
  dryRunQuery: mocks.dryRunQuery,
  dryRunQuerySchema: vi.fn(async () => ({ error: null })),
}));
vi.mock("../server/lib/dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolvePanel,
}));

// The store's contract (see dashboards-store.interleave.spec.ts): every write
// moves updatedAt, a fenced save lands only on the revision it was built from,
// and a save identical to what is stored persists nothing and returns the
// stored record untouched with `didWrite: false`. An unfenced save compares
// against the latest row, so a peer's identical save that landed after the
// caller read the dashboard moves `updatedAt` without this save writing.
let row: { config: Record<string, unknown>; updatedAt: string } | null = null;
let version = 0;
let writes = 0;
const save = (config: Record<string, unknown>) => {
  writes += 1;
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
  const didWrite =
    !row || JSON.stringify(row.config) !== JSON.stringify(config);
  if (didWrite) save(config);
  return { dashboard: (await read())!, didWrite };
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
        return write(id, body, guard.expectedUpdatedAt);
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
const store = await import("../server/lib/dashboards-store");

const agent = { caller: "tool" } as never;
const frontend = { caller: "frontend" } as never;
const SQL = "SELECT week, app, n FROM t";
const EDITED_SQL = "SELECT week, app, n FROM t LIMIT 5";
const ROWS = [
  { week: "2026-09-01", app: "mail", n: 10 },
  { week: "2026-09-08", app: "mail", n: 11 },
];

function panel(id: string, sql = SQL) {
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
const setSql = (sql: string) => ({
  expectedUpdatedAt: "v1",
  ops: [{ op: "set" as const, path: "/panels/0/sql", value: sql }],
});

const identicalWrites: [string, Record<string, unknown>][] = [
  ["a config replace", { config: dashboard(panel("a"), panel("b")) }],
  ["a panelOrder reorder", { panelOrder: ["a"] }],
  ["an ops edit", setSql(SQL)],
];
// The store's answer for the next save, whatever its own revision bookkeeping
// would have said: the action must read `didWrite`, not infer it.
function stubStoreOutcome(
  path: "config" | "retry",
  didWrite: boolean,
  updatedAt: string,
) {
  const record = async (config: Record<string, unknown>) =>
    ({ ...(await read())!, config, updatedAt }) as never;
  if (path === "config") {
    vi.mocked(store.upsertDashboardOutcome).mockImplementationOnce(
      async (_id, _kind, config) => ({
        dashboard: await record(config),
        didWrite,
      }),
    );
  } else {
    vi.mocked(store.upsertDashboardWithRetryOutcome).mockImplementationOnce(
      async (_id, _ctx, mutate) => {
        const { body } = await mutate((await read())! as never);
        return { dashboard: await record(body), didWrite };
      },
    );
  }
}

const storeWritePaths: [string, "config" | "retry", Record<string, unknown>][] =
  [
    [
      "a config replace",
      "config",
      { config: dashboard(panel("a", EDITED_SQL), panel("b")) },
    ],
    ["a panelOrder reorder", "retry", { panelOrder: ["b"] }],
    ["an ops edit", "retry", setSql(EDITED_SQL)],
  ];

const changingWrites: [string, Record<string, unknown>][] = [
  [
    "a config replace",
    { config: dashboard(panel("a", EDITED_SQL), panel("b")) },
  ],
  ["a panelOrder reorder", { panelOrder: ["b"] }],
  ["an ops edit", setSql(EDITED_SQL)],
];

beforeEach(() => {
  row = null;
  version = 0;
  writes = 0;
  save(dashboard(panel("a"), panel("b")));
  writes = 0;
  mocks.assertDashboardEditable.mockReset();
  mocks.assertDashboardEditable.mockResolvedValue(undefined);
  mocks.dryRunQuery.mockClear();
  mocks.queueDashboardCollabSync.mockClear();
  mocks.track.mockClear();
  mocks.resolvePanel.mockReset();
  mocks.resolvePanel.mockResolvedValue({
    rows: ROWS,
    schema: Object.keys(ROWS[0]).map((name) => ({ name, type: "STRING" })),
  });
});

describe("update-dashboard saves that change nothing", () => {
  describe.each(identicalWrites)(
    "%s that matches what is stored",
    (_, args) => {
      it("tells an agent nothing was saved, with a no-change receipt and where to look", async () => {
        const stored = row!.updatedAt;

        const result: any = await updateDashboard.run(
          { dashboardId: "growth", ...args } as never,
          agent,
        );

        expect(result).toMatchObject({
          saved: false,
          changed: false,
          updatedAt: stored,
          _receipt: {
            changed: false,
            verified: "unverified",
            subject: "growth",
          },
        });
        expect(result.summary).toContain("No dashboard changes were needed");
        expect(result.summary).toContain("inspect-dashboard-panel");
        expect(result).not.toHaveProperty("verified");
        expect(writes).toBe(0);
        expect(row!.updatedAt).toBe(stored);
        expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
        expect(mocks.track).not.toHaveBeenCalled();
        expect(mocks.resolvePanel).not.toHaveBeenCalled();
      });

      it("gives a UI caller the same unchanged result with no receipt or agent hint", async () => {
        const result: any = await updateDashboard.run(
          { dashboardId: "growth", ...args } as never,
          frontend,
        );

        expect(result).toMatchObject({
          saved: false,
          changed: false,
          updatedAt: row!.updatedAt,
        });
        expect(result.summary).toContain("No dashboard changes were needed");
        expect(result.summary).not.toContain("inspect-dashboard-panel");
        expect(result).not.toHaveProperty("_receipt");
        expect(writes).toBe(0);
        expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
        expect(mocks.track).not.toHaveBeenCalled();
      });
    },
  );

  describe.each(changingWrites)("%s that changes the dashboard", (_, args) => {
    it("still reports an agent save with the normal receipt, a sync, and tracking", async () => {
      const before = row!.updatedAt;

      const result: any = await updateDashboard.run(
        { dashboardId: "growth", ...args } as never,
        agent,
      );

      expect(result).toMatchObject({
        saved: true,
        changed: true,
        _receipt: { changed: true, subject: "growth" },
      });
      expect(result._receipt.summary).not.toContain("Nothing was written");
      expect(result.updatedAt).not.toBe(before);
      expect(writes).toBe(1);
      expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
      expect(mocks.track).toHaveBeenCalledOnce();
    });

    it("reports a UI save as changed with no receipt", async () => {
      const result: any = await updateDashboard.run(
        { dashboardId: "growth", ...args } as never,
        frontend,
      );

      expect(result).toMatchObject({ saved: true, changed: true });
      expect(result).not.toHaveProperty("_receipt");
      expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
    });
  });

  it("refuses verified UI ops without a revision", async () => {
    const before = structuredClone(row);
    await expect(
      runWithRequestContext({ provenUiRequest: true }, () =>
        updateDashboard.run(
          { dashboardId: "growth", ops: setSql(EDITED_SQL).ops },
          frontend,
        ),
      ),
    ).rejects.toMatchObject({
      errorCode: "expected_updated_at_required",
      statusCode: 400,
    });
    expect(row).toEqual(before);
    expect(writes).toBe(0);
    expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("applies a verified UI edit at its current revision only", async () => {
    await runWithRequestContext({ provenUiRequest: true }, () =>
      updateDashboard.run(
        { dashboardId: "growth", ...setSql(EDITED_SQL) },
        frontend,
      ),
    );
    expect(row).toMatchObject({
      config: {
        panels: [
          { id: "a", sql: EDITED_SQL },
          { id: "b", sql: SQL },
        ],
      },
      updatedAt: "v2",
    });
    expect(writes).toBe(1);
  });

  it("rejects a UI ops edit when a peer writes after the fenced revision was read", async () => {
    const concurrent = dashboard(panel("inserted"), panel("a"), panel("b"));
    mocks.assertDashboardEditable.mockImplementationOnce(async () => {
      save(concurrent);
    });

    await expect(
      runWithRequestContext({ provenUiRequest: true }, () =>
        updateDashboard.run(
          { dashboardId: "growth", ...setSql(EDITED_SQL) },
          frontend,
        ),
      ),
    ).rejects.toBeInstanceOf(mocks.DashboardConflictError);

    expect(row).toEqual({ config: concurrent, updatedAt: "v2" });
    expect(writes).toBe(1);
    expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("still reports a UI save as changed when it reverts a peer's write that landed after it loaded the config", async () => {
    const loaded = structuredClone(row!.config);
    let peer = "";
    mocks.assertDashboardEditable.mockImplementationOnce(async () => {
      save(dashboard(panel("a", EDITED_SQL), panel("b")));
      peer = row!.updatedAt;
    });

    const result: any = await updateDashboard.run(
      { dashboardId: "growth", config: loaded },
      frontend,
    );

    expect(result).toMatchObject({ saved: true, changed: true });
    expect(result.updatedAt).not.toBe(peer);
    expect(row!.config).toEqual(loaded);
    expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
  });

  describe("a UI config save overtaken by a peer's save while it validated", () => {
    const edited = () => dashboard(panel("a", EDITED_SQL), panel("b"));

    it("is unchanged when the peer already saved the same config", async () => {
      const loaded = row!.updatedAt;
      mocks.dryRunQuery.mockImplementationOnce(async () => {
        save(edited());
        return null;
      });

      const result: any = await updateDashboard.run(
        { dashboardId: "growth", config: edited() },
        frontend,
      );

      expect(result).toMatchObject({
        saved: false,
        changed: false,
        updatedAt: row!.updatedAt,
      });
      expect(row!.updatedAt).not.toBe(loaded);
      expect(result).not.toHaveProperty("_receipt");
      expect(writes).toBe(1);
      expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
      expect(mocks.track).not.toHaveBeenCalled();
    });

    it("is still changed when the peer saved something different", async () => {
      mocks.dryRunQuery.mockImplementationOnce(async () => {
        save(dashboard(panel("a"), panel("b"), panel("added-elsewhere")));
        return null;
      });

      const result: any = await updateDashboard.run(
        { dashboardId: "growth", config: edited() },
        frontend,
      );

      expect(result).toMatchObject({
        saved: true,
        changed: true,
        updatedAt: row!.updatedAt,
      });
      expect(row!.config).toEqual(edited());
      expect(writes).toBe(2);
      expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
      expect(mocks.track).toHaveBeenCalledOnce();
    });
  });

  describe.each(storeWritePaths)("%s", (_, path, args) => {
    it("is unchanged when the store reports no write, even though the record it returns is newer", async () => {
      stubStoreOutcome(path, false, "peer-newer");

      const result: any = await updateDashboard.run(
        { dashboardId: "growth", ...args } as never,
        frontend,
      );

      expect(result).toMatchObject({
        saved: false,
        changed: false,
        updatedAt: "peer-newer",
      });
      expect(mocks.queueDashboardCollabSync).not.toHaveBeenCalled();
      expect(mocks.track).not.toHaveBeenCalled();
    });

    it("is saved when the store reports a write, even though the record's revision did not move", async () => {
      const stored = row!.updatedAt;
      stubStoreOutcome(path, true, stored);

      const result: any = await updateDashboard.run(
        { dashboardId: "growth", ...args } as never,
        frontend,
      );

      expect(result).toMatchObject({
        saved: true,
        changed: true,
        updatedAt: stored,
      });
      expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
      expect(mocks.track).toHaveBeenCalledOnce();
    });
  });

  it("reports a brand-new dashboard as saved", async () => {
    row = null;

    const result: any = await updateDashboard.run(
      { dashboardId: "fresh", config: dashboard(panel("a")) },
      agent,
    );

    expect(result).toMatchObject({
      saved: true,
      changed: true,
      _receipt: { changed: true },
    });
    expect(mocks.queueDashboardCollabSync).toHaveBeenCalledOnce();
  });
});
