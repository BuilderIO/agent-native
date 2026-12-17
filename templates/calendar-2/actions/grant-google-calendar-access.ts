import { defineAction, fail } from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  assertWorkspaceUserGroupManager,
  getWorkspaceConnection,
  upsertWorkspaceConnectionGrant,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  CALENDAR_APP_ID,
  GOOGLE_CALENDAR_PROVIDER,
  getGoogleCalendarConnectionStatus,
} from "../server/google-calendar.js";

export default defineAction({
  description:
    "Grant Calendar access to an existing Google Calendar workspace connection. Only workspace admins can grant access. This action never reads or returns credentials.",
  schema: z.object({
    connectionId: z
      .string()
      .min(1)
      .describe(
        "ID of the connected Google Calendar workspace connection to grant to Calendar, as returned by get-google-calendar-connection.",
      ),
  }),
  outputSchema: z.object({
    connectionId: z.string(),
    granted: z.literal(true),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false, // changes account credentials and OAuth grants
  run: async ({ connectionId }, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => {
      const orgId = ctx?.orgId ?? getRequestOrgId();
      await assertWorkspaceUserGroupManager(orgId, userEmail);

      const connection = await getWorkspaceConnection(connectionId);
      if (!connection || connection.provider !== GOOGLE_CALENDAR_PROVIDER) {
        fail("Choose an available Google Calendar connection.", {
          errorCode: "google_calendar_connection_unavailable",
          statusCode: 404,
        });
      }
      const currentStatus = await getGoogleCalendarConnectionStatus(userEmail);
      const selected = currentStatus.connections.find(
        (candidate) => candidate.id === connection.id,
      );
      if (!selected) {
        fail("Choose an available Google Calendar connection.", {
          errorCode: "google_calendar_connection_unavailable",
          statusCode: 404,
        });
      }
      if (selected.status !== "connected") {
        const message =
          selected.status === "disabled"
            ? "This Google Calendar connection is disabled."
            : selected.status === "needs_reauth"
              ? "Reconnect this Google Calendar account before granting Calendar access."
              : selected.status === "checking"
                ? "Wait for the Google Calendar connection check to finish before granting Calendar access."
                : "This Google Calendar connection is unavailable. Reconnect it before granting Calendar access.";
        fail(message, {
          errorCode: "google_calendar_connection_unavailable",
          statusCode: 409,
        });
      }
      if (selected.grantedToApp) {
        fail(
          "Calendar already has access to this Google Calendar connection.",
          {
            errorCode: "google_calendar_access_already_granted",
            statusCode: 409,
          },
        );
      }

      await upsertWorkspaceConnectionGrant({
        connectionId: connection.id,
        appId: CALENDAR_APP_ID,
        provider: GOOGLE_CALENDAR_PROVIDER,
        scopes: connection.scopes,
        config: connection.config,
        credentialRefs: connection.credentialRefs,
      });

      return { connectionId: connection.id, granted: true as const };
    });
  },
});
