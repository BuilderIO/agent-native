import { registerDataProgramsShareable } from "@agent-native/core/data-programs";
import { createGetDb } from "@agent-native/core/db";
import { registerIdentityColumns } from "@agent-native/core/org";
import { registerShareableResource } from "@agent-native/core/sharing";

import {
  ANALYTICS_ANALYSIS_AGENT_CONTEXT_ENDPOINT,
  ANALYTICS_ANALYSIS_AGENT_RESOURCE_KIND,
  ANALYTICS_DASHBOARD_AGENT_CONTEXT_ENDPOINT,
  ANALYTICS_DASHBOARD_AGENT_RESOURCE_KIND,
  ANALYTICS_SESSION_REPORT_AGENT_CONTEXT_ENDPOINT,
  ANALYTICS_SESSION_REPORT_AGENT_RESOURCE_KIND,
} from "../../shared/resource-agent-access.js";
import { SESSION_REPORT_AGENT_LINK_TTL_SECONDS } from "../../shared/session-reports.js";
import * as schema from "./schema.js";

export const getDb = createGetDb(schema);
export { schema };

registerDataProgramsShareable();

registerIdentityColumns([
  {
    table: "analytics_bigquery_usage",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "retain",
    reason:
      "Query-submitter attribution stays with the original job on offboarding, including personal rows, until the daily 90-day expiry sweep removes it; it is not transferred to a successor. Outages or backlog may extend retention.",
  },
  {
    table: "bi_migration_external_dashboards",
    column: "original_migrator_email",
    emailChange: "rekey",
    offboard: "retain",
    reason:
      "The original migrator identity preserves provenance and gates remigration of an imported external dashboard.",
  },
  ...["analytics_key_date_sets", "analytics_key_dates"].map((table) => ({
    table,
    column: "owner_email",
    emailChange: "rekey" as const,
    offboard: "retain" as const,
    reason:
      "Records who added an organization's key date or set; the dates stay with the organization when that person leaves.",
  })),
  {
    table: "analytics_data_notes",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "retain",
    reason:
      "Records who added an organization's data note; the note stays with the organization when that person leaves.",
  },
  ...[
    "analytics_bigquery_backfill_jobs",
    "analytics_bigquery_backfill_shards",
    "analytics_bigquery_delivery_queue",
    "analytics_event_catalog_daily",
    "analytics_event_catalog_latest",
    "analytics_event_daily_rollups",
    "analytics_event_volume_usage",
    "analytics_events",
    "analytics_output_outcome_coverage",
    "analytics_output_outcome_gaps",
    "analytics_output_outcomes",
    "analytics_performance_coverage",
    "analytics_performance_gaps",
    "analytics_query_pressure_daily",
    "analytics_route_performance_daily",
    "analytics_session_event_coverage",
    "analytics_session_event_gaps",
    "analytics_session_events",
    "analytics_session_friction",
    "analytics_session_friction_coverage",
    "analytics_session_friction_gaps",
    "analytics_session_performance",
    "analytics_session_trouble",
    "analytics_user_days",
    "error_events",
    "session_recording_friction",
    "session_replay_chunks",
    "session_replay_ingests",
  ].map((table) => ({
    table,
    column: "owner_email",
    emailChange: "rekey" as const,
    offboard: "retain" as const,
    reason:
      "First-party tracking data stamped with the tracking key's owner; organization rows are read by org_id, so offboarding leaves them in place rather than rewriting event history.",
  })),
  ...(
    [
      ["analyses", "author"],
      ["analyses", "hidden_by"],
      ["analysis_revisions", "created_by"],
      ["analytics_db_admin_connections", "created_by"],
      ["dashboard_revisions", "created_by"],
      ["dashboard_views", "created_by"],
      ["dashboards", "created_by"],
      ["dashboards", "hidden_by"],
      ["dashboards", "updated_by"],
      ["source_index_runs", "created_by_email"],
    ] as const
  ).map(([table, column]) => ({
    table,
    column,
    emailChange: "rekey" as const,
    offboard: "retain" as const,
    reason:
      "Who wrote, hid, or ran something; access follows owner_email and shares, so it stays with the record when that person leaves.",
  })),
  {
    table: "session_recordings",
    column: "session_id",
    emailChange: "retain",
    offboard: "retain",
    reason:
      "Legacy last-known session pointer for recordings predating association history.",
  },
  {
    table: "session_recording_session_associations",
    column: "session_id",
    emailChange: "retain",
    offboard: "retain",
    reason: "Observed session ids preserve replay association history.",
  },
  ...(
    [
      ["analytics_events", "session_id"],
      ["analytics_events", "user_id"],
      ["analytics_performance_gaps", "session_id"],
      ["analytics_session_event_gaps", "session_id"],
      ["analytics_session_events", "session_id"],
      ["analytics_session_friction", "session_id"],
      ["analytics_session_friction_gaps", "session_id"],
      ["analytics_session_performance", "session_id"],
      ["analytics_session_trouble", "session_id"],
      ["error_events", "session_id"],
      ["error_events", "user_id"],
      ["session_recording_friction", "session_id"],
      ["session_recordings", "user_id"],
    ] as const
  ).map(([table, column]) => ({
    table,
    column,
    emailChange: "retain" as const,
    offboard: "retain" as const,
    reason:
      "Ids of the tracked site's own visitors, sent by the tracking SDK; they never name a workspace member.",
  })),
  ...(
    [
      ["ask_sessions", "user_email"],
      ["dashboard_favorites", "user_email"],
      ["org_group_members", "email"],
      ["org_groups", "created_by"],
      ["product_experiments", "created_by"],
      ["product_experiments", "updated_by"],
      ["strategic_account_contacts", "email"],
      ["workflow_runtime_controls", "scope_id"],
      ["workspace_files", "scope_id"],
    ] as const
  ).map(([table, column]) => ({
    table,
    column,
    emailChange: "retain" as const,
    offboard: "retain" as const,
    reason:
      "Left in deployed databases by a removed feature; no code reads the table, so its rows grant nothing.",
  })),
]);

registerShareableResource({
  type: "dashboard",
  // Only SQL dashboards offer Share, and get-sql-dashboard is the MCP tool.
  agentRead: { actions: ["get-sql-dashboard"] },
  resourceTable: schema.dashboards,
  sharesTable: schema.dashboardShares,
  displayName: "Dashboard",
  titleColumn: "title",
  getResourcePath: (dashboard) => `/dashboards/${dashboard.id}`,
  agentReadable: {
    resourceKind: ANALYTICS_DASHBOARD_AGENT_RESOURCE_KIND,
    getContextPath: () => ANALYTICS_DASHBOARD_AGENT_CONTEXT_ENDPOINT,
  },
  persistVisibilityChange: async ({
    resource,
    resourceId,
    visibility,
    update,
    userEmail,
    orgId,
  }) => {
    const { persistDashboardVisibilityChange } =
      await import("../lib/dashboards-store.js");
    await persistDashboardVisibilityChange(
      {
        id: resourceId,
        title: resource.title,
        orgId: resource.orgId ?? null,
      },
      visibility,
      update,
      {
        email: userEmail ?? resource.ownerEmail,
        orgId:
          typeof update.orgId === "string"
            ? update.orgId
            : (orgId ?? resource.orgId ?? null),
      },
    );
  },
  getDb,
});

registerShareableResource({
  type: "dashboard-folder",
  resourceTable: schema.dashboardFolders,
  sharesTable: schema.dashboardFolderShares,
  displayName: "Dashboard folder",
  titleColumn: "name",
  getResourcePath: (folder) => `/dashboards?folder=${folder.id}`,
  allowPublic: false,
  requireOrgMemberForUserShares: true,
  getDb,
});

registerShareableResource({
  type: "analysis",
  agentRead: { actions: ["get-analysis"] },
  resourceTable: schema.analyses,
  sharesTable: schema.analysisShares,
  displayName: "Analysis",
  titleColumn: "name",
  getResourcePath: (analysis) => `/analyses/${analysis.id}`,
  agentReadable: {
    resourceKind: ANALYTICS_ANALYSIS_AGENT_RESOURCE_KIND,
    getContextPath: () => ANALYTICS_ANALYSIS_AGENT_CONTEXT_ENDPOINT,
  },
  getDb,
});

registerShareableResource({
  type: "session-recording",
  resourceTable: schema.sessionRecordings,
  sharesTable: schema.sessionRecordingShares,
  displayName: "Session recording",
  titleColumn: "sessionId",
  getResourcePath: (recording) => `/sessions/${recording.id}`,
  allowPublic: false,
  requireOrgMemberForUserShares: true,
  getDb,
});

registerShareableResource({
  type: "session-report",
  agentRead: { actions: ["get-session-report"] },
  resourceTable: schema.sessionReports,
  sharesTable: schema.sessionReportShares,
  displayName: "Session report",
  titleColumn: "title",
  getResourcePath: (report) => `/sessions/reports/${report.id}`,
  // A report's agent context carries its session replay, so it can go no
  // further than the recording itself can.
  allowPublic: false,
  requireOrgMemberForUserShares: true,
  // Loaded on use: the check reads recordings through session-replay, which
  // imports this module.
  assertSharingChange: async ({ resource, change }) => {
    const { assertSessionReportSharingChange } =
      await import("../lib/session-report-sharing.js");
    await assertSessionReportSharingChange(resource, change);
  },
  agentReadable: {
    resourceKind: ANALYTICS_SESSION_REPORT_AGENT_RESOURCE_KIND,
    getContextPath: () => ANALYTICS_SESSION_REPORT_AGENT_CONTEXT_ENDPOINT,
    ttlSeconds: SESSION_REPORT_AGENT_LINK_TTL_SECONDS,
  },
  getDb,
});
