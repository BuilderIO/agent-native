import { defineAction, fail } from "@agent-native/core/action";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  assertWorkspaceUserGroupManager,
  getWorkspaceConnection,
  revokeWorkspaceConnectionGrant,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  CALENDAR_APP_ID,
  GOOGLE_CALENDAR_PROVIDER,
} from "../server/google-calendar.js";
import { stopPushChannelsForConnection } from "../server/google-push-channels.js";
import {
  googlePushChannelProvider,
  sqlPushChannelStore,
} from "../server/google-push-runtime.js";

/**
 * The account page ends with a "Remove account" row whose button reads
 * "Disconnect" and whose description is "Disconnects your account from
 * Calendar". Disconnecting is revoking Calendar's grant on that connection: the
 * provider account stays untouched and the other apps keep their own access, so
 * nothing is deleted at the provider.
 *
 * Granting Calendar access to a connection requires a workspace admin
 * (grant-google-calendar-access.ts), so revoking it accepts the connection's
 * owner as well. That is the person who connected the account and the one whose
 * Calendar loses the calendars; a non-owner still needs the admin grant check.
 */
export default defineAction({
  description:
    "Disconnect a Google Calendar account from Calendar. Calendar loses access to that account's calendars and events; the provider account itself is not deleted, and Calendar can be granted the connection again from Settings. The connection's owner or a workspace admin may disconnect it.",
  schema: z.object({
    connectionId: z
      .string()
      .min(1)
      .describe(
        "ID of the connected Google Calendar workspace connection to disconnect, as returned by get-google-calendar-connection.",
      ),
  }),
  outputSchema: z.object({
    connectionId: z.string(),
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
  run: async ({ connectionId }, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => {
      const orgId = ctx?.orgId ?? getRequestOrgId();
      const connection = await getWorkspaceConnection(connectionId);
      if (!connection || connection.provider !== GOOGLE_CALENDAR_PROVIDER) {
        fail("Choose an available Google Calendar connection.", {
          errorCode: "google_calendar_connection_unavailable",
          statusCode: 404,
        });
      }

      const ownerEmail = (connection.ownerEmail ?? "").trim().toLowerCase();
      if (ownerEmail !== userEmail.trim().toLowerCase()) {
        try {
          await assertWorkspaceUserGroupManager(orgId, userEmail);
        } catch {
          fail(
            "Only the account's owner or a workspace admin can disconnect this Google Calendar account.",
            {
              errorCode: "calendar_account_disconnect_forbidden",
              statusCode: 403,
            },
          );
        }
      }

      // Close the account's push channels while Calendar can still call Google with it; after the
      // revoke the stop would be refused and Google would keep posting until the channels expire.
      try {
        await stopPushChannelsForConnection({
          connectionId: connection.id,
          store: sqlPushChannelStore,
          provider: googlePushChannelProvider,
        });
      } catch (error) {
        console.error(
          "[calendar-2] google push channels not stopped on disconnect:",
          error instanceof Error ? error.name : "unknown error",
        );
      }

      const revoked = await revokeWorkspaceConnectionGrant(
        connection.id,
        CALENDAR_APP_ID,
      );
      if (!revoked) {
        fail("Calendar does not have access to this Google Calendar account.", {
          errorCode: "google_calendar_access_not_granted",
          statusCode: 409,
        });
      }

      return { connectionId: connection.id, revoked: true as const };
    });
  },
});
