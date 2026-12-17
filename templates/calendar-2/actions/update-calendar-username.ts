import { defineAction, fail } from "@agent-native/core/action";
import {
  deleteSettingIfValue,
  getUserSetting,
  mutateSetting,
  putUserSetting,
} from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_USERNAME_KEY,
  calendarUsernameClaimKey,
  calendarUsernameSchema,
} from "../shared/calendar-username.js";

export default defineAction({
  description:
    "Claim a Calendar username for the signed-in user and release the one they held before. Fails when another user already holds it.",
  schema: z.object({
    username: calendarUsernameSchema.describe(
      "Username to claim: 2-32 letters, numbers, '-' or '_', with at least one letter.",
    ),
  }),
  outputSchema: z.object({ username: z.string() }),
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app profile setting
  run: async ({ username }, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail).trim().toLowerCase();
    const previous = await getUserSetting(userEmail, CALENDAR_USERNAME_KEY);
    let claimCreated = false;
    await mutateSetting(calendarUsernameClaimKey(username), (current) => {
      if (current && current.email !== userEmail) {
        fail("This username has already been taken.", {
          errorCode: "calendar_username_taken",
          statusCode: 409,
        });
      }
      claimCreated = !current;
      return { email: userEmail };
    });
    try {
      await putUserSetting(userEmail, CALENDAR_USERNAME_KEY, { username });
    } catch (error) {
      if (claimCreated) {
        await deleteSettingIfValue(calendarUsernameClaimKey(username), {
          email: userEmail,
        });
      }
      throw error;
    }
    if (
      typeof previous?.username === "string" &&
      previous.username.toLowerCase() !== username.toLowerCase()
    ) {
      await deleteSettingIfValue(calendarUsernameClaimKey(previous.username), {
        email: userEmail,
      });
    }
    return { username };
  },
});
