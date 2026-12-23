import { APP_SERIES_COLORS } from "@agent-native/toolkit/dashboard/tokens/app-series-colors";
import { beforeEach, vi } from "vitest";

export const mocks = {
  getDashboard: vi.fn(),
  loadBuiltin: vi.fn(),
  builtinVisibility: vi.fn(),
  resolvePanel: vi.fn(),
  listKeyDateSets: vi.fn(),
};

vi.mock("../open-dashboard", () => ({
  openDashboard: async (id: string, scope: unknown) => {
    const saved = await mocks.getDashboard(id, scope);
    if (saved) return { saved };
    const config = mocks.loadBuiltin(id);
    return config ? { builtin: { id, title: id, version: 1, config } } : null;
  },
  openedDashboardVisibility: async (opened: {
    saved?: { visibility: string };
  }) => opened.saved?.visibility ?? mocks.builtinVisibility(),
}));
vi.mock("../dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolvePanel,
}));
vi.mock("../key-dates-store", () => ({
  listKeyDateSets: mocks.listKeyDateSets,
}));

export const {
  captureDashboardPanel,
  dashboardPanelStatus,
  fitCaptureToChars,
  PanelCaptureError,
  panelFingerprint,
  roundCaptureNumber,
} = await import("../panel-capture");

export const TIME_RANGE = {
  id: "timeRange",
  type: "select",
  label: "Range",
  default: "30d",
  options: [
    { value: "30d", label: "Last 30 days" },
    { value: "90d", label: "Last 90 days" },
  ],
};

export const SIGNUPS = {
  id: "signups",
  title: "Signups",
  source: "bigquery",
  chartType: "line",
  width: 2,
  sql: "SELECT week, signups FROM t WHERE r = '{{timeRange}}'",
  config: {
    xKey: "week",
    yKey: "signups",
    colors: [APP_SERIES_COLORS.analytics],
  },
};

export function dashboard(
  panels: Record<string, unknown>[] = [SIGNUPS],
  visibility: "private" | "org" | "public" = "org",
) {
  return {
    id: "growth",
    kind: "sql",
    title: "Growth",
    ownerEmail: "alice@example.com",
    orgId: "org-1",
    visibility,
    updatedAt: "2026-10-01T00:00:00.000Z",
    config: { name: "Growth", filters: [TIME_RANGE], panels },
  };
}

export function result(rows: Record<string, unknown>[]) {
  return {
    rows,
    schema: Object.keys(rows[0] ?? {}).map((name) => ({
      name,
      type: "STRING",
    })),
  };
}

export const CTX = {
  email: "alice@example.com",
  orgId: "org-1",
  timeoutMs: 10_000,
  maxChars: 49_000,
  now: Date.parse("2026-11-07T17:00:00.000Z"),
};

beforeEach(() => {
  vi.stubEnv("DASHBOARD_REPORT_BASE_URL", "https://analytics.example.test");
  mocks.getDashboard.mockReset();
  mocks.getDashboard.mockResolvedValue(dashboard());
  mocks.loadBuiltin.mockReset();
  mocks.loadBuiltin.mockReturnValue(null);
  mocks.builtinVisibility.mockReset();
  mocks.builtinVisibility.mockReturnValue("org");
  mocks.resolvePanel.mockReset();
  mocks.resolvePanel.mockResolvedValue(
    result([
      { week: "2026-10-27", signups: 10 },
      { week: "2026-11-03", signups: 12 },
    ]),
  );
  mocks.listKeyDateSets.mockReset();
  mocks.listKeyDateSets.mockResolvedValue([]);
});
