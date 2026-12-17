import { defineAction } from "@agent-native/core/action";
import {
  deleteSettingIfValue,
  deleteUserSetting,
  listSettingsByPrefix,
} from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_USER_SETTING_PREFIX,
  CALENDAR_USERNAME_KEY,
  calendarUsernameClaimKey,
} from "../shared/calendar-username.js";

export default defineAction({
  description:
    "Permanently delete the signed-in user's Calendar data: every saved Calendar setting (view, conferencing, profile photo, visibility, username and the like). Google calendars, events and contacts stored with Google, and the sign-in account itself are not deleted.",
  schema: z.object({}),
  outputSchema: z.object({ deletedSettings: z.number() }),
  userTurn: "approval",
  needsApproval: true,
  allowPersistentApproval: false,
  requiresUserTurn: true,
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  mcpTool: false, // changes account credentials and deletes the calendar account
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail).trim().toLowerCase();
    const prefix = `u:${userEmail}:`;
    const entries = await listSettingsByPrefix(
      `${prefix}${CALENDAR_USER_SETTING_PREFIX}`,
    );
    await Promise.all(
      entries.map(async ({ key, value }) => {
        if (key !== `${prefix}${CALENDAR_USERNAME_KEY}`) return;
        const username = value.username;
        if (typeof username === "string") {
          await deleteSettingIfValue(calendarUsernameClaimKey(username), {
            email: userEmail,
          });
        }
      }),
    );
    await Promise.all(
      entries.map(({ key }) =>
        deleteUserSetting(userEmail, key.slice(prefix.length)),
      ),
    );
    return { deletedSettings: entries.length };
  },
});
