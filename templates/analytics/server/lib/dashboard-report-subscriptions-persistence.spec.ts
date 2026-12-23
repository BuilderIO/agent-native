import { createRequire } from "node:module";

import { drizzle } from "drizzle-orm/pglite";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { PGlite } = createRequire(
  new URL("../../../../packages/core/package.json", import.meta.url),
)("@electric-sql/pglite");
const mocks = vi.hoisted(() => ({ getDb: vi.fn(), openDashboard: vi.fn() }));
vi.mock("../db/index.js", async () => ({
  getDb: mocks.getDb,
  schema: await vi.importActual("../db/schema.js"),
}));
vi.mock("./open-dashboard", () => ({ openDashboard: mocks.openDashboard }));
vi.mock("@agent-native/core/server", () => ({ recordChange: vi.fn() }));

import { BUILTIN_DASHBOARD_HIDDEN_BY } from "../../shared/builtin-dashboard-ids.js";
import {
  countEnabledDashboardReportSubscriptions,
  saveDashboardReportSubscription,
} from "./dashboard-report-subscriptions";

const ctx = { email: "owner@example.test", orgId: null };
const input = {
  dashboardId: "demo-node-exporter-aabbccdd",
  recipients: [ctx.email],
  timeOfDay: "09:00",
  timezone: "UTC",
  enabled: true,
};
const opened = {
  saved: {
    id: input.dashboardId,
    kind: "sql",
    title: "Copy",
    config: {},
    ownerEmail: ctx.email,
    orgId: null,
  },
};

// A fresh PGlite per test dominated this spec on CI; resetting the schema is milliseconds.
const sharedClient = await PGlite.create();
afterAll(async () => {
  await sharedClient.close();
});

describe("report subscription dashboard locking", () => {
  type Client = Awaited<ReturnType<typeof PGlite.create>>;
  let client: Client;
  let db: ReturnType<typeof drizzle>;
  let queries: string[];

  beforeEach(async () => {
    client = sharedClient;
    await client.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await client.exec(`
      CREATE TABLE dashboards (id TEXT PRIMARY KEY, hidden_by TEXT);
      CREATE TABLE dashboard_report_subscriptions (
        id TEXT PRIMARY KEY, dashboard_id TEXT NOT NULL, name TEXT NOT NULL,
        recipients TEXT NOT NULL, slack_webhook_url TEXT, filters TEXT NOT NULL,
        frequency TEXT NOT NULL, time_of_day TEXT NOT NULL, timezone TEXT NOT NULL,
        enabled BOOLEAN NOT NULL, next_run_at TEXT, last_run_at TEXT, last_status TEXT,
        last_error TEXT, last_capture_at TEXT, last_capture_mode TEXT, last_capture_error TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, owner_email TEXT NOT NULL, org_id TEXT
      );
    `);
    await client.query("INSERT INTO dashboards (id) VALUES ($1)", [
      input.dashboardId,
    ]);
    queries = [];
    db = drizzle(client, {
      logger: { logQuery: (query: string) => queries.push(query) },
    });
    mocks.getDb.mockReturnValue(db);
    mocks.openDashboard.mockResolvedValue(opened);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
  });

  describe("traffic on a report", () => {
    const openedWith = (filters: unknown[]) => ({
      saved: { ...opened.saved, config: { filters } },
    });
    const productionDefault = {
      id: "traffic_environment",
      label: "Traffic",
      type: "select",
      default: "production",
    };

    it("gives a new report the dashboard's default", async () => {
      mocks.openDashboard.mockResolvedValue(openedWith([productionDefault]));

      const saved = await saveDashboardReportSubscription(input, ctx);

      expect(saved.filters).toEqual({ f_traffic_environment: "production" });
    });

    it("keeps a choice the new report already made", async () => {
      mocks.openDashboard.mockResolvedValue(openedWith([productionDefault]));

      const saved = await saveDashboardReportSubscription(
        { ...input, filters: { f_traffic_environment: "beta" } },
        ctx,
      );

      expect(saved.filters).toEqual({ f_traffic_environment: "beta" });
    });

    it("refuses a traffic value the filter doesn't offer", async () => {
      await expect(
        saveDashboardReportSubscription(
          { ...input, filters: { f_traffic_environment: "staging" } },
          ctx,
        ),
      ).rejects.toThrow(
        "f_traffic_environment must be all, production or beta",
      );
    });

    it("refuses traffic under the filter's bare id, which reports don't read", async () => {
      await expect(
        saveDashboardReportSubscription(
          { ...input, filters: { traffic_environment: "beta" } },
          ctx,
        ),
      ).rejects.toThrow(
        "Set traffic as f_traffic_environment; a report doesn't read traffic_environment",
      );
    });

    it("gives nothing to a new report on a dashboard with no default", async () => {
      const saved = await saveDashboardReportSubscription(input, ctx);

      expect(saved.filters).toEqual({});
    });

    it("leaves an existing report on the traffic it was reading", async () => {
      const existing = await saveDashboardReportSubscription(input, ctx);
      mocks.openDashboard.mockResolvedValue(openedWith([productionDefault]));

      const saved = await saveDashboardReportSubscription(
        { ...input, id: existing.id, name: "Changed" },
        ctx,
      );

      expect(saved.filters).toEqual({});
    });
  });

  it("locks the parent before inserting a report subscription", async () => {
    const saved = await saveDashboardReportSubscription(input, ctx);
    expect(saved.dashboardId).toBe(input.dashboardId);
    const lock = queries.findIndex(
      (query) =>
        query.includes('from "dashboards"') && query.endsWith("for update"),
    );
    const insert = queries.findIndex((query) =>
      query.startsWith('insert into "dashboard_report_subscriptions"'),
    );
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(insert).toBeGreaterThan(lock);
  });

  it.each([false, true])(
    "rejects a deploy hide after the initial read (update=%s)",
    async (update) => {
      const existing = update
        ? await saveDashboardReportSubscription(input, ctx)
        : null;
      mocks.openDashboard.mockImplementationOnce(async () => {
        await client.query(
          "UPDATE dashboards SET hidden_by = $1 WHERE id = $2",
          [BUILTIN_DASHBOARD_HIDDEN_BY, input.dashboardId],
        );
        return opened;
      });
      await expect(
        saveDashboardReportSubscription(
          { ...input, id: existing?.id, name: "Changed" },
          ctx,
        ),
      ).rejects.toThrow("changed between read and write");
      const rows = await client.query(
        "SELECT name FROM dashboard_report_subscriptions",
      );
      expect(rows.rows).toEqual(update ? [{ name: "Copy daily email" }] : []);
    },
  );

  it("continues to support built-ins without a stored parent", async () => {
    mocks.openDashboard.mockResolvedValue({
      builtin: { id: "builtin-demo-node-exporter", title: "Demo", config: {} },
    });
    const saved = await saveDashboardReportSubscription(
      { ...input, dashboardId: "builtin-demo-node-exporter" },
      ctx,
    );
    expect(saved.dashboardId).toBe("builtin-demo-node-exporter");
  });

  it("rejects a custom parent deleted after the initial read", async () => {
    mocks.openDashboard.mockResolvedValue({
      saved: { ...opened.saved, id: "custom-dashboard" },
    });
    await expect(
      saveDashboardReportSubscription(
        { ...input, dashboardId: "custom-dashboard" },
        ctx,
      ),
    ).rejects.toThrow("changed between read and write");
    const rows = await client.query(
      "SELECT id FROM dashboard_report_subscriptions",
    );
    expect(rows.rows).toEqual([]);
  });

  it("continues to support an alias already forwarding to a built-in", async () => {
    await client.query("UPDATE dashboards SET hidden_by = $1 WHERE id = $2", [
      BUILTIN_DASHBOARD_HIDDEN_BY,
      input.dashboardId,
    ]);
    mocks.openDashboard.mockResolvedValue({
      builtin: { id: "builtin-demo-node-exporter", title: "Demo", config: {} },
    });
    const saved = await saveDashboardReportSubscription(input, ctx);
    expect(saved.dashboardId).toBe(input.dashboardId);
    expect(saved.name).toBe("Demo daily email");
  });
});

describe("enabled report schedule count", () => {
  type Client = Awaited<ReturnType<typeof PGlite.create>>;
  let client: Client;

  beforeEach(async () => {
    client = sharedClient;
    await client.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await client.exec(`
      CREATE TABLE dashboard_report_subscriptions (
        id TEXT PRIMARY KEY, dashboard_id TEXT NOT NULL, name TEXT NOT NULL,
        recipients TEXT NOT NULL, slack_webhook_url TEXT, filters TEXT NOT NULL,
        frequency TEXT NOT NULL, time_of_day TEXT NOT NULL, timezone TEXT NOT NULL,
        enabled BOOLEAN NOT NULL, next_run_at TEXT, last_run_at TEXT, last_status TEXT,
        last_error TEXT, last_capture_at TEXT, last_capture_mode TEXT, last_capture_error TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, owner_email TEXT NOT NULL, org_id TEXT
      );
    `);
    const schedules: Array<[string, string, boolean, string, string | null]> = [
      ["s1", "shared-copy", true, "Owner@example.test", null],
      ["s2", "shared-copy", true, "viewer@example.test", null],
      ["s3", "shared-copy", true, "member@example.test", "org-x"],
      ["s4", "shared-copy", false, "viewer@example.test", null],
      ["s5", "other", true, "viewer@example.test", null],
    ];
    for (const [id, dashboardId, enabled, ownerEmail, orgId] of schedules) {
      await client.query(
        `INSERT INTO dashboard_report_subscriptions (id, dashboard_id, name, recipients, filters, frequency, time_of_day, timezone, enabled, created_at, updated_at, owner_email, org_id)
         VALUES ($1, $2, 'Daily', '[]', '{}', 'daily', '09:00', 'UTC', $3, 'now', 'now', $4, $5)`,
        [id, dashboardId, enabled, ownerEmail, orgId],
      );
    }
    mocks.getDb.mockReturnValue(drizzle(client));
  });

  it("counts only the caller's tenant: their org, or their own without one", async () => {
    // Other tenants' reports run on their own BigQuery connection.
    await expect(
      countEnabledDashboardReportSubscriptions("shared-copy", {
        email: "owner@example.test",
        orgId: null,
      }),
    ).resolves.toBe(1);
    await expect(
      countEnabledDashboardReportSubscriptions("shared-copy", {
        email: "viewer@example.test",
        orgId: null,
      }),
    ).resolves.toBe(1);
    await expect(
      countEnabledDashboardReportSubscriptions("shared-copy", {
        email: "someone@example.test",
        orgId: "org-x",
      }),
    ).resolves.toBe(1);
  });
});
