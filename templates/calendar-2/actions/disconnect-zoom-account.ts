import { defineAction, fail } from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import { mutateUserSetting } from "@agent-native/core/settings";
import {
  assertWorkspaceUserGroupManager,
  listWorkspaceConnectionsForUser,
  resolveWorkspaceConnectionForApp,
  revokeWorkspaceConnectionGrant,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  CALENDAR_CONFERENCING_SETTINGS_KEY,
  calendarConferencingSettingsSchema,
  parseCalendarConferencingSettings,
} from "../shared/calendar-conferencing-settings.js";

const CALENDAR_APP_ID = "calendar-2";

export default defineAction({
  description:
    "Disconnect the signed-in user's Zoom conferencing account from Calendar and clear Zoom as default conferencing.",
  schema: z.object({}),
  outputSchema: z.object({
    disconnectedConnectionIds: z.array(z.string()),
    revoked: z.literal(true),
  }),
  http: { method: "POST" },
  needsApproval: true,
  allowPersistentApproval: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  mcpTool: false, // changes account credentials and provider connections
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => {
      const orgId = ctx?.orgId ?? getRequestOrgId();
      const connections = await listWorkspaceConnectionsForUser({
        provider: "zoom",
      });
      const resolved = await Promise.all(
        connections.map(async (connection) => ({
          connection,
          access: await resolveWorkspaceConnectionForApp({
            appId: CALENDAR_APP_ID,
            provider: "zoom",
            connectionId: connection.id,
            requireConnected: false,
          }),
        })),
      );
      const granted = resolved
        .filter(({ access }) => access.appAccess?.available === true)
        .map(({ connection }) => connection);

      if (granted.length === 0) {
        fail(
          "Calendar does not have an active Zoom connection to disconnect.",
          {
            errorCode: "zoom_connection_not_granted",
            statusCode: 409,
          },
        );
      }

      const callerKey = userEmail.trim().toLowerCase();
      for (const connection of granted) {
        const ownerEmail = (connection.ownerEmail ?? "").trim().toLowerCase();
        if (ownerEmail !== callerKey) {
          try {
            await assertWorkspaceUserGroupManager(orgId, userEmail);
          } catch {
            fail(
              "Only the account's owner or a workspace admin can disconnect this Zoom account.",
              {
                errorCode: "zoom_account_disconnect_forbidden",
                statusCode: 403,
              },
            );
          }
        }
      }

      await mutateUserSetting(
        userEmail,
        CALENDAR_CONFERENCING_SETTINGS_KEY,
        (current) => {
          const settings = parseCalendarConferencingSettings(current);
          const clearsGlobal = settings.selectedProviderId === "zoom";
          const clearedAccountDefaults = settings.accountDefaults
            ? Object.fromEntries(
                Object.entries(settings.accountDefaults).map(
                  ([accountKey, entry]) => [
                    accountKey,
                    entry?.providerId === "zoom" ? null : entry,
                  ],
                ),
              )
            : undefined;
          const {
            selectedConferenceAccountId: _clearedGlobalId,
            ...restSettings
          } = settings;
          return calendarConferencingSettingsSchema.parse({
            ...(clearsGlobal ? restSettings : settings),
            ...(clearsGlobal ? { selectedProviderId: null } : {}),
            ...(clearedAccountDefaults !== undefined
              ? { accountDefaults: clearedAccountDefaults }
              : {}),
          });
        },
      );

      const disconnectedConnectionIds: string[] = [];
      for (const connection of granted) {
        const revoked = await revokeWorkspaceConnectionGrant(
          connection.id,
          CALENDAR_APP_ID,
        );
        if (revoked) {
          disconnectedConnectionIds.push(connection.id);
        }
      }

      if (disconnectedConnectionIds.length === 0) {
        fail(
          "Calendar does not have an active Zoom connection to disconnect.",
          {
            errorCode: "zoom_connection_not_granted",
            statusCode: 409,
          },
        );
      }

      return {
        disconnectedConnectionIds,
        revoked: true as const,
      };
    });
  },
});
