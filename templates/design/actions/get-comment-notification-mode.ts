import { defineAction, fail } from "@agent-native/core/action";
import {
  parseReviewCommentNotificationMode,
  REVIEW_COMMENT_NOTIFICATION_MODES,
  REVIEW_NOTIFICATION_PREFS_KEY,
} from "@agent-native/core/review";
import { getRequestUserEmail } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

export default defineAction({
  description:
    "Read which comment emails the current user gets: everything, only mentions and replies, or nothing.",
  schema: z.object({}),
  outputSchema: z.object({ mode: z.enum(REVIEW_COMMENT_NOTIFICATION_MODES) }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read your comment notifications.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const prefs = await getUserSetting(email, REVIEW_NOTIFICATION_PREFS_KEY);
    return {
      mode: parseReviewCommentNotificationMode(prefs?.commentNotifications),
    };
  },
});
