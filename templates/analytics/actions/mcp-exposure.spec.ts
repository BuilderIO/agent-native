import type { ActionRunContext } from "@agent-native/core/action";
import { describe, expect, it } from "vitest";

const SERVED = [
  "bigquery-table-info",
  "clone-creative-context-dashboard",
  "create-session-report",
  "duplicate-dashboard",
  "estimate-content-signups-cost",
  "generate-chart",
  "get-content-collection",
  "get-dbt-connection",
  "get-dbt-repository",
  "get-explorer-config",
  "get-explorer-dashboard",
  "get-first-party-analytics-backend",
  "get-index-schedule",
  "get-monitor",
  "get-monitor-stats",
  "get-status-page",
  "inspect-dashboard-panel",
  "list-analytics-public-keys",
  "list-dashboard-usage-stats",
  "list-event-catalog",
  "list-explorer-configs",
  "list-explorer-dashboards",
  "list-monitors",
  "list-route-performance",
  "list-session-event-names",
  "list-session-friction",
  "list-session-outputs",
  "list-session-performance",
  "list-session-reports",
  "list-status-pages",
  "preview-dashboard-folder-github-sync",
  "resolve-error-issue",
  "seo-blog-pages",
  "seo-page-keywords",
  "seo-top-keywords",
] as const;

const APPROVED_WHEN_OUTSIDE = [
  "apply-dashboard-folder-github-sync",
  "certify-dashboard",
  "configure-content-collection",
  "export-dashboard-folder-to-github",
  "save-data-note",
  "save-explorer-config",
  "save-key-date",
  "save-key-date-set",
  "update-session-report",
] as const;

const IN_APP_ONLY = [
  "add-status-page-monitor",
  "capture-test-error",
  "check-form-schema",
  "configure-dashboard-folder-github-sync",
  "configure-first-party-events-model",
  "configure-gong-native-insights",
  "content-calendar",
  "content-calendar-schema",
  "create-analytics-public-key",
  "delete-analysis",
  "delete-analytics-alert-rule",
  "delete-dashboard-report-subscription",
  "delete-data-dictionary-entry",
  "delete-data-note",
  "delete-db-admin-connection",
  "delete-explorer-config",
  "delete-explorer-dashboard",
  "delete-key-date",
  "delete-key-date-set",
  "delete-monitor",
  "delete-session-report",
  "delete-sql-dashboard",
  "delete-status-page",
  "ensure-demo-dashboards",
  "ensure-native-v2-dashboards",
  "ensure-risk-meeting-dashboard",
  "gcloud",
  "get-analytics-source-generation",
  "get-session-replay-events",
  "get-traffic-counts",
  "github-repo-files",
  "grafana",
  "jira",
  "jira-search",
  "list-analytics-alert-rules",
  "list-connected-database-tables",
  "list-dashboard-report-subscriptions",
  "list-db-admin-connections",
  "list-workspace-feature-flags",
  "migrate-analytics-artifacts",
  "prometheus",
  "provider-corpus-job",
  "query-inbound-forms",
  "remove-status-page-monitor",
  "reorder-status-page-monitors",
  "revoke-analytics-public-key",
  "run-content-collection",
  "save-analytics-alert-rule",
  "save-data-dictionary-entry",
  "save-db-admin-connection",
  "save-dbt-connection",
  "save-explorer-dashboard",
  "save-monitor",
  "save-status-page",
  "sentry",
  "set-dbt-repository",
  "set-index-schedule",
  "set-workspace-feature-flag",
  "slack-messages",
  "stripe",
  "update-analytics-notification-preferences",
] as const;

type Exposure = {
  mcpTool?: boolean | "search";
  needsApproval?:
    | boolean
    | ((args: unknown, ctx?: ActionRunContext) => boolean | Promise<boolean>);
};

async function load(name: string): Promise<Exposure> {
  return ((await import(`./${name}.ts`)) as { default: Exposure }).default;
}

const IN_APP_AGENT = { caller: "tool" } as ActionRunContext;
const APP_UI = { caller: "frontend" } as ActionRunContext;
const OUTSIDE_AGENT = { caller: "mcp" } as ActionRunContext;
const OTHER_OUTSIDE_CALLERS = [
  { caller: "http" },
  { caller: "a2a" },
  { caller: "cli" },
  { caller: "frontend", networkProtocol: "a2a" },
] as ActionRunContext[];

describe("Analytics actions over MCP", () => {
  it.each(SERVED)(
    "serves %s to outside agents through tool-search",
    async (name) => {
      const action = await load(name);
      expect(action.mcpTool).toBe("search");
      expect(action.needsApproval).toBeUndefined();
    },
  );

  it.each(APPROVED_WHEN_OUTSIDE)(
    "serves %s through tool-search, and asks only outside agents to approve it",
    async (name) => {
      const action = await load(name);
      expect(action.mcpTool).toBe("search");
      const approves = action.needsApproval;
      if (typeof approves !== "function") {
        throw new Error(`${name} has no approval rule`);
      }
      expect(await approves({}, IN_APP_AGENT)).toBe(false);
      expect(await approves({}, APP_UI)).toBe(false);
      expect(await approves({}, OUTSIDE_AGENT)).toBe(true);
      for (const ctx of OTHER_OUTSIDE_CALLERS) {
        expect(await approves({}, ctx)).toBe(true);
      }
    },
  );

  it.each(IN_APP_ONLY)("keeps %s in the app, off MCP", async (name) => {
    expect((await load(name)).mcpTool).toBe(false);
  });
});
