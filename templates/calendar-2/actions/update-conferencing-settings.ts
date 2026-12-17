import { randomUUID } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { mutateUserSetting } from "@agent-native/core/settings";
import {
  listWorkspaceConnectionsForUser,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";

import enUS from "../app/i18n/en-US.js";
import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { getGoogleCalendarConnectionStatus } from "../server/google-calendar.js";
import {
  CALENDAR_CONFERENCING_SETTINGS_KEY,
  MAX_CALENDAR_CUSTOM_VIDEO_LINKS,
  calendarConferencingSettingsSchema,
  calendarConferencingSettingsUpdateSchema,
  parseCalendarConferencingSettings,
} from "../shared/calendar-conferencing-settings.js";

export default defineAction({
  description:
    "Set the signed-in user's default conferencing provider and manage saved custom conferencing links.",
  schema: calendarConferencingSettingsUpdateSchema,
  outputSchema: calendarConferencingSettingsSchema,
  http: { method: "POST" },
  // Only a create appends; every other operation sets an end state by value or id.
  retrySafe: (input) => input.operation !== "create",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async (input, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const args = calendarConferencingSettingsUpdateSchema.parse(input);
    if (
      args.operation === "select-provider" &&
      ((args.conferenceAccountId &&
        (args.providerId === null ||
          (!args.accountId && args.providerId !== "custom"))) ||
        (args.providerId === "custom" && !args.conferenceAccountId))
    ) {
      fail(enUS.calendarStudio.conferenceAccountSelectionInvalid, {
        errorCode: "conference_account_selection_invalid",
        statusCode: 400,
      });
    }
    if (args.operation === "select-provider" && args.accountId) {
      await withCallerOrgContext(userEmail, async () => {
        const status = await getGoogleCalendarConnectionStatus(userEmail);
        if (
          !status.connections.some(
            (connection) =>
              connection.id === args.accountId &&
              connection.status === "connected" &&
              connection.grantedToApp,
          )
        ) {
          fail(enUS.calendarStudio.conferenceCalendarUnavailable, {
            errorCode: "google_calendar_connection_unavailable",
            statusCode: 404,
          });
        }
        if (
          args.conferenceAccountId &&
          args.providerId === "meet" &&
          args.conferenceAccountId !== args.accountId
        ) {
          fail(enUS.calendarStudio.conferenceCrossAccountMeetUnsupported, {
            errorCode: "cross_account_meet_unsupported",
            statusCode: 422,
          });
        }
        if (
          args.conferenceAccountId &&
          args.providerId === "meet" &&
          !status.connections.some(
            (connection) =>
              connection.id === args.conferenceAccountId &&
              connection.status === "connected" &&
              connection.grantedToApp,
          )
        ) {
          fail(enUS.calendarStudio.conferenceCalendarUnavailable, {
            errorCode: "google_calendar_connection_unavailable",
            statusCode: 404,
          });
        }
        if (args.conferenceAccountId && args.providerId === "zoom") {
          const connections = await listWorkspaceConnectionsForUser({
            provider: "zoom",
          });
          const connection = connections.find(
            (candidate) => candidate.id === args.conferenceAccountId,
          );
          if (!connection)
            fail(enUS.calendarStudio.conferenceConnectionUnavailable, {
              errorCode: "conference_connection_unavailable",
              statusCode: 404,
            });
          const resolved = await resolveWorkspaceConnectionForApp({
            appId: "calendar-2",
            provider: "zoom",
            connectionId: args.conferenceAccountId,
            requireConnected: false,
          });
          if (
            resolved.connection?.status !== "connected" ||
            resolved.appAccess?.available !== true
          )
            fail(enUS.calendarStudio.conferenceConnectionUnavailable, {
              errorCode: "conference_connection_unavailable",
              statusCode: 404,
            });
        }
      });
    }
    const saved = await mutateUserSetting(
      userEmail,
      CALENDAR_CONFERENCING_SETTINGS_KEY,
      (current) => {
        const settings = parseCalendarConferencingSettings(current);
        let next: typeof settings;
        if (args.operation === "select-provider") {
          if (
            args.providerId === "custom" &&
            !settings.customVideoLinks.some(
              (link) => link.id === args.conferenceAccountId,
            )
          ) {
            fail("That custom conferencing link no longer exists.", {
              errorCode: "custom_video_link_not_found",
              statusCode: 404,
            });
          }
          if (args.accountId) {
            next = {
              ...settings,
              accountDefaults: {
                ...settings.accountDefaults,
                [args.accountId]:
                  args.providerId === null
                    ? null
                    : {
                        providerId: args.providerId,
                        ...(args.conferenceAccountId
                          ? { conferenceAccountId: args.conferenceAccountId }
                          : {}),
                      },
              },
            };
          } else {
            const {
              selectedConferenceAccountId: _previousSelectedConferenceAccountId,
              ...rest
            } = settings;
            next = {
              ...rest,
              selectedProviderId: args.providerId,
              ...(args.providerId === "custom" && args.conferenceAccountId
                ? { selectedConferenceAccountId: args.conferenceAccountId }
                : {}),
            };
          }
        } else if (args.operation === "mark-auto-add-prompt-viewed") {
          next = { ...settings, autoAddPromptViewed: true };
        } else if (args.operation === "create") {
          if (
            settings.customVideoLinks.length >= MAX_CALENDAR_CUSTOM_VIDEO_LINKS
          ) {
            fail("The custom conferencing link limit has been reached.", {
              errorCode: "custom_video_link_limit",
            });
          }
          next = {
            ...settings,
            customVideoLinks: [
              ...settings.customVideoLinks,
              { id: randomUUID(), label: args.label, url: args.url },
            ],
          };
        } else {
          const index = settings.customVideoLinks.findIndex(
            ({ id }) => id === args.id,
          );
          if (index < 0) {
            fail("That custom conferencing link no longer exists.", {
              errorCode: "custom_video_link_not_found",
              statusCode: 404,
            });
          }

          if (args.operation === "update") {
            next = {
              ...settings,
              customVideoLinks: settings.customVideoLinks.map((link) =>
                link.id === args.id
                  ? { id: args.id, label: args.label, url: args.url }
                  : link,
              ),
            };
          } else {
            const clearedAccountDefaults = settings.accountDefaults
              ? Object.fromEntries(
                  Object.entries(settings.accountDefaults).map(
                    ([accountKey, entry]) => [
                      accountKey,
                      entry?.providerId === "custom" &&
                      entry.conferenceAccountId === args.id
                        ? null
                        : entry,
                    ],
                  ),
                )
              : undefined;
            const clearsGlobal =
              settings.selectedProviderId === "custom" &&
              settings.selectedConferenceAccountId === args.id;
            const {
              selectedConferenceAccountId: _clearedGlobalId,
              ...restSettings
            } = settings;
            next = {
              ...(clearsGlobal ? restSettings : settings),
              ...(clearsGlobal ? { selectedProviderId: null } : {}),
              ...(clearedAccountDefaults !== undefined
                ? { accountDefaults: clearedAccountDefaults }
                : {}),
              customVideoLinks: settings.customVideoLinks.filter(
                ({ id }) => id !== args.id,
              ),
            };
          }
        }

        return calendarConferencingSettingsSchema.parse(next);
      },
    );
    return calendarConferencingSettingsSchema.parse(saved);
  },
});
