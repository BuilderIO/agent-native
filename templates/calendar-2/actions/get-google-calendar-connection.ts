import { defineAction } from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  assertWorkspaceUserGroupManager,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { getGoogleCalendarConnectionStatus } from "../server/google-calendar.js";

export default defineAction({
  description:
    "Read Google Calendar connection, app grant, and OAuth scope status. Scope statuses report recorded permissions only and never guarantee a calendar-specific operation; credentials are never returned.",
  schema: z.object({}),
  outputSchema: z.object({
    provider: z.literal("google_calendar"),
    appId: z.literal("calendar-2"),
    status: z.enum([
      "connected",
      "not_connected",
      "needs_grant",
      "needs_reauth",
      "error",
      "disabled",
      "checking",
    ]),
    connected: z
      .boolean()
      .describe(
        "True when at least one app-granted account has status connected. False can still include a connection with granted event scopes; inspect per-connection status and scopeCapabilities before calling the account disconnected.",
      ),
    canGrant: z.boolean(),
    connections: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        accountLabel: z.string().nullable(),
        accountEmail: z.string().nullable().optional(),
        status: z.enum([
          "connected",
          "not_connected",
          "needs_grant",
          "needs_reauth",
          "error",
          "disabled",
          "checking",
        ]),
        grantedToApp: z.boolean(),
        reconnectScope: z.enum(["user", "organization", "app"]).nullable(),
        canReadOrganizationEvents: z
          .boolean()
          .describe(
            "True when the grant includes the workspace directory scope that teammate calendars need.",
          ),
        canReconnect: z.boolean(),
        scopeCapabilities: z
          .object({
            eventRead: z
              .enum(["granted", "missing", "unknown"])
              .describe(
                "Recorded Google Calendar event-read OAuth scope status; this does not confirm provider requests succeed.",
              ),
            eventWrite: z
              .enum(["granted", "missing", "unknown"])
              .describe(
                "Recorded Google Calendar event-write OAuth scope status; this does not confirm the target calendar allows writes.",
              ),
            calendarList: z
              .enum(["granted", "missing", "unknown"])
              .describe(
                "Recorded Calendar calendar-list OAuth scope status used by visibility updates; this does not confirm a calendar-list update succeeds.",
              ),
          })
          .describe(
            "Scope metadata only. Unknown means the credential is not OAuth or scope metadata is unavailable.",
          ),
      }),
    ),
  }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // reads account connection status for the in-app UI
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => {
      const orgId = ctx?.orgId ?? getRequestOrgId();
      const status = await getGoogleCalendarConnectionStatus(userEmail);
      const needsGrant = status.connections.some(
        (connection) =>
          connection.status === "connected" && !connection.grantedToApp,
      );
      let workspaceUserGroupManagerAccess: Promise<boolean> | undefined;
      const canManageWorkspaceUserGroups = () =>
        (workspaceUserGroupManagerAccess ??= (async () => {
          try {
            await assertWorkspaceUserGroupManager(orgId, userEmail);
            return true;
          } catch (error) {
            if (
              !(error instanceof Error) ||
              error.message !== "Only workspace admins can manage user groups."
            ) {
              throw error;
            }
            return false;
          }
        })());
      let canGrant = false;
      if (needsGrant) {
        canGrant = await canManageWorkspaceUserGroups();
      }
      const connections = await Promise.all(
        status.connections.map(async (connection) => {
          let canReconnect = false;
          let accountEmail: string | undefined;
          if (
            orgId &&
            connection.status !== "disabled" &&
            connection.reconnectScope
          ) {
            const resolved = await resolveWorkspaceConnectionForApp({
              appId: "calendar-2",
              provider: "google_calendar",
              connectionId: connection.id,
              includeDisabled: true,
              requireConnected: false,
            });
            const target = resolved.connection;
            const resolvedAccountId = target?.accountId?.trim();
            if (
              resolved.available &&
              target &&
              target.status !== "disabled" &&
              target.ownerEmail.trim().toLowerCase() ===
                userEmail.trim().toLowerCase() &&
              target.config.credentialMode === "oauth" &&
              resolvedAccountId
            ) {
              canReconnect =
                connection.reconnectScope === "user" ||
                (await canManageWorkspaceUserGroups());
              if (canReconnect) {
                accountEmail = resolvedAccountId;
              }
            }
          }
          return {
            ...connection,
            canReconnect,
            ...(accountEmail ? { accountEmail } : {}),
          };
        }),
      );
      return { ...status, connections, canGrant };
    });
  },
});
